package com.school.attendance.support.service;

import com.school.attendance.activity.service.ActivityService;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.common.exception.ResourceNotFoundException;
import com.school.attendance.email.service.EmailService;
import com.school.attendance.security.TenantContext;
import com.school.attendance.storage.service.StorageService;
import com.school.attendance.support.dto.SupportDtos.Change;
import com.school.attendance.support.dto.SupportDtos.NewTicket;
import com.school.attendance.support.dto.SupportDtos.Reply;
import com.school.attendance.support.dto.SupportDtos.SupportReply;
import com.school.attendance.support.service.SupportRules.Category;
import com.school.attendance.support.service.SupportRules.Priority;
import com.school.attendance.support.service.SupportRules.Status;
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

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.when;

/** A help request from the school's side and the platform admin's side. */
@DataJpaTest
@ActiveProfiles("test")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import({SupportService.class, SupportDeskService.class, SupportMail.class})
class SupportServiceIT {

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
    @MockBean StorageService storage;
    @MockBean EmailService email;
    @MockBean ActivityService activity;
    @Autowired SupportService school;
    @Autowired SupportDeskService desk;
    @Autowired SupportTicketRepository tickets;
    @Autowired EntityManager em;

    @BeforeEach
    void signIn() {
        when(context.getCurrentTenantId()).thenReturn(Optional.of(UUID.randomUUID()));
        when(context.getCurrentSchoolId()).thenReturn(Optional.of(UUID.randomUUID()));
        when(context.getCurrentUserEmail()).thenReturn(Optional.of("admin@school.test"));
        when(context.getCurrentUsername()).thenReturn(Optional.of("admin"));
        when(context.getAuthentication()).thenReturn(Optional.empty());
        when(activity.recentOf(any(), anyInt())).thenReturn(List.of());
        as("ada");
    }

    private void as(String user) {
        when(context.getCurrentUserId()).thenReturn(Optional.of(user));
    }

    private Long send(boolean cannotWork) {
        Long id = school.open(new NewTicket(Category.SIGN_IN, "Nobody can sign in", "Since this morning", cannotWork, "/dashboard", null), "Chrome").ticket().id();
        em.flush();
        return id;
    }

    private DeskSearch show(String show) {
        return new DeskSearch(desk.search(new SupportDeskService.Search(show, null, null, null, null), 0, 20).rows().stream().map(t -> t.id()).toList());
    }

    private record DeskSearch(List<Long> ids) {}

    @Test
    void aRequestGoesBackAndForthUntilItIsSolved() {
        Long id = send(true);
        assertThat(show("ours").ids()).containsExactly(id);
        assertThat(desk.view(id).ticket().priority()).isEqualTo(Priority.URGENT);

        desk.reply(id, new SupportReply("Which browser?", false, true));
        assertThat(show("ours").ids()).isEmpty();
        assertThat(show("theirs").ids()).containsExactly(id);
        assertThat(school.unread()).isEqualTo(1);
        assertThat(school.view(id).ticket().status()).isEqualTo(Status.WAITING);
        em.flush();
        assertThat(school.unread()).isZero();

        school.reply(id, new Reply("Chrome", null));
        em.flush();
        assertThat(show("ours").ids()).containsExactly(id);

        desk.change(id, new Change(Status.SOLVED, null));
        assertThat(show("ours").ids()).isEmpty();
        assertThat(school.view(id).ticket().status()).isEqualTo(Status.SOLVED);
        assertThat(desk.summary().firstReplyMinutes()).isNotNull();
    }

    @Test
    void aNoteIsNeverShownToTheSchool() {
        Long id = send(false);
        desk.reply(id, new SupportReply("Their Keycloak role is missing", true, false));
        assertThat(desk.view(id).messages()).hasSize(2);
        assertThat(school.view(id).messages()).hasSize(1);
        assertThat(school.view(id).ticket().status()).isEqualTo(Status.NEW);
        assertThat(show("ours").ids()).containsExactly(id);
    }

    @Test
    void nobodyOpensAnotherPersonsRequest() {
        Long id = send(false);
        as("musa");
        assertThat(school.mine()).isEmpty();
        assertThatThrownBy(() -> school.view(id)).isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> school.reply(id, new Reply("Hello", null))).isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> school.solved(id)).isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void aSolvedRequestOpensAgainForAWeekOnly() {
        Long id = send(false);
        school.solved(id);
        assertThat(school.reply(id, new Reply("It came back", null)).ticket().status()).isEqualTo(Status.IN_PROGRESS);

        school.solved(id);
        tickets.findById(id).orElseThrow().setSolvedAt(Instant.now().minus(Duration.ofDays(8)));
        assertThat(school.view(id).ticket().status()).isEqualTo(Status.CLOSED);
        assertThatThrownBy(() -> school.reply(id, new Reply("Again", null))).isInstanceOf(BusinessException.class).hasMessageContaining("#" + id);
    }

    @Test
    void urgentRequestsComeFirst() {
        Long normal = send(false);
        Long urgent = send(true);
        assertThat(show("all").ids()).containsExactly(urgent, normal);
        assertThat(desk.summary().urgent()).isEqualTo(1);
    }
}
