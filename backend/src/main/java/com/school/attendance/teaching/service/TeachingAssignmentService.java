package com.school.attendance.teaching.service;

import com.school.attendance.academiccalendar.service.CalendarScope;
import com.school.attendance.academiccalendar.entity.AcademicSession;
import com.school.attendance.academiccalendar.entity.AcademicTerm;
import com.school.attendance.academiccalendar.repository.AcademicTermRepository;
import com.school.attendance.attendance.repository.StudentMarkRepository;
import com.school.attendance.attendance.service.SchoolDays;
import com.school.attendance.classmanagement.entity.ClassArm;
import com.school.attendance.classmanagement.entity.ClassName;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.common.exception.ResourceNotFoundException;
import com.school.attendance.security.TenantContext;
import com.school.attendance.subject.dto.SubjectDtos.SchoolSubject;
import com.school.attendance.subject.entity.ClassStream;
import com.school.attendance.subject.entity.ClassSubject;
import com.school.attendance.subject.service.ClassSubjectService;
import com.school.attendance.subject.service.ClassSubjectService.SessionLists;
import com.school.attendance.teaching.dto.TeachingDtos.*;
import com.school.attendance.teaching.entity.TeachingAssignment;
import com.school.attendance.teaching.repository.TeachingAssignmentRepository;
import com.school.attendance.user.entity.SchoolSection;
import com.school.attendance.user.entity.Staff;
import com.school.attendance.user.repository.StaffRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * Who teaches each subject to each class arm, term by term. What an arm needs comes from
 * Subjects per Class (its level's list, for its stream in SSS). The School Admin, Principal and
 * Head Teacher assign; teachers see their own. A term that has ended is kept as it was.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class TeachingAssignmentService {

    /** A teacher's most periods a week when the school hasn't set its own limit. More is refused. */
    public static final int MAX_TEACHER_PERIODS = 30;

    static final Set<String> ASSIGNABLE = Set.of("ACTIVE", "ON_LEAVE");

    private final TeachingAssignmentRepository assignments;
    private final ClassSubjectService classSubjects;
    private final AcademicTermRepository terms;
    private final CalendarScope calendarScope;
    private final StaffRepository staffRepository;
    private final StudentMarkRepository marks;
    private final TenantContext tenantContext;
    private final TeacherSubjectService teacherSubjects;
    private final com.school.attendance.school.repository.SchoolRepository schools;
    private final org.springframework.beans.factory.ObjectProvider<TeachingChangeListener> listeners;

    /** Why a subject went to a teacher without it on their list. */
    public static final Map<String, String> OUTSIDE_REASONS = Map.of(
            "COVER", "Covering an absence",
            "SHORTAGE", "No qualified teacher free",
            "OTHER", "Other");

    private UUID tenantId() {
        return tenantContext.getCurrentTenantId().orElseThrow(() -> new BusinessException("Your login is not linked to a tenant."));
    }

    private UUID schoolId() {
        return tenantContext.getCurrentSchoolId().orElseThrow(() -> new BusinessException("Your login is not linked to a school."));
    }

    private String user() {
        return tenantContext.getCurrentUserId().orElse(null);
    }

    // ------------------------------------------------------------------ read

    @Transactional
    public Overview overview(UUID termId) {
        Plan plan = plan(termId);
        return plan.overview();
    }

    /** The signed-in teacher's subjects and classes this term. */
    @Transactional
    public MyTeaching mine(UUID userId) {
        UUID school = schoolId();
        Optional<Staff> self = staffRepository.findByUserIdAndDeletedAtIsNull(userId).filter(p -> school.equals(p.getSchoolId()));
        if (self.isEmpty()) return new MyTeaching(false, null, List.of(), 0, schoolLimit(school));
        Plan plan = plan(null);
        UUID me = self.get().getId();
        List<MyLine> lines = new ArrayList<>();
        for (ArmPlan a : plan.arms) {
            for (Slot s : a.slots()) {
                if (!me.equals(s.staffId())) continue;
                lines.add(new MyLine(a.armId(), a.name(), a.levelLabel(), s.subjectId(), s.name(), s.code(), s.icon(),
                        s.compulsory(), s.periodsPerWeek(), marks.activeStudentsOfArm(a.armId()).size()));
            }
        }
        return new MyTeaching(true, plan.term, lines, lines.stream().mapToInt(MyLine::periodsPerWeek).sum(), plan.limitOf(self.get()));
    }

    /** One subject of one arm in a term, with its teacher: for score entry. */
    public record SlotRef(TermRef term, ArmPlan arm, Slot slot) {}

    /** Looks up a subject an arm takes in a term of the current session; refuses anything else. */
    @Transactional
    public SlotRef slot(UUID termId, UUID armId, UUID subjectId) {
        Plan plan = plan(termId);
        ArmPlan arm = plan.arms.stream().filter(a -> a.armId().equals(armId)).findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Class not found"));
        Slot slot = arm.slots().stream().filter(s -> s.subjectId().equals(subjectId)).findFirst()
                .orElseThrow(() -> new BusinessException(arm.name() + " doesn't take that subject this session."));
        return new SlotRef(plan.term, arm, slot);
    }

    /** Every subject of every arm in a term (default term when null): for score-entry progress. */
    @Transactional
    public List<SlotRef> slots(UUID termId) {
        Plan plan = plan(termId);
        List<SlotRef> out = new ArrayList<>();
        for (ArmPlan a : plan.arms) for (Slot s : a.slots()) out.add(new SlotRef(plan.term, a, s));
        return out;
    }

    /** One arm in a term, with every subject it takes and who teaches it. */
    public record ArmRef(TermRef term, ArmPlan arm) {}

    /** Every active arm in a term (default term when null). */
    @Transactional
    public List<ArmRef> arms(UUID termId) {
        Plan plan = plan(termId);
        return plan.arms.stream().map(a -> new ArmRef(plan.term, a)).toList();
    }

    /** The current session's terms, and the default one. */
    @Transactional
    public List<TermRef> terms() {
        return plan(null).terms;
    }

    /** The caller's school, from the token. */
    public UUID schoolOfCaller() {
        return schoolId();
    }

    /** The staff record of a login at the caller's school. */
    public Optional<Staff> staffOf(UUID userId) {
        UUID school = schoolId();
        return staffRepository.findByUserIdAndDeletedAtIsNull(userId).filter(p -> school.equals(p.getSchoolId()));
    }

    // ------------------------------------------------------------------ write

    /** For callers that have already decided (tests, tools): outside the teacher's list counts as a staff shortage. */
    @Transactional
    public Overview assign(UUID termId, UUID armId, UUID subjectId, UUID staffId) {
        return assign(termId, armId, subjectId, staffId, "SHORTAGE", null);
    }

    /**
     * Gives one arm's subject a teacher for the term, or (staffId null) takes it away. A teacher
     * without the subject on their list needs a reason (GUIDE) or is refused (STRICT); the reason
     * QUALIFIED puts the subject on their list instead.
     */
    @Transactional
    public Overview assign(UUID termId, UUID armId, UUID subjectId, UUID staffId, String reason, String note) {
        Plan plan = plan(termId);
        plan.requireEditable();
        ArmPlan arm = plan.arms.stream().filter(a -> a.armId().equals(armId)).findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Class not found"));
        Slot slot = arm.slots().stream().filter(s -> s.subjectId().equals(subjectId)).findFirst()
                .orElseThrow(() -> new BusinessException(arm.name() + " doesn't take that subject. Check Subjects per Class."));
        Optional<TeachingAssignment> existing = assignments.findByTermIdAndClassArmIdAndSubjectId(plan.term.id(), armId, subjectId);
        if (staffId == null) {
            existing.ifPresent(assignments::delete);
            log.info("{} {} has no teacher now ({})", arm.name(), slot.name(), plan.term.name());
        } else {
            Staff teacher = plan.staff.get(staffId);
            if (teacher == null) throw new ResourceNotFoundException("Staff member not found");
            if (!assignable(teacher)) {
                throw new BusinessException(name(teacher) + " is not active at this school, so can't be given classes.");
            }
            String why = reason == null ? null : reason.trim().toUpperCase(Locale.ROOT);
            String whyNote = note == null || note.isBlank() ? null : note.trim().length() > 300 ? note.trim().substring(0, 300) : note.trim();
            boolean listed = plan.approved.getOrDefault(staffId, Set.of()).contains(subjectId);
            if (!listed && "QUALIFIED".equals(why)) {
                teacherSubjects.addByLeader(teacher, subjectId, user());
                listed = true;
            }
            if (!listed) {
                if (TeacherSubjectService.STRICT.equals(plan.policy)) {
                    throw new BusinessException(slot.name() + " isn't one of " + name(teacher) + "'s subjects, and this school only gives subjects "
                            + "to teachers who have them on their list. Add it to their subjects first, or choose another teacher.");
                }
                if (why == null || !OUTSIDE_REASONS.containsKey(why)) {
                    throw new BusinessException(slot.name() + " isn't one of " + name(teacher) + "'s subjects. Say why they are taking it "
                            + "(covering an absence, no qualified teacher free, or they can teach it).");
                }
                if ("OTHER".equals(why) && whyNote == null) throw new BusinessException("Add a short note saying why.");
            }
            // The teacher's most periods a week: never more
            int load = plan.periodsOf(staffId, armId, subjectId);
            int limit = plan.limitOf(teacher);
            if (load + slot.periodsPerWeek() > limit) {
                throw new BusinessException(name(teacher) + " already teaches " + load + " of their " + limit + " periods a week; "
                        + arm.name() + " " + slot.name() + " adds " + slot.periodsPerWeek() + " (" + (load + slot.periodsPerWeek()) + "). "
                        + "Give it to another teacher, take something off them, or raise their limit.");
            }
            TeachingAssignment t = existing.orElseGet(() -> TeachingAssignment.builder()
                    .tenantId(plan.tenant).schoolId(plan.school).sessionId(plan.lists.session().getId())
                    .termId(plan.term.id()).classArmId(armId).subjectId(subjectId).createdBy(user()).build());
            t.setStaffId(staffId);
            t.setOutsideReason(listed ? null : why);
            t.setOutsideNote(listed ? null : whyNote);
            t.setUpdatedBy(user());
            assignments.save(t);
        }
        assignments.flush();
        UUID newTeacher = staffId;
        listeners.orderedStream().forEach(l -> l.teacherChanged(plan.school, plan.term.id(), armId, subjectId, newTeacher));
        return plan(plan.term.id()).overview();
    }

    /** Fills this term's empty places from the term before, where the class, subject and teacher still fit. */
    @Transactional
    public CopyResult copyFromPrevious(UUID termId) {
        Plan plan = plan(termId);
        plan.requireEditable();
        if (plan.previous == null) throw new BusinessException("There is no earlier term to copy from.");
        List<TeachingAssignment> before = assignments.findBySchoolIdAndTermId(plan.school, plan.previous.id());
        if (before.isEmpty()) throw new BusinessException(plan.previous.name() + " has no assignments to copy.");

        Map<String, Slot> open = new HashMap<>();
        for (ArmPlan a : plan.arms) {
            for (Slot s : a.slots()) if (s.staffId() == null) open.put(a.armId() + "|" + s.subjectId(), s);
        }
        int copied = 0;
        int skipped = 0;
        List<TeachingAssignment> add = new ArrayList<>();
        Map<UUID, Integer> load = new HashMap<>();
        for (Staff p : plan.staff.values()) load.put(p.getId(), plan.periodsOf(p.getId(), null, null));
        for (TeachingAssignment old : before) {
            Staff teacher = plan.staff.get(old.getStaffId());
            boolean listed = plan.approved.getOrDefault(old.getStaffId(), Set.of()).contains(old.getSubjectId());
            Slot target = open.get(old.getClassArmId() + "|" + old.getSubjectId());
            if (target == null || teacher == null || !assignable(teacher)
                    || (!listed && TeacherSubjectService.STRICT.equals(plan.policy))
                    || load.getOrDefault(teacher.getId(), 0) + target.periodsPerWeek() > plan.limitOf(teacher)) {
                skipped++;
                continue;
            }
            open.remove(old.getClassArmId() + "|" + old.getSubjectId());
            load.merge(teacher.getId(), target.periodsPerWeek(), Integer::sum);
            add.add(TeachingAssignment.builder().tenantId(plan.tenant).schoolId(plan.school)
                    .sessionId(plan.lists.session().getId()).termId(plan.term.id()).classArmId(old.getClassArmId())
                    .subjectId(old.getSubjectId()).staffId(old.getStaffId())
                    .outsideReason(listed ? null : old.getOutsideReason() == null ? "SHORTAGE" : old.getOutsideReason())
                    .outsideNote(listed ? null : old.getOutsideNote())
                    .createdBy(user()).updatedBy(user()).build());
            copied++;
        }
        assignments.saveAll(add);
        assignments.flush();
        for (TeachingAssignment t : add) {
            listeners.orderedStream().forEach(l -> l.teacherChanged(plan.school, plan.term.id(), t.getClassArmId(), t.getSubjectId(), t.getStaffId()));
        }
        log.info("Copied {} assignments from {} to {} ({} skipped)", copied, plan.previous.name(), plan.term.name(), skipped);
        return new CopyResult(copied, skipped, plan(plan.term.id()).overview());
    }

    // ------------------------------------------------------------------ the plan

    /** Everything about one term at the caller's school, worked out once. */
    private Plan plan(UUID termId) {
        UUID tenant = tenantId();
        UUID school = schoolId();
        SessionLists lists = classSubjects.currentLists();
        AcademicSession session = lists.session();
        LocalDate today = SchoolDays.today();

        List<AcademicTerm> sessionTerms = terms.findBySessionIdOrderBySequenceAsc(session.getId()).stream()
                .filter(t -> t.getStartDate() != null && t.getEndDate() != null).toList();
        if (sessionTerms.isEmpty()) {
            throw new BusinessException("The " + session.getName() + " session has no terms yet. Add them in School Settings › Academic Calendar.");
        }
        List<TermRef> refs = sessionTerms.stream().map(t -> ref(t, session.getName(), today)).toList();
        TermRef term = termId == null ? defaultTerm(refs)
                : refs.stream().filter(r -> r.id().equals(termId)).findFirst()
                        .orElseThrow(() -> new ResourceNotFoundException("That term is not in the " + session.getName() + " session."));

        Map<UUID, Staff> staff = staffRepository.findBySchoolIdAndDeletedAtIsNull(school).stream()
                .collect(Collectors.toMap(Staff::getId, Function.identity(), (a, b) -> a, LinkedHashMap::new));
        Map<String, TeachingAssignment> taken = new HashMap<>();
        for (TeachingAssignment t : assignments.findBySchoolIdAndTermId(school, term.id())) {
            taken.put(t.getClassArmId() + "|" + t.getSubjectId(), t);
        }
        Map<UUID, Set<UUID>> approved = teacherSubjects.approvedBySchool(school);

        List<ArmPlan> arms = new ArrayList<>();
        for (Map.Entry<ClassName, List<ClassArm>> e : lists.arms().entrySet()) {
            for (ClassArm arm : e.getValue()) arms.add(armPlan(arm, lists, taken, staff, approved));
        }
        TermRef previous = previousTerm(tenant, school, session, sessionTerms, term, today);
        long previousCount = previous == null ? 0 : assignments.countBySchoolIdAndTermId(school, previous.id());
        return new Plan(tenant, school, lists, refs, term, arms, staff, previous, previousCount, approved,
                teacherSubjects.policy(school), teacherSubjects.pendingCount(school), schoolLimit(school));
    }

    private ArmPlan armPlan(ClassArm arm, SessionLists lists, Map<String, TeachingAssignment> taken, Map<UUID, Staff> staff,
                            Map<UUID, Set<UUID>> approved) {
        boolean senior = arm.getSchoolSection() == SchoolSection.SENIOR_SECONDARY;
        List<Slot> slots = new ArrayList<>();
        for (ClassSubject r : lists.forArm(arm)) {
            SchoolSubject s = lists.offered().get(r.getSubjectId());
            TeachingAssignment ta = taken.get(arm.getId() + "|" + s.id());
            Staff p = ta == null ? null : staff.get(ta.getStaffId());
            boolean outside = p != null && !approved.getOrDefault(p.getId(), Set.of()).contains(s.id());
            slots.add(new Slot(s.id(), s.code(), s.name(), s.icon(), r.getCompulsory(), lists.periods(r),
                    p == null ? null : p.getId(), p == null ? null : name(p), p == null ? null : status(p),
                    outside, outside ? OUTSIDE_REASONS.getOrDefault(ta.getOutsideReason() == null ? "SHORTAGE" : ta.getOutsideReason(), "Other") : null,
                    outside ? ta.getOutsideNote() : null));
        }
        slots.sort(Comparator.comparing((Slot s) -> !s.compulsory()).thenComparing(Slot::name));
        Staff lead = arm.getLeadCaregiverId() == null ? null : staff.get(arm.getLeadCaregiverId());
        String streamLabel = arm.getStream() == null ? null : ClassStream.valueOf(arm.getStream()).label();
        int open = (int) slots.stream().filter(s -> s.staffId() == null).count();
        return new ArmPlan(arm.getId(), arm.getFullName(), arm.getClassName().name(), arm.getClassName().getDisplayName(),
                arm.getSchoolSection().name(), arm.getSchoolSection().getDisplayName(), arm.getStream(), streamLabel,
                senior && arm.getStream() == null, lead == null ? null : name(lead), slots, open);
    }

    /** The term before this one: earlier in the session, else the last term of the session before. */
    /**
     * Every term the school has had (earlier sessions included) plus this session's terms, oldest first.
     * Terms of later sessions are left out until they start.
     */
    @Transactional(readOnly = true)
    public List<TermRef> allTerms() {
        UUID tenant = tenantId();
        UUID school = schoolId();
        LocalDate today = SchoolDays.today();
        Map<UUID, String> names = new HashMap<>();
        calendarScope.sessionsFor(tenant, school).stream()
                .forEach(x -> names.putIfAbsent(x.getId(), x.getName()));
        Map<UUID, TermRef> out = new LinkedHashMap<>();
        if (!names.isEmpty()) {
            terms.findBySessionIdInOrderBySequenceAsc(names.keySet()).stream()
                    .filter(t -> t.getStartDate() != null && t.getEndDate() != null && !t.getStartDate().isAfter(today))
                    .forEach(t -> out.put(t.getId(), ref(t, names.get(t.getSessionId()), today)));
        }
        terms().forEach(t -> out.putIfAbsent(t.id(), t));
        List<TermRef> list = new ArrayList<>(out.values());
        list.sort(Comparator.comparing(TermRef::start));
        return list;
    }

    /** The term with the same place (First, Second, Third) in the session before this term's session. */
    @Transactional(readOnly = true)
    public Optional<TermRef> sameTermLastSession(TermRef term) {
        UUID tenant = tenantId();
        UUID school = schoolId();
        Optional<AcademicTerm> now = terms.findById(term.id());
        if (now.isEmpty() || now.get().getSequence() == null) return Optional.empty();
        List<AcademicSession> all = calendarScope.sessionsFor(tenant, school).stream().toList();
        Optional<AcademicSession> mine = all.stream().filter(x -> x.getId().equals(now.get().getSessionId())).findFirst();
        if (mine.isEmpty() || mine.get().getStartDate() == null) return Optional.empty();
        Optional<AcademicSession> before = all.stream()
                .filter(x -> x.getStartDate() != null && x.getStartDate().isBefore(mine.get().getStartDate()))
                .max(Comparator.comparing(AcademicSession::getStartDate));
        if (before.isEmpty()) return Optional.empty();
        LocalDate today = SchoolDays.today();
        return terms.findBySessionIdOrderBySequenceAsc(before.get().getId()).stream()
                .filter(t -> now.get().getSequence().equals(t.getSequence()) && t.getStartDate() != null && t.getEndDate() != null)
                .findFirst().map(t -> ref(t, before.get().getName(), today));
    }

    private TermRef previousTerm(UUID tenant, UUID school, AcademicSession session, List<AcademicTerm> sessionTerms,
                                 TermRef term, LocalDate today) {
        Optional<AcademicTerm> earlier = sessionTerms.stream().filter(t -> t.getStartDate().isBefore(term.start()))
                .max(Comparator.comparing(AcademicTerm::getStartDate));
        if (earlier.isPresent()) return ref(earlier.get(), session.getName(), today);
        if (session.getStartDate() == null) return null;
        Optional<AcademicSession> before = calendarScope.sessionsFor(tenant, school).stream()
                .filter(s -> s.getStartDate() != null && s.getStartDate().isBefore(session.getStartDate()))
                .max(Comparator.comparing(AcademicSession::getStartDate));
        if (before.isEmpty()) return null;
        return terms.findBySessionIdOrderBySequenceAsc(before.get().getId()).stream()
                .filter(t -> t.getStartDate() != null && t.getEndDate() != null)
                .max(Comparator.comparing(AcademicTerm::getStartDate))
                .map(t -> ref(t, before.get().getName(), today)).orElse(null);
    }

    private final class Plan {
        final UUID tenant;
        final UUID school;
        final SessionLists lists;
        final List<TermRef> terms;
        final TermRef term;
        final List<ArmPlan> arms;
        final Map<UUID, Staff> staff;
        final TermRef previous;
        final long previousCount;
        final Map<UUID, Set<UUID>> approved;
        final String policy;
        final long pendingProposals;
        final int schoolLimit;

        Plan(UUID tenant, UUID school, SessionLists lists, List<TermRef> terms, TermRef term, List<ArmPlan> arms,
             Map<UUID, Staff> staff, TermRef previous, long previousCount, Map<UUID, Set<UUID>> approved, String policy,
             long pendingProposals, int schoolLimit) {
            this.schoolLimit = schoolLimit;
            this.approved = approved;
            this.policy = policy;
            this.pendingProposals = pendingProposals;
            this.tenant = tenant;
            this.school = school;
            this.lists = lists;
            this.terms = terms;
            this.term = term;
            this.arms = arms;
            this.staff = staff;
            this.previous = previous;
            this.previousCount = previousCount;
        }

        int limitOf(Staff p) {
            return p.getMaxPeriodsPerWeek() != null ? p.getMaxPeriodsPerWeek() : schoolLimit;
        }

        /** A teacher's periods a week this term, leaving out one arm's subject (the one being changed). */
        int periodsOf(UUID staffId, UUID exceptArm, UUID exceptSubject) {
            int n = 0;
            for (ArmPlan a : arms) {
                for (Slot s : a.slots()) {
                    if (!staffId.equals(s.staffId())) continue;
                    if (a.armId().equals(exceptArm) && s.subjectId().equals(exceptSubject)) continue;
                    n += s.periodsPerWeek();
                }
            }
            return n;
        }

        String readOnlyReason() {
            return "COMPLETED".equals(term.status()) ? term.name() + " has ended. Its assignments are kept as they were." : null;
        }

        void requireEditable() {
            String why = readOnlyReason();
            if (why != null) throw new BusinessException(why);
        }

        Overview overview() {
            Map<UUID, List<TeacherLine>> byTeacher = new HashMap<>();
            int slots = 0;
            int assigned = 0;
            int attention = 0;
            int outside = 0;
            for (ArmPlan a : arms) {
                for (Slot s : a.slots()) {
                    slots++;
                    if (s.staffId() == null) continue;
                    assigned++;
                    if (s.outside()) outside++;
                    if (!ASSIGNABLE.contains(s.staffStatus())) attention++;
                    byTeacher.computeIfAbsent(s.staffId(), k -> new ArrayList<>())
                            .add(new TeacherLine(a.armId(), a.name(), s.subjectId(), s.name(), s.periodsPerWeek()));
                }
            }
            List<TeacherLoad> teachers = new ArrayList<>();
            for (Staff p : staff.values()) {
                List<TeacherLine> lines = byTeacher.getOrDefault(p.getId(), List.of());
                if (!assignable(p) && lines.isEmpty()) continue;
                teachers.add(new TeacherLoad(p.getId(), name(p), p.getStaffNumber(),
                        p.getPrimaryRole() == null ? null : p.getPrimaryRole().getDisplayName(),
                        p.getSchoolSection() == null ? null : p.getSchoolSection().name(), status(p), assignable(p),
                        lines.stream().mapToInt(TeacherLine::periodsPerWeek).sum(), lines,
                        List.copyOf(approved.getOrDefault(p.getId(), Set.of())), limitOf(p), p.getMaxPeriodsPerWeek()));
            }
            teachers.sort(Comparator.comparing(TeacherLoad::name, String.CASE_INSENSITIVE_ORDER));
            int teaching = (int) teachers.stream().filter(t -> t.periods() > 0).count();
            int over = (int) teachers.stream().filter(t -> t.periods() > t.limit()).count();
            attention += (int) arms.stream().filter(ArmPlan::needsStream).count();
            return new Overview(lists.session().getName(), terms, term, readOnlyReason() == null, readOnlyReason(), arms,
                    teachers, new Totals(slots, assigned, slots - assigned, teaching, over, attention, outside),
                    schoolLimit, previous, previousCount, policy, tenantContext.isSchoolAdmin(), pendingProposals);
        }
    }

    // ------------------------------------------------------------------ limits

    /** The school's most periods a week for a teacher. */
    public int schoolLimit(UUID school) {
        return schools.findById(school).map(x -> x.getMaxTeacherPeriods()).filter(Objects::nonNull).orElse(MAX_TEACHER_PERIODS);
    }

    /**
     * School Admin: the school's most periods a week for a teacher (5–60). Teachers already above a
     * lower limit keep their classes but are flagged, and can't be given more.
     */
    @Transactional
    public Overview setSchoolLimit(Integer max, UUID termId) {
        if (!tenantContext.isSchoolAdmin()) throw new BusinessException("Only the School Admin sets the school's teaching limit.");
        if (max == null || max < 5 || max > 60) throw new BusinessException("The limit must be between 5 and 60 periods a week.");
        var school = schools.findById(schoolId()).orElseThrow(() -> new ResourceNotFoundException("School not found"));
        school.setMaxTeacherPeriods(max);
        schools.save(school);
        log.info("School {} teacher limit {} periods", school.getId(), max);
        return plan(termId).overview();
    }

    /** A teacher's own most periods a week (null: the school's). Not below what they already teach this term. */
    @Transactional
    public Overview setTeacherLimit(UUID staffId, Integer max, UUID termId) {
        Plan plan = plan(termId);
        Staff p = plan.staff.get(staffId);
        if (p == null) throw new ResourceNotFoundException("Staff member not found");
        if (max != null && (max < 1 || max > 60)) throw new BusinessException("The limit must be between 1 and 60 periods a week.");
        int now = plan.periodsOf(staffId, null, null);
        int effective = max != null ? max : plan.schoolLimit;
        if (effective < now) {
            throw new BusinessException(name(p) + " already teaches " + now + " periods a week in " + plan.term.name()
                    + ". Take some classes off them first, or set at least " + now + ".");
        }
        p.setMaxPeriodsPerWeek(max);
        staffRepository.save(p);
        log.info("Staff {} teaching limit {}", p.getStaffNumber(), max == null ? "school's" : max);
        return plan(plan.term.id()).overview();
    }

    // ------------------------------------------------------------------ helpers

    static TermRef ref(AcademicTerm t, String session, LocalDate today) {
        String status = today.isBefore(t.getStartDate()) ? "UPCOMING" : today.isAfter(t.getEndDate()) ? "COMPLETED" : "ACTIVE";
        return new TermRef(t.getId(), t.getName(), session, t.getStartDate(), t.getEndDate(), status);
    }

    /** The term in progress, else the next one, else the last. */
    static TermRef defaultTerm(List<TermRef> refs) {
        return refs.stream().filter(r -> "ACTIVE".equals(r.status())).findFirst()
                .or(() -> refs.stream().filter(r -> "UPCOMING".equals(r.status())).findFirst())
                .orElse(refs.get(refs.size() - 1));
    }

    static boolean assignable(Staff p) {
        return p.getDeletedAt() == null && ASSIGNABLE.contains(status(p));
    }

    private static String status(Staff p) {
        return p.getEmploymentStatus() == null ? "ACTIVE" : p.getEmploymentStatus().toUpperCase(Locale.ROOT);
    }

    private static String name(Staff p) {
        return ((p.getFirstName() == null ? "" : p.getFirstName()) + " " + (p.getLastName() == null ? "" : p.getLastName())).trim();
    }
}
