package com.school.attendance.timetable.service;

import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.common.exception.ResourceNotFoundException;
import com.school.attendance.school.repository.SchoolRepository;
import com.school.attendance.school.service.SchoolTiers;
import com.school.attendance.security.TenantContext;
import com.school.attendance.teaching.dto.TeachingDtos.ArmPlan;
import com.school.attendance.teaching.dto.TeachingDtos.Slot;
import com.school.attendance.teaching.dto.TeachingDtos.TermRef;
import com.school.attendance.teaching.service.TeachingAssignmentService;
import com.school.attendance.teaching.service.TeachingChangeListener;
import com.school.attendance.timetable.dto.TimetableDtos.*;
import com.school.attendance.timetable.entity.TimetableLesson;
import com.school.attendance.timetable.entity.TimetablePeriod;
import com.school.attendance.timetable.entity.TimetableRun;
import com.school.attendance.timetable.repository.TimetableLessonRepository;
import com.school.attendance.timetable.repository.TimetablePeriodRepository;
import com.school.attendance.timetable.repository.TimetableRunRepository;
import com.school.attendance.user.entity.SchoolSection;
import com.school.attendance.user.entity.Staff;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.TextStyle;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * The school timetable. Each section has its school day (bell schedule: lesson periods and
 * breaks), the same every school day unless a weekday has periods of its own (a short Friday). A term's timetable is generated from teaching assignments
 * (every arm's subjects, their periods a week and teachers), then leaders move or lock lessons
 * and publish it; teachers see their own week once published. Rules that are never broken, here
 * and in {@link TimetableGenerator}: a class has one lesson at a time, a teacher is never in two
 * lessons at once (by clock time, across sections).
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class TimetableService implements TeachingChangeListener {

    static final List<Integer> DEFAULT_DAYS = List.of(1, 2, 3, 4, 5);

    private final TimetablePeriodRepository periods;
    private final TimetableLessonRepository lessons;
    private final TimetableRunRepository runs;
    private final TeachingAssignmentService teaching;
    private final SchoolRepository schools;
    private final SchoolTiers tiers;
    private final TenantContext tenantContext;

    private UUID tenantId() {
        return tenantContext.getCurrentTenantId().orElseThrow(() -> new BusinessException("Your login is not linked to a tenant."));
    }

    private UUID schoolId() {
        return tenantContext.getCurrentSchoolId().orElseThrow(() -> new BusinessException("Your login is not linked to a school."));
    }

    private String user() {
        return tenantContext.getCurrentUserId().orElse(null);
    }

    // ------------------------------------------------------------------ school day

    @Transactional(readOnly = true)
    public SchoolDay schoolDay() {
        return schoolDay(schoolId());
    }

    private SchoolDay schoolDay(UUID school) {
        List<Integer> days = days(school);
        Map<SchoolSection, List<TimetablePeriod>> bySection = periods.findBySchoolIdOrderBySchoolSectionAscSequenceAsc(school).stream()
                .collect(Collectors.groupingBy(TimetablePeriod::getSchoolSection));
        List<SectionDay> out = new ArrayList<>();
        for (SchoolSection s : tiers.offered(school)) {
            List<TimetablePeriod> list = bySection.getOrDefault(s, List.of());
            List<DayPeriods> ownDays = new ArrayList<>();
            int week = 0;
            for (int d : days) {
                week += lessonPeriods(TimetablePeriod.on(list, d)).size();
                List<TimetablePeriod> own = TimetablePeriod.own(list, d);
                if (!own.isEmpty()) ownDays.add(new DayPeriods(d, own.stream().map(TimetableService::period).toList()));
            }
            out.add(new SectionDay(s.name(), s.getDisplayName(), TimetablePeriod.own(list, null).stream().map(TimetableService::period).toList(),
                    ownDays, week));
        }
        return new SchoolDay(days, out);
    }

    /**
     * Replaces a section's usual school day. Periods keep their identity by place (period 3 stays period 3),
     * so the timetable keeps its lessons; lessons in a period that is removed or becomes a break go.
     * Weekdays with periods of their own are not touched.
     */
    @Transactional
    public SchoolDay saveSectionDay(String sectionName, SaveSectionDay req) {
        UUID school = schoolId();
        SchoolSection section = section(sectionName);
        tiers.require(school, section);
        replaceRows(school, section, null, req);
        return schoolDay(school);
    }

    /**
     * Gives one weekday its own periods in a section, e.g. a short Friday. The first time, that day's
     * lessons move over by place (its 3rd lesson stays the 3rd); those past the end of a shorter day go.
     */
    @Transactional
    public SchoolDay saveOwnDay(String sectionName, int day, SaveSectionDay req) {
        UUID school = schoolId();
        SchoolSection section = section(sectionName);
        tiers.require(school, section);
        if (!days(school).contains(day)) throw new BusinessException("That isn't a school day. Add it under School days first.");
        List<TimetablePeriod> before = periods.findBySchoolIdAndSchoolSectionOrderBySequenceAsc(school, section);
        List<TimetablePeriod> usual = TimetablePeriod.own(before, null);
        if (usual.isEmpty()) throw new BusinessException("Set the section's usual school day first.");
        boolean first = TimetablePeriod.own(before, day).isEmpty();
        List<TimetablePeriod> now = replaceRows(school, section, day, req);
        if (first) carryLessons(day, usual, now);
        return schoolDay(school);
    }

    /** The weekday follows the section's usual day again; its lessons move back by place. */
    @Transactional
    public SchoolDay removeOwnDay(String sectionName, int day) {
        UUID school = schoolId();
        SchoolSection section = section(sectionName);
        tiers.require(school, section);
        List<TimetablePeriod> rows = periods.findBySchoolIdAndSchoolSectionOrderBySequenceAsc(school, section);
        List<TimetablePeriod> own = TimetablePeriod.own(rows, day);
        if (!own.isEmpty()) {
            carryLessons(day, own, TimetablePeriod.own(rows, null));
            periods.deleteAll(own);
            log.info("School {} {}: {} follows the usual day again", school, section, dayName(day));
        }
        return schoolDay(school);
    }

    /** Moves one weekday's lessons from one set of periods to another by place; lessons with no period left go. */
    private void carryLessons(int day, List<TimetablePeriod> from, List<TimetablePeriod> to) {
        List<TimetablePeriod> source = lessonPeriods(from), target = lessonPeriods(to);
        Map<UUID, UUID> next = new HashMap<>();
        for (int i = 0; i < Math.min(source.size(), target.size()); i++) next.put(source.get(i).getId(), target.get(i).getId());
        for (TimetableLesson l : lessons.findByPeriodIdIn(from.stream().map(TimetablePeriod::getId).toList())) {
            if (l.getDayOfWeek() != day) continue;
            UUID period = next.get(l.getPeriodId());
            if (period == null) {
                lessons.delete(l);
            } else {
                l.setPeriodId(period);
                lessons.save(l);
            }
        }
    }

    private static List<TimetablePeriod> lessonPeriods(List<TimetablePeriod> rows) {
        return rows.stream().filter(p -> TimetablePeriod.LESSON.equals(p.getKind())).toList();
    }

    /** Checks and saves the rows of a section's usual day (day null) or of one weekday. */
    private List<TimetablePeriod> replaceRows(UUID school, SchoolSection section, Integer day, SaveSectionDay req) {
        List<PeriodInput> in = req == null || req.periods() == null ? List.of() : req.periods();
        if (in.stream().noneMatch(p -> TimetablePeriod.LESSON.equals(kind(p.kind())))) {
            throw new BusinessException("The school day needs at least one lesson period.");
        }
        if (in.size() > 20) throw new BusinessException("At most 20 periods and breaks in a day.");
        LocalTime last = null;
        int n = 0;
        for (PeriodInput p : in) {
            n++;
            if (p.start() == null || p.end() == null) throw new BusinessException("Row " + n + ": give its start and end times.");
            if (!p.end().isAfter(p.start())) throw new BusinessException("Row " + n + ": it must end after it starts.");
            long minutes = Duration.between(p.start(), p.end()).toMinutes();
            if (TimetablePeriod.LESSON.equals(kind(p.kind())) && (minutes < 20 || minutes > 120)) {
                throw new BusinessException("Row " + n + ": a lesson period is 20 to 120 minutes long.");
            }
            if (last != null && p.start().isBefore(last)) throw new BusinessException("Row " + n + ": it starts before the row above ends.");
            last = p.end();
        }
        List<TimetablePeriod> existing = TimetablePeriod.own(periods.findBySchoolIdAndSchoolSectionOrderBySequenceAsc(school, section), day);
        List<TimetablePeriod> saved = new ArrayList<>();
        List<UUID> dropped = new ArrayList<>();
        for (int i = 0; i < in.size(); i++) {
            PeriodInput p = in.get(i);
            TimetablePeriod row = i < existing.size() ? existing.get(i)
                    : TimetablePeriod.builder().tenantId(tenantId()).schoolId(school).schoolSection(section).dayOfWeek(day).build();
            String k = kind(p.kind());
            if (row.getId() != null && TimetablePeriod.LESSON.equals(row.getKind()) && !TimetablePeriod.LESSON.equals(k)) dropped.add(row.getId());
            row.setSequence(i + 1);
            row.setKind(k);
            row.setLabel(label(p.label(), k, in.subList(0, i + 1)));
            row.setStartTime(p.start());
            row.setEndTime(p.end());
            saved.add(periods.save(row));
        }
        for (int i = in.size(); i < existing.size(); i++) {
            dropped.add(existing.get(i).getId());
        }
        if (!dropped.isEmpty()) lessons.deleteAll(lessons.findByPeriodIdIn(dropped));
        for (int i = in.size(); i < existing.size(); i++) periods.delete(existing.get(i));
        log.info("School {} {} school day{}: {} rows", school, section, day == null ? "" : " (" + dayName(day) + ")", in.size());
        return saved;
    }

    /** The school days of the week. Lessons on a day that is no longer a school day go. */
    @Transactional
    public SchoolDay saveDays(SaveDays req) {
        UUID school = schoolId();
        List<Integer> days = req == null || req.days() == null ? List.of() : req.days().stream().distinct().sorted().toList();
        if (days.isEmpty()) throw new BusinessException("Choose at least one school day.");
        if (days.stream().anyMatch(d -> d < 1 || d > 7)) throw new BusinessException("Days are Monday (1) to Sunday (7).");
        var s = schools.findById(school).orElseThrow(() -> new ResourceNotFoundException("School not found"));
        s.setTimetableDays(days.stream().map(String::valueOf).collect(Collectors.joining(",")));
        schools.save(s);
        Set<Integer> keep = new HashSet<>(days);
        lessons.deleteAll(lessons.findBySchoolIdAndDayOfWeekNotIn(school, keep));
        return schoolDay(school);
    }

    // ------------------------------------------------------------------ the timetable

    @Transactional
    public Overview overview(UUID termId) {
        return view(termId);
    }

    /**
     * Builds the term's timetable from the teaching assignments: every lesson that isn't locked is
     * placed again. Lessons that don't fit are reported.
     */
    @Transactional
    public GenerateResult generate(UUID termId, String by) {
        Ctx c = ctx(termId);
        c.requireEditable();
        List<String> noDay = new ArrayList<>();
        for (ArmPlan a : c.arms) {
            if (!a.slots().isEmpty() && c.slotsOf(a).isEmpty()) {
                String label = SchoolSection.valueOf(a.section()).getDisplayName();
                if (!noDay.contains(label)) noDay.add(label);
            }
        }
        if (!noDay.isEmpty()) {
            throw new BusinessException("Set the school day (periods and breaks) for " + String.join(", ", noDay) + " first.");
        }
        lessons.clear(c.school, c.term.id(), false);
        lessons.flush();
        List<TimetableLesson> locked = new ArrayList<>(lessons.findBySchoolIdAndTermId(c.school, c.term.id()));

        Map<UUID, List<TimetableGenerator.Slot>> slotsByArm = new HashMap<>();
        List<TimetableGenerator.Need> needs = new ArrayList<>();
        for (ArmPlan a : c.arms) {
            slotsByArm.put(a.armId(), c.slotsOf(a));
            for (Slot s : a.slots()) needs.add(new TimetableGenerator.Need(a.armId(), s.subjectId(), s.staffId(), s.periodsPerWeek()));
        }
        // Locked lessons stay, unless their class or subject is gone, or the subject now has fewer periods
        Map<String, Integer> periodsOf = new HashMap<>();
        for (ArmPlan a : c.arms) for (Slot s : a.slots()) periodsOf.put(a.armId() + "|" + s.subjectId(), s.periodsPerWeek());
        Map<String, Integer> kept = new HashMap<>();
        List<TimetableLesson> stale = new ArrayList<>();
        List<TimetableGenerator.Placed> fixed = new ArrayList<>();
        locked.sort(Comparator.comparingInt(TimetableLesson::getDayOfWeek));
        for (TimetableLesson l : locked) {
            String key = l.getClassArmId() + "|" + l.getSubjectId();
            Integer max = periodsOf.get(key);
            if (max == null || kept.getOrDefault(key, 0) >= max) {
                stale.add(l);
                continue;
            }
            kept.merge(key, 1, Integer::sum);
            fixed.add(new TimetableGenerator.Placed(l.getClassArmId(), l.getSubjectId(), l.getStaffId(), l.getDayOfWeek(), l.getPeriodId()));
        }
        if (!stale.isEmpty()) {
            lessons.deleteAll(stale);
            lessons.flush();
            log.info("Timetable {}: {} locked lessons removed (class or subject gone, or too many)", c.term.name(), stale.size());
        }

        TimetableGenerator.Result r = new TimetableGenerator(slotsByArm, needs, fixed).generate(c.term.id().getMostSignificantBits());
        List<TimetableLesson> add = r.lessons().stream().map(p -> TimetableLesson.builder()
                .tenantId(c.tenant).schoolId(c.school).termId(c.term.id()).classArmId(p.armId()).dayOfWeek(p.day())
                .periodId(p.periodId()).subjectId(p.subjectId()).staffId(p.staffId()).locked(false).updatedBy(user()).build()).toList();
        lessons.saveAll(add);
        int unplaced = r.unplaced().stream().mapToInt(TimetableGenerator.Unplaced::missing).sum();
        TimetableRun run = runs.findBySchoolIdAndTermId(c.school, c.term.id())
                .orElseGet(() -> TimetableRun.builder().tenantId(c.tenant).schoolId(c.school).termId(c.term.id()).build());
        run.setGeneratedAt(LocalDateTime.now());
        run.setGeneratedBy(by);
        run.setUnplaced(unplaced);
        runs.save(run);
        lessons.flush();
        log.info("Timetable {} generated for school {}: {} lessons, {} not placed", c.term.name(), c.school, add.size(), unplaced);
        return new GenerateResult(add.size() + fixed.size(), unplaced, view(c.term.id()));
    }

    /**
     * Moves a lesson to another period of its class's week. If the class has a lesson there, the two
     * swap. Refused when either teacher would be in two places at once.
     */
    @Transactional
    public Overview move(UUID lessonId, MoveRequest req) {
        TimetableLesson l = lesson(lessonId);
        Ctx c = ctx(l.getTermId());
        c.requireEditable();
        ArmPlan arm = c.arm(l.getClassArmId());
        if (req == null || req.periodId() == null) throw new BusinessException("Choose the day and period.");
        TimetablePeriod target = c.periodsById.get(req.periodId());
        if (target == null || !TimetablePeriod.LESSON.equals(target.getKind()) || !target.getSchoolSection().name().equals(arm.section())) {
            throw new BusinessException("That isn't a lesson period of " + arm.name() + "'s school day.");
        }
        if (!c.days.contains(req.day())) throw new BusinessException("That isn't a school day.");
        if (c.periodsOn(arm, req.day()).stream().noneMatch(p -> p.getId().equals(target.getId()))) {
            throw new BusinessException(dayName(req.day()) + " has different periods. Choose one of that day's.");
        }
        if (l.getDayOfWeek() == req.day() && l.getPeriodId().equals(req.periodId())) return view(c.term.id());

        TimetableLesson other = c.lessons.stream().filter(x -> x.getClassArmId().equals(l.getClassArmId())
                && x.getDayOfWeek() == req.day() && x.getPeriodId().equals(req.periodId())).findFirst().orElse(null);
        Set<UUID> moving = new HashSet<>(List.of(l.getId()));
        if (other != null) moving.add(other.getId());
        requireFree(c, l.getStaffId(), req.day(), target, moving, subjectName(c, l));
        if (other != null) requireFree(c, other.getStaffId(), l.getDayOfWeek(), c.periodsById.get(l.getPeriodId()), moving, subjectName(c, other));

        int fromDay = l.getDayOfWeek();
        UUID fromPeriod = l.getPeriodId();
        if (other != null) {
            // Free the slot first (unique per class and period), then swap
            lessons.delete(other);
            lessons.flush();
        }
        l.setDayOfWeek(req.day());
        l.setPeriodId(req.periodId());
        l.setUpdatedBy(user());
        lessons.saveAndFlush(l);
        if (other != null) {
            lessons.saveAndFlush(TimetableLesson.builder().tenantId(other.getTenantId()).schoolId(other.getSchoolId())
                    .termId(other.getTermId()).classArmId(other.getClassArmId()).dayOfWeek(fromDay).periodId(fromPeriod)
                    .subjectId(other.getSubjectId()).staffId(other.getStaffId()).locked(other.getLocked()).updatedBy(user()).build());
        }
        return view(c.term.id());
    }

    @Transactional
    public Overview lock(UUID lessonId, boolean locked) {
        TimetableLesson l = lesson(lessonId);
        Ctx c = ctx(l.getTermId());
        c.requireEditable();
        l.setLocked(locked);
        l.setUpdatedBy(user());
        lessons.save(l);
        return view(c.term.id());
    }

    /** Removes the term's lessons (all of them, locked ones too) and unpublishes it. */
    @Transactional
    public Overview clear(UUID termId) {
        Ctx c = ctx(termId);
        c.requireEditable();
        lessons.clear(c.school, c.term.id(), true);
        runs.findBySchoolIdAndTermId(c.school, c.term.id()).ifPresent(runs::delete);
        lessons.flush();
        return view(c.term.id());
    }

    @Transactional
    public Overview publish(UUID termId, boolean publish, String by) {
        Ctx c = ctx(termId);
        if (publish && c.lessons.isEmpty()) throw new BusinessException("Generate the timetable before publishing it.");
        TimetableRun run = runs.findBySchoolIdAndTermId(c.school, c.term.id())
                .orElseGet(() -> TimetableRun.builder().tenantId(c.tenant).schoolId(c.school).termId(c.term.id()).build());
        run.setPublishedAt(publish ? LocalDateTime.now() : null);
        run.setPublishedBy(publish ? by : null);
        runs.save(run);
        return view(c.term.id());
    }

    /** The signed-in teacher's week, once the school has published the term's timetable. */
    @Transactional
    public MyTimetable mine(UUID userId, UUID termId) {
        Optional<Staff> me = teaching.staffOf(userId);
        Ctx c = ctx(termId);
        SchoolDay day = schoolDay(c.school);
        if (me.isEmpty()) return new MyTimetable(false, false, c.term, day, List.of());
        boolean published = runs.findBySchoolIdAndTermId(c.school, c.term.id()).map(r -> r.getPublishedAt() != null).orElse(false);
        if (!published) return new MyTimetable(true, false, c.term, day, List.of());
        UUID staffId = me.get().getId();
        List<MyLesson> out = new ArrayList<>();
        for (TimetableLesson l : c.lessons) {
            if (!staffId.equals(l.getStaffId())) continue;
            TimetablePeriod p = c.periodsById.get(l.getPeriodId());
            ArmPlan a = c.armsById.get(l.getClassArmId());
            if (p == null || a == null) continue;
            Slot s = a.slots().stream().filter(x -> x.subjectId().equals(l.getSubjectId())).findFirst().orElse(null);
            out.add(new MyLesson(l.getDayOfWeek(), p.getId(), p.getSchoolSection().name(), p.getStartTime(), p.getEndTime(), p.getLabel(),
                    a.armId(), a.name(), s == null ? "Subject" : s.name(), s == null ? null : s.code()));
        }
        out.sort(Comparator.comparingInt(MyLesson::day).thenComparing(MyLesson::start));
        return new MyTimetable(true, true, c.term, day, out);
    }

    /** Teaching assignments changed a subject's teacher: its lessons follow (a clash then shows as a problem). */
    @Override
    @Transactional
    public void teacherChanged(UUID schoolId, UUID termId, UUID armId, UUID subjectId, UUID staffId) {
        for (TimetableLesson l : lessons.findByTermIdAndClassArmIdAndSubjectId(termId, armId, subjectId)) {
            if (!Objects.equals(l.getStaffId(), staffId)) {
                l.setStaffId(staffId);
                lessons.save(l);
            }
        }
    }

    // ------------------------------------------------------------------ view

    private Overview view(UUID termId) {
        Ctx c = ctx(termId);
        Optional<TimetableRun> run = runs.findBySchoolIdAndTermId(c.school, c.term.id());
        SchoolDay day = schoolDay(c.school);

        Map<UUID, String> staffNames = new HashMap<>();
        Map<UUID, Integer> assigned = new HashMap<>();
        for (ArmPlan a : c.arms) {
            for (Slot s : a.slots()) {
                if (s.staffId() == null) continue;
                staffNames.put(s.staffId(), s.staffName());
                assigned.merge(s.staffId(), s.periodsPerWeek(), Integer::sum);
            }
        }
        List<Lesson> out = new ArrayList<>();
        Map<String, Integer> placed = new HashMap<>();
        Map<UUID, Integer> teacherLessons = new HashMap<>();
        for (TimetableLesson l : c.lessons) {
            ArmPlan a = c.armsById.get(l.getClassArmId());
            Slot s = a == null ? null : a.slots().stream().filter(x -> x.subjectId().equals(l.getSubjectId())).findFirst().orElse(null);
            out.add(new Lesson(l.getId(), l.getClassArmId(), l.getDayOfWeek(), l.getPeriodId(), l.getSubjectId(),
                    s == null ? "(no longer taken)" : s.name(), s == null ? null : s.code(), l.getStaffId(),
                    l.getStaffId() == null ? null : staffNames.getOrDefault(l.getStaffId(), "Teacher"), Boolean.TRUE.equals(l.getLocked())));
            placed.merge(l.getClassArmId() + "|" + l.getSubjectId(), 1, Integer::sum);
            if (l.getStaffId() != null) teacherLessons.merge(l.getStaffId(), 1, Integer::sum);
        }

        List<Problem> problems = new ArrayList<>();
        List<Arm> arms = new ArrayList<>();
        boolean any = !c.lessons.isEmpty();
        for (ArmPlan a : c.arms) {
            int needed = a.slots().stream().mapToInt(Slot::periodsPerWeek).sum();
            int slots = c.slotsOf(a).size();
            int got = (int) c.lessons.stream().filter(l -> l.getClassArmId().equals(a.armId())).count();
            arms.add(new Arm(a.armId(), a.name(), a.section(), a.sectionLabel(), needed, slots, got));
            if (slots > 0 && needed > slots) {
                problems.add(new Problem("WEEK_FULL", a.name() + "'s subjects need " + needed + " periods a week; its week has " + slots
                        + ". Lower some subjects' periods, or add lesson periods to the " + a.sectionLabel() + " school day.", a.armId(), null, null));
            }
            for (Slot s : a.slots()) {
                if (s.staffId() == null) {
                    problems.add(new Problem("NO_TEACHER", a.name() + " " + s.name() + " has no teacher yet (Teaching Assignments).", a.armId(), s.subjectId(), null));
                }
                if (!any) continue;
                int n = placed.getOrDefault(a.armId() + "|" + s.subjectId(), 0);
                if (n < s.periodsPerWeek()) {
                    problems.add(new Problem("UNPLACED", a.name() + " " + s.name() + ": " + n + " of " + s.periodsPerWeek() + " periods placed.",
                            a.armId(), s.subjectId(), s.staffId()));
                } else if (n > s.periodsPerWeek()) {
                    problems.add(new Problem("TOO_MANY", a.name() + " " + s.name() + ": " + n + " lessons, but it has " + s.periodsPerWeek() + " periods a week.",
                            a.armId(), s.subjectId(), s.staffId()));
                }
            }
        }
        for (Lesson l : out) {
            if (l.code() == null && "(no longer taken)".equals(l.subject())) {
                ArmPlan a = c.armsById.get(l.armId());
                problems.add(new Problem("NOT_TAKEN", (a == null ? "A class" : a.name()) + " has a lesson for a subject it no longer takes ("
                        + dayName(l.day()) + "). Generate again or move it.", l.armId(), l.subjectId(), null));
            }
        }
        // A teacher in two lessons at once (after a teacher change, or a lesson moved by hand)
        Map<UUID, List<TimetableLesson>> byTeacher = c.lessons.stream().filter(l -> l.getStaffId() != null)
                .collect(Collectors.groupingBy(TimetableLesson::getStaffId));
        for (var e : byTeacher.entrySet()) {
            List<TimetableLesson> list = e.getValue();
            for (int i = 0; i < list.size(); i++) {
                for (int j = i + 1; j < list.size(); j++) {
                    TimetableLesson x = list.get(i), y = list.get(j);
                    if (x.getDayOfWeek() != y.getDayOfWeek()) continue;
                    TimetablePeriod px = c.periodsById.get(x.getPeriodId()), py = c.periodsById.get(y.getPeriodId());
                    if (px == null || py == null || !(px.getStartTime().isBefore(py.getEndTime()) && py.getStartTime().isBefore(px.getEndTime()))) continue;
                    String ax = c.armsById.containsKey(x.getClassArmId()) ? c.armsById.get(x.getClassArmId()).name() : "a class";
                    String ay = c.armsById.containsKey(y.getClassArmId()) ? c.armsById.get(y.getClassArmId()).name() : "a class";
                    problems.add(new Problem("CLASH", staffNames.getOrDefault(e.getKey(), "A teacher") + " is in " + ax + " and " + ay + " at the same time ("
                            + dayName(x.getDayOfWeek()) + " " + px.getStartTime() + "). Move one of the lessons.", x.getClassArmId(), x.getSubjectId(), e.getKey()));
                }
            }
        }

        List<Teacher> teachers = staffNames.entrySet().stream()
                .map(e -> new Teacher(e.getKey(), e.getValue(), teacherLessons.getOrDefault(e.getKey(), 0), assigned.getOrDefault(e.getKey(), 0)))
                .sorted(Comparator.comparing(Teacher::name, String.CASE_INSENSITIVE_ORDER)).toList();
        problems.sort(Comparator.comparingInt(p -> List.of("CLASH", "WEEK_FULL", "UNPLACED", "TOO_MANY", "NOT_TAKEN", "NO_TEACHER").indexOf(p.kind())));
        return new Overview(c.term, c.terms, c.readOnlyReason() == null, c.readOnlyReason(),
                run.map(TimetableRun::getGeneratedAt).orElse(null), run.map(TimetableRun::getGeneratedBy).orElse(null),
                run.map(TimetableRun::getPublishedAt).orElse(null), run.map(TimetableRun::getPublishedBy).orElse(null),
                day, arms, teachers, out, problems);
    }

    // ------------------------------------------------------------------ helpers

    /** Everything about one term's timetable, worked out once. */
    private final class Ctx {
        final UUID tenant = tenantId();
        final UUID school = schoolId();
        final TermRef term;
        final List<TermRef> terms;
        final List<ArmPlan> arms;
        final Map<UUID, ArmPlan> armsById;
        final List<Integer> days;
        final Map<SchoolSection, List<TimetablePeriod>> bySection;
        final Map<UUID, TimetablePeriod> periodsById;
        final List<TimetableLesson> lessons;

        Ctx(UUID termId) {
            var refs = teaching.arms(termId);
            this.terms = teaching.terms();
            this.term = refs.isEmpty() ? (termId == null ? terms.stream().filter(t -> "ACTIVE".equals(t.status())).findFirst().orElse(terms.get(0))
                    : terms.stream().filter(t -> t.id().equals(termId)).findFirst().orElseThrow(() -> new ResourceNotFoundException("Term not found")))
                    : refs.get(0).term();
            this.arms = refs.stream().map(TeachingAssignmentService.ArmRef::arm).toList();
            this.armsById = arms.stream().collect(Collectors.toMap(ArmPlan::armId, Function.identity()));
            this.days = days(school);
            List<TimetablePeriod> all = periods.findBySchoolIdOrderBySchoolSectionAscSequenceAsc(school);
            this.bySection = all.stream().collect(Collectors.groupingBy(TimetablePeriod::getSchoolSection));
            this.periodsById = all.stream().collect(Collectors.toMap(TimetablePeriod::getId, Function.identity()));
            this.lessons = TimetableService.this.lessons.findBySchoolIdAndTermId(school, term.id());
        }

        ArmPlan arm(UUID id) {
            ArmPlan a = armsById.get(id);
            if (a == null) throw new ResourceNotFoundException("Class not found");
            return a;
        }

        /** The arm's rows on a weekday: that day's own, else the usual ones. */
        List<TimetablePeriod> periodsOn(ArmPlan a, int day) {
            return TimetablePeriod.on(bySection.getOrDefault(SchoolSection.valueOf(a.section()), List.of()), day);
        }

        /** The arm's lesson periods for the week. */
        List<TimetableGenerator.Slot> slotsOf(ArmPlan a) {
            List<TimetableGenerator.Slot> out = new ArrayList<>();
            for (int d : days) {
                List<TimetablePeriod> list = lessonPeriods(periodsOn(a, d));
                for (int i = 0; i < list.size(); i++) {
                    TimetablePeriod p = list.get(i);
                    out.add(new TimetableGenerator.Slot(d, p.getId(), p.getStartTime(), p.getEndTime(), i));
                }
            }
            return out;
        }

        String readOnlyReason() {
            return "COMPLETED".equals(term.status()) ? term.name() + " has ended. Its timetable is kept as it was." : null;
        }

        void requireEditable() {
            String why = readOnlyReason();
            if (why != null) throw new BusinessException(why);
        }
    }

    private Ctx ctx(UUID termId) {
        return new Ctx(termId);
    }

    /** Refuses when a teacher has another lesson overlapping that day and period (lessons being moved left out). */
    private void requireFree(Ctx c, UUID staffId, int day, TimetablePeriod at, Set<UUID> moving, String what) {
        if (staffId == null || at == null) return;
        for (TimetableLesson o : c.lessons) {
            if (moving.contains(o.getId()) || !staffId.equals(o.getStaffId()) || o.getDayOfWeek() != day) continue;
            TimetablePeriod p = c.periodsById.get(o.getPeriodId());
            if (p != null && p.getStartTime().isBefore(at.getEndTime()) && at.getStartTime().isBefore(p.getEndTime())) {
                ArmPlan a = c.armsById.get(o.getClassArmId());
                String teacher = c.arms.stream().flatMap(x -> x.slots().stream()).filter(s -> staffId.equals(s.staffId()))
                        .map(Slot::staffName).findFirst().orElse("The teacher");
                throw new BusinessException(teacher + " (" + what + ") is teaching " + (a == null ? "another class" : a.name()) + " then ("
                        + dayName(day) + " " + p.getStartTime() + "–" + p.getEndTime() + "). A teacher can't be in two classes at once.");
            }
        }
    }

    private String subjectName(Ctx c, TimetableLesson l) {
        ArmPlan a = c.armsById.get(l.getClassArmId());
        return a == null ? "lesson" : a.slots().stream().filter(s -> s.subjectId().equals(l.getSubjectId())).map(Slot::name).findFirst().orElse("lesson");
    }

    private TimetableLesson lesson(UUID id) {
        TimetableLesson l = lessons.findById(id).orElseThrow(() -> new ResourceNotFoundException("Lesson not found"));
        if (!l.getSchoolId().equals(schoolId())) throw new ResourceNotFoundException("Lesson not found");
        return l;
    }

    private List<Integer> days(UUID school) {
        String s = schools.findById(school).map(x -> x.getTimetableDays()).orElse(null);
        if (s == null || s.isBlank()) return DEFAULT_DAYS;
        List<Integer> out = new ArrayList<>();
        for (String p : s.split(",")) {
            try {
                out.add(Integer.parseInt(p.trim()));
            } catch (NumberFormatException ignored) { }
        }
        return out.isEmpty() ? DEFAULT_DAYS : out;
    }

    private static Period period(TimetablePeriod p) {
        return new Period(p.getId(), p.getSequence(), p.getLabel(), p.getStartTime(), p.getEndTime(), p.getKind());
    }

    private static String kind(String k) {
        return k != null && k.trim().equalsIgnoreCase(TimetablePeriod.BREAK) ? TimetablePeriod.BREAK : TimetablePeriod.LESSON;
    }

    /** A blank label becomes "Period n" (counting lessons) or "Break". */
    private static String label(String given, String kind, List<PeriodInput> upTo) {
        if (given != null && !given.isBlank()) return given.trim().length() > 40 ? given.trim().substring(0, 40) : given.trim();
        if (TimetablePeriod.BREAK.equals(kind)) return "Break";
        return "Period " + upTo.stream().filter(p -> TimetablePeriod.LESSON.equals(kind(p.kind()))).count();
    }

    private static SchoolSection section(String name) {
        try {
            return SchoolSection.valueOf(name);
        } catch (IllegalArgumentException | NullPointerException e) {
            throw new ResourceNotFoundException("Unknown section: " + name);
        }
    }

    static String dayName(int day) {
        return java.time.DayOfWeek.of(day).getDisplayName(TextStyle.SHORT, Locale.ENGLISH);
    }
}
