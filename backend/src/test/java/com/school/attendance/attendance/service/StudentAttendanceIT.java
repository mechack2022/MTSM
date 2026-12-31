package com.school.attendance.attendance.service;

import com.school.attendance.academiccalendar.entity.*;
import com.school.attendance.academiccalendar.repository.AcademicSessionRepository;
import com.school.attendance.academiccalendar.repository.AcademicTermRepository;
import com.school.attendance.academiccalendar.repository.CalendarHolidayRepository;
import com.school.attendance.attendance.dto.AttendanceDtos.*;
import com.school.attendance.attendance.entity.AttendanceStatus;
import com.school.attendance.attendance.repository.StudentMarkRepository;
import com.school.attendance.attendance.service.StudentAttendanceService.Viewer;
import com.school.attendance.audit.enums.AuditLogCategory;
import com.school.attendance.audit.repository.AuditLogRepository;
import com.school.attendance.classmanagement.entity.ArmName;
import com.school.attendance.classmanagement.entity.ClassArm;
import com.school.attendance.classmanagement.entity.ClassName;
import com.school.attendance.classmanagement.repository.ClassArmRepository;
import com.school.attendance.email.service.EmailService;
import com.school.attendance.school.entity.School;
import com.school.attendance.school.repository.SchoolRepository;
import com.school.attendance.student.entity.Student;
import com.school.attendance.student.entity.StudentGuardian;
import com.school.attendance.student.repository.StudentGuardianRepository;
import com.school.attendance.student.repository.StudentRepository;
import com.school.attendance.user.entity.SchoolSection;
import com.school.attendance.user.entity.Staff;
import com.school.attendance.user.entity.StaffRole;
import com.school.attendance.user.entity.User;
import com.school.attendance.user.repository.StaffRepository;
import com.school.attendance.user.repository.UserRepository;
import org.junit.jupiter.api.Assumptions;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.transaction.TestTransaction;
import org.testcontainers.containers.PostgreSQLContainer;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

/** Daily student registers against a real Postgres: school days, who may mark, corrections, emails and figures. */
@DataJpaTest
@ActiveProfiles("test")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import({com.school.attendance.academiccalendar.service.CalendarScope.class, StudentAttendanceService.class, SchoolDays.class, AttendanceEvents.class,
        com.school.attendance.audit.service.AuditLogService.class, com.school.attendance.audit.mapper.AuditLogMapper.class})
class StudentAttendanceIT {

    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16-alpine");

    static {
        POSTGRES.start();
    }

    @DynamicPropertySource
    static void datasource(DynamicPropertyRegistry r) {
        r.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        r.add("spring.datasource.username", POSTGRES::getUsername);
        r.add("spring.datasource.password", POSTGRES::getPassword);
        r.add("spring.jpa.hibernate.ddl-auto", () -> "create-drop");
        r.add("spring.flyway.enabled", () -> "false");
    }

    @MockBean EmailService emailService;
    @MockBean SchoolRepository schoolRepository;

    @Autowired StudentAttendanceService attendance;
    @Autowired AcademicSessionRepository sessions;
    @Autowired AcademicTermRepository terms;
    @Autowired CalendarHolidayRepository holidays;
    @Autowired ClassArmRepository arms;
    @Autowired StudentRepository students;
    @Autowired StaffRepository staff;
    @Autowired UserRepository users;
    @Autowired StudentGuardianRepository guardians;
    @Autowired StudentMarkRepository marks;
    @Autowired com.school.attendance.attendance.repository.StudentRegisterRepository registers;
    @Autowired com.school.attendance.familyrequest.repository.FamilyRequestRepository familyRequests;
    @Autowired AuditLogRepository auditLogs;
    @Autowired com.school.attendance.student.repository.LearnerPlacementRepository placements;

    final UUID tenantId = UUID.randomUUID();
    final UUID schoolId = UUID.randomUUID();
    final LocalDate today = SchoolDays.today();
    final String parentEmail = "parent." + UUID.randomUUID().toString().substring(0, 8) + "@example.com";
    final LocalDate recent = weekdayOnOrBefore(today.minusDays(1));
    final LocalDate old = weekdayOnOrBefore(today.minusDays(12));
    final LocalDate holiday = weekdayOnOrBefore(today.minusDays(20));
    final LocalDate saturday = today.minusDays((today.getDayOfWeek().getValue() + 1) % 7);

    Viewer admin;
    Viewer teacher;
    Viewer otherTeacher;
    ClassArm gold;
    ClassArm blue;
    Student ada, bayo, chi;

    @BeforeEach
    void school() {
        when(schoolRepository.findById(any())).thenReturn(Optional.of(School.builder().name("Covenant College").tenantId(tenantId).build()));

        AcademicSession session = sessions.save(AcademicSession.builder().tenantId(tenantId).name("2026/2027").label("2026/2027 session")
                .startDate(today.minusDays(60)).endDate(today.plusDays(200)).status(SessionStatus.CURRENT).inheritStatutoryHolidays(false)
                .revision(0L).build());
        AcademicTerm term = terms.save(AcademicTerm.builder().sessionId(session.getId()).tenantId(tenantId).sequence(1).name("First Term")
                .startDate(today.minusDays(40)).endDate(today.plusDays(40)).build());
        holidays.save(CalendarHoliday.builder().sessionId(session.getId()).tenantId(tenantId).name("Public holiday").startDate(holiday)
                .endDate(holiday).type(HolidayType.PUBLIC_HOLIDAY).statutory(true).build());

        Staff classTeacher = staff.save(staff("Grace", "Udo"));
        Staff another = staff.save(staff("Musa", "Bello"));
        gold = arms.save(arm(ArmName.SUNSHINE, "JSS 1 Sunshine", classTeacher.getId()));
        blue = arms.save(arm(ArmName.RAINBOW, "JSS 1 Rainbow", null));
        arms.save(arm(ArmName.EMERALD, "JSS 1 Emerald", null)); // no learners: never shown
        ada = students.save(student("Ada", "Okafor", gold, session.getId(), term.getId()));
        bayo = students.save(student("Bayo", "Adeyemi", gold, session.getId(), term.getId()));
        chi = students.save(student("Chi", "Eze", gold, session.getId(), term.getId()));
        students.save(student("Dele", "Ojo", blue, session.getId(), term.getId()));

        // Tests that commit leave rows behind: each test gets its own guardian contact
        User parent = users.save(User.builder().email(parentEmail).firstName("Ngozi").lastName("Okafor")
                .phone("+23480" + String.format("%08d", (long) (Math.random() * 100_000_000L)))
                .keycloakId(UUID.randomUUID().toString()).tenantId(tenantId).isPlatformAdmin(false).build());
        guardians.save(StudentGuardian.builder().tenantId(tenantId).schoolId(schoolId).studentId(ada.getId()).guardianUserId(parent.getId())
                .relationship("MOTHER").isPrimary(true).linkedAt(LocalDateTime.now()).build());

        admin = new Viewer(tenantId, schoolId, UUID.randomUUID(), "Mrs. Admin", "SCHOOL_ADMIN", true);
        teacher = new Viewer(tenantId, schoolId, classTeacher.getUserId(), "Grace Udo", "CLASS_TEACHER", false);
        otherTeacher = new Viewer(tenantId, schoolId, another.getUserId(), "Musa Bello", "TEACHER", false);
    }

    @Test
    void registersAreOnlyTakenOnSchoolDays() {
        assertThat(attendance.register(admin, gold.getId(), saturday).day().closedReason()).isEqualTo("Weekend: no school.");
        assertThat(attendance.register(admin, gold.getId(), holiday).readOnlyReason()).isEqualTo("Public holiday: no school.");
        assertThat(attendance.register(admin, gold.getId(), today.minusDays(55)).readOnlyReason()).startsWith("Not in a term");
        assertThat(attendance.register(admin, gold.getId(), today.plusDays(1)).readOnlyReason()).isIn(
                "This day has not come yet. Registers are taken on the day.", "Weekend: no school.");
        assertThatThrownBy(() -> attendance.save(admin, gold.getId(), holiday, all(AttendanceStatus.PRESENT))).hasMessage("Public holiday: no school.");
    }

    @Test
    void classTeacherMarksOwnArmWithinTheWindowAndTheAdminCorrectsAnyDay() {
        // The class teacher sees and marks only their own arm
        assertThat(attendance.overview(teacher, recent).arms()).extracting(ArmCard::name).containsExactly("JSS 1 Sunshine");
        assertThat(attendance.overview(admin, recent).arms()).extracting(ArmCard::name).containsExactly("JSS 1 Rainbow", "JSS 1 Sunshine")
                .doesNotContain("JSS 1 Emerald");
        assertThatThrownBy(() -> attendance.register(otherTeacher, gold.getId(), recent)).hasMessage("You can see the register of your own class only.");
        assertThatThrownBy(() -> attendance.register(teacher, blue.getId(), recent)).hasMessage("You can see the register of your own class only.");

        // Every student must be marked; excused needs a reason
        assertThatThrownBy(() -> attendance.save(teacher, gold.getId(), recent, new SaveRegister(List.of(entry(ada, AttendanceStatus.PRESENT, null)))))
                .hasMessageContaining("Mark every learner. Not marked:");
        assertThatThrownBy(() -> attendance.save(teacher, gold.getId(), recent, new SaveRegister(List.of(entry(ada, AttendanceStatus.EXCUSED, " "),
                entry(bayo, AttendanceStatus.PRESENT, null), entry(chi, AttendanceStatus.PRESENT, null))))).hasMessage("Give the reason Ada is excused.");

        Register saved = attendance.save(teacher, gold.getId(), recent, new SaveRegister(List.of(entry(ada, AttendanceStatus.ABSENT, null),
                entry(bayo, AttendanceStatus.LATE, "Traffic"), entry(chi, AttendanceStatus.PRESENT, "ignored for present"))));
        assertThat(saved.taken()).isTrue();
        assertThat(saved.takenBy()).isEqualTo("Grace Udo");
        assertThat(saved.rows()).extracting(RegisterRow::firstName).containsExactly("Bayo", "Chi", "Ada"); // by surname
        assertThat(saved.rows()).filteredOn(r -> r.firstName().equals("Chi")).singleElement().satisfies(r -> assertThat(r.reason()).isNull());
        // Not today's register: no absence email, even with the setting on
        verifyNoInteractions(emailService);

        // Older than the 7-day window: the class teacher cannot, the School Admin can
        assertThat(attendance.register(teacher, gold.getId(), old).readOnlyReason()).contains("up to 7 day(s) back");
        attendance.save(admin, gold.getId(), old, all(AttendanceStatus.PRESENT));
        attendance.saveSettings(admin, new SaveSettings(false, 14));
        assertThat(attendance.register(teacher, gold.getId(), old).canEdit()).isTrue();
        assertThatThrownBy(() -> attendance.saveSettings(teacher, new SaveSettings(true, 3))).hasMessage("Only the School Admin can change attendance settings.");

        // Correcting a taken register is audited with what changed
        attendance.save(admin, gold.getId(), recent, new SaveRegister(List.of(entry(ada, AttendanceStatus.EXCUSED, "Hospital appointment, note seen"),
                entry(bayo, AttendanceStatus.LATE, "Traffic"), entry(chi, AttendanceStatus.PRESENT, null))));
        TestTransaction.flagForCommit();
        TestTransaction.end();
        assertThat(auditLogs.findAll()).filteredOn(l -> schoolId.equals(l.getSchoolId()) && l.getCategory() == AuditLogCategory.ATTENDANCE
                        && "Attendance register corrected".equals(l.getEventTitle()))
                .singleElement().satisfies(l -> {
                    assertThat(l.getEventDescription()).contains("Ada Okafor: Absent → Excused").doesNotContain("Bayo");
                    assertThat(l.getUserName()).isEqualTo("Mrs. Admin");
                    assertThat(l.getSchoolId()).isEqualTo(schoolId);
                });
    }

    @Test
    void datePickerMonthShowsClosedDaysAndTakenRegisters() {
        attendance.save(admin, gold.getId(), recent, all(AttendanceStatus.PRESENT));
        List<CalendarDay> month = attendance.month(admin, java.time.YearMonth.from(holiday));
        assertThat(month).hasSize(java.time.YearMonth.from(holiday).lengthOfMonth());
        CalendarDay h = month.stream().filter(d -> d.date().equals(holiday)).findFirst().orElseThrow();
        assertThat(h.schoolDay()).isFalse();
        assertThat(h.closedReason()).isEqualTo("Public holiday: no school.");
        assertThat(month).filteredOn(d -> d.date().getDayOfWeek().getValue() >= 6 && Math.abs(d.date().toEpochDay() - holiday.toEpochDay()) <= 10)
                .allSatisfy(d -> assertThat(d.closedReason()).isEqualTo("Weekend: no school."));
        CalendarDay r = attendance.month(admin, java.time.YearMonth.from(recent)).stream().filter(d -> d.date().equals(recent)).findFirst().orElseThrow();
        assertThat(r.schoolDay()).isTrue();
        assertThat(r.taken()).isTrue();
    }

    @Test
    void figuresCountPresentAndLateAsAttended() {
        attendance.save(admin, gold.getId(), recent, new SaveRegister(List.of(entry(ada, AttendanceStatus.ABSENT, null),
                entry(bayo, AttendanceStatus.LATE, null), entry(chi, AttendanceStatus.PRESENT, null))));
        attendance.save(admin, gold.getId(), old, new SaveRegister(List.of(entry(ada, AttendanceStatus.ABSENT, null),
                entry(bayo, AttendanceStatus.PRESENT, null), entry(chi, AttendanceStatus.EXCUSED, "Sick"))));

        Overview o = attendance.overview(admin, recent);
        assertThat(o.armsTaken()).isEqualTo(1);
        assertThat(o.students()).isEqualTo(4);
        assertThat(o.today()).isEqualTo(Counts.of(1, 1, 1, 0));
        assertThat(o.today().rate()).isEqualTo(67);
        assertThat(o.term()).isEqualTo("First Term");
        assertThat(o.termToDate().marked()).isEqualTo(6);
        assertThat(o.mostAbsent()).first().satisfies(f -> {
            assertThat(f.name()).isEqualTo("Ada Okafor");
            assertThat(f.absent()).isEqualTo(2);
            assertThat(f.rate()).isZero();
        });
        assertThat(o.trend()).extracting(TrendPoint::date).contains(recent, old).doesNotContain(holiday, saturday);
        ArmCard card = o.arms().stream().filter(a -> a.armId().equals(gold.getId())).findFirst().orElseThrow();
        assertThat(card.classTeacher()).isEqualTo("Grace Udo");
        assertThat(card.termRate()).isEqualTo(50); // 3 attended of 6

        StudentRecord rec = attendance.student(teacher, chi.getId());
        assertThat(rec.marks()).extracting(DayMark::status).containsExactly(AttendanceStatus.PRESENT, AttendanceStatus.EXCUSED);
        assertThatThrownBy(() -> attendance.student(otherTeacher, chi.getId())).hasMessageContaining("your own class only");
    }

    @Test
    void theRegisterShowsDaysOffTheSchoolApproved_andTheTeacherStillDecides() {
        request(ada, "ABSENCE", "APPROVED", recent.minusDays(1), recent);
        request(ada, "ABSENCE", "APPROVED", recent, recent.plusDays(1)); // the other parent asked too
        request(bayo, "ABSENCE", "SUBMITTED", recent, recent);
        request(bayo, "EARLY_PICKUP", "APPROVED", recent, recent);
        request(chi, "ABSENCE", "APPROVED", recent.plusDays(1), recent.plusDays(2));

        Register r = attendance.register(teacher, gold.getId(), recent);
        assertThat(r.taken()).isFalse();
        assertThat(r.rows()).allSatisfy(x -> assertThat(x.status()).isNull()); // nothing is marked by itself
        assertThat(r.rows()).filteredOn(x -> x.approvedAway() != null).singleElement().satisfies(x -> {
            assertThat(x.firstName()).isEqualTo("Ada");
            assertThat(x.approvedAway().from()).isEqualTo(recent.minusDays(1));
        });

        // She came after all
        Register saved = attendance.save(teacher, gold.getId(), recent, all(AttendanceStatus.PRESENT));
        assertThat(saved.rows()).filteredOn(x -> x.firstName().equals("Ada")).singleElement().satisfies(x -> assertThat(x.status()).isEqualTo(AttendanceStatus.PRESENT));
    }

    private void request(Student s, String type, String status, LocalDate from, LocalDate to) {
        java.time.Instant now = java.time.Instant.now();
        familyRequests.save(com.school.attendance.familyrequest.entity.FamilyRequest.builder().tenantId(tenantId).schoolId(schoolId).studentId(s.getId())
                .guardianUserId(UUID.randomUUID()).type(type).title("Away").details("Private").fromDate(from).toDate(to).status(status)
                .createdAt(now).lastActivityAt(now).guardianSeenAt(now).build());
    }

    @Test
    void guardianIsEmailedOnceWhenTheChildIsAbsentToday() {
        Assumptions.assumeTrue(attendance.register(admin, gold.getId(), today).day().schoolDay(), "today is not a school day");
        attendance.saveSettings(admin, new SaveSettings(true, 7));
        attendance.save(teacher, gold.getId(), today, new SaveRegister(List.of(entry(ada, AttendanceStatus.ABSENT, null),
                entry(bayo, AttendanceStatus.ABSENT, null), entry(chi, AttendanceStatus.PRESENT, null))));
        // Saving again does not email again
        Register again = attendance.save(teacher, gold.getId(), today, new SaveRegister(List.of(entry(ada, AttendanceStatus.ABSENT, "Unwell"),
                entry(bayo, AttendanceStatus.ABSENT, null), entry(chi, AttendanceStatus.PRESENT, null))));
        TestTransaction.flagForCommit();
        TestTransaction.end(); // emails go out after the register is saved
        verify(emailService, times(1)).sendTextEmail(eq(parentEmail), eq("Ada was marked absent today"), anyString());
        verifyNoMoreInteractions(emailService); // Bayo has no linked guardian
        assertThat(again.rows()).filteredOn(r -> r.firstName().equals("Ada")).singleElement().satisfies(r -> assertThat(r.guardianNotified()).isTrue());
        assertThat(marks.findAll()).filteredOn(m -> m.getSchoolId().equals(schoolId)).hasSize(3);
    }

    // ---- helpers

    @Test
    void aPastRegisterListsTheClassAsItWasThatDay() {
        // Ese joined Sunshine today; Femi moved from Rainbow to Sunshine the day after 'recent'
        Student ese = students.save(student("Ese", "Ibe", gold, ada.getAcademicSessionId(), ada.getAcademicTermId()));
        place(ese, gold, today, null);
        Student femi = students.save(student("Femi", "Ola", gold, ada.getAcademicSessionId(), ada.getAcademicTermId()));
        place(femi, blue, today.minusDays(30), recent.plusDays(1));
        place(femi, gold, recent.plusDays(1), null);

        Register past = attendance.register(admin, gold.getId(), recent);
        assertThat(past.rows()).extracting(RegisterRow::firstName).contains("Ada", "Bayo", "Chi").doesNotContain("Ese", "Femi");
        assertThat(attendance.register(admin, blue.getId(), recent).rows()).extracting(RegisterRow::firstName).contains("Femi", "Dele");
        assertThat(attendance.register(admin, gold.getId(), today.getDayOfWeek().getValue() >= 6 ? recent.plusDays(1) : today).rows())
                .extracting(RegisterRow::firstName).contains("Femi");

        // The old register can be saved without the newcomers
        attendance.save(admin, gold.getId(), recent, all(AttendanceStatus.PRESENT));
        assertThat(attendance.overview(admin, recent).arms()).filteredOn(a -> a.name().equals("JSS 1 Sunshine")).singleElement()
                .satisfies(a -> assertThat(a.students()).isEqualTo(3));
    }

    @Test
    void registersNobodyTookAreListedAndShowOnTheLearnersRecord() {
        attendance.save(teacher, gold.getId(), recent, all(AttendanceStatus.PRESENT));
        MissedRegisters m = attendance.missed(admin);
        assertThat(m.missed()).isNotEmpty();
        assertThat(m.missed()).noneMatch(x -> x.armId().equals(gold.getId()) && x.date().equals(recent)); // taken
        assertThat(m.missed()).anyMatch(x -> x.armId().equals(blue.getId()) && x.date().equals(recent) && x.learners() == 1 && x.canFill());
        assertThat(m.missed()).noneMatch(x -> x.date().equals(holiday) || x.date().getDayOfWeek().getValue() >= 6 || !x.date().isBefore(today));
        assertThat(m.missed()).allMatch(x -> !x.armId().equals(gold.getId()) || x.classTeacher().equals("Grace Udo"));

        // The class teacher sees only their class, and can fill only days inside the window
        MissedRegisters mine = attendance.missed(teacher);
        assertThat(mine.missed()).allMatch(x -> x.armId().equals(gold.getId()));
        assertThat(mine.missed()).anyMatch(x -> x.date().equals(old) && !x.canFill());

        int notRecorded = attendance.student(admin, ada.getId()).notRecordedDays();
        assertThat(notRecorded).isEqualTo((int) mine.missed().stream().count());
    }

    @Test
    void aLearnerCountsOnlyFromTheDayTheyWereEnrolled() {
        // Ese was enrolled on 'recent'; an old mark dated before that (from the old backdating) is ignored
        Student ese = students.save(student("Ese", "Ibe", gold, ada.getAcademicSessionId(), ada.getAcademicTermId()));
        place(ese, gold, recent, null);

        Register before = attendance.register(admin, gold.getId(), old);
        assertThat(before.rows()).extracting(RegisterRow::firstName).contains("Ada").doesNotContain("Ese");
        assertThatThrownBy(() -> attendance.save(admin, gold.getId(), old, new SaveRegister(List.of(entry(ada, AttendanceStatus.PRESENT, null),
                entry(bayo, AttendanceStatus.PRESENT, null), entry(chi, AttendanceStatus.PRESENT, null), entry(ese, AttendanceStatus.ABSENT, null)))))
                .hasMessageContaining("not in JSS 1 Sunshine");

        attendance.save(admin, gold.getId(), old, all(AttendanceStatus.PRESENT));
        var reg = registers.findByClassArmIdAndDate(gold.getId(), old).orElseThrow();
        marks.save(com.school.attendance.attendance.entity.StudentMark.builder().registerId(reg.getId()).tenantId(tenantId).schoolId(schoolId)
                .classArmId(gold.getId()).studentId(ese.getId()).date(old).status(AttendanceStatus.ABSENT).build());

        assertThat(attendance.register(admin, gold.getId(), old).rows()).extracting(RegisterRow::firstName).doesNotContain("Ese");
        StudentRecord rec = attendance.student(admin, ese.getId());
        assertThat(rec.marks()).isEmpty();
        assertThat(rec.termToDate().marked()).isZero();
        assertThat(attendance.overview(admin, old).termToDate().absent()).isZero();
        // From the day they joined they are on the register as usual
        assertThat(attendance.register(admin, gold.getId(), recent).rows()).extracting(RegisterRow::firstName).contains("Ese");
    }

    private void place(Student st, ClassArm arm, LocalDate from, LocalDate to) {
        placements.save(com.school.attendance.student.entity.LearnerPlacement.builder().tenantId(tenantId).schoolId(schoolId).studentId(st.getId())
                .classArmId(arm.getId()).startDate(from).endDate(to)
                .reason(com.school.attendance.student.entity.LearnerPlacement.Reason.ENROLLED).build());
    }

    private SaveRegister all(AttendanceStatus s) {
        return new SaveRegister(List.of(entry(ada, s, null), entry(bayo, s, null), entry(chi, s, null)));
    }

    private static Entry entry(Student st, AttendanceStatus s, String reason) {
        return new Entry(st.getId(), s, reason);
    }

    private Staff staff(String first, String last) {
        return Staff.builder().schoolId(schoolId).tenantId(tenantId).userId(UUID.randomUUID()).email(first.toLowerCase() + "@school.ng")
                .firstName(first).lastName(last).schoolSection(SchoolSection.JUNIOR_SECONDARY).primaryRole(StaffRole.FORM_TUTOR)
                .trcnVerified(false).accountProvisioned(true).build();
    }

    private ClassArm arm(ArmName name, String full, UUID lead) {
        return ClassArm.builder().tenantId(tenantId).schoolId(schoolId).schoolSection(SchoolSection.JUNIOR_SECONDARY).className(ClassName.JSS_1)
                .armName(name).fullName(full).capacity(30).currentEnrollment(0).leadCaregiverId(lead).isActive(true).build();
    }

    private Student student(String first, String last, ClassArm arm, UUID sessionId, UUID termId) {
        return Student.builder().tenantId(tenantId).schoolId(schoolId).admissionNumber("COV/" + first).schoolSection(SchoolSection.JUNIOR_SECONDARY)
                .classArmId(arm.getId()).academicSessionId(sessionId).academicTermId(termId).firstName(first).lastName(last)
                .dateOfBirth(LocalDate.of(2014, 3, 1)).gender("FEMALE").guardianUserId(UUID.randomUUID()).status("ACTIVE").build();
    }

    private static LocalDate weekdayOnOrBefore(LocalDate d) {
        while (d.getDayOfWeek() == DayOfWeek.SATURDAY || d.getDayOfWeek() == DayOfWeek.SUNDAY) d = d.minusDays(1);
        return d;
    }
}
