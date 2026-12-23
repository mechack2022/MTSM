package com.school.attendance.attendance.service;

import com.school.attendance.academiccalendar.entity.*;
import com.school.attendance.academiccalendar.repository.AcademicSessionRepository;
import com.school.attendance.academiccalendar.repository.AcademicTermRepository;
import com.school.attendance.academiccalendar.repository.CalendarHolidayRepository;
import com.school.attendance.academiccalendar.service.CalendarMath;
import com.school.attendance.attendance.dto.StaffAttendanceDtos.*;
import com.school.attendance.attendance.entity.AttendanceStatus;
import com.school.attendance.attendance.entity.StaffCorrectionRequest;
import com.school.attendance.attendance.entity.StaffEntrySource;
import com.school.attendance.attendance.service.StudentAttendanceService.Viewer;
import com.school.attendance.audit.enums.AuditLogCategory;
import com.school.attendance.audit.repository.AuditLogRepository;
import com.school.attendance.email.service.EmailService;
import com.school.attendance.school.repository.SchoolRepository;
import com.school.attendance.user.entity.SchoolSection;
import com.school.attendance.user.entity.Staff;
import com.school.attendance.user.entity.StaffRole;
import com.school.attendance.user.repository.StaffRepository;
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

import java.time.*;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Staff sign-in and the staff register against a real Postgres: late rule, calendar, who may mark, corrections, figures. */
@DataJpaTest
@ActiveProfiles("test")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import({com.school.attendance.academiccalendar.service.CalendarScope.class, StaffAttendanceService.class, SchoolDays.class, AttendanceEvents.class,
        com.school.attendance.audit.service.AuditLogService.class, com.school.attendance.audit.mapper.AuditLogMapper.class})
class StaffAttendanceIT {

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

    @Autowired StaffAttendanceService attendance;
    @Autowired AcademicSessionRepository sessions;
    @Autowired AcademicTermRepository terms;
    @Autowired StaffRepository staff;
    @Autowired AuditLogRepository auditLogs;

    final UUID tenantId = UUID.randomUUID();
    final UUID schoolId = UUID.randomUUID();
    final LocalDate realToday = SchoolDays.today();
    /** The school day the tests run on: a weekday inside the term. */
    final LocalDate day = weekdayOnOrBefore(realToday.minusDays(3));
    final LocalDate saturday = day.with(java.time.temporal.TemporalAdjusters.previous(DayOfWeek.SATURDAY));

    Viewer admin, graceV, musaV;
    Staff grace, musa, tolu;

    @BeforeEach
    void school() {
        AcademicSession session = sessions.save(AcademicSession.builder().tenantId(tenantId).name("2026/2027").label("2026/2027 session")
                .startDate(realToday.minusDays(60)).endDate(realToday.plusDays(200)).status(SessionStatus.CURRENT).inheritStatutoryHolidays(false)
                .revision(0L).build());
        terms.save(AcademicTerm.builder().sessionId(session.getId()).tenantId(tenantId).sequence(1).name("First Term")
                .startDate(realToday.minusDays(40)).endDate(realToday.plusDays(40)).build());

        grace = staff.save(staff("Grace", "Udo", "ACTIVE"));
        musa = staff.save(staff("Musa", "Bello", "ACTIVE"));
        tolu = staff.save(staff("Tolu", "Ade", "ON_LEAVE"));
        staff.save(staff("Former", "Teacher", "TERMINATED")); // not on the register

        admin = new Viewer(tenantId, schoolId, UUID.randomUUID(), "Mrs. Admin", "SCHOOL_ADMIN", true);
        graceV = new Viewer(tenantId, schoolId, grace.getUserId(), "Grace Udo", "TEACHER", false);
        musaV = new Viewer(tenantId, schoolId, musa.getUserId(), "Musa Bello", "TEACHER", false);
        at(day, 7, 0);
    }

    @Test
    void signingInAfterTheGraceMinutesIsLateAndSignOutIsOnce() {
        at(day, 7, 40); // due 07:30, 10 minutes' grace: 07:40 is on time
        Me g = attendance.signIn(graceV);
        assertThat(g.today().status()).isEqualTo(AttendanceStatus.PRESENT);
        assertThat(g.today().signInAt()).isEqualTo(LocalTime.of(7, 40));
        assertThat(g.today().entry()).isEqualTo(StaffEntrySource.SELF);
        assertThat(g.canSignIn()).isFalse();
        assertThat(g.canSignOut()).isTrue();
        assertThatThrownBy(() -> attendance.signIn(graceV)).hasMessage("You signed in at 07:40.");

        at(day, 7, 41);
        assertThat(attendance.signIn(musaV).today().status()).isEqualTo(AttendanceStatus.LATE);

        at(day, 15, 5);
        assertThat(attendance.signOut(graceV).today().signOutAt()).isEqualTo(LocalTime.of(15, 5));
        assertThatThrownBy(() -> attendance.signOut(graceV)).hasMessage("You signed out at 15:05.");
    }

    @Test
    void signInFollowsTheCalendarTheSettingAndTheOffice() {
        at(saturday, 8, 0);
        assertThat(attendance.me(graceV).cannotReason()).isEqualTo("Weekend: no school.");
        assertThatThrownBy(() -> attendance.signIn(graceV)).hasMessage("Weekend: no school.");

        at(day, 8, 0);
        attendance.save(admin, day, register(entry(grace, AttendanceStatus.ABSENT, null, null, null, null)));
        assertThatThrownBy(() -> attendance.signIn(graceV)).hasMessage("The school office has marked you absent today. Ask them to change it.");
        assertThatThrownBy(() -> attendance.signOut(graceV)).hasMessage("Sign in first. You have not signed in today.");

        attendance.saveSettings(admin, new SaveStaffSettings(LocalTime.of(8, 0), 0, false, 7));
        assertThat(attendance.me(musaV).cannotReason()).isEqualTo("Signing in is done by the school office. Ask them to mark you.");
        assertThatThrownBy(() -> attendance.saveSettings(graceV, new SaveStaffSettings(LocalTime.of(8, 0), 0, true, 7)))
                .hasMessage("Only the School Admin can change attendance settings.");

        Viewer outsider = new Viewer(tenantId, schoolId, UUID.randomUUID(), "No Record", "TEACHER", false);
        assertThat(attendance.me(outsider).staffId()).isNull();
    }

    @Test
    void entriesByHandSayWhyCannotBeInTheFutureAndAreAudited() {
        at(day, 8, 0);
        assertThatThrownBy(() -> attendance.day(graceV, day)).hasMessage("Only the School Admin, Head Teacher or Principal can see the staff register.");

        StaffDay d = attendance.day(admin, day);
        assertThat(d.rows()).extracting(StaffRow::name).containsExactly("Tolu Ade", "Musa Bello", "Grace Udo");
        assertThat(d.notMarked()).isEqualTo(3);
        assertThat(d.rules().lateAfter()).isEqualTo(LocalTime.of(7, 40));

        // A typed time needs a note; a time later than now is refused
        assertThatThrownBy(() -> attendance.save(admin, day, register(entry(musa, AttendanceStatus.PRESENT, "07:20", null, null, null))))
                .hasMessageStartingWith("Say why Musa Bello's attendance is entered by hand");
        assertThatThrownBy(() -> attendance.save(admin, day, register(entry(musa, AttendanceStatus.PRESENT, "09:00", null, null, "Seen at assembly"))))
                .hasMessage("Musa Bello's sign-in time cannot be later than now (08:00).");
        assertThatThrownBy(() -> attendance.save(admin, day, register(entry(tolu, AttendanceStatus.EXCUSED, null, null, " ", null))))
                .hasMessage("Give the reason Tolu Ade is excused.");
        assertThatThrownBy(() -> attendance.save(admin, day, register(entry(musa, AttendanceStatus.PRESENT, "07:50", "07:45", null, "x"))))
                .hasMessage("Musa Bello's sign-out time must be after the sign-in time.");

        // Today, absent or excused without times needs no note
        d = attendance.save(admin, day, register(
                entry(tolu, AttendanceStatus.EXCUSED, "07:00", null, "Annual leave", null),
                entry(musa, AttendanceStatus.PRESENT, "07:20", null, "ignored", "Forgot to sign in, seen at assembly")));
        StaffRow t = row(d, tolu);
        assertThat(t.signInAt()).as("no times when not attended").isNull();
        assertThat(t.reason()).isEqualTo("Annual leave");
        StaffRow m = row(d, musa);
        assertThat(m.reason()).isNull();
        assertThat(m.entry()).isEqualTo(StaffEntrySource.OFFICE);
        assertThat(m.entryNote()).isEqualTo("Forgot to sign in, seen at assembly");
        assertThat(m.enteredLater()).isFalse();
        assertThat(d.counts().rate()).isEqualTo(50);

        // Changing a staff member's own sign-in needs a note too
        at(day, 7, 35);
        attendance.signIn(graceV);
        at(day, 9, 0);
        assertThatThrownBy(() -> attendance.save(admin, day, register(entry(grace, AttendanceStatus.LATE, "07:35", null, null, null))))
                .hasMessageStartingWith("Say why Grace Udo's attendance is entered by hand");

        attendance.save(admin, day, register(entry(musa, AttendanceStatus.LATE, "07:55", null, "Traffic", "Gate book shows 07:55")));
        TestTransaction.flagForCommit();
        TestTransaction.end();
        List<String> logs = auditLogs.findAll().stream().filter(l -> schoolId.equals(l.getSchoolId()) && l.getCategory() == AuditLogCategory.ATTENDANCE)
                .map(l -> l.getEventTitle() + " | " + l.getEventDescription()).toList();
        assertThat(logs).hasSize(2);
        assertThat(logs).anySatisfy(l -> assertThat(l).startsWith("Staff attendance entered by hand").contains("Musa Bello: Present in 07:20 (Forgot to sign in"));
        assertThat(logs).anySatisfy(l -> assertThat(l).startsWith("Staff attendance corrected")
                .contains("Musa Bello: Present → Late, in 07:20 → 07:55 (Gate book shows 07:55)"));
    }

    @Test
    void pastDaysSayWhyShowAsEnteredLaterAndHeadTeachersHaveAWindow() {
        at(day, 10, 0);
        LocalDate yesterday = weekdayOnOrBefore(day.minusDays(1));
        assertThatThrownBy(() -> attendance.save(admin, yesterday, register(entry(musa, AttendanceStatus.ABSENT, null, null, null, null))))
                .hasMessageStartingWith("Say why Musa Bello's attendance is entered by hand");
        StaffDay d = attendance.save(admin, yesterday, register(entry(musa, AttendanceStatus.ABSENT, null, null, null, "Register book: absent")));
        assertThat(row(d, musa).enteredLater()).isTrue();

        LocalDate old = weekdayOnOrBefore(day.minusDays(10));
        Viewer head = new Viewer(tenantId, schoolId, UUID.randomUUID(), "Mr. Head", "HEAD_TEACHER", true);
        assertThat(attendance.day(head, old).readOnlyReason())
                .isEqualTo("Head Teachers and Principals can mark or correct staff up to 7 days back. Ask the School Admin to change this one.");
        assertThatThrownBy(() -> attendance.save(head, old, register(entry(musa, AttendanceStatus.ABSENT, null, null, null, "x"))))
                .hasMessageStartingWith("Head Teachers and Principals can mark");
        assertThat(attendance.day(admin, old).canEdit()).isTrue();
    }

    @Test
    void staffAskForACorrectionAndASupervisorAnswers() {
        at(day, 9, 0);
        LocalDate yesterday = weekdayOnOrBefore(day.minusDays(1));
        assertThatThrownBy(() -> attendance.requestCorrection(graceV, new NewCorrectionRequest(day.plusDays(1), LocalTime.of(7, 30), null, "x")))
                .hasMessage("That day has not come yet.");
        assertThatThrownBy(() -> attendance.requestCorrection(graceV, new NewCorrectionRequest(weekdayOnOrBefore(day.minusDays(12)), LocalTime.of(7, 30), null, "x")))
                .hasMessage("Corrections can be asked for up to 7 days back. Speak to the School Admin about older days.");
        assertThatThrownBy(() -> attendance.requestCorrection(graceV, new NewCorrectionRequest(day, LocalTime.of(9, 30), null, "x")))
                .hasMessage("The time you arrived cannot be later than now.");
        assertThatThrownBy(() -> attendance.requestCorrection(graceV, new NewCorrectionRequest(saturday, LocalTime.of(7, 30), null, "x")))
                .hasMessage("Weekend: no school.");

        Me me = attendance.requestCorrection(graceV, new NewCorrectionRequest(yesterday, LocalTime.of(7, 35), LocalTime.of(15, 0), "Forgot to sign in"));
        assertThat(me.requests()).singleElement().satisfies(r -> assertThat(r.status()).isEqualTo(StaffCorrectionRequest.Status.PENDING));
        assertThatThrownBy(() -> attendance.requestCorrection(graceV, new NewCorrectionRequest(yesterday, LocalTime.of(7, 36), null, "again")))
                .hasMessageStartingWith("You have already asked for");
        assertThatThrownBy(() -> attendance.pendingRequests(graceV)).hasMessageStartingWith("Only the School Admin");
        assertThat(attendance.day(admin, day).pendingRequests()).isEqualTo(1);

        CorrectionRequest pending = attendance.pendingRequests(admin).get(0);
        assertThat(pending.staffName()).isEqualTo("Grace Udo");
        assertThat(pending.current()).isNull();
        CorrectionRequest done = attendance.approve(admin, pending.id(), new Decision(null));
        assertThat(done.status()).isEqualTo(StaffCorrectionRequest.Status.APPROVED);
        assertThat(done.current().status()).as("07:35 is within the grace minutes").isEqualTo(AttendanceStatus.PRESENT);
        assertThat(done.current().entry()).isEqualTo(StaffEntrySource.REQUEST);
        assertThatThrownBy(() -> attendance.approve(admin, pending.id(), null)).hasMessage("This request has already been answered.");

        // Reject needs a note; nobody answers their own request; staff can withdraw
        CorrectionRequest musaAsks = attendance.requestCorrection(musaV, new NewCorrectionRequest(yesterday, LocalTime.of(7, 20), null, "Came early")).requests().get(0);
        assertThatThrownBy(() -> attendance.reject(admin, musaAsks.id(), new Decision(" "))).hasMessageStartingWith("Say why the request is rejected");
        assertThat(attendance.reject(admin, musaAsks.id(), new Decision("Gate book shows 08:10")).status()).isEqualTo(StaffCorrectionRequest.Status.REJECTED);

        Viewer toluHead = new Viewer(tenantId, schoolId, tolu.getUserId(), "Tolu Ade", "HEAD_TEACHER", true);
        CorrectionRequest own = attendance.requestCorrection(toluHead, new NewCorrectionRequest(yesterday, LocalTime.of(7, 10), null, "Forgot")).requests().get(0);
        assertThatThrownBy(() -> attendance.approve(toluHead, own.id(), null)).hasMessage("Someone else must answer your own correction request.");
        assertThat(attendance.withdrawRequest(toluHead, own.id()).requests().get(0).status()).isEqualTo(StaffCorrectionRequest.Status.WITHDRAWN);
    }

    @Test
    void figuresCountPresentAndLateAsAttended() {
        at(day, 16, 0);
        LocalDate before = weekdayOnOrBefore(day.minusDays(1));
        attendance.save(admin, before, register(
                entry(grace, AttendanceStatus.ABSENT, null, null, null, "From the register book"),
                entry(musa, AttendanceStatus.LATE, "08:05", null, null, "From the register book")));
        attendance.save(admin, day, register(
                entry(grace, AttendanceStatus.ABSENT, null, null, null, null),
                entry(musa, AttendanceStatus.PRESENT, "07:25", null, null, "Signed the gate book"),
                entry(tolu, AttendanceStatus.PRESENT, "07:28", null, null, "Signed the gate book")));
        StaffDay d = attendance.day(admin, day);
        assertThat(d.counts().rate()).isEqualTo(67);
        assertThat(d.termToDate().rate()).isEqualTo(60);
        assertThat(d.mostAbsent()).extracting(StaffFlag::name).containsExactly("Grace Udo", "Musa Bello");
        assertThat(d.trend()).isNotEmpty();
        assertThat(attendance.month(admin, YearMonth.from(day)).stream().filter(c -> c.date().equals(day)).findFirst().orElseThrow().taken()).isTrue();

        StaffRecord own = attendance.record(graceV, grace.getId());
        assertThat(own.termToDate().absent()).isEqualTo(2);
        assertThatThrownBy(() -> attendance.record(graceV, musa.getId())).hasMessage("You can see your own attendance only.");
    }

    private static SaveStaffRegister register(StaffEntry... entries) {
        return new SaveStaffRegister(List.of(entries));
    }

    private static StaffEntry entry(Staff p, AttendanceStatus s, String in, String out, String reason, String note) {
        return new StaffEntry(p.getId(), s, in == null ? null : LocalTime.parse(in), out == null ? null : LocalTime.parse(out), reason, note);
    }

    private static StaffRow row(StaffDay d, Staff p) {
        return d.rows().stream().filter(r -> r.staffId().equals(p.getId())).findFirst().orElseThrow();
    }

    @Test
    void closingTheDayMarksThoseNotSignedInAbsentAndThoseOnLeaveExcused() {
        Staff newcomer = staff("New", "Comer", "ACTIVE");
        newcomer.setDateOfEmployment(day.plusDays(1));
        staff.save(newcomer);

        at(day, 7, 20);
        attendance.signIn(graceV);
        StaffDay before = attendance.day(admin, day);
        assertThat(before.rows()).extracting(StaffRow::name).doesNotContain("New Comer"); // not started yet
        assertThat(before.notMarked()).isEqualTo(2);
        assertThat(before.onLeave()).isEqualTo(1);
        assertThat(before.canClose()).isTrue();
        assertThat(before.noSignOut()).isZero(); // the day isn't over yet

        // Before the close time nothing happens; at 16:00 the day closes by itself
        assertThat(attendance.closeIfDue(tenantId, schoolId, day.atTime(15, 59))).isZero();
        at(day, 16, 0);
        assertThat(attendance.closeIfDue(tenantId, schoolId, day.atTime(16, 0))).isEqualTo(1);
        assertThat(attendance.closeIfDue(tenantId, schoolId, day.atTime(16, 10))).isZero(); // once

        StaffDay after = attendance.day(admin, day);
        assertThat(after.closure()).isNotNull();
        assertThat(after.closure().automatic()).isTrue();
        assertThat(after.closure().absent()).isEqualTo(1);
        assertThat(after.closure().excused()).isEqualTo(1);
        assertThat(after.notMarked()).isZero();
        StaffRow m = after.rows().stream().filter(r -> r.staffId().equals(musa.getId())).findFirst().orElseThrow();
        assertThat(m.status()).isEqualTo(AttendanceStatus.ABSENT);
        assertThat(m.closedBySystem()).isTrue();
        StaffRow t = after.rows().stream().filter(r -> r.staffId().equals(tolu.getId())).findFirst().orElseThrow();
        assertThat(t.status()).isEqualTo(AttendanceStatus.EXCUSED);
        assertThat(t.reason()).isEqualTo("On leave");
        StaffRow g = after.rows().stream().filter(r -> r.staffId().equals(grace.getId())).findFirst().orElseThrow();
        assertThat(g.status()).isEqualTo(AttendanceStatus.PRESENT);
        assertThat(g.noSignOut()).isTrue();
        assertThat(after.noSignOut()).isEqualTo(1);

        // Musa can't sign in after the close, but is told how to put it right
        assertThat(attendance.me(musaV).cannotReason()).contains("The day closed at 16:00 before you signed in");
        // The office can still correct a system mark, saying why
        attendance.save(admin, day, register(entry(musa, AttendanceStatus.PRESENT, "07:50", null, null, "Signed the gate book")));
        assertThat(attendance.day(admin, day).rows().stream().filter(r -> r.staffId().equals(musa.getId())).findFirst().orElseThrow().closedBySystem()).isFalse();
    }

    @Test
    void aSupervisorClosesAPastDayAndDaysNobodyMarkedShowOnTheRecord() {
        LocalDate earlier = weekdayOnOrBefore(day.minusDays(1));
        at(day, 9, 0);
        assertThat(attendance.record(admin, musa.getId()).notMarkedDays()).isGreaterThan(0);
        int before = attendance.record(admin, musa.getId()).notMarkedDays();

        var result = attendance.closeDay(admin, earlier);
        assertThat(result.absent()).isEqualTo(2);
        assertThat(result.excused()).isEqualTo(1);
        assertThat(result.day().closure().closedBy()).isEqualTo("Mrs. Admin");
        assertThat(attendance.record(admin, musa.getId()).notMarkedDays()).isEqualTo(before - 1);
        at(saturday, 9, 0);
        assertThatThrownBy(() -> attendance.closeDay(admin, saturday)).hasMessage("Weekend: no school.");

        TestTransaction.flagForCommit();
        TestTransaction.end();
        assertThat(auditLogs.findAll()).anyMatch(l -> schoolId.equals(l.getSchoolId()) && "Staff day closed".equals(l.getEventTitle())
                && l.getEventDescription().contains("2 not signed in marked absent, 1 on leave marked excused"));
    }

    private void at(LocalDate d, int hour, int minute) {
        attendance.useClock(Clock.fixed(d.atTime(hour, minute).atZone(CalendarMath.ZONE).toInstant(), CalendarMath.ZONE));
    }

    private Staff staff(String first, String last, String status) {
        return Staff.builder().schoolId(schoolId).tenantId(tenantId).userId(UUID.randomUUID()).email(first.toLowerCase() + "@school.ng")
                .firstName(first).lastName(last).schoolSection(SchoolSection.JUNIOR_SECONDARY).primaryRole(StaffRole.FORM_TUTOR)
                .employmentStatus(status).dateOfEmployment(realToday.minusYears(2)).trcnVerified(false).accountProvisioned(true).build();
    }

    private static LocalDate weekdayOnOrBefore(LocalDate d) {
        while (d.getDayOfWeek() == DayOfWeek.SATURDAY || d.getDayOfWeek() == DayOfWeek.SUNDAY) d = d.minusDays(1);
        return d;
    }
}
