package com.school.attendance.activity.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.school.attendance.activity.dto.ActivityDtos.StaffAction;
import com.school.attendance.activity.entity.Activity;
import com.school.attendance.common.exception.ResourceNotFoundException;
import com.school.attendance.user.entity.SchoolSection;
import com.school.attendance.user.entity.Staff;
import com.school.attendance.user.entity.StaffRole;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;

import java.time.Instant;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** What a school's leaders see of a staff member's actions on their profile. */
@DataJpaTest
@ActiveProfiles("test")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import({ActivityService.class, ObjectMapper.class})
class StaffActivityIT {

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

    @Autowired ActivityService service;
    @Autowired EntityManager em;

    final UUID school = UUID.randomUUID();
    final UUID login = UUID.randomUUID();

    Staff person(UUID userId) {
        Staff s = Staff.builder().tenantId(UUID.randomUUID()).schoolId(school).userId(userId).email(UUID.randomUUID() + "@example.test")
                .firstName("Ada").lastName("Teacher").schoolSection(SchoolSection.JUNIOR_SECONDARY).primaryRole(StaffRole.values()[0])
                .employmentStatus("ACTIVE").trcnVerified(false).accountProvisioned(false).build();
        em.persist(s);
        return s;
    }

    void did(String action, UUID who, UUID where, String role, String area, String outcome, int minutesAgo) {
        em.persist(Activity.builder().happenedAt(Instant.now().minusSeconds(60L * minutesAgo)).userId(who.toString()).userName("Ada")
                .userRole(role).schoolId(where).area(area).action(action).outcome(outcome).source("REQUEST").build());
    }

    @Test
    void showsOnlyTheirOwnWorkInThisSchool() {
        Staff ada = person(login);
        Staff noLogin = person(null);
        did("Saved scores", login, school, "TEACHER", "RESULTS", "DONE", 30);
        did("Submitted a lesson note", login, school, "TEACHER", "LESSON_NOTES", "DONE", 5);
        did("Someone else", UUID.randomUUID(), school, "TEACHER", "RESULTS", "DONE", 4);
        did("Another school", login, UUID.randomUUID(), "TEACHER", "RESULTS", "DONE", 3);
        did("Refused", login, school, "TEACHER", "RESULTS", "REFUSED", 2);
        did("Wrote to the help desk", login, school, "SCHOOL_ADMIN", "SUPPORT", "DONE", 2);
        did("As a parent", login, school, "GUARDIAN", "FAMILY", "DONE", 1);
        em.flush();

        assertThat(service.ofStaff(school, ada.getId())).extracting(StaffAction::action)
                .containsExactly("Submitted a lesson note", "Saved scores");
        assertThat(service.ofStaff(school, noLogin.getId())).isEmpty();
        assertThatThrownBy(() -> service.ofStaff(UUID.randomUUID(), ada.getId())).isInstanceOf(ResourceNotFoundException.class);
    }
}
