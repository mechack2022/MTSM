package com.school.attendance.codeset.service;

import com.school.attendance.codeset.dto.CodeSetResponse;
import com.school.attendance.codeset.dto.CreateCodeSetRequest;
import com.school.attendance.codeset.dto.CreateCodeValueRequest;
import com.school.attendance.codeset.entity.CodeSet;
import com.school.attendance.codeset.entity.CodeSetCategory;
import com.school.attendance.codeset.entity.CodeSetKind;
import com.school.attendance.codeset.entity.CodeSetPolicy;
import com.school.attendance.codeset.entity.CodeSetStatus;
import com.school.attendance.codeset.repository.CodeSetRepository;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.common.exception.DuplicateResourceException;
import com.school.attendance.school.repository.SchoolRepository;
import com.school.attendance.security.TenantContext;
import com.school.attendance.startup.GeneralCodeSetSeeder;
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
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

/**
 * General code sets exist once (no tenant), seeded at startup, kept by the platform admin and read
 * by every tenant; each tenant still owns its own lists.
 */
@DataJpaTest
@ActiveProfiles("test")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import({CodeSetService.class, CodeSetLookupService.class, GeneralCodeSetSeeder.class})
class GeneralCodeSetsIT {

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

    @MockBean TenantContext tenantContext;
    @MockBean SchoolRepository schoolRepository;

    @Autowired CodeSetService service;
    @Autowired CodeSetLookupService lookup;
    @Autowired GeneralCodeSetSeeder seeder;
    @Autowired CodeSetRepository sets;

    final UUID tenantA = UUID.randomUUID();
    final UUID tenantB = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        // Tenant A set up before general lists existed: its own Gender copy and an old Grade Scale
        service.createFromTemplate(tenantA, DefaultCodeSets.GENERAL_LISTS.stream()
                .filter(t -> t.code().equals("GENDER")).findFirst().orElseThrow());
        sets.save(CodeSet.builder().tenantId(tenantA).code("GRADE_SCALE").name("Grade Scale")
                .category(CodeSetCategory.ACADEMIC).kind(CodeSetKind.DEFAULT).policy(CodeSetPolicy.ENFORCED)
                .status(CodeSetStatus.PUBLISHED).publishedAt(LocalDateTime.now()).revision(1L).build());
        service.createFromTemplate(tenantA, DefaultCodeSets.findTemplate("TRANSPORT_MODE").orElseThrow());
        // …and a list of its own, which stays its own
        signInTenantAdmin(tenantA);
        service.createCodeSet(newSet("Bus Routes"));

        seeder.seed();
        seeder.seed(); // a restart changes nothing
    }

    @Test
    void generalListsExistOnce_andTenantCopiesAreArchived() {
        for (String code : DefaultCodeSets.GENERAL_CODES) {
            assertThat(sets.findByTenantIdIsNullAndCodeAndDeletedAtIsNull(code)).as(code).isPresent();
        }
        assertThat(sets.findAll().stream().filter(s -> s.getCode().equals("GENDER") && s.isGeneral())).hasSize(1);
        assertThat(sets.findByTenantIdAndCodeAndDeletedAtIsNull(tenantA, "GENDER").orElseThrow().getStatus())
                .isEqualTo(CodeSetStatus.ARCHIVED);
        assertThat(sets.findByTenantIdAndCodeAndDeletedAtIsNull(tenantA, "GRADE_SCALE").orElseThrow().getStatus())
                .isEqualTo(CodeSetStatus.ARCHIVED);
        assertThat(sets.findByTenantIdAndCodeAndDeletedAtIsNull(tenantA, "TRANSPORT_MODE").orElseThrow().getStatus())
                .isEqualTo(CodeSetStatus.ARCHIVED);
        assertThat(sets.findByTenantIdAndCodeAndDeletedAtIsNull(tenantA, "BUS_ROUTES").orElseThrow().getStatus())
                .isEqualTo(CodeSetStatus.PUBLISHED);
        // Every built-in list is general now, including the ones schools used to set up
        assertThat(DefaultCodeSets.GENERAL_CODES).contains("RESIDENCY_STATUS", "TRANSPORT_MODE", "STAFF_DEPARTMENT",
                "MEAL_PLAN", "NAP_SCHEDULE", "ATTENDANCE_SCHEDULE", "INCIDENT_TYPE");
    }

    @Test
    void everyTenantReadsTheGeneralLists_plusOnlyItsOwn() {
        signInTenantAdmin(tenantB);
        var b = lookup.lookupMany(List.of("GENDER", "TRANSPORT_MODE", "BUS_ROUTES"), null, false);
        assertThat(b).containsOnlyKeys("GENDER", "TRANSPORT_MODE");
        assertThat(b.get("GENDER").getOptions()).extracting("code").containsExactly("MALE", "FEMALE");
        lookup.requireValidCode("GENDER", "FEMALE", null, "Gender");
        assertThatThrownBy(() -> lookup.requireValidCode("GENDER", "UNKNOWN", null, "Gender"))
                .isInstanceOf(BusinessException.class);
        assertThat(lookup.labels(tenantB, null, List.of("GENOTYPE")).get("GENOTYPE")).containsEntry("SS", "SS");

        signInTenantAdmin(tenantA);
        var a = lookup.lookupMany(List.of("GENDER", "TRANSPORT_MODE", "BUS_ROUTES"), null, false);
        assertThat(a).containsOnlyKeys("GENDER", "TRANSPORT_MODE", "BUS_ROUTES");
        assertThat(lookup.bundle(null).getCodeSets()).containsKeys("GENDER", "QUALIFICATION", "TRANSPORT_MODE", "BUS_ROUTES");
    }

    @Test
    void theHubListsGeneralListsAsGeneral_andHidesTheOldCopy() {
        signInTenantAdmin(tenantA);
        List<CodeSetResponse> listed = service.listCodeSets(null, null, null);
        assertThat(listed.stream().filter(s -> s.getCode().equals("GENDER")))
                .singleElement().satisfies(s -> assertThat(s.isGeneral()).isTrue());
        assertThat(listed.stream().filter(s -> s.getCode().equals("TRANSPORT_MODE")))
                .singleElement().satisfies(s -> assertThat(s.isGeneral()).isTrue());
        assertThat(listed.stream().filter(s -> s.getCode().equals("BUS_ROUTES")))
                .singleElement().satisfies(s -> assertThat(s.isGeneral()).isFalse());

        signInTenantAdmin(tenantB);
        assertThat(service.listCodeSets(null, null, null)).allSatisfy(s -> assertThat(s.isGeneral()).isTrue());
    }

    @Test
    void aTenantCantChangeAGeneralList_orMakeItsOwnCopy() {
        signInTenantAdmin(tenantA);
        UUID gender = general("GENDER");
        assertThatThrownBy(() -> service.addValue(gender, value("Other")))
                .isInstanceOf(BusinessException.class).hasMessageContaining("general list");
        assertThatThrownBy(() -> service.archive(gender)).isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> service.createCodeSet(newSet("Gender")))
                .isInstanceOf(DuplicateResourceException.class).hasMessageContaining("general list");

        // Its own lists are still its own
        CodeSetResponse clubs = service.createCodeSet(newSet("Clubs"));
        assertThat(clubs.isGeneral()).isFalse();
    }

    @Test
    void thePlatformAdminKeepsTheGeneralLists_andEveryTenantSeesTheChange() {
        signInPlatformAdmin();
        UUID allergy = general("ALLERGY");
        service.addValue(allergy, value("Latex"));
        assertThat(service.listCodeSets(null, null, null)).allSatisfy(s -> assertThat(s.isGeneral()).isTrue());

        CodeSetResponse created = service.createCodeSet(newSet("Disability"));
        assertThat(created.isGeneral()).isTrue();
        assertThatThrownBy(() -> service.createCodeSet(newSet("Bus Routes")))
                .isInstanceOf(DuplicateResourceException.class).hasMessageContaining("in a tenant");

        signInTenantAdmin(tenantB);
        assertThat(lookup.lookup("ALLERGY", null, false).getOptions()).extracting("label").contains("Latex");
        assertThatThrownBy(() -> service.archive(created.getId())).isInstanceOf(BusinessException.class);
    }

    private UUID general(String code) {
        return sets.findByTenantIdIsNullAndCodeAndDeletedAtIsNull(code).orElseThrow().getId();
    }

    private static CreateCodeValueRequest value(String label) {
        return CreateCodeValueRequest.builder().label(label).build();
    }

    private static CreateCodeSetRequest newSet(String name) {
        return CreateCodeSetRequest.builder().name(name).category(CodeSetCategory.GENERAL)
                .policy(CodeSetPolicy.ENFORCED).values(new ArrayList<>(List.of(value("First")))).publish(true).build();
    }

    private void signInTenantAdmin(UUID tenant) {
        when(tenantContext.getCurrentTenantId()).thenReturn(Optional.of(tenant));
        when(tenantContext.getCurrentSchoolId()).thenReturn(Optional.empty());
        when(tenantContext.isTenantAdmin()).thenReturn(true);
        when(tenantContext.isPlatformAdmin()).thenReturn(false);
    }

    private void signInPlatformAdmin() {
        when(tenantContext.getCurrentTenantId()).thenReturn(Optional.empty());
        when(tenantContext.getCurrentSchoolId()).thenReturn(Optional.empty());
        when(tenantContext.isTenantAdmin()).thenReturn(false);
        when(tenantContext.isPlatformAdmin()).thenReturn(true);
    }
}
