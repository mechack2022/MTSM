package com.school.attendance.user.service;

import com.school.attendance.audit.entity.AuditLog;
import com.school.attendance.audit.mapper.AuditLogMapper;
import com.school.attendance.audit.service.AuditLogService;
import com.school.attendance.classmanagement.entity.ClassArm;
import com.school.attendance.classmanagement.repository.ClassArmRepository;
import com.school.attendance.codeset.service.CodeSetLookupService;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.common.exception.DuplicateResourceException;
import com.school.attendance.common.exception.ResourceNotFoundException;
import com.school.attendance.email.service.EmailService;
import com.school.attendance.email.service.EmailVerificationService;
import com.school.attendance.keycloak.KeycloakUserService;
import com.school.attendance.school.entity.School;
import com.school.attendance.school.service.SchoolTiers;
import com.school.attendance.security.TenantContext;
import com.school.attendance.teaching.service.TeacherSubjectService;
import com.school.attendance.user.dto.AppointeeDtos.*;
import com.school.attendance.user.entity.SchoolSection;
import com.school.attendance.user.entity.Staff;
import com.school.attendance.user.entity.StaffRole;
import com.school.attendance.user.entity.User;
import com.school.attendance.user.repository.StaffRepository;
import com.school.attendance.user.repository.UserRepository;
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

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doReturn;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** The tenant admin's Staff & Appointees page: who is listed, and appointing, editing, moving and suspending. */
@DataJpaTest
@ActiveProfiles("test")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import({AppointeeService.class, StaffService.class, UserContactRules.class, AuditLogService.class, AuditLogMapper.class})
class AppointeeServiceIT {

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

    @MockBean TenantContext context;
    @MockBean SchoolTiers tiers;
    @MockBean KeycloakUserService keycloak;
    @MockBean EmailService email;
    @MockBean EmailVerificationService verification;
    @MockBean CodeSetLookupService codes;
    @MockBean TeacherSubjectService teacherSubjects;
    @MockBean ClassArmRepository arms;
    @Autowired AppointeeService service;
    @Autowired StaffService staffService;
    @Autowired StaffRepository staff;
    @Autowired UserRepository users;
    @Autowired EntityManager em;
    @Autowired org.springframework.jdbc.core.JdbcTemplate jdbc;

    private final UUID tenant = UUID.randomUUID();
    private final UUID other = UUID.randomUUID();
    private User head;
    private School north;
    private School south;
    private School elsewhere;

    @BeforeEach
    void setUp() {
        head = User.builder().email("head@north.test").firstName("Ada").lastName("Obi").emailVerified(false).isPlatformAdmin(false).tenantId(tenant).build();
        em.persist(head);
        north = school(tenant, "North");
        south = school(tenant, "South");
        elsewhere = school(other, "Elsewhere");
        when(context.getCurrentTenantId()).thenReturn(Optional.of(tenant));
        when(context.getCurrentUserId()).thenReturn(Optional.of(UUID.randomUUID().toString()));
        when(tiers.offered(any())).thenReturn(List.of(SchoolSection.PRIMARY, SchoolSection.JUNIOR_SECONDARY, SchoolSection.SENIOR_SECONDARY));
        when(tiers.offered(south.getId())).thenReturn(List.of(SchoolSection.SENIOR_SECONDARY));
        when(keycloak.userExists(anyString())).thenReturn(true);
        when(keycloak.isWaitingForFirstPassword(anyString())).thenReturn(true);
        when(keycloak.getUserByEmail(anyString())).thenReturn(Optional.empty());
        when(keycloak.createUserWithTenantAndSchool(any(), any(), any(), any(), any(), any(), any())).thenAnswer(i -> UUID.randomUUID().toString());
    }

    private School school(UUID tenantId, String name) {
        School s = School.builder().tenantId(tenantId).name(name).campusCode(name).topology(School.Topology.STANDALONE)
                .schoolHeadUserId(head.getId()).seatCapacity(500).status(School.SchoolStatus.ACTIVE).build();
        em.persist(s);
        return s;
    }

    private Staff person(School school, String first, StaffRole job, String access, boolean signedIn) {
        Staff s = Staff.builder().tenantId(school.getTenantId()).schoolId(school.getId()).email(first.toLowerCase() + "@school.test")
                .firstName(first).lastName("Bello").schoolSection(SchoolSection.SENIOR_SECONDARY).primaryRole(job).accessRole(access)
                .employmentStatus("ACTIVE").userId(UUID.randomUUID()).accountActivatedAt(signedIn ? LocalDateTime.now() : null).build();
        em.persist(s);
        em.persist(User.builder().email(s.getEmail()).firstName(first).lastName("Bello").keycloakId(s.getUserId().toString())
                .emailVerified(false).isPlatformAdmin(false).tenantId(school.getTenantId()).build());
        em.flush();
        return s;
    }

    private List<AuditLog> trail() {
        return em.createQuery("from AuditLog a order by a.eventTimestamp", AuditLog.class).getResultList();
    }

    @Test
    void listsTheTenantsPeopleOnlyAndWhoStillHasToSignIn() {
        person(north, "Musa", StaffRole.PRINCIPAL, "PRINCIPAL", true);
        person(north, "Tobi", StaffRole.ENGLISH_TEACHER, "TEACHER", false);
        person(south, "Kemi", StaffRole.BURSAR, "STAFF", false);
        person(elsewhere, "Zara", StaffRole.PRINCIPAL, "PRINCIPAL", true);

        Overview o = service.overview();

        assertThat(o.people()).extracting(p -> p.school() + " " + p.name() + " " + p.jobLabel() + " " + p.appointee() + " " + p.status()).containsExactly(
                "North Ada Obi School Admin true PENDING", "North Musa Bello Principal true ACTIVE",
                "South Ada Obi School Admin true PENDING", "South Kemi Bello Bursar true PENDING",
                "North Tobi Bello " + StaffRole.ENGLISH_TEACHER.getDisplayName() + " false PENDING");
        assertThat(o.campuses()).extracting(c -> c.name() + " " + c.led()).containsExactlyInAnyOrder("North true", "South false");
        assertThat(o.campuses()).filteredOn(c -> c.name().equals("South")).singleElement().satisfies(c -> assertThat(c.jobs()).doesNotContain("HEAD_TEACHER"));
    }

    @Test
    void appointingMakesTheRecordTheLoginAndTheEmailWithoutShowingThePassword() {
        Result r = service.appoint(new Appoint("  Ngozi  Ann Eze ", "Ngozi@School.test", "08031234567", north.getId(), StaffRole.PRINCIPAL));

        assertThat(r.emailSent()).isTrue();
        assertThat(r.person().status()).isEqualTo("PENDING");
        Staff saved = staff.findById(r.person().id()).orElseThrow();
        assertThat(saved).extracting(Staff::getFirstName, Staff::getLastName, Staff::getEmail, Staff::getPhone, Staff::getAccessRole)
                .containsExactly("Ngozi Ann", "Eze", "ngozi@school.test", "+2348031234567", "PRINCIPAL");
        verify(keycloak).assignRealmRoleStrict(saved.getUserId().toString(), "principal");
        verify(email).sendStaffInvitationEmail(eq("ngozi@school.test"), any(), any(), any(), any(), any());
        assertThat(trail()).singleElement().satisfies(a -> {
            assertThat(a.getEventTitle()).isEqualTo("Leader appointed");
            assertThat(a.getUserRole()).isEqualTo("TENANT_ADMIN");
        });
    }

    @Test
    void refusesWhatIsNotTheirsToAppoint() {
        assertThatThrownBy(() -> service.appoint(new Appoint("A B", "a@b.test", "08031234567", elsewhere.getId(), StaffRole.PRINCIPAL)))
                .isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> service.appoint(new Appoint("A B", "a@b.test", "08031234567", north.getId(), StaffRole.ENGLISH_TEACHER)))
                .isInstanceOf(BusinessException.class).hasMessageContaining("added by the school");
        assertThatThrownBy(() -> service.appoint(new Appoint("A B", "a@b.test", "08031234567", south.getId(), StaffRole.HEAD_TEACHER)))
                .isInstanceOf(BusinessException.class).hasMessageContaining("no section");
        assertThatThrownBy(() -> service.appoint(new Appoint("A B", "HEAD@north.test", "08031234567", north.getId(), StaffRole.PRINCIPAL)))
                .isInstanceOf(DuplicateResourceException.class);
        when(keycloak.getUserByEmail("login@only.test")).thenReturn(Optional.of(new org.keycloak.representations.idm.UserRepresentation()));
        assertThatThrownBy(() -> service.appoint(new Appoint("A B", "login@only.test", "08031234567", north.getId(), StaffRole.PRINCIPAL)))
                .isInstanceOf(DuplicateResourceException.class);
        verify(keycloak, never()).createUserWithTenantAndSchool(any(), any(), any(), any(), any(), any(), any());
    }

    @Test
    void anotherTenantsPeopleAreNotFoundAndASchoolsTeachersAreLeftToIt() {
        UUID theirs = person(elsewhere, "Zara", StaffRole.PRINCIPAL, "PRINCIPAL", true).getId();
        UUID teacher = person(north, "Tobi", StaffRole.ENGLISH_TEACHER, "TEACHER", true).getId();
        Edit edit = new Edit("A B", "a@b.test", null, StaffRole.PRINCIPAL);
        Reassign move = new Reassign(north.getId(), StaffRole.BURSAR, null, false);

        assertThatThrownBy(() -> service.edit(theirs, edit)).isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> service.reassign(theirs, move)).isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> service.setSuspended(theirs, true)).isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> service.resend(theirs)).isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> service.edit(teacher, edit)).isInstanceOf(BusinessException.class).hasMessageContaining("managed by their school");
        assertThatThrownBy(() -> service.setSuspended(teacher, true)).isInstanceOf(BusinessException.class);
        UUID mine = person(north, "Musa", StaffRole.PRINCIPAL, "PRINCIPAL", true).getId();
        assertThatThrownBy(() -> service.reassign(mine, new Reassign(elsewhere.getId(), StaffRole.PRINCIPAL, null, false)))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void editingKeepsTheLoginInStep() {
        Staff musa = person(north, "Musa", StaffRole.VICE_PRINCIPAL, "HEAD_TEACHER", false);

        Result r = service.edit(musa.getId(), new Edit("Musa Ali Bello", "musa.new@school.test", "08031234567", StaffRole.PRINCIPAL));

        String login = musa.getUserId().toString();
        verify(keycloak).updateUserProfile(login, "musa.new@school.test", "Musa Ali", "Bello");
        verify(keycloak).replaceRealmRole(eq(login), eq("principal"), any());
        assertThat(r.emailSent()).isTrue();
        assertThat(musa.getAccessRole()).isEqualTo("PRINCIPAL");
        assertThat(users.findByKeycloakId(login).orElseThrow()).extracting(User::getEmail, User::getFirstName, User::getPhone)
                .containsExactly("musa.new@school.test", "Musa Ali", "+2348031234567");
        assertThat(trail()).singleElement().satisfies(a -> assertThat(a.getChangeTo()).contains("Principal").contains("musa.new@school.test"));
    }

    @Test
    void someoneWhoSignedInKeepsTheirEmailAndPassword() {
        Staff musa = person(north, "Musa", StaffRole.PRINCIPAL, "PRINCIPAL", true);

        assertThatThrownBy(() -> service.edit(musa.getId(), new Edit("Musa Bello", "x@school.test", null, StaffRole.PRINCIPAL)))
                .isInstanceOf(BusinessException.class).hasMessageContaining("already signs in");
        assertThat(service.resend(musa.getId()).emailSent()).isFalse();
        verify(keycloak, never()).setUserPassword(any(), any(), anyBoolean());
    }

    @Test
    void movingChangesTheSchoolTheJobAndTheLoginAndTellsThem() {
        Staff musa = person(north, "Musa", StaffRole.HEAD_TEACHER, "HEAD_TEACHER", true);

        service.reassign(musa.getId(), new Reassign(south.getId(), StaffRole.PRINCIPAL, "Keys handed to Ada", true));

        String login = musa.getUserId().toString();
        assertThat(musa.getSchoolId()).isEqualTo(south.getId());
        assertThat(musa.getDateOfEmployment()).isEqualTo(LocalDate.now().plusDays(1));
        assertThat(musa.getAccessRole()).isEqualTo("PRINCIPAL");
        verify(keycloak).setUserAttribute(login, "school_id", south.getId().toString());
        verify(keycloak).replaceRealmRole(eq(login), eq("principal"), any());
        assertThat(trail()).singleElement().satisfies(a -> {
            assertThat(a.getChangeFrom()).isEqualTo("Head Teacher, North");
            assertThat(a.getChangeTo()).isEqualTo("Principal, South");
            assertThat(a.getChangeReason()).isEqualTo("Keys handed to Ada");
        });
        verify(email, never()).sendTextEmail(any(), any(), any()); // only once it is saved
        org.springframework.test.context.transaction.TestTransaction.flagForCommit();
        org.springframework.test.context.transaction.TestTransaction.end();
        verify(email).sendTextEmail(eq("musa@school.test"), any(), contains("Principal of South"));
        verify(email).sendTextEmail(eq("head@north.test"), any(), contains("Musa Bello"));
        jdbc.execute("truncate staff, users, schools, audit_logs cascade"); // this one was really saved
    }

    @Test
    void someoneWhoStillLeadsAClassCannotMove() {
        Staff musa = person(north, "Musa", StaffRole.PRINCIPAL, "PRINCIPAL", true);
        ClassArm arm = new ClassArm();
        arm.setFullName("SSS 1A");
        doReturn(List.of(arm)).when(arms).findBySchoolIdAndLeadCaregiver(north.getId(), musa.getId());

        assertThatThrownBy(() -> service.reassign(musa.getId(), new Reassign(south.getId(), StaffRole.PRINCIPAL, null, true)))
                .isInstanceOf(BusinessException.class).hasMessageContaining("class teacher of SSS 1A");
        assertThat(musa.getSchoolId()).isEqualTo(north.getId());
        // A Registrar's login has no class register
        assertThatThrownBy(() -> service.reassign(musa.getId(), new Reassign(north.getId(), StaffRole.REGISTRAR, null, false)))
                .isInstanceOf(BusinessException.class).hasMessageContaining("before they become Registrar");
        service.reassign(musa.getId(), new Reassign(north.getId(), StaffRole.VICE_PRINCIPAL, null, false)); // another office, same school
        assertThat(musa.getAccessRole()).isEqualTo("HEAD_TEACHER");
        verify(keycloak, never()).setUserAttribute(any(), any(), any());
    }

    @Test
    void aTeacherAlreadyInTheSystemIsAppointedOnTheSameRecordAndLogin() {
        Staff tobi = person(north, "Tobi", StaffRole.ENGLISH_TEACHER, "TEACHER", true);
        ClassArm arm = new ClassArm();
        arm.setFullName("SSS 1A");
        doReturn(List.of(arm)).when(arms).findBySchoolIdAndLeadCaregiver(north.getId(), tobi.getId());

        Result r = service.appointExisting(tobi.getId(), new AppointExisting(north.getId(), StaffRole.PRINCIPAL)); // keeps the class

        assertThat(r.person().id()).isEqualTo(tobi.getId());
        assertThat(r.person().appointee()).isTrue();
        assertThat(r.person().status()).isEqualTo("ACTIVE");
        assertThat(r.emailSent()).isNull();
        verify(keycloak).replaceRealmRole(eq(tobi.getUserId().toString()), eq("principal"), any());
        verify(keycloak, never()).createUserWithTenantAndSchool(any(), any(), any(), any(), any(), any(), any());
        verify(keycloak, never()).setUserPassword(any(), any(), anyBoolean());
        assertThat(staff.findAll()).hasSize(1);
        assertThat(trail()).singleElement().satisfies(a -> {
            assertThat(a.getEventTitle()).isEqualTo("Leader appointed");
            assertThat(a.getChangeTo()).isEqualTo("Principal, North");
        });
        assertThatThrownBy(() -> service.appointExisting(tobi.getId(), new AppointExisting(south.getId(), StaffRole.PRINCIPAL)))
                .isInstanceOf(BusinessException.class).hasMessageContaining("class teacher of SSS 1A");
    }

    @Test
    void appointingStaffWithoutALoginMakesOneAndAnotherTenantsStaffAreNotFound() {
        Staff kemi = person(north, "Kemi", StaffRole.ENGLISH_TEACHER, "TEACHER", false);
        kemi.setUserId(null);

        Result r = service.appointExisting(kemi.getId(), new AppointExisting(south.getId(), StaffRole.BURSAR));

        assertThat(r.emailSent()).isTrue();
        assertThat(kemi.getSchoolId()).isEqualTo(south.getId());
        verify(keycloak).assignRealmRoleStrict(kemi.getUserId().toString(), "staff");
        UUID theirs = person(elsewhere, "Zara", StaffRole.ENGLISH_TEACHER, "TEACHER", true).getId();
        assertThatThrownBy(() -> service.appointExisting(theirs, new AppointExisting(north.getId(), StaffRole.PRINCIPAL)))
                .isInstanceOf(ResourceNotFoundException.class);
        Staff gone = person(north, "Sule", StaffRole.ENGLISH_TEACHER, "TEACHER", true);
        gone.setEmploymentStatus("TERMINATED");
        assertThatThrownBy(() -> service.appointExisting(gone.getId(), new AppointExisting(north.getId(), StaffRole.PRINCIPAL)))
                .isInstanceOf(BusinessException.class);
    }

    @Test
    void aSchoolCannotGiveASeniorOfficeButKeepsTheLeadersItHas() {
        assertThat(staffService.getRolesForSection(SchoolSection.JUNIOR_SECONDARY)).contains(StaffRole.FORM_TUTOR, StaffRole.HEAD_OF_DEPARTMENT)
                .doesNotContainAnyElementsOf(StaffRole.SENIOR_OFFICES);
        Staff tobi = person(north, "Tobi", StaffRole.ENGLISH_TEACHER, "TEACHER", true);
        assertThatThrownBy(() -> staffService.updateStaff(tobi.getId(), north.getId(), UUID.randomUUID(),
                com.school.attendance.user.dto.UpdateStaffRequest.builder().primaryRole(StaffRole.BURSAR).build()))
                .isInstanceOf(BusinessException.class).hasMessageContaining("Tenant Admin");
        Staff musa = person(north, "Musa", StaffRole.PRINCIPAL, "PRINCIPAL", true);
        staffService.updateStaff(musa.getId(), north.getId(), UUID.randomUUID(),
                com.school.attendance.user.dto.UpdateStaffRequest.builder().primaryRole(StaffRole.PRINCIPAL).firstName("Moses").build());
        assertThat(musa.getFirstName()).isEqualTo("Moses");
    }

    @Test
    void aTrcnTickBelongsToTheNumberThatWasChecked() {
        Staff tobi = person(north, "Tobi", StaffRole.ENGLISH_TEACHER, "TEACHER", true);
        tobi.setTrcnLicenseNumber(null);
        assertThatThrownBy(() -> trcn(tobi, null, true)).isInstanceOf(BusinessException.class).hasMessageContaining("TRCN number");
        trcn(tobi, " TRCN/1 ", true);
        assertThat(tobi.getTrcnLicenseNumber()).isEqualTo("TRCN/1");
        assertThat(tobi.getTrcnVerified()).isTrue();
        trcn(tobi, "TRCN/1", null);
        assertThat(tobi.getTrcnVerified()).isTrue();
        trcn(tobi, "TRCN/2", null);
        assertThat(tobi.getTrcnVerified()).isFalse();
    }

    private void trcn(Staff s, String number, Boolean verified) {
        staffService.updateStaff(s.getId(), north.getId(), UUID.randomUUID(),
                com.school.attendance.user.dto.UpdateStaffRequest.builder().trcnLicenseNumber(number).trcnVerified(verified).build());
    }

    @Test
    void suspendingStopsTheLoginAndRestoringOpensIt() {
        Staff musa = person(north, "Musa", StaffRole.PRINCIPAL, "PRINCIPAL", true);
        String login = musa.getUserId().toString();

        assertThat(service.setSuspended(musa.getId(), true).person().status()).isEqualTo("SUSPENDED");
        verify(keycloak).disableUser(login);
        assertThat(service.overview().campuses()).noneMatch(Campus::led);
        assertThat(service.setSuspended(musa.getId(), false).person().status()).isEqualTo("ACTIVE");
        verify(keycloak).enableUser(login);
        assertThat(Set.copyOf(trail().stream().map(AuditLog::getEventTitle).toList())).containsExactlyInAnyOrder("Leader suspended", "Leader restored");
    }

    @Test
    void aSchoolAdminWhoNeverOpenedTheirLinkGetsItAgain() {
        assertThat(service.resend(head.getId()).emailSent()).isTrue();
        verify(verification).resendVerificationEmail(eq("head@north.test"), any());
    }

    @Test
    void aStaffNumberIsNeverGivenTwice() {
        Result first = service.appoint(new Appoint("A One", "one@school.test", "08031234561", south.getId(), StaffRole.BURSAR));
        service.appoint(new Appoint("A Two", "two@school.test", "08031234562", south.getId(), StaffRole.REGISTRAR));
        staff.findById(first.person().id()).orElseThrow().softDelete(UUID.randomUUID());
        em.flush();

        service.appoint(new Appoint("A Three", "three@school.test", "08031234563", south.getId(), StaffRole.PRINCIPAL));
        em.flush();

        assertThat(staff.findAll()).extracting(Staff::getStaffNumber).doesNotHaveDuplicates().hasSize(3);
    }
}
