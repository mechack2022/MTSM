package com.school.attendance.attendance.service;

import com.school.attendance.attendance.dto.AttendanceDtos.*;
import com.school.attendance.attendance.entity.AttendanceSettings;
import com.school.attendance.attendance.entity.AttendanceStatus;
import com.school.attendance.attendance.entity.StudentMark;
import com.school.attendance.attendance.entity.StudentRegister;
import com.school.attendance.attendance.repository.AttendanceSettingsRepository;
import com.school.attendance.attendance.repository.StudentMarkRepository;
import com.school.attendance.attendance.repository.StudentRegisterRepository;
import com.school.attendance.classmanagement.entity.ClassArm;
import com.school.attendance.classmanagement.repository.ClassArmRepository;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.common.exception.ResourceNotFoundException;
import com.school.attendance.school.repository.SchoolRepository;
import com.school.attendance.student.entity.Student;
import com.school.attendance.student.repository.StudentRepository;
import com.school.attendance.user.entity.Staff;
import com.school.attendance.user.repository.StaffRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Daily student attendance: one register per class arm per school day.
 *
 * <p>Who: the arm's class teacher marks their own arm, from today back to the school's edit
 * window (default 7 days). The School Admin, Head Teacher and Principal see every arm and can
 * take or correct any past school day. Nobody marks a future day or a day the school is closed.</p>
 *
 * <p>Changing a register that was already taken is written to the audit log with what changed.
 * When the school turns it on, the guardian is emailed once when their child is marked absent
 * on today's register.</p>
 */
@Service
@RequiredArgsConstructor
@Transactional(noRollbackFor = BusinessException.class)
public class StudentAttendanceService {

    private static final int TREND_DAYS = 10;
    private static final DateTimeFormatter LONG_DATE = DateTimeFormatter.ofPattern("EEEE d MMMM yyyy");

    private final StudentRegisterRepository registers;
    private final StudentMarkRepository marks;
    private final AttendanceSettingsRepository settingsRepository;
    private final ClassArmRepository arms;
    private final StudentRepository students;
    private final StaffRepository staffRepository;
    private final SchoolRepository schools;
    private final SchoolDays schoolDays;
    private final AttendanceEvents events;
    private final com.school.attendance.student.repository.LearnerPlacementRepository placements;
    private final com.school.attendance.familyrequest.repository.FamilyRequestRepository familyRequests;

    /**
     * The signed-in person. {@code userId} is the login id (Keycloak subject), which staff
     * records hold as their user id. {@code supervisor}: School Admin, Head Teacher or Principal.
     */
    public record Viewer(UUID tenantId, UUID schoolId, UUID userId, String name, String role, boolean supervisor) {}

    // ---- Hub ----------------------------------------------------------------------------

    @Transactional(readOnly = true, noRollbackFor = BusinessException.class)
    public Overview overview(Viewer v, LocalDate requested) {
        SchoolDays.Calendar cal = schoolDays.calendar(v.tenantId(), v.schoolId());
        LocalDate today = SchoolDays.today();
        LocalDate date = requested != null ? requested : today;
        DayInfo day = dayInfo(cal, date, today);

        List<ClassArm> visible = visibleArms(v);
        List<UUID> armIds = visible.stream().map(ClassArm::getId).toList();
        Map<UUID, Long> sizes = sizesOn(v.schoolId(), date);
        Map<UUID, StudentRegister> taken = registers.findBySchoolIdAndDate(v.schoolId(), date).stream()
                .collect(Collectors.toMap(StudentRegister::getClassArmId, Function.identity()));

        Optional<SchoolDays.Term> term = cal.currentOrLast(date);
        LocalDate termFrom = term.map(SchoolDays.Term::start).orElse(date);
        LocalDate termTo = term.map(t -> min(t.end(), min(date, today))).orElse(date);

        Map<UUID, Counts> dayByArm = armIds.isEmpty() ? Map.of() : countsBy(marks.countByArm(v.schoolId(), armIds, date, date));
        Map<UUID, Counts> termByArm = armIds.isEmpty() || termTo.isBefore(termFrom) ? Map.of()
                : countsBy(marks.countByArm(v.schoolId(), armIds, termFrom, termTo));
        Map<UUID, String> teachers = teacherNames(visible);

        List<ArmCard> cards = visible.stream()
                .sorted(Comparator.comparing((ClassArm a) -> a.getClassName().ordinal()).thenComparing(ClassArm::getFullName))
                .map(a -> {
                    StudentRegister r = taken.get(a.getId());
                    Counts c = dayByArm.getOrDefault(a.getId(), Counts.NONE);
                    Counts t = termByArm.getOrDefault(a.getId(), Counts.NONE);
                    return new ArmCard(a.getId(), a.getFullName(), a.getSchoolSection(), teachers.get(a.getId()),
                            sizes.getOrDefault(a.getId(), 0L).intValue(), r != null,
                            r == null ? null : r.getTakenByName(), r == null ? null : r.getTakenAt(), c, t.rate());
                })
                // A class with no learners has no register to take; keep it only if one was taken that day
                .filter(card -> card.students() > 0 || card.taken())
                .toList();

        Counts todayCounts = sum(cards.stream().map(ArmCard::day).toList());
        int studentCount = cards.stream().mapToInt(ArmCard::students).sum();

        // Trend: the last school days up to the date
        List<TrendPoint> trend = new ArrayList<>();
        if (!armIds.isEmpty()) {
            List<LocalDate> days = new ArrayList<>();
            for (LocalDate d = min(date, today); days.size() < TREND_DAYS && !d.isBefore(min(date, today).minusDays(60)); d = d.minusDays(1)) {
                if (cal.day(d).schoolDay()) days.add(0, d);
            }
            if (!days.isEmpty()) {
                Map<LocalDate, Counts> byDay = countsBy(marks.countByDay(v.schoolId(), armIds, days.get(0), days.get(days.size() - 1)));
                for (LocalDate d : days) {
                    Counts c = byDay.getOrDefault(d, Counts.NONE);
                    trend.add(new TrendPoint(d, c.rate(), c.marked()));
                }
            }
        }

        Counts termCounts = sum(termByArm.values());
        List<StudentFlag> mostAbsent = armIds.isEmpty() || termTo.isBefore(termFrom) ? List.of()
                : mostAbsent(v.schoolId(), armIds, termFrom, termTo, visible);

        return new Overview(day, v.supervisor(), studentCount, (int) cards.stream().filter(ArmCard::taken).count(), todayCounts, cards, trend,
                term.map(SchoolDays.Term::name).orElse(null), termCounts, mostAbsent);
    }

    private List<StudentFlag> mostAbsent(UUID schoolId, List<UUID> armIds, LocalDate from, LocalDate to, List<ClassArm> visible) {
        Map<UUID, Counts> byStudent = countsBy(marks.countByStudentInArms(schoolId, armIds, from, to));
        List<Map.Entry<UUID, Counts>> top = byStudent.entrySet().stream()
                .filter(e -> e.getValue().absent() > 0)
                .sorted(Comparator.comparingLong((Map.Entry<UUID, Counts> e) -> -e.getValue().absent())
                        .thenComparing(e -> e.getValue().rate() == null ? 100 : e.getValue().rate()))
                .limit(5).toList();
        if (top.isEmpty()) return List.of();
        Map<UUID, String> armNames = visible.stream().collect(Collectors.toMap(ClassArm::getId, ClassArm::getFullName));
        Map<UUID, Student> found = students.findAllById(top.stream().map(Map.Entry::getKey).toList()).stream()
                .collect(Collectors.toMap(Student::getId, Function.identity()));
        return top.stream().filter(e -> found.containsKey(e.getKey())).map(e -> {
            Student s = found.get(e.getKey());
            return new StudentFlag(s.getId(), s.getFirstName() + " " + s.getLastName(), s.getAdmissionNumber(),
                    armNames.get(s.getClassArmId()), e.getValue().absent(), e.getValue().rate());
        }).toList();
    }

    // ---- Register -----------------------------------------------------------------------

    @Transactional(readOnly = true, noRollbackFor = BusinessException.class)
    public Register register(Viewer v, UUID armId, LocalDate requested) {
        ClassArm arm = arm(v, armId);
        SchoolDays.Calendar cal = schoolDays.calendar(v.tenantId(), v.schoolId());
        LocalDate today = SchoolDays.today();
        LocalDate date = requested != null ? requested : today;
        DayInfo day = dayInfo(cal, date, today);
        AttendanceSettings settings = settings(v);
        String readOnly = readOnlyReason(v, arm, day, today, settings);

        Optional<StudentRegister> reg = registers.findByClassArmIdAndDate(arm.getId(), date);
        Map<UUID, StudentMark> saved = reg.map(r -> marks.findCountedByRegisterId(r.getId()).stream()
                .collect(Collectors.toMap(StudentMark::getStudentId, Function.identity()))).orElse(Map.of());

        // The class as it was on the day, plus anyone marked on that day who has since left the arm
        List<Student> rows = new ArrayList<>(roster(v.schoolId(), arm.getId(), date));
        Set<UUID> listed = rows.stream().map(Student::getId).collect(Collectors.toSet());
        List<UUID> extra = saved.keySet().stream().filter(id -> !listed.contains(id)).toList();
        if (!extra.isEmpty()) rows.addAll(students.findAllById(extra));

        Optional<SchoolDays.Term> term = cal.currentOrLast(date);
        Map<UUID, Counts> termRates = rows.isEmpty() || term.isEmpty() ? Map.of()
                : countsBy(marks.countByStudent(v.schoolId(), rows.stream().map(Student::getId).toList(), term.get().start(), min(min(term.get().end(), date), today)));

        // Both parents may have asked for the same day
        Map<UUID, ApprovedAway> away = rows.isEmpty() ? Map.of()
                : familyRequests.approvedAbsences(v.schoolId(), rows.stream().map(Student::getId).toList(), date).stream()
                        .collect(Collectors.toMap(r -> r.getStudentId(), r -> new ApprovedAway(r.getId(), r.getFromDate(), r.getToDate()), (a, b) -> a));

        List<RegisterRow> out = rows.stream().map(s -> {
            StudentMark m = saved.get(s.getId());
            Counts c = termRates.get(s.getId());
            return new RegisterRow(s.getId(), s.getFirstName(), s.getLastName(), s.getAdmissionNumber(), s.getGender(),
                    m == null ? null : m.getStatus(), m == null ? null : m.getReason(), c == null ? null : c.rate(),
                    m != null && m.getGuardianNotifiedAt() != null, away.get(s.getId()));
        }).toList();

        StudentRegister r = reg.orElse(null);
        return new Register(day, arm.getId(), arm.getFullName(), arm.getSchoolSection(), teacherNames(List.of(arm)).get(arm.getId()),
                readOnly == null, readOnly, r != null, r == null ? null : r.getTakenByName(), r == null ? null : r.getTakenAt(),
                r == null ? null : r.getUpdatedByName(), r == null ? null : r.getUpdatedAt(), settings.notifyOnAbsence(), out);
    }

    public Register save(Viewer v, UUID armId, LocalDate date, SaveRegister request) {
        if (date == null) throw new BusinessException("Pick the date of the register.");
        ClassArm arm = arm(v, armId);
        SchoolDays.Calendar cal = schoolDays.calendar(v.tenantId(), v.schoolId());
        LocalDate today = SchoolDays.today();
        DayInfo day = dayInfo(cal, date, today);
        AttendanceSettings settings = settings(v);
        String readOnly = readOnlyReason(v, arm, day, today, settings);
        if (readOnly != null) throw new BusinessException(readOnly);

        Map<UUID, Student> current = roster(v.schoolId(), arm.getId(), date).stream().collect(Collectors.toMap(Student::getId, Function.identity()));
        Optional<StudentRegister> existing = registers.findByClassArmIdAndDate(arm.getId(), date);
        Map<UUID, StudentMark> saved = existing.map(r -> marks.findCountedByRegisterId(r.getId()).stream()
                .collect(Collectors.toMap(StudentMark::getStudentId, Function.identity()))).orElse(new HashMap<>());

        Map<UUID, Entry> entries = new LinkedHashMap<>();
        for (Entry e : request.entries()) {
            if (!current.containsKey(e.studentId()) && !saved.containsKey(e.studentId())) {
                throw new BusinessException("A learner in the list is not in " + arm.getFullName() + ". Reload the register and try again.");
            }
            if (entries.put(e.studentId(), e) != null) throw new BusinessException("A learner is marked twice. Reload the register and try again.");
            if (e.status() == AttendanceStatus.EXCUSED && (e.reason() == null || e.reason().isBlank())) {
                Student s = current.getOrDefault(e.studentId(), null);
                throw new BusinessException("Give the reason " + (s == null ? "the learner" : s.getFirstName()) + " is excused.");
            }
        }
        List<String> missing = current.values().stream().filter(s -> !entries.containsKey(s.getId()))
                .map(s -> s.getFirstName() + " " + s.getLastName()).toList();
        if (!missing.isEmpty()) {
            throw new BusinessException("Mark every learner. Not marked: " + String.join(", ", missing.subList(0, Math.min(3, missing.size())))
                    + (missing.size() > 3 ? " and " + (missing.size() - 3) + " more" : "") + ".");
        }

        LocalDateTime now = LocalDateTime.now();
        StudentRegister reg = existing.orElseGet(() -> registers.save(StudentRegister.builder()
                .tenantId(v.tenantId()).schoolId(v.schoolId()).classArmId(arm.getId()).date(date)
                .takenBy(v.userId()).takenByName(v.name()).takenAt(now).build()));
        boolean correcting = existing.isPresent();

        List<String> changes = new ArrayList<>();
        List<StudentMark> newlyAbsent = new ArrayList<>();
        for (Entry e : entries.values()) {
            String reason = e.reason() == null || e.reason().isBlank() ? null : e.reason().trim();
            if (e.status() == AttendanceStatus.PRESENT) reason = null;
            StudentMark m = saved.get(e.studentId());
            if (m == null) {
                m = StudentMark.builder().registerId(reg.getId()).tenantId(v.tenantId()).schoolId(v.schoolId()).classArmId(arm.getId())
                        .studentId(e.studentId()).date(date).status(e.status()).reason(reason).build();
                if (correcting) changes.add(name(current, e.studentId()) + ": " + label(e.status()) + " (added)");
            } else if (m.getStatus() != e.status() || !Objects.equals(m.getReason(), reason)) {
                if (m.getStatus() != e.status()) changes.add(name(current, e.studentId()) + ": " + label(m.getStatus()) + " → " + label(e.status()));
                m.setStatus(e.status());
                m.setReason(reason);
            } else {
                continue;
            }
            if (m.getStatus() == AttendanceStatus.ABSENT && m.getGuardianNotifiedAt() == null) newlyAbsent.add(m);
            marks.save(m);
        }
        if (correcting) {
            reg.setUpdatedBy(v.userId());
            reg.setUpdatedByName(v.name());
            reg.setUpdatedAt(now);
            registers.save(reg);
            if (!changes.isEmpty()) {
                events.audit(v.tenantId(), v.schoolId(), reg.getId(), arm.getFullName() + " · " + date, "Attendance register",
                        "Attendance register corrected",
                        arm.getFullName() + ", " + date.format(LONG_DATE) + ": " + String.join("; ", changes) + ".",
                        v.userId(), v.name(), v.role());
            }
        }

        // The guardian is emailed once, for today's register only (not for days filled in later)
        if (settings.notifyOnAbsence() && date.equals(today) && !newlyAbsent.isEmpty()) {
            String school = schools.findById(v.schoolId()).map(s -> s.getName()).orElse("The school");
            for (StudentMark m : newlyAbsent) {
                Student s = current.get(m.getStudentId());
                if (s == null) continue;
                List<Object[]> contacts = marks.guardianContacts(s.getId());
                if (contacts.isEmpty()) continue;
                for (Object[] c : contacts) {
                    events.emailGuardian((String) c[0], s.getFirstName() + " was marked absent today",
                            "Dear " + c[1] + ",\n\n" + s.getFirstName() + " " + s.getLastName() + " (" + arm.getFullName() + ") was marked absent at "
                                    + school.trim() + " today, " + date.format(LONG_DATE) + ".\n\n"
                                    + "If you know the reason, please let the class teacher or the school office know.\n\n"
                                    + school.trim() + "\n");
                }
                m.setGuardianNotifiedAt(now);
                marks.save(m);
            }
        }
        return register(v, armId, date);
    }

    // ---- One student --------------------------------------------------------------------

    @Transactional(readOnly = true, noRollbackFor = BusinessException.class)
    public StudentRecord student(Viewer v, UUID studentId) {
        Student s = students.findById(studentId).filter(x -> v.schoolId().equals(x.getSchoolId()) && x.getDeletedAt() == null)
                .orElseThrow(() -> new ResourceNotFoundException("Learner not found"));
        if (!v.supervisor() && visibleArms(v).stream().noneMatch(a -> a.getId().equals(s.getClassArmId()))) {
            throw new BusinessException("You can see the attendance of learners in your own class only.");
        }
        SchoolDays.Calendar cal = schoolDays.calendar(v.tenantId(), v.schoolId());
        LocalDate today = SchoolDays.today();
        Optional<SchoolDays.Term> term = cal.currentOrLast(today);
        LocalDate from = term.map(SchoolDays.Term::start).orElse(today.minusDays(90));
        LocalDate to = term.map(t -> min(t.end(), today)).orElse(today);
        List<StudentMark> list = marks.findByStudentIdAndDateBetweenOrderByDateDesc(s.getId(), from, to);
        long p = 0, l = 0, a = 0, e = 0;
        for (StudentMark m : list) {
            switch (m.getStatus()) {
                case PRESENT -> p++;
                case LATE -> l++;
                case ABSENT -> a++;
                case EXCUSED -> e++;
            }
        }
        String armName = s.getClassArmId() == null ? null : arms.findById(s.getClassArmId()).map(ClassArm::getFullName).orElse(null);
        int notRecorded = term.isEmpty() ? 0 : notRecorded(v.schoolId(), s, cal, from, to, today, list);
        return new StudentRecord(s.getId(), s.getFirstName() + " " + s.getLastName(), s.getAdmissionNumber(), armName,
                term.map(SchoolDays.Term::name).orElse(null), Counts.of(p, l, a, e),
                list.stream().map(m -> new DayMark(m.getDate(), m.getStatus(), m.getReason())).toList(), notRecorded);
    }

    /** School days while in a class here (up to yesterday; today once marked) with no mark: registers nobody took. */
    private int notRecorded(UUID schoolId, Student s, SchoolDays.Calendar cal, LocalDate from, LocalDate to, LocalDate today, List<StudentMark> list) {
        Set<LocalDate> markedDays = list.stream().map(StudentMark::getDate).collect(Collectors.toSet());
        var mine = placements.findBySchoolIdAndStudentId(schoolId, s.getId());
        int n = 0;
        for (LocalDate d : cal.schoolDays(from, to)) {
            if (!d.isBefore(today) || markedDays.contains(d)) continue;
            boolean inClass = mine.isEmpty()
                    || mine.stream().anyMatch(p -> !p.getStartDate().isAfter(d) && (p.getEndDate() == null || p.getEndDate().isAfter(d)));
            if (inClass) n++;
        }
        return n;
    }

    // ---- Missed registers ---------------------------------------------------------------

    /**
     * School days this term, up to yesterday, on which a class had learners but nobody took its
     * register. Supervisors see every class; a class teacher their own. Nothing is marked for
     * them: a register not taken says nothing about who came.
     */
    @Transactional(readOnly = true, noRollbackFor = BusinessException.class)
    public MissedRegisters missed(Viewer v) {
        SchoolDays.Calendar cal = schoolDays.calendar(v.tenantId(), v.schoolId());
        LocalDate today = SchoolDays.today();
        Optional<SchoolDays.Term> term = cal.currentOrLast(today);
        List<ClassArm> visible = visibleArms(v);
        if (term.isEmpty() || visible.isEmpty()) return new MissedRegisters(term.map(SchoolDays.Term::name).orElse(null), null, null, 0, 0, List.of());
        LocalDate from = term.get().start();
        LocalDate to = min(term.get().end(), today.minusDays(1));
        if (to.isBefore(from)) return new MissedRegisters(term.get().name(), from, to, 0, 0, List.of());

        Map<UUID, ClassArm> armsById = visible.stream().collect(Collectors.toMap(ClassArm::getId, Function.identity()));
        Set<String> taken = registers.findBySchoolIdAndDateBetween(v.schoolId(), from, to).stream()
                .map(r -> r.getClassArmId() + "|" + r.getDate()).collect(Collectors.toSet());
        var spans = placements.overlapping(v.schoolId(), from, to).stream().filter(p -> armsById.containsKey(p.getClassArmId())).toList();
        Map<UUID, Long> legacy = marks.activeWithoutPlacement(v.schoolId()).stream()
                .filter(st -> armsById.containsKey(st.getClassArmId()))
                .collect(Collectors.groupingBy(Student::getClassArmId, Collectors.counting()));
        AttendanceSettings settings = settings(v);
        Map<UUID, String> teachers = teacherNames(visible);

        List<MissedRegister> out = new ArrayList<>();
        List<LocalDate> days = cal.schoolDays(from, to);
        for (int i = days.size() - 1; i >= 0; i--) {
            LocalDate d = days.get(i);
            Map<UUID, Long> size = new HashMap<>(legacy);
            for (var p : spans) {
                if (!p.getStartDate().isAfter(d) && (p.getEndDate() == null || p.getEndDate().isAfter(d))) size.merge(p.getClassArmId(), 1L, Long::sum);
            }
            DayInfo info = dayInfo(cal, d, today);
            for (Map.Entry<UUID, Long> e : size.entrySet()) {
                if (e.getValue() == 0 || taken.contains(e.getKey() + "|" + d)) continue;
                ClassArm a = armsById.get(e.getKey());
                out.add(new MissedRegister(a.getId(), a.getFullName(), a.getSchoolSection(), teachers.get(a.getId()), d,
                        e.getValue().intValue(), readOnlyReason(v, a, info, today, settings) == null));
            }
        }
        out.sort(Comparator.comparing(MissedRegister::date).reversed().thenComparing(MissedRegister::arm));
        int classes = (int) out.stream().map(MissedRegister::armId).distinct().count();
        return new MissedRegisters(term.get().name(), from, to, out.size(), classes, out.stream().limit(300).toList());
    }

    /** The learners in a class on a day: from their placements, plus learners from before placements (always in their class). */
    private List<Student> roster(UUID schoolId, UUID armId, LocalDate date) {
        List<Student> list = new ArrayList<>(placements.learnersOn(schoolId, armId, date));
        Set<UUID> ids = list.stream().map(Student::getId).collect(Collectors.toSet());
        List<Student> current = marks.activeStudentsOfArm(armId).stream().filter(st -> !ids.contains(st.getId())).toList();
        if (!current.isEmpty()) {
            Set<UUID> placed = new HashSet<>(placements.withPlacements(current.stream().map(Student::getId).toList()));
            current.stream().filter(st -> !placed.contains(st.getId())).forEach(list::add);
        }
        list.sort(Comparator.comparing((Student st) -> st.getLastName().toLowerCase()).thenComparing(st -> st.getFirstName().toLowerCase()));
        return list;
    }

    /** How many learners each class had on a day. */
    private Map<UUID, Long> sizesOn(UUID schoolId, LocalDate date) {
        Map<UUID, Long> sizes = new HashMap<>();
        for (var p : placements.overlapping(schoolId, date, date)) sizes.merge(p.getClassArmId(), 1L, Long::sum);
        for (Student st : marks.activeWithoutPlacement(schoolId)) sizes.merge(st.getClassArmId(), 1L, Long::sum);
        return sizes;
    }

    // ---- Date picker ----------------------------------------------------------------------

    /** Every day of the month: open or closed (and why), and whether a register was taken. */
    @Transactional(readOnly = true, noRollbackFor = BusinessException.class)
    public List<CalendarDay> month(Viewer v, YearMonth month) {
        SchoolDays.Calendar cal = schoolDays.calendar(v.tenantId(), v.schoolId());
        Set<UUID> armIds = visibleArms(v).stream().map(ClassArm::getId).collect(Collectors.toSet());
        Set<LocalDate> taken = registers.findBySchoolIdAndDateBetween(v.schoolId(), month.atDay(1), month.atEndOfMonth()).stream()
                .filter(r -> armIds.contains(r.getClassArmId()))
                .map(StudentRegister::getDate)
                .collect(Collectors.toSet());
        List<CalendarDay> days = new ArrayList<>();
        for (LocalDate d = month.atDay(1); !d.isAfter(month.atEndOfMonth()); d = d.plusDays(1)) {
            SchoolDays.Day day = cal.day(d);
            days.add(new CalendarDay(d, day.schoolDay(), day.closedReason(), taken.contains(d)));
        }
        return days;
    }

    // ---- Settings -----------------------------------------------------------------------

    @Transactional(readOnly = true, noRollbackFor = BusinessException.class)
    public Settings getSettings(Viewer v) {
        AttendanceSettings s = settings(v);
        return new Settings(s.notifyOnAbsence(), s.editDays(), s.getUpdatedByName(), s.getUpdatedAt());
    }

    public Settings saveSettings(Viewer v, SaveSettings r) {
        if (!"SCHOOL_ADMIN".equals(v.role())) throw new BusinessException("Only the School Admin can change attendance settings.");
        AttendanceSettings s = settingsRepository.findById(v.schoolId()).orElse(AttendanceSettings.defaults(v.schoolId(), v.tenantId()));
        boolean changed = s.notifyOnAbsence() != r.notifyGuardianOnAbsence() || s.editDays() != r.teacherEditDays();
        s.setNotifyGuardianOnAbsence(r.notifyGuardianOnAbsence());
        s.setTeacherEditDays(r.teacherEditDays());
        s.setUpdatedByName(v.name());
        s.setUpdatedAt(LocalDateTime.now());
        settingsRepository.save(s);
        if (changed) {
            events.audit(v.tenantId(), v.schoolId(), v.schoolId(), "Attendance settings", "Attendance settings", "Attendance settings changed",
                    "Absence emails to guardians " + (r.notifyGuardianOnAbsence() ? "on" : "off") + "; class teachers can take or correct registers up to "
                            + r.teacherEditDays() + " day(s) back.", v.userId(), v.name(), v.role());
        }
        return getSettings(v);
    }

    // ---- Rules --------------------------------------------------------------------------

    /** Null when the viewer can take or correct the register for that day. */
    String readOnlyReason(Viewer v, ClassArm arm, DayInfo day, LocalDate today, AttendanceSettings settings) {
        if (!day.schoolDay()) return day.closedReason();
        if (day.future()) return "This day has not come yet. Registers are taken on the day.";
        if (v.supervisor()) return null;
        if (!isClassTeacher(v, arm)) return "Only the class teacher of " + arm.getFullName() + " or the School Admin can take this register.";
        if (day.date().isBefore(today.minusDays(settings.editDays()))) {
            return "Class teachers can take or correct registers up to " + settings.editDays() + " day(s) back. Ask the School Admin to change this one.";
        }
        return null;
    }

    private ClassArm arm(Viewer v, UUID armId) {
        ClassArm arm = arms.findById(armId).filter(a -> v.schoolId().equals(a.getSchoolId()) && a.getDeletedAt() == null)
                .orElseThrow(() -> new ResourceNotFoundException("Class not found"));
        if (!v.supervisor() && !isClassTeacher(v, arm)) {
            throw new BusinessException("You can see the register of your own class only.");
        }
        return arm;
    }

    private boolean isClassTeacher(Viewer v, ClassArm arm) {
        UUID staffId = staffId(v);
        return staffId != null && staffId.equals(arm.getLeadCaregiverId());
    }

    private UUID staffId(Viewer v) {
        return staffRepository.findByUserIdAndDeletedAtIsNull(v.userId()).filter(s -> v.schoolId().equals(s.getSchoolId())).map(Staff::getId).orElse(null);
    }

    /** Supervisors see every active arm; a class teacher sees the arms they lead. */
    List<ClassArm> visibleArms(Viewer v) {
        if (v.supervisor()) return arms.findBySchoolIdAndIsActiveAndDeletedAtIsNull(v.schoolId(), true);
        UUID staffId = staffId(v);
        if (staffId == null) return List.of();
        return arms.findBySchoolIdAndLeadCaregiver(v.schoolId(), staffId).stream().filter(a -> !Boolean.FALSE.equals(a.getIsActive())).toList();
    }

    private Map<UUID, String> teacherNames(List<ClassArm> list) {
        Map<UUID, UUID> lead = new HashMap<>();
        list.forEach(a -> { if (a.getLeadCaregiverId() != null) lead.put(a.getId(), a.getLeadCaregiverId()); });
        if (lead.isEmpty()) return Map.of();
        Map<UUID, Staff> staff = staffRepository.findAllById(new HashSet<>(lead.values())).stream().collect(Collectors.toMap(Staff::getId, Function.identity()));
        Map<UUID, String> out = new HashMap<>();
        lead.forEach((armId, staffId) -> {
            Staff s = staff.get(staffId);
            if (s != null) out.put(armId, s.getFirstName() + " " + s.getLastName());
        });
        return out;
    }

    private AttendanceSettings settings(Viewer v) {
        return settingsRepository.findById(v.schoolId()).orElse(AttendanceSettings.defaults(v.schoolId(), v.tenantId()));
    }

    public static DayInfo dayInfo(SchoolDays.Calendar cal, LocalDate date, LocalDate today) {
        SchoolDays.Day d = cal.day(date);
        LocalDate prev = null, next = null;
        for (int i = 1; i <= 30 && prev == null; i++) if (cal.day(date.minusDays(i)).schoolDay()) prev = date.minusDays(i);
        for (int i = 1; i <= 30 && next == null; i++) {
            LocalDate x = date.plusDays(i);
            if (x.isAfter(today)) break;
            if (cal.day(x).schoolDay()) next = x;
        }
        return new DayInfo(date, d.schoolDay(), d.closedReason(), d.term() == null ? null : d.term().name(),
                d.term() == null ? null : d.term().session(), date.equals(today), date.isAfter(today), prev, next);
    }

    /** Rows of [key, status, count] into counts per key. */
    @SuppressWarnings("unchecked")
    private static <K> Map<K, Counts> countsBy(List<Object[]> rows) {
        Map<K, long[]> acc = new HashMap<>();
        for (Object[] r : rows) {
            long[] c = acc.computeIfAbsent((K) r[0], k -> new long[4]);
            c[((AttendanceStatus) r[1]).ordinal()] += (Long) r[2];
        }
        Map<K, Counts> out = new HashMap<>();
        acc.forEach((k, c) -> out.put(k, Counts.of(c[0], c[1], c[2], c[3])));
        return out;
    }

    private static Counts sum(Collection<Counts> all) {
        long p = 0, l = 0, a = 0, e = 0;
        for (Counts c : all) {
            p += c.present();
            l += c.late();
            a += c.absent();
            e += c.excused();
        }
        return Counts.of(p, l, a, e);
    }

    private static String name(Map<UUID, Student> current, UUID id) {
        Student s = current.get(id);
        return s == null ? "A former learner" : s.getFirstName() + " " + s.getLastName();
    }

    private static String label(AttendanceStatus s) {
        return switch (s) {
            case PRESENT -> "Present";
            case LATE -> "Late";
            case ABSENT -> "Absent";
            case EXCUSED -> "Excused";
        };
    }

    private static LocalDate min(LocalDate a, LocalDate b) {
        return a.isBefore(b) ? a : b;
    }
}
