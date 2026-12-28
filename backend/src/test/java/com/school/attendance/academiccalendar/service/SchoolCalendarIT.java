package com.school.attendance.academiccalendar.service;

import com.school.attendance.academiccalendar.dto.SchoolCalendarResponse;
import com.school.attendance.academiccalendar.dto.SessionRequest;
import com.school.attendance.academiccalendar.dto.SessionResponse;
import com.school.attendance.academiccalendar.dto.TermRequest;
import com.school.attendance.academiccalendar.entity.AcademicSession;
import com.school.attendance.academiccalendar.entity.SessionStatus;
import com.school.attendance.academiccalendar.repository.AcademicSessionRepository;
import com.school.attendance.attendance.service.SchoolDays;
import com.school.attendance.common.exception.FieldValidationException;
import com.school.attendance.security.TenantContext;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

/**
 * Schools read the tenant calendar, can run their own sessions instead, and can go back.
 * Other modules (attendance days, current session) follow the same choice.
 */
@DataJpaTest
@ActiveProfiles("test")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import({AcademicCalendarService.class, CalendarScope.class, SchoolDays.class, TenantCalendarOverview.class})
class SchoolCalendarIT {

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

    @MockBean TenantContext ctx;
    @Autowired AcademicCalendarService service;
    @Autowired CalendarScope scope;
    @Autowired SchoolDays schoolDays;
    @Autowired AcademicSessionRepository sessions;

    final UUID tenant = UUID.randomUUID();
    final UUID schoolA = UUID.randomUUID();
    final UUID schoolB = UUID.randomUUID();
    SessionResponse tenantSession;

    @BeforeEach
    void setUp() {
        when(ctx.getCurrentTenantId()).thenReturn(Optional.of(tenant));
        when(ctx.getCurrentUserId()).thenReturn(Optional.of("tester"));
        asTenantAdmin();
        tenantSession = service.createSession(request("2026/2027", "2026-09-07", "2027-07-23",
                term("2026-09-07", "2026-12-18"), term("2027-01-11", "2027-04-09"), term("2027-04-26", "2027-07-23")));
        tenantSession = service.activate(tenantSession.getId());
    }

    void asTenantAdmin() {
        when(ctx.isTenantAdmin()).thenReturn(true);
        when(ctx.isSchoolAdmin()).thenReturn(false);
        when(ctx.getCurrentSchoolId()).thenReturn(Optional.empty());
        when(ctx.getCurrentSchoolIds()).thenReturn(List.of());
    }

    void asSchoolAdmin(UUID school) {
        when(ctx.isTenantAdmin()).thenReturn(false);
        when(ctx.isSchoolAdmin()).thenReturn(true);
        when(ctx.getCurrentSchoolId()).thenReturn(Optional.of(school));
        when(ctx.getCurrentSchoolIds()).thenReturn(List.of(school));
    }

    static TermRequest term(String start, String end) {
        return TermRequest.builder().startDate(LocalDate.parse(start)).endDate(LocalDate.parse(end)).build();
    }

    static SessionRequest request(String name, String start, String end, TermRequest... terms) {
        return SessionRequest.builder().name(name).startDate(LocalDate.parse(start)).endDate(LocalDate.parse(end))
                .terms(List.of(terms)).inheritStatutoryHolidays(false).build();
    }

    /** A school whose year starts in January. */
    SessionResponse ownJanuaryYear() {
        return service.createSchoolSession(request("2026/2027", "2026-11-02", "2027-10-29",
                term("2026-11-02", "2027-02-26"), term("2027-03-15", "2027-06-25"), term("2027-07-12", "2027-10-29")));
    }

    @Autowired com.school.attendance.tenant.repository.TenantRepository tenants;
    @Autowired TenantCalendarOverview overview;

    @Test
    void enforcingTheGroupCalendarMovesSchoolsBackAndStopsNewOwnSessions() {
        var t = tenants.save(com.school.attendance.tenant.entity.Tenant.builder().code("T" + System.nanoTime() % 100000).name("Policy group")
                .contactUserId(UUID.randomUUID()).build());
        when(ctx.getCurrentTenantId()).thenReturn(Optional.of(t.getId()));
        SessionResponse groupSession = service.activate(service.createSession(request("2026/2027", "2026-09-07", "2027-07-23",
                term("2026-09-07", "2026-12-18"), term("2027-01-11", "2027-04-09"), term("2027-04-26", "2027-07-23"))).getId());
        asSchoolAdmin(schoolA);
        SessionResponse own = ownJanuaryYear();
        service.activate(own.getId());
        assertThat(scope.currentFor(t.getId(), schoolA)).map(AcademicSession::getId).contains(own.getId());
        assertThat(service.calendarPolicy(t.getId())).isEqualTo("ALLOW");

        // Only the tenant admin sets the policy
        assertThatThrownBy(() -> service.setCalendarPolicy("ENFORCE")).isInstanceOf(org.springframework.security.access.AccessDeniedException.class);
        asTenantAdmin();
        assertThat(service.setCalendarPolicy("enforce")).isEqualTo(1);
        assertThat(service.calendarPolicy(t.getId())).isEqualTo("ENFORCE");
        var o = overview.overview();
        assertThat(o.policy()).isEqualTo("ENFORCE");
        assertThat(o.sessions()).extracting(x -> x.sessionId()).containsExactly(groupSession.getId());
        assertThat(o.sessions().get(0).checksum()).startsWith("SHA-256 ").hasSize(20);
        assertThat(o.sessions().get(0).learners()).isZero();

        // School A is back on the group calendar; its used session is archived, not deleted
        assertThat(scope.currentFor(t.getId(), schoolA)).map(AcademicSession::getId).contains(groupSession.getId());
        assertThat(sessions.findById(own.getId())).get().satisfies(x -> assertThat(x.isReturnedToTenant()).isTrue());

        asSchoolAdmin(schoolA);
        assertThatThrownBy(this::ownJanuaryYear).isInstanceOf(com.school.attendance.common.exception.BusinessException.class)
                .hasMessageContaining("group calendar");
        asTenantAdmin();
        service.setCalendarPolicy("ALLOW");
        asSchoolAdmin(schoolA);
        assertThat(ownJanuaryYear().getSchoolId()).isEqualTo(schoolA);
    }

    @Test
    void aSessionStartsByItselfOnItsStartDate_onlyWhenNothingElseIsCurrent() {
        // A group whose only session was never set as current (FAG's case)
        UUID group = UUID.randomUUID();
        when(ctx.getCurrentTenantId()).thenReturn(Optional.of(group));
        SessionResponse fag = service.createSession(request("2026/2027", "2026-11-20", "2027-09-29",
                term("2026-11-20", "2027-02-12"), term("2027-03-15", "2027-06-04"), term("2027-06-21", "2027-09-29")));

        assertThat(service.autoStartDue(LocalDate.parse("2026-11-19"))).isEmpty(); // not begun yet
        assertThat(scope.startDue(group, null, LocalDate.parse("2026-11-19"))).isEmpty();

        assertThat(scope.startDue(group, null, LocalDate.parse("2026-12-23"))).get()
                .satisfies(d -> { assertThat(d.name()).isEqualTo("2026/2027"); assertThat(d.currentName()).isNull(); assertThat(d.groupCalendar()).isTrue(); });
        assertThat(service.autoStartDue(LocalDate.parse("2026-12-23"))).extracting(AcademicSession::getId).containsExactly(fag.getId());
        assertThat(sessions.findById(fag.getId()).orElseThrow().getStatus()).isEqualTo(com.school.attendance.academiccalendar.entity.SessionStatus.CURRENT);
        assertThat(service.autoStartDue(LocalDate.parse("2026-12-24"))).isEmpty(); // once only

        // The other group still has 2026/2027 current: its next session isn't started over it, only flagged
        when(ctx.getCurrentTenantId()).thenReturn(Optional.of(tenant));
        SessionResponse next = service.createSession(request("2027/2028", "2027-09-07", "2028-07-23",
                term("2027-09-07", "2027-12-17"), term("2028-01-10", "2028-04-07"), term("2028-04-24", "2028-07-21")));
        assertThat(service.autoStartDue(LocalDate.parse("2027-09-08"))).isEmpty();
        assertThat(sessions.findById(next.getId()).orElseThrow().getStatus()).isEqualTo(com.school.attendance.academiccalendar.entity.SessionStatus.UPCOMING);
        assertThat(scope.startDue(tenant, null, LocalDate.parse("2027-09-08"))).get()
                .satisfies(d -> { assertThat(d.name()).isEqualTo("2027/2028"); assertThat(d.currentName()).isEqualTo("2026/2027"); });

        // A school's own session doesn't push the group's current one aside either
        asSchoolAdmin(schoolA);
        SessionResponse own = ownJanuaryYear();
        assertThat(service.autoStartDue(LocalDate.parse("2026-11-10"))).isEmpty();
        assertThat(scope.startDue(tenant, schoolA, LocalDate.parse("2026-11-10"))).get()
                .satisfies(d -> { assertThat(d.sessionId()).isEqualTo(own.getId()); assertThat(d.groupCalendar()).isFalse(); });
    }

    @Test
    void aSchoolWithNoSessionsOfItsOwnSeesTheTenantCalendar() {
        asSchoolAdmin(schoolA);
        SchoolCalendarResponse cal = service.schoolCalendar();
        assertThat(cal.isUsesOwnCalendar()).isFalse();
        assertThat(cal.getSessions()).extracting(SessionResponse::getId).containsExactly(tenantSession.getId());
        assertThat(service.summary().getCurrentSession().getId()).isEqualTo(tenantSession.getId());
        assertThat(service.summary().getSource()).isEqualTo("TENANT");
        assertThat(service.listSessions(null)).extracting(SessionResponse::getId).containsExactly(tenantSession.getId());
    }

    @Test
    void aSchoolCanRunItsOwnSessionInsteadOnceItIsCurrent() {
        asSchoolAdmin(schoolA);
        SessionResponse own = ownJanuaryYear();
        assertThat(own.getSchoolId()).isEqualTo(schoolA);

        // Still preparing: the tenant's current session keeps the school running
        assertThat(service.summary().getCurrentSession().getId()).isEqualTo(tenantSession.getId());

        service.activate(own.getId());
        assertThat(service.summary().getCurrentSession().getId()).isEqualTo(own.getId());
        assertThat(service.summary().getSource()).isEqualTo("SCHOOL");
        assertThat(service.schoolCalendar().getSessions()).extracting(SessionResponse::getId).containsExactly(own.getId());
        assertThat(scope.currentFor(tenant, schoolA)).map(AcademicSession::getId).contains(own.getId());

        // School days follow the school's own terms: 2 Mar 2027 is in the tenant's Second Term,
        // but the school is on its holiday between its first and second terms
        assertThat(schoolDays.calendar(tenant, schoolA).day(LocalDate.of(2027, 3, 2)).schoolDay()).isFalse();
        assertThat(schoolDays.calendar(tenant, schoolB).day(LocalDate.of(2027, 3, 2)).schoolDay()).isTrue();

        // The tenant calendar and other schools are untouched
        asSchoolAdmin(schoolB);
        assertThat(service.summary().getCurrentSession().getId()).isEqualTo(tenantSession.getId());
        asTenantAdmin();
        assertThat(service.listSessions(null)).extracting(SessionResponse::getId).containsExactly(tenantSession.getId());
    }

    @Test
    void ownSessionsFollowTheSameDateRulesInsideTheSchoolCalendar() {
        asSchoolAdmin(schoolA);
        ownJanuaryYear();
        // Overlaps the school's own session (the tenant's sessions don't count against it)
        assertThatThrownBy(() -> service.createSchoolSession(request("2027/2028", "2027-10-01", "2028-07-23",
                term("2027-10-04", "2027-12-17"))))
                .isInstanceOf(FieldValidationException.class)
                .hasMessageContaining("overlap the 2026/2027 session");
    }

    @Test
    void eachAdminChangesOnlyTheirOwnCalendar() {
        asSchoolAdmin(schoolA);
        SessionResponse own = ownJanuaryYear();
        assertThatThrownBy(() -> service.archive(tenantSession.getId())).isInstanceOf(AccessDeniedException.class);
        assertThatThrownBy(() -> service.createSession(request("2027/2028", "2027-09-06", "2028-07-21",
                term("2027-09-06", "2027-12-17")))).isInstanceOf(AccessDeniedException.class);

        asSchoolAdmin(schoolB);
        assertThatThrownBy(() -> service.deleteSession(own.getId())).isInstanceOf(AccessDeniedException.class);

        asTenantAdmin();
        assertThatThrownBy(() -> service.activate(own.getId())).isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void pastSessionsHoldRecordsFromBeforeTheSystem() {
        SessionRequest past = request("2019/2020", "2019-09-09", "2020-07-24",
                term("2019-09-09", "2019-12-13"), term("2020-01-06", "2020-03-27"), term("2020-04-20", "2020-07-24"));
        past.setHistorical(true);
        past.setMakeCurrent(true);
        SessionResponse saved = service.createSession(past);
        assertThat(saved.getStatus()).isEqualTo(SessionStatus.ARCHIVED);
        assertThat(saved.getHistorical()).isTrue();
        assertThat(saved.getHolidayCount()).isZero();
        // makeCurrent is ignored: the tenant's current session is unchanged
        assertThat(service.summary().getCurrentSession().getId()).isEqualTo(tenantSession.getId());

        // Still editable, to fix migration mistakes; it must stay in the past
        SessionRequest fix = request("2019/2020", "2019-09-02", "2020-07-24", term("2019-09-02", "2019-12-13"));
        assertThat(service.updateSession(saved.getId(), fix).getStartDate()).isEqualTo(LocalDate.of(2019, 9, 2));
        assertThatThrownBy(() -> service.activate(saved.getId())).hasMessageContaining("can't be made current");

        SessionRequest notPast = request("2026/2027", "2026-09-07", "2027-07-23", term("2026-09-07", "2026-12-18"));
        notPast.setHistorical(true);
        asSchoolAdmin(schoolA);
        assertThatThrownBy(() -> service.createSchoolSession(notPast))
                .isInstanceOf(FieldValidationException.class)
                .hasMessageContaining("A past session must have ended before today");
    }

    @Test
    void goingBackToTheTenantCalendarKeepsUsedSessionsAndDeletesUnusedOnes() {
        asSchoolAdmin(schoolA);
        SessionResponse own = service.activate(ownJanuaryYear().getId());
        SessionResponse next = service.createSchoolSession(request("2027/2028", "2027-11-01", "2028-10-27",
                term("2027-11-01", "2028-02-25")));

        SchoolCalendarResponse back = service.returnToTenantCalendar();
        assertThat(back.isUsesOwnCalendar()).isFalse();
        assertThat(back.getSessions()).extracting(SessionResponse::getId).containsExactly(tenantSession.getId());
        assertThat(back.getOwnArchived()).extracting(SessionResponse::getId).containsExactly(own.getId());
        assertThat(back.getOwnArchived().get(0).getReturnedToTenantOn()).isNotNull();
        assertThat(sessions.findById(next.getId())).isEmpty();
        assertThat(sessions.findById(own.getId())).get().extracting(AcademicSession::getStatus).isEqualTo(SessionStatus.ARCHIVED);

        assertThat(service.summary().getCurrentSession().getId()).isEqualTo(tenantSession.getId());
        assertThat(schoolDays.calendar(tenant, schoolA).day(LocalDate.of(2027, 3, 2)).schoolDay()).isTrue();

        // The school can make its own calendar again later; the returned session doesn't block it
        assertThat(ownJanuaryYear().getSchoolId()).isEqualTo(schoolA);
    }
}
