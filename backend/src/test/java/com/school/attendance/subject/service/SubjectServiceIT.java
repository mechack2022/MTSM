package com.school.attendance.subject.service;

import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.security.TenantContext;
import com.school.attendance.subject.dto.SubjectDtos.*;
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

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

/** The tenant catalogue, what a school inherits, and what a school may change. */
@DataJpaTest
@ActiveProfiles("test")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import(SubjectService.class)
class SubjectServiceIT {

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
    @Autowired SubjectService service;

    final UUID tenant = UUID.randomUUID();
    final UUID schoolA = UUID.randomUUID();
    final UUID schoolB = UUID.randomUUID();

    @BeforeEach
    void login() {
        when(ctx.getCurrentTenantId()).thenReturn(Optional.of(tenant));
        when(ctx.getCurrentUserId()).thenReturn(Optional.of("tester"));
        asSchool(schoolA);
    }

    void asSchool(UUID school) {
        when(ctx.getCurrentSchoolId()).thenReturn(Optional.of(school));
    }

    TenantSubject tenantByCode(String code) {
        return service.tenantCatalogue().stream().filter(s -> s.code().equals(code)).findFirst().orElseThrow();
    }

    SchoolSubject schoolByCode(String code) {
        return service.schoolSubjects().stream().filter(s -> s.code().equals(code)).findFirst().orElseThrow();
    }

    @Test
    void theCatalogueStartsFromTheStandardListOnceWithCoreLocked() {
        List<TenantSubject> first = service.tenantCatalogue();
        assertThat(first).hasSize(DefaultSubjects.ALL.size());
        assertThat(service.tenantCatalogue()).hasSize(first.size()); // not seeded twice
        assertThat(tenantByCode("JSS_MATH").locked()).isTrue();
        assertThat(tenantByCode("JSS_FRN").locked()).isFalse();
        assertThat(first).extracting(TenantSubject::section)
                .contains("EARLY_YEARS", "PRIMARY", "JUNIOR_SECONDARY", "SENIOR_SECONDARY");
    }

    @Test
    void aSchoolInheritsAndChangesOnlyWhatIsNotLocked() {
        UUID french = tenantByCode("JSS_FRN").id();
        UUID maths = tenantByCode("JSS_MATH").id();

        assertThat(schoolByCode("JSS_FRN").source()).isEqualTo("INHERITED");
        assertThat(schoolByCode("JSS_MATH").source()).isEqualTo("LOCKED");

        SchoolSubject off = service.setSchoolSetting(french, new SchoolSettingRequest(false, null));
        assertThat(off.offered()).isFalse();
        assertThat(off.source()).isEqualTo("CHANGED");
        assertThatThrownBy(() -> service.setSchoolSetting(maths, new SchoolSettingRequest(false, null)))
                .isInstanceOf(BusinessException.class).hasMessageContaining("locked");

        // the other school still inherits French; the tenant sees one school not offering it
        asSchool(schoolB);
        assertThat(schoolByCode("JSS_FRN").offered()).isTrue();
        assertThat(tenantByCode("JSS_FRN").schoolsNotOffering()).isEqualTo(1);

        // back to the tenant's setting removes the change
        asSchool(schoolA);
        SchoolSubject back = service.setSchoolSetting(french, new SchoolSettingRequest(true, null));
        assertThat(back.source()).isEqualTo("INHERITED");

        SchoolSubject retimed = service.setSchoolSetting(french, new SchoolSettingRequest(true, 4));
        assertThat(retimed.periodsPerWeek()).isEqualTo(4);
        assertThat(retimed.tenantPeriods()).isEqualTo(2);
        assertThatThrownBy(() -> service.setSchoolSetting(french, new SchoolSettingRequest(true, 40)))
                .isInstanceOf(BusinessException.class);
    }

    @Test
    void aSchoolAddsItsOwnSubjectThatOtherSchoolsDoNotSee() {
        SchoolSubject robotics = service.createSchoolSubject(new SubjectRequest(null, "Robotics", "Build and code robots",
                "smart_toy", "JUNIOR_SECONDARY", "ELECTIVE", "STEM", 2, true, null));
        assertThat(robotics.source()).isEqualTo("SCHOOL");
        assertThat(robotics.code()).isEqualTo("JSS_ROBOTICS");

        assertThatThrownBy(() -> service.createSchoolSubject(new SubjectRequest(null, "General Mathematics", null, null,
                "JUNIOR_SECONDARY", "CORE", "STEM", 5, false, null)))
                .isInstanceOf(BusinessException.class).hasMessageContaining("already has");

        asSchool(schoolB);
        assertThat(service.schoolSubjects()).extracting(SchoolSubject::code).doesNotContain("JSS_ROBOTICS");
        assertThat(service.tenantCatalogue()).extracting(TenantSubject::code).doesNotContain("JSS_ROBOTICS");
        assertThatThrownBy(() -> service.updateSchoolSubject(robotics.id(), new SubjectRequest(null, "Robots", null, null,
                null, null, null, null, null, null))).isInstanceOf(RuntimeException.class);
    }

    @Test
    void aRetiredTenantSubjectLeavesEverySchoolAndCodesAreNeverReused() {
        TenantSubject added = service.createTenantSubject(new SubjectRequest(null, "Coding Club", null, null,
                "PRIMARY", "ELECTIVE", "STEM", 1, false, false));
        assertThat(added.code()).isEqualTo("PRI_COD_CLU");
        service.setTenantSubjectActive(added.id(), false);
        assertThat(service.schoolSubjects()).extracting(SchoolSubject::id).doesNotContain(added.id());

        TenantSubject again = service.createTenantSubject(new SubjectRequest(null, "Coding Club", null, null,
                "PRIMARY", "ELECTIVE", "STEM", 1, false, false));
        assertThat(again.code()).isEqualTo("PRI_COD_CLU_2");
        assertThatThrownBy(() -> service.setTenantSubjectActive(added.id(), true))
                .isInstanceOf(BusinessException.class).hasMessageContaining("already has");
    }
}
