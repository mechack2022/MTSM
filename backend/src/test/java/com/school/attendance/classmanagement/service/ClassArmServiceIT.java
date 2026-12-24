package com.school.attendance.classmanagement.service;

import com.school.attendance.audit.repository.AuditLogRepository;
import com.school.attendance.classmanagement.dto.ArmActor;
import com.school.attendance.classmanagement.dto.CreateClassArmRequest;
import com.school.attendance.classmanagement.dto.EligibleLead;
import com.school.attendance.classmanagement.dto.UpdateClassArmRequest;
import com.school.attendance.classmanagement.entity.ArmName;
import com.school.attendance.classmanagement.entity.ClassName;
import com.school.attendance.classmanagement.repository.ClassArmRepository;
import com.school.attendance.school.service.SchoolTiers;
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

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Class teachers: who can be picked, one class each, removing, staff who leave, the audit log; rooms. */
@DataJpaTest
@ActiveProfiles("test")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import({ClassArmService.class, com.school.attendance.audit.service.AuditLogService.class, com.school.attendance.audit.mapper.AuditLogMapper.class})
class ClassArmServiceIT {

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

    @MockBean SchoolTiers schoolTiers;
    @Autowired ClassArmService service;
    @Autowired ClassArmRepository arms;
    @Autowired StaffRepository staff;
    @Autowired AuditLogRepository auditLogs;

    final UUID tenant = UUID.randomUUID();
    final UUID school = UUID.randomUUID();
    final ArmActor admin = new ArmActor(UUID.randomUUID(), "Mrs. Admin", "SCHOOL_ADMIN");
    Staff grace, musa, newbie, gone;

    @BeforeEach
    void setUp() {
        grace = staff.save(person("Grace", "Udo", "ACTIVE", true));
        musa = staff.save(person("Musa", "Bello", "ON_LEAVE", true));
        newbie = staff.save(person("New", "Teacher", "ACTIVE", false)); // hasn't signed in yet
        gone = staff.save(person("Former", "Teacher", "TERMINATED", true));
    }

    @Test
    void anyoneStillAtTheSchoolCanLeadOneClassAndTheLeadCanBeRemoved() {
        var a = service.createClassArm(school, tenant, admin.userId(), create(ArmName.values()[0], newbie.getId(), "Room J-204"), admin);
        assertThat(a.getLeadCaregiverName()).isEqualTo("New Teacher");
        assertThat(a.getLeadCaregiverSignedIn()).isFalse();
        assertThat(a.getRoom()).isEqualTo("Room J-204");

        List<EligibleLead> list = service.getEligibleStaffForSection(school, SchoolSection.JUNIOR_SECONDARY);
        assertThat(list).extracting(EligibleLead::fullName).containsExactly("Musa Bello", "New Teacher", "Grace Udo"); // not the terminated
        assertThat(list).filteredOn(l -> l.id().equals(newbie.getId())).singleElement()
                .satisfies(l -> assertThat(l.leadsArmId()).isEqualTo(a.getId()));
        assertThat(list).filteredOn(l -> l.id().equals(musa.getId())).singleElement().satisfies(l -> assertThat(l.onLeave()).isTrue());

        // One class each; terminated staff can't lead
        assertThatThrownBy(() -> service.createClassArm(school, tenant, admin.userId(), create(ArmName.values()[1], newbie.getId(), null), admin))
                .hasMessageContaining("can only lead one class");
        assertThatThrownBy(() -> service.createClassArm(school, tenant, admin.userId(), create(ArmName.values()[1], gone.getId(), null), admin))
                .hasMessageContaining("terminated");

        // Changing the lead, then removing it ("assign later"); capacity up to 60
        UpdateClassArmRequest change = new UpdateClassArmRequest();
        change.setLeadCaregiverId(grace.getId());
        change.setCapacity(35);
        var changed = service.updateClassArm(a.getId(), school, admin.userId(), change, admin);
        assertThat(changed.getLeadCaregiverName()).isEqualTo("Grace Udo");
        assertThat(changed.getCapacity()).isEqualTo(35);
        assertThat(changed.getRoom()).isEqualTo("Room J-204"); // kept

        UpdateClassArmRequest remove = new UpdateClassArmRequest();
        remove.setRemoveLeadCaregiver(true);
        remove.setRoom(" ");
        var removed = service.updateClassArm(a.getId(), school, admin.userId(), remove, admin);
        assertThat(removed.getLeadCaregiverId()).isNull();
        assertThat(removed.getRoom()).isNull();

        TestTransaction.flagForCommit();
        TestTransaction.end();
        assertThat(auditLogs.findAll()).filteredOn(l -> school.equals(l.getSchoolId())).extracting(l -> l.getEventTitle())
                .containsExactlyInAnyOrder("Class teacher assigned", "Class teacher changed", "Class teacher removed");
    }

    @Test
    void aTeacherWhoLeavesNoLongerLeadsTheirClass() {
        var a = service.createClassArm(school, tenant, admin.userId(), create(ArmName.values()[0], grace.getId(), null), admin);
        List<String> released = service.releaseLeader(grace, "terminated", admin);
        assertThat(released).containsExactly(a.getFullName());
        assertThat(arms.findById(a.getId()).orElseThrow().getLeadCaregiverId()).isNull();
        assertThat(service.releaseLeader(grace, "terminated", admin)).isEmpty();
    }

    @Test
    void onlyAnEmptyClassCanBeDeactivated() {
        var a = service.createClassArm(school, tenant, admin.userId(), create(ArmName.values()[0], null, null), admin);
        var arm = arms.findById(a.getId()).orElseThrow();
        arm.setCurrentEnrollment(2);
        arms.save(arm);
        UpdateClassArmRequest off = new UpdateClassArmRequest();
        off.setIsActive(false);
        assertThatThrownBy(() -> service.updateClassArm(a.getId(), school, admin.userId(), off, admin))
                .hasMessageContaining("has 2 learner(s). Move them to another class before deactivating it.");

        arm.setCurrentEnrollment(0);
        arms.save(arm);
        assertThat(service.updateClassArm(a.getId(), school, admin.userId(), off, admin).getIsActive()).isFalse();
        UpdateClassArmRequest on = new UpdateClassArmRequest();
        on.setIsActive(true);
        assertThat(service.updateClassArm(a.getId(), school, admin.userId(), on, admin).getIsActive()).isTrue();
    }

    private CreateClassArmRequest create(ArmName name, UUID lead, String room) {
        CreateClassArmRequest r = new CreateClassArmRequest();
        r.setSchoolSection(SchoolSection.JUNIOR_SECONDARY);
        r.setClassName(ClassName.JSS_1);
        r.setArmName(name);
        r.setCapacity(30);
        r.setLeadCaregiverId(lead);
        r.setRoom(room);
        r.setIsActive(true);
        return r;
    }

    private Staff person(String first, String last, String status, boolean signedIn) {
        return Staff.builder().schoolId(school).tenantId(tenant).userId(UUID.randomUUID()).email(first.toLowerCase() + "." + last.toLowerCase() + "@school.ng")
                .firstName(first).lastName(last).schoolSection(SchoolSection.JUNIOR_SECONDARY).primaryRole(StaffRole.FORM_TUTOR)
                .employmentStatus(status).trcnVerified(false).accountProvisioned(true)
                .accountActivatedAt(signedIn ? LocalDateTime.now() : null).build();
    }
}
