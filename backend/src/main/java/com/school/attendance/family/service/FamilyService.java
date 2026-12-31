package com.school.attendance.family.service;

import com.school.attendance.attendance.entity.StudentMark;
import com.school.attendance.attendance.repository.StudentMarkRepository;
import com.school.attendance.attendance.service.SchoolDays;
import com.school.attendance.classmanagement.entity.ClassArm;
import com.school.attendance.classmanagement.repository.ClassArmRepository;
import com.school.attendance.codeset.service.CodeSetLookupService;
import com.school.attendance.common.exception.ResourceNotFoundException;
import com.school.attendance.family.dto.FamilyDtos.*;
import com.school.attendance.location.entity.LocalGovernment;
import com.school.attendance.location.entity.State;
import com.school.attendance.location.repository.LocalGovernmentRepository;
import com.school.attendance.location.repository.StateRepository;
import com.school.attendance.school.entity.School;
import com.school.attendance.school.repository.SchoolRepository;
import com.school.attendance.security.TenantContext;
import com.school.attendance.storage.service.StorageService;
import com.school.attendance.student.entity.LearnerPlacement;
import com.school.attendance.student.entity.Student;
import com.school.attendance.student.entity.StudentGuardian;
import com.school.attendance.student.repository.LearnerPlacementRepository;
import com.school.attendance.student.repository.StudentGuardianRepository;
import com.school.attendance.student.repository.StudentRepository;
import com.school.attendance.student.service.GuardianAccountService;
import com.school.attendance.timetable.entity.TimetablePeriod;
import com.school.attendance.user.entity.Staff;
import com.school.attendance.user.entity.User;
import com.school.attendance.user.repository.StaffRepository;
import com.school.attendance.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * The parent and guardian pages. One parent, one login: a guardian sees every child they are
 * linked to (an open student_guardians link) who is still at school (ACTIVE, not deleted), in
 * whichever school and tenant that is. Nothing else of any tenant is shown. A child's school
 * comes from the child, never from the session (the token carries one school only).
 */
@Service
@RequiredArgsConstructor
public class FamilyService {

    /** Code sets behind the learner fields shown to guardians. */
    private static final List<String> CODE_SETS = List.of(
            "GENDER", "NATIONALITY", "RELIGION", "BLOOD_GROUP", "GENOTYPE", "ALLERGY", "MEDICAL_CONDITION",
            "IMMUNIZATION", "RELATIONSHIP", "TRANSPORT_MODE", "MEAL_PLAN", "NAP_SCHEDULE", "ATTENDANCE_SCHEDULE",
            "RESIDENCY_STATUS", "ADMISSION_TYPE", "SSS_DEPARTMENT");

    private final TenantContext tenantContext;
    private final UserRepository userRepository;
    private final StudentRepository studentRepository;
    private final StudentGuardianRepository linkRepository;
    private final LearnerPlacementRepository placementRepository;
    private final ClassArmRepository classArmRepository;
    private final SchoolRepository schoolRepository;
    private final StaffRepository staffRepository;
    private final StateRepository stateRepository;
    private final LocalGovernmentRepository lgaRepository;
    private final StudentMarkRepository markRepository;
    private final SchoolDays schoolDays;
    private final CodeSetLookupService codeSets;
    private final StorageService storageService;
    private final GuardianAccountService guardianAccounts;
    private final com.school.attendance.student.service.LeavingNoticeService leavingNotices;
    private final com.school.attendance.result.repository.ReportCardDeliveryRepository reportCardDeliveries;
    private final com.school.attendance.academiccalendar.repository.AcademicTermRepository termRepository;
    private final com.school.attendance.academiccalendar.repository.AcademicSessionRepository sessionRepository;
    private final com.school.attendance.academiccalendar.service.CalendarScope calendarScope;
    private final com.school.attendance.academiccalendar.repository.CalendarHolidayRepository holidayRepository;
    private final com.school.attendance.timetable.repository.TimetableRunRepository timetableRuns;
    private final com.school.attendance.timetable.repository.TimetableLessonRepository timetableLessons;
    private final com.school.attendance.timetable.repository.TimetablePeriodRepository timetablePeriods;
    private final com.school.attendance.family.repository.GuardianSettingsRepository settings;
    private final com.school.attendance.subject.repository.SubjectRepository subjectRepository;

    /** The signed-in guardian's children, oldest first. The parent pages call this first, so it also records the first sign-in. */
    @Transactional
    public List<ChildSummary> children() {
        User me = currentGuardian();
        guardianAccounts.recordSignIn(me);
        List<Student> kids = myChildren(me);
        if (kids.isEmpty()) return List.of();

        Map<UUID, School> schools = byId(schoolRepository.findAllById(ids(kids, Student::getSchoolId)), School::getId);
        Map<UUID, ClassArm> arms = byId(classArmRepository.findAllById(ids(kids, Student::getClassArmId)), ClassArm::getId);
        Map<UUID, StudentGuardian> myLinks = myLinks(me, kids);
        Map<UUID, Labels> labels = new HashMap<>();

        return kids.stream()
                .map(s -> summary(s, schools.get(s.getSchoolId()), arms.get(s.getClassArmId()), myLinks.get(s.getId()),
                        labels.computeIfAbsent(s.getSchoolId(), id -> labels(s)), kids))
                .toList();
    }

    /** One child's profile. A child the guardian is not linked to is "not found", never "forbidden". */
    @Transactional(readOnly = true)
    public ChildProfile profile(UUID studentId) {
        User me = currentGuardian();
        List<Student> kids = myChildren(me);
        Student s = kids.stream().filter(k -> k.getId().equals(studentId)).findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Child not found"));

        School school = schoolRepository.findById(s.getSchoolId()).orElse(null);
        ClassArm arm = s.getClassArmId() == null ? null : classArmRepository.findById(s.getClassArmId()).orElse(null);
        List<StudentGuardian> links = linkRepository.findActiveByStudentId(s.getId());
        StudentGuardian mine = links.stream().filter(l -> l.getGuardianUserId().equals(me.getId())).findFirst().orElse(null);
        Labels l = labels(s);

        ChildSummary child = summary(s, school, arm, mine, l, kids);
        About about = new About(
                s.getFullName(), s.getDateOfBirth(), l.of("GENDER", s.getGender()), l.of("NATIONALITY", s.getNationality()),
                stateName(s.getStateOfOriginId()), lgaName(s.getLgaId()), l.of("RELIGION", s.getReligion()),
                s.getResidentialAddress());
        SchoolDetails details = new SchoolDetails(
                school == null ? null : school.getName(), child.section(), child.classArm(), s.getAdmissionNumber(),
                l.of("ADMISSION_TYPE", s.getAdmissionType()), classTeacher(arm), enrolledOn(s),
                l.of("RESIDENCY_STATUS", s.getResidencyStatus()), l.of("TRANSPORT_MODE", s.getTransportMode()),
                l.of("MEAL_PLAN", s.getMealPlan()), l.of("NAP_SCHEDULE", s.getNapSchedule()),
                l.of("ATTENDANCE_SCHEDULE", s.getAttendanceSchedule()), l.of("SSS_DEPARTMENT", s.getSssDepartment()));
        Health health = new Health(
                l.of("BLOOD_GROUP", s.getBloodGroup()), l.of("GENOTYPE", s.getGenotype()),
                l.all("ALLERGY", s.getAllergies()), l.all("MEDICAL_CONDITION", s.getMedicalConditions()),
                l.all("IMMUNIZATION", s.getImmunizations()), s.getMedicalNotes());

        return new ChildProfile(child, about, details, health, family(s, links, me, l), term(s));
    }

    // ---- My account -------------------------------------------------------------------------

    /** The signed-in guardian's own contact details, shared by all their schools. */
    @Transactional(readOnly = true)
    public MyAccount me() {
        return account(currentGuardian());
    }

    /**
     * The guardian updates their own name, phone and email. A new email becomes their login:
     * it is marked unverified and a verification email goes to the new address.
     */
    @Transactional
    public MyAccount updateMe(UpdateMyAccount r) {
        User me = currentGuardian();
        StudentGuardian anyLink = linkRepository.findActiveLinksForGuardian(me.getId()).stream().findFirst()
                .orElseThrow(() -> new AccessDeniedException("Your account has no children linked to it at the moment. Ask the school."));
        guardianAccounts.recordSignIn(me);
        guardianAccounts.updateContact(me, anyLink.getTenantId(), anyLink.getSchoolId(),
                r.firstName(), r.lastName(), r.email(), r.phone());
        return account(me);
    }

    private MyAccount account(User u) {
        LocalDate since = linkRepository.findActiveLinksForGuardian(u.getId()).stream()
                .map(StudentGuardian::getLinkedAt).filter(java.util.Objects::nonNull)
                .min(java.util.Comparator.naturalOrder()).map(java.time.LocalDateTime::toLocalDate).orElse(null);
        return new MyAccount(u.getFirstName(), u.getLastName(), u.getFullName(), u.getEmail(), u.getPhone(),
                Boolean.TRUE.equals(u.getEmailVerified()), since);
    }

    /** Which emails they want, from every school. Until they choose, all of them. */
    @Transactional(readOnly = true)
    public EmailChoices emailChoices() {
        return settings.findById(myUserId())
                .map(s -> new EmailChoices(s.isAbsenceEmails(), s.isResultEmails(), s.isAnnouncementEmails(), s.wantsRequestEmails()))
                .orElse(new EmailChoices(true, true, true, true));
    }

    @Transactional
    public EmailChoices saveEmailChoices(EmailChoices c) {
        settings.save(com.school.attendance.family.entity.GuardianSettings.builder().userId(myUserId())
                .absenceEmails(c.absence()).resultEmails(c.results()).announcementEmails(c.announcements()).requestEmails(c.requests())
                .updatedAt(java.time.Instant.now()).build());
        return c;
    }

    // ---- Who is asking ----------------------------------------------------------------------

    private User currentGuardian() {
        String keycloakId = tenantContext.getCurrentUserId()
                .orElseThrow(() -> new AccessDeniedException("Sign in to see your children."));
        return userRepository.findByKeycloakId(keycloakId)
                .filter(u -> u.getDeletedAt() == null)
                .orElseThrow(() -> new AccessDeniedException("Your account is not set up for the parent pages yet. Ask the school."));
    }

    /**
     * Linked and still at school, in any tenant. The link must belong to the child's own school
     * and tenant (it always does; this guards against bad data). Oldest first, so siblings keep
     * a stable order.
     */
    private List<Student> myChildren(User me) {
        List<StudentGuardian> links = linkRepository.findActiveLinksForGuardian(me.getId());
        if (links.isEmpty()) return List.of();
        Map<UUID, StudentGuardian> byStudent = new HashMap<>();
        links.forEach(l -> byStudent.putIfAbsent(l.getStudentId(), l));
        return studentRepository.findAllById(byStudent.keySet()).stream()
                .filter(s -> s.getDeletedAt() == null && Student.STATUS_ACTIVE.equals(s.getStatus()))
                .filter(s -> {
                    StudentGuardian l = byStudent.get(s.getId());
                    return s.getTenantId().equals(l.getTenantId()) && s.getSchoolId().equals(l.getSchoolId());
                })
                .sorted(Comparator.comparing(Student::getDateOfBirth).thenComparing(Student::getFirstName))
                .toList();
    }

    /** The signed-in guardian's child, for the other parent pages. Anyone else's child is "not found". */
    @Transactional(readOnly = true)
    public Student myChild(UUID studentId) {
        return myChildren(currentGuardian()).stream().filter(k -> k.getId().equals(studentId)).findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Child not found"));
    }

    /** The signed-in guardian's children, for the other parent pages. */
    @Transactional(readOnly = true)
    public List<Student> myChildren() {
        return myChildren(currentGuardian());
    }

    /** The signed-in guardian's users.id */
    @Transactional(readOnly = true)
    public UUID myUserId() {
        return currentGuardian().getId();
    }

    private Map<UUID, StudentGuardian> myLinks(User me, List<Student> kids) {
        Map<UUID, StudentGuardian> out = new HashMap<>();
        linkRepository.findActiveByStudentIds(ids(kids, Student::getId)).stream()
                .filter(l -> l.getGuardianUserId().equals(me.getId()))
                .forEach(l -> out.putIfAbsent(l.getStudentId(), l));
        return out;
    }

    // ---- Building blocks --------------------------------------------------------------------

    private ChildSummary summary(Student s, School school, ClassArm arm, StudentGuardian mine, Labels l, List<Student> kids) {
        return new ChildSummary(
                s.getId(), s.getFirstName(), s.getLastName(), s.getFullName(), l.of("GENDER", s.getGender()),
                s.getDateOfBirth(), storageService.presignedUrl(s.getPhotoKey()), s.getAdmissionNumber(),
                s.getSchoolId(), school == null ? null : school.getName(),
                s.getSchoolSection() == null ? null : s.getSchoolSection().getDisplayName(),
                s.getClassArmId(), arm == null ? null : arm.getFullName(),
                mine == null ? null : l.of("RELATIONSHIP", mine.getRelationship()),
                mine != null && Boolean.TRUE.equals(mine.getIsPrimary()),
                leavingNotices.openFor(s.getId()).map(com.school.attendance.student.entity.LeavingNotice::getReportedAt).orElse(null),
                kids.stream().filter(k -> !k.getId().equals(s.getId()) && !k.getSchoolId().equals(s.getSchoolId())
                        && k.getFirstName().trim().equalsIgnoreCase(s.getFirstName().trim())
                        && k.getLastName().trim().equalsIgnoreCase(s.getLastName().trim())
                        && Objects.equals(k.getDateOfBirth(), s.getDateOfBirth())).map(Student::getId).toList());
    }

    // ---- Moving school ----------------------------------------------------------------------

    /**
     * The transfer pack: this school's record of the child, for the parent to hand to a new
     * school. Built only for the parent, from their own child's record; no school sees another's.
     */
    @Transactional(readOnly = true)
    public TransferPack transferPack(UUID studentId) {
        ChildProfile p = profile(studentId);
        List<ReportCardSent> sent = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        for (var d : reportCardDeliveries.findByStudentIdOrderBySentAtDesc(studentId)) {
            if (!"SENT".equalsIgnoreCase(d.getStatus()) || !seen.add(d.getTermId() + ":" + d.getClassArmId())) continue;
            var term = termRepository.findById(d.getTermId()).orElse(null);
            String session = term == null ? null : sessionRepository.findById(term.getSessionId()).map(x -> x.getName()).orElse(null);
            String arm = classArmRepository.findById(d.getClassArmId()).map(ClassArm::getFullName).orElse(null);
            sent.add(new ReportCardSent(term == null ? null : term.getName(), session, arm, d.getSentAt(), d.getEmail()));
        }
        return new TransferPack(p.child(), p.about(), p.school(), p.health(), p.term(), sent, java.time.LocalDateTime.now());
    }

    /** "My child has left this school": the school gets a notice to archive the learner. It never learns where they went. */
    @Transactional
    public ChildSummary reportLeaving(UUID studentId, LeavingRequest r) {
        User me = currentGuardian();
        Student s = myChildren(me).stream().filter(k -> k.getId().equals(studentId)).findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Child not found"));
        leavingNotices.report(s, me, r == null ? null : r.note());
        return children().stream().filter(c -> c.id().equals(studentId)).findFirst().orElseThrow();
    }

    private ClassTeacher classTeacher(ClassArm arm) {
        if (arm == null || arm.getLeadCaregiverId() == null) return null;
        return staffRepository.findById(arm.getLeadCaregiverId())
                .filter(t -> t.getDeletedAt() == null)
                .map(FamilyService::teacher)
                .orElse(null);
    }

    private static ClassTeacher teacher(Staff t) {
        String name = (Objects.toString(t.getFirstName(), "") + " " + Objects.toString(t.getLastName(), "")).trim();
        return new ClassTeacher(name.isEmpty() ? null : name, t.getPhone(), t.getEmail());
    }

    /** First class placement at this school; the record's creation date for learners from before placements. */
    private LocalDate enrolledOn(Student s) {
        return placementRepository.findByStudentIdOrderByStartDateAsc(s.getId()).stream()
                .filter(p -> s.getSchoolId().equals(p.getSchoolId()))
                .map(LearnerPlacement::getStartDate)
                .filter(Objects::nonNull)
                .findFirst()
                .orElse(s.getCreatedAt() == null ? null : s.getCreatedAt().toLocalDate());
    }

    private Family family(Student s, List<StudentGuardian> links, User me, Labels l) {
        Map<UUID, User> users = byId(userRepository.findAllById(ids(links, StudentGuardian::getGuardianUserId)), User::getId);
        List<Guardian> guardians = links.stream()
                .map(link -> {
                    User u = users.get(link.getGuardianUserId());
                    return new Guardian(u == null ? null : u.getFullName(), l.of("RELATIONSHIP", link.getRelationship()),
                            u == null ? null : u.getPhone(), u == null ? null : u.getEmail(),
                            Boolean.TRUE.equals(link.getIsPrimary()), link.getGuardianUserId().equals(me.getId()));
                })
                .toList();
        EmergencyContact emergency = s.getEmergencyContactPhone() == null ? null
                : new EmergencyContact(s.getEmergencyContactPhone(), l.of("RELATIONSHIP", s.getEmergencyContactRelationship()));
        return new Family(guardians, emergency);
    }

    /**
     * The child's class week and the school's calendar dates. The week is the term in progress,
     * else the next one that has a published timetable (else the next one); lessons show only once
     * the school has published that term's timetable.
     */
    @Transactional(readOnly = true)
    public ChildTimetable timetable(UUID studentId) {
        User me = currentGuardian();
        Student s = myChildren(me).stream().filter(k -> k.getId().equals(studentId)).findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Child not found"));
        LocalDate today = SchoolDays.today();
        ClassArm arm = s.getClassArmId() == null ? null : classArmRepository.findById(s.getClassArmId()).orElse(null);
        List<com.school.attendance.academiccalendar.entity.AcademicSession> sessions = calendarScope.sessionsFor(s.getTenantId(), s.getSchoolId());
        Map<UUID, String> sessionNames = new HashMap<>();
        sessions.forEach(x -> sessionNames.put(x.getId(), x.getName()));
        List<com.school.attendance.academiccalendar.entity.AcademicTerm> terms = sessionNames.isEmpty() ? List.of()
                : termRepository.findBySessionIdInOrderBySequenceAsc(sessionNames.keySet()).stream()
                        .filter(t -> t.getStartDate() != null && t.getEndDate() != null)
                        .sorted(Comparator.comparing(com.school.attendance.academiccalendar.entity.AcademicTerm::getStartDate)).toList();

        // The term to show: in progress, else the first coming one with a published timetable, else the first coming, else the last
        List<com.school.attendance.academiccalendar.entity.AcademicTerm> ahead = terms.stream().filter(t -> !t.getEndDate().isBefore(today)).toList();
        Optional<com.school.attendance.academiccalendar.entity.AcademicTerm> term = ahead.stream()
                .filter(t -> !t.getStartDate().isAfter(today)).findFirst()
                .or(() -> ahead.stream().filter(t -> published(s.getSchoolId(), t.getId())).findFirst())
                .or(() -> ahead.stream().findFirst())
                .or(() -> terms.isEmpty() ? Optional.empty() : Optional.of(terms.get(terms.size() - 1)));

        List<Integer> days = schoolDaysOfWeek(s.getSchoolId());
        List<TimetablePeriod> rows = arm == null ? List.of()
                : timetablePeriods.findBySchoolIdAndSchoolSectionOrderBySequenceAsc(s.getSchoolId(), arm.getSchoolSection());
        List<TimetablePeriodRef> periods = periodRefs(TimetablePeriod.own(rows, null));
        List<OwnDay> ownDays = days.stream().filter(d -> !TimetablePeriod.own(rows, d).isEmpty())
                .map(d -> new OwnDay(d, periodRefs(TimetablePeriod.own(rows, d)))).toList();
        boolean published = term.isPresent() && published(s.getSchoolId(), term.get().getId());
        List<ChildLesson> lessons = List.of();
        if (published && arm != null) {
            List<com.school.attendance.timetable.entity.TimetableLesson> list = timetableLessons.findBySchoolIdAndTermId(s.getSchoolId(), term.get().getId())
                    .stream().filter(l -> l.getClassArmId().equals(arm.getId())).toList();
            Map<UUID, com.school.attendance.subject.entity.Subject> subjects = byId(subjectRepository.findAllById(ids(list, com.school.attendance.timetable.entity.TimetableLesson::getSubjectId)),
                    com.school.attendance.subject.entity.Subject::getId);
            Map<UUID, Staff> teachers = byId(staffRepository.findAllById(ids(list, com.school.attendance.timetable.entity.TimetableLesson::getStaffId)), Staff::getId);
            lessons = list.stream().map(l -> {
                var sub = subjects.get(l.getSubjectId());
                Staff t = l.getStaffId() == null ? null : teachers.get(l.getStaffId());
                return new ChildLesson(l.getDayOfWeek(), l.getPeriodId(), sub == null ? "Lesson" : sub.getName(), sub == null ? null : sub.getCode(),
                        t == null ? null : ((t.getFirstName() == null ? "" : t.getFirstName()) + " " + (t.getLastName() == null ? "" : t.getLastName())).trim());
            }).toList();
        }
        return new ChildTimetable(s.getId(), arm == null ? null : arm.getFullName(), arm == null ? null : arm.getSchoolSection().getDisplayName(),
                term.map(com.school.attendance.academiccalendar.entity.AcademicTerm::getName).orElse(null),
                term.map(t -> sessionNames.get(t.getSessionId())).orElse(null),
                term.map(com.school.attendance.academiccalendar.entity.AcademicTerm::getStartDate).orElse(null),
                term.map(com.school.attendance.academiccalendar.entity.AcademicTerm::getEndDate).orElse(null),
                published, days, periods, ownDays, lessons, events(sessions, terms, today));
    }

    private static List<TimetablePeriodRef> periodRefs(List<TimetablePeriod> rows) {
        return rows.stream().map(p -> new TimetablePeriodRef(p.getId(), p.getLabel(), p.getStartTime(), p.getEndTime(), p.getKind())).toList();
    }

    private boolean published(UUID schoolId, UUID termId) {
        return timetableRuns.findBySchoolIdAndTermId(schoolId, termId).map(r -> r.getPublishedAt() != null).orElse(false);
    }

    private List<Integer> schoolDaysOfWeek(UUID schoolId) {
        String v = schoolRepository.findById(schoolId).map(School::getTimetableDays).orElse(null);
        List<Integer> out = new ArrayList<>();
        if (v != null) for (String p : v.split(",")) {
            try { out.add(Integer.parseInt(p.trim())); } catch (NumberFormatException ignored) { }
        }
        return out.isEmpty() ? List.of(1, 2, 3, 4, 5) : out;
    }

    /** Term dates, mid-term breaks and the calendar's holidays and events, from two months ago on. */
    private List<CalendarEvent> events(List<com.school.attendance.academiccalendar.entity.AcademicSession> sessions,
                                       List<com.school.attendance.academiccalendar.entity.AcademicTerm> terms, LocalDate today) {
        LocalDate from = today.minusMonths(2).withDayOfMonth(1);
        List<CalendarEvent> out = new ArrayList<>();
        for (var t : terms) {
            out.add(new CalendarEvent(t.getStartDate(), null, t.getName() + " begins", "TERM", null));
            out.add(new CalendarEvent(t.getEndDate(), null, t.getName() + " ends", "TERM", null));
            if (t.getMidTermStart() != null && t.getMidTermEnd() != null) {
                out.add(new CalendarEvent(t.getMidTermStart(), t.getMidTermEnd().equals(t.getMidTermStart()) ? null : t.getMidTermEnd(),
                        "Mid-term break", "HOLIDAY", "No school."));
            }
        }
        for (var x : sessions) {
            for (var h : holidayRepository.findBySessionIdOrderByStartDateAsc(x.getId())) {
                String kind = h.getType() == null ? "EVENT" : switch (h.getType()) {
                    case PUBLIC_HOLIDAY, STATE_HOLIDAY, SCHOOL_BREAK -> "HOLIDAY";
                    case EXAM_PERIOD -> "EXAM";
                    case SCHOOL_EVENT -> "EVENT";
                };
                LocalDate end = h.getEndDate() == null || h.getEndDate().equals(h.getStartDate()) ? null : h.getEndDate();
                out.add(new CalendarEvent(h.getStartDate(), end, h.getName(), kind, h.getNotes()));
            }
        }
        return out.stream().filter(e -> !(e.end() == null ? e.date() : e.end()).isBefore(from))
                .sorted(Comparator.comparing(CalendarEvent::date)).toList();
    }

    /**
     * The child's attendance this term (or the last one), day by day, counted the same way as the
     * school's own pages: only from the day they joined their class, and only marked days count.
     */
    @Transactional(readOnly = true)
    public ChildAttendance attendance(UUID studentId) {
        User me = currentGuardian();
        List<Student> kids = myChildren(me);
        Student s = kids.stream().filter(k -> k.getId().equals(studentId)).findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Child not found"));
        LocalDate today = SchoolDays.today();
        SchoolDays.Calendar cal = schoolDays.calendar(s.getTenantId(), s.getSchoolId());
        Optional<SchoolDays.Term> term = cal.currentOrLast(today);
        List<SiblingRate> family = kids.stream()
                .map(k -> new SiblingRate(k.getId(), k.getFirstName(), k.getLastName(), term(k).attendance().rate())).toList();
        TermGlance glance = term(s);
        if (term.isEmpty()) {
            return new ChildAttendance(s.getId(), null, null, null, null, null, null, glance.attendance(), List.of(), List.of(), List.of(), family);
        }
        SchoolDays.Term t = term.get();
        LocalDate upTo = t.end().isBefore(today) ? t.end() : today;
        List<StudentMark> list = markRepository.findByStudentIdAndDateBetweenOrderByDateDesc(s.getId(), t.start(), upTo);
        List<LearnerPlacement> mine = placementRepository.findBySchoolIdAndStudentId(s.getSchoolId(), s.getId());
        LocalDate since = mine.stream().map(LearnerPlacement::getStartDate).filter(Objects::nonNull)
                .min(Comparator.naturalOrder()).map(d -> d.isAfter(t.start()) ? d : t.start()).orElse(t.start());

        List<ClosedDay> closed = new ArrayList<>();
        List<LocalDate> notRecorded = new ArrayList<>();
        Set<LocalDate> marked = list.stream().map(StudentMark::getDate).collect(Collectors.toSet());
        for (LocalDate d = t.start(); !d.isAfter(t.end()); d = d.plusDays(1)) {
            if (d.getDayOfWeek() == java.time.DayOfWeek.SATURDAY || d.getDayOfWeek() == java.time.DayOfWeek.SUNDAY) continue;
            SchoolDays.Day day = cal.day(d);
            if (!day.schoolDay()) {
                closed.add(new ClosedDay(d, day.closedReason()));
                continue;
            }
            LocalDate dd = d;
            boolean inClass = mine.isEmpty()
                    || mine.stream().anyMatch(p -> p.getStartDate() != null && !p.getStartDate().isAfter(dd) && (p.getEndDate() == null || p.getEndDate().isAfter(dd)));
            if (d.isBefore(today) && !marked.contains(d) && inClass) notRecorded.add(d);
        }
        List<DayMark> marks = list.stream()
                .map(m -> new DayMark(m.getDate(), m.getStatus().name(), m.getReason()))
                .sorted(Comparator.comparing(DayMark::date)).toList();
        return new ChildAttendance(s.getId(), t.name(), t.session(), t.start(), t.end(), since, upTo, glance.attendance(),
                marks, closed, notRecorded, family);
    }

    /** This term so far, counted the same way as the school's own attendance pages. */
    private TermGlance term(Student s) {
        LocalDate today = SchoolDays.today();
        Optional<SchoolDays.Term> term = schoolDays.calendar(s.getTenantId(), s.getSchoolId()).currentOrLast(today);
        LocalDate from = term.map(SchoolDays.Term::start).orElse(today.minusDays(90));
        LocalDate to = term.map(t -> t.end().isBefore(today) ? t.end() : today).orElse(today);
        long p = 0, late = 0, a = 0, e = 0;
        for (StudentMark m : markRepository.findByStudentIdAndDateBetweenOrderByDateDesc(s.getId(), from, to)) {
            switch (m.getStatus()) {
                case PRESENT -> p++;
                case LATE -> late++;
                case ABSENT -> a++;
                case EXCUSED -> e++;
            }
        }
        long marked = p + late + a + e;
        Integer rate = marked == 0 ? null : (int) Math.round((p + late) * 100.0 / marked);
        return new TermGlance(term.map(SchoolDays.Term::name).orElse(null), term.map(SchoolDays.Term::session).orElse(null),
                new Attendance(p, late, a, e, marked, rate));
    }

    private String stateName(String id) {
        UUID uuid = uuid(id);
        return uuid == null ? null : stateRepository.findById(uuid).map(State::getName).orElse(null);
    }

    private String lgaName(String id) {
        UUID uuid = uuid(id);
        return uuid == null ? null : lgaRepository.findById(uuid).map(LocalGovernment::getName).orElse(null);
    }

    private Labels labels(Student s) {
        return new Labels(codeSets.labels(s.getTenantId(), s.getSchoolId(), CODE_SETS));
    }

    /** Code → label for one school. An unknown code is shown as stored rather than dropped. */
    private record Labels(Map<String, Map<String, String>> sets) {
        String of(String set, String code) {
            if (code == null || code.isBlank()) return null;
            return sets.getOrDefault(set, Map.of()).getOrDefault(code, code);
        }

        List<String> all(String set, List<String> codes) {
            if (codes == null) return List.of();
            return codes.stream().map(c -> of(set, c)).filter(Objects::nonNull).toList();
        }
    }

    private static UUID uuid(String s) {
        if (s == null || s.isBlank()) return null;
        try {
            return UUID.fromString(s);
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private static <T> Set<UUID> ids(Collection<T> items, Function<T, UUID> id) {
        return items.stream().map(id).filter(Objects::nonNull).collect(Collectors.toSet());
    }

    private static <T> Map<UUID, T> byId(Collection<T> items, Function<T, UUID> id) {
        return items.stream().collect(Collectors.toMap(id, Function.identity(), (a, b) -> a));
    }
}
