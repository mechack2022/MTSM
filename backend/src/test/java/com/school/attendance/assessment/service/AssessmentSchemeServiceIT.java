package com.school.attendance.assessment.service;

import com.school.attendance.assessment.dto.AssessmentDtos.*;
import com.school.attendance.assessment.entity.AssessmentScheme.Band;
import com.school.attendance.assessment.entity.AssessmentScheme.Component;
import com.school.attendance.assessment.repository.AssessmentSchemeRepository;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.security.TenantContext;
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

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

/** Assessment set-up: the standard start, the checks, a school's own version, locking and going back. */
@DataJpaTest
@ActiveProfiles("test")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import({com.school.attendance.school.service.SchoolTiers.class, AssessmentSchemeService.class})
class AssessmentSchemeServiceIT {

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
    @MockBean com.school.attendance.school.repository.SchoolRepository schools;
    @Autowired AssessmentSchemeService service;
    @Autowired AssessmentSchemeRepository repo;
    @Autowired EntityManager em;

    final UUID tenant = UUID.randomUUID();
    final UUID school = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        when(ctx.getCurrentTenantId()).thenReturn(Optional.of(tenant));
        when(ctx.getCurrentSchoolId()).thenReturn(Optional.of(school));
        when(ctx.getCurrentUserId()).thenReturn(Optional.of("tester"));
    }

    TenantScheme tenantSection(String section) {
        return service.tenantSchemes().stream().filter(t -> t.scheme().section().equals(section)).findFirst().orElseThrow();
    }

    @Test
    void eachSectionStartsFromTheStandardAndReadsBackFromTheDatabase() {
        List<TenantScheme> all = service.tenantSchemes();
        assertThat(all).hasSize(4);
        em.flush();
        em.clear(); // read the JSON columns back from the database
        Scheme ey = tenantSection("EARLY_YEARS").scheme();
        assertThat(ey.mode()).isEqualTo("RATINGS");
        assertThat(ey.ratingLevels()).extracting(l -> l.label()).containsExactly("Emerging", "Developing", "Secure", "Exceeding");
        Scheme sss = tenantSection("SENIOR_SECONDARY").scheme();
        assertThat(sss.mode()).isEqualTo("SCORES");
        assertThat(sss.components()).extracting(Component::maxScore).containsExactly(20, 20, 60);
        assertThat(sss.bands().get(0)).isEqualTo(new Band("A1", 75, 100, "Excellent"));
        assertThat(tenantSection("PRIMARY").scheme().bands()).extracting(Band::grade).containsExactly("A", "B", "C", "D", "E", "F");
        assertThat(service.tenantSchemes()).hasSize(4); // not seeded twice
    }

    @Test
    void theChecksHold() {
        assertThatThrownBy(() -> service.updateTenantScheme("PRIMARY", new SchemeRequest(null, null,
                List.of(new Component(null, "CA", 30), new Component(null, "Exam", 60)), null, null, null)))
                .isInstanceOf(BusinessException.class).hasMessageContaining("add up to 100").hasMessageContaining("90");
        assertThatThrownBy(() -> service.updateTenantScheme("PRIMARY", new SchemeRequest(null, null, null,
                List.of(new Band("A", 70, 100, "Excellent"), new Band("F", 0, 59, "Fail")), null, null)))
                .isInstanceOf(BusinessException.class).hasMessageContaining("marks 60 to 69");
        assertThatThrownBy(() -> service.updateTenantScheme("PRIMARY", new SchemeRequest(null, null, null,
                List.of(new Band("A", 60, 100, "Excellent"), new Band("F", 0, 69, "Fail")), null, null)))
                .isInstanceOf(BusinessException.class).hasMessageContaining("Two grades cover");
        assertThatThrownBy(() -> service.updateTenantScheme("PRIMARY", new SchemeRequest("RATINGS", null, null, null, null, null)))
                .isInstanceOf(BusinessException.class).hasMessageContaining("Only Early Years");
        assertThatThrownBy(() -> service.updateTenantScheme("PRIMARY", new SchemeRequest(null, 42, null, null, null, null)))
                .isInstanceOf(BusinessException.class).hasMessageContaining("falls inside grade E");

        // A good change: three CAs of 10 and an exam of 70; codes are made from the names
        TenantScheme t = service.updateTenantScheme("PRIMARY", new SchemeRequest(null, null,
                List.of(new Component(null, "Test 1", 10), new Component(null, "Test 2", 10), new Component(null, "Project", 10),
                        new Component(null, "Exam", 70)), null, null, null));
        assertThat(t.scheme().components()).extracting(Component::code).containsExactly("TEST_1", "TEST_2", "PROJECT", "EXAM");
    }

    @Test
    void aSchoolUsesTheGroupsOrItsOwnAndGoingBackKeepsItsOwn() {
        assertThat(service.schoolSchemes()).allMatch(s -> s.source().equals("INHERITED"));

        // Early Years at this school: scores instead of ratings
        SchoolScheme ey = service.updateSchoolScheme("EARLY_YEARS", new SchemeRequest("SCORES", null, null, null, null, null));
        assertThat(ey.source()).isEqualTo("CUSTOM");
        assertThat(ey.scheme().mode()).isEqualTo("SCORES");
        assertThat(ey.tenant().mode()).isEqualTo("RATINGS");
        assertThat(service.effective("EARLY_YEARS").mode()).isEqualTo("SCORES");
        assertThat(tenantSection("EARLY_YEARS").schoolsCustom()).isEqualTo(1);

        // Back to the group's: the school's version is archived, not deleted
        SchoolScheme back = service.useGroupScheme("EARLY_YEARS");
        assertThat(back.source()).isEqualTo("INHERITED");
        assertThat(back.hasArchived()).isTrue();
        assertThat(repo.findByTenantIdAndSchoolId(tenant, school)).hasSize(1);
        // Changing it again starts from the archived version
        assertThat(service.updateSchoolScheme("EARLY_YEARS", new SchemeRequest(null, 45, null, null, null, null)).scheme().mode()).isEqualTo("SCORES");

        // The group locks Primary: schools use it as set
        service.updateTenantScheme("PRIMARY", new SchemeRequest(null, null, null, null, null, true));
        assertThatThrownBy(() -> service.updateSchoolScheme("PRIMARY", new SchemeRequest(null, 45, null, null, null, null)))
                .isInstanceOf(BusinessException.class).hasMessageContaining("locked");
        assertThat(service.schoolSchemes().stream().filter(s -> s.scheme().section().equals("PRIMARY")).findFirst().orElseThrow().source())
                .isEqualTo("LOCKED");
    }

    @Test
    void aSchoolSeesOnlyTheTiersItOffers() {
        var secondaryOnly = new com.school.attendance.school.entity.School();
        secondaryOnly.setName("Secondary Only");
        secondaryOnly.setEducationalTiers(new java.util.HashSet<>(java.util.Set.of(
                com.school.attendance.school.enums.EducationalTier.JUNIOR_SECONDARY,
                com.school.attendance.school.enums.EducationalTier.SENIOR_SECONDARY)));
        when(schools.findById(school)).thenReturn(Optional.of(secondaryOnly));

        assertThat(service.schoolSchemes()).extracting(s -> s.scheme().section())
                .containsExactly("JUNIOR_SECONDARY", "SENIOR_SECONDARY");
        // Score entry still reads any tier's rules; changing one the school lacks is refused
        assertThat(service.effective("PRIMARY")).isNotNull();
        assertThatThrownBy(() -> service.updateSchoolScheme("PRIMARY", new SchemeRequest(null, 50, null, null, null, null)))
                .isInstanceOf(BusinessException.class).hasMessageContaining("Secondary Only does not offer the Primary tier");
    }
}
