package com.school.attendance.tenant.service;

import com.school.attendance.audit.dto.AuditLogResponse;
import com.school.attendance.audit.entity.AuditLog;
import com.school.attendance.audit.enums.AuditLogCategory;
import com.school.attendance.audit.mapper.AuditLogMapper;
import com.school.attendance.audit.service.AuditLogService;
import com.school.attendance.email.service.EmailVerificationService;
import com.school.attendance.keycloak.KeycloakUserService;
import com.school.attendance.school.entity.School;
import com.school.attendance.tenant.dto.TenantDashboardResponse;
import com.school.attendance.tenant.entity.Tenant;
import com.school.attendance.user.entity.SchoolSection;
import com.school.attendance.user.entity.Staff;
import com.school.attendance.user.entity.StaffRole;
import com.school.attendance.user.entity.User;
import com.school.attendance.user.service.UserContactRules;
import jakarta.persistence.EntityManager;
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
import org.testcontainers.containers.PostgreSQLContainer;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/** The figures and latest updates on the tenant admin's dashboard. */
@DataJpaTest
@ActiveProfiles("test")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import({TenantService.class, AuditLogService.class, AuditLogMapper.class})
class TenantDashboardIT {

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

    @MockBean UserContactRules contactRules;
    @MockBean KeycloakUserService keycloak;
    @MockBean EmailVerificationService emailVerification;
    @Autowired TenantService tenants;
    @Autowired AuditLogService audit;
    @Autowired EntityManager em;

    private UUID owner;
    private UUID tenant;
    private School north;
    private School south;

    @BeforeEach
    void setUp() {
        User u = User.builder().email("owner@group.test").firstName("Ada").lastName("Obi").emailVerified(true).isPlatformAdmin(false).build();
        em.persist(u);
        owner = u.getId();
        tenant = tenant("GRP");
        north = school(tenant, "North", School.SchoolStatus.ACTIVE, 40);
        south = school(tenant, "South", School.SchoolStatus.INACTIVE, 7);
    }

    private UUID tenant(String code) {
        Tenant t = Tenant.builder().code(code).name(code + " Group").contactUserId(owner).studentQuota(100).build();
        em.persist(t);
        return t.getId();
    }

    private School school(UUID tenantId, String name, School.SchoolStatus status, int learners) {
        School s = School.builder().tenantId(tenantId).name(name).campusCode(name).topology(School.Topology.STANDALONE)
                .schoolHeadUserId(owner).seatCapacity(5000).currentStudents(learners).status(status).build();
        em.persist(s);
        return s;
    }

    private Staff staff(School school, StaffRole job, String access, String status) {
        Staff s = Staff.builder().tenantId(school.getTenantId()).schoolId(school.getId()).email(UUID.randomUUID() + "@school.test")
                .firstName("A").lastName("B").schoolSection(SchoolSection.PRIMARY).primaryRole(job).accessRole(access).employmentStatus(status).build();
        em.persist(s);
        return s;
    }

    @Test
    void countsTheTeachersWhoWorkThereNow() {
        staff(north, StaffRole.ENGLISH_TEACHER, "TEACHER", "ACTIVE");
        staff(north, StaffRole.ENGLISH_TEACHER, null, "ON_LEAVE"); // added before access was recorded
        staff(north, StaffRole.ENGLISH_TEACHER, "TEACHER", "TERMINATED");
        staff(north, StaffRole.ENGLISH_TEACHER, "TEACHER", "ACTIVE").softDelete(owner);
        staff(north, StaffRole.BURSAR, "STAFF", "ACTIVE");
        staff(north, StaffRole.PRINCIPAL, "PRINCIPAL", "ACTIVE");
        staff(south, StaffRole.PRIMARY_EDUCATOR, "TEACHER", "ACTIVE");
        staff(school(tenant("OTH"), "Elsewhere", School.SchoolStatus.ACTIVE, 9), StaffRole.ENGLISH_TEACHER, "TEACHER", "ACTIVE");
        em.flush();

        TenantDashboardResponse d = tenants.getTenantDashboard(tenant);

        assertThat(d.schools()).extracting(s -> s.name() + " " + s.currentTeachers()).containsExactly("North 2", "South 1");
        assertThat(d.statistics().totalCurrentTeachers()).isEqualTo(3);
        assertThat(d.statistics().teachersOnLeave()).isEqualTo(1);
        assertThat(d.statistics().schoolLeaders()).isEqualTo(1);
        assertThat(d.statistics().totalSchools()).isEqualTo(2);
        assertThat(d.statistics().activeSchools()).isEqualTo(1);
        assertThat(d.statistics().totalCurrentStudents()).isEqualTo(47);
        assertThat(d.statistics().remainingQuota()).isEqualTo(53);
    }

    @Test
    void theLatestUpdatesAreTheTenantsOwnAndNameTheirSchool() {
        log(tenant, north.getId(), "Older", 2);
        log(tenant, south.getId(), "Newest", 0);
        log(tenant("OTH"), UUID.randomUUID(), "Someone else's", 1);
        em.flush();

        List<AuditLogResponse> rows = audit.getAuditLogs(tenant, null, null, null, null, 0, 3).getContent();

        assertThat(rows).extracting(AuditLogResponse::getEventTitle).containsExactly("Newest", "Older");
        assertThat(rows).extracting(AuditLogResponse::getSchoolId).containsExactly(south.getId(), north.getId());
        assertThat(audit.getAuditLogs(tenant, " newest ", null, null, null, 0, 3).getContent()).hasSize(1);
        assertThat(audit.getAuditLogs(tenant, null, AuditLogCategory.AUDIT_TRAIL, north.getId(), "INFO", 0, 3).getContent()).hasSize(1);
    }

    private void log(UUID tenantId, UUID schoolId, String title, int hoursAgo) {
        em.persist(AuditLog.builder().tenantId(tenantId).schoolId(schoolId).userName("Ada").userRole("SCHOOL_ADMIN")
                .category(AuditLogCategory.AUDIT_TRAIL).eventTitle(title).isSystemGenerated(false)
                .eventTimestamp(LocalDateTime.now().minusHours(hoursAgo)).build());
    }
}
