package com.school.attendance.email.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.email.entity.EmailVerification;
import com.school.attendance.email.entity.EmailVerification.VerificationType;
import com.school.attendance.email.repository.EmailVerificationRepository;
import com.school.attendance.keycloak.KeycloakUserService;
import com.school.attendance.startup.StoredPasswordCleanup;
import com.school.attendance.user.entity.User;
import com.school.attendance.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

/** Temporary passwords are made when the private link is opened, and never stored. */
class TemporaryPasswordTest {

    EmailVerificationRepository rows = mock(EmailVerificationRepository.class);
    KeycloakUserService keycloak = mock(KeycloakUserService.class);
    UserRepository users = mock(UserRepository.class);
    EmailVerificationService service = new EmailVerificationService(rows, mock(EmailService.class), keycloak, users, new ObjectMapper());
    User user = User.builder().email("ada@example.com").firstName("Ada").lastName("Obi").keycloakId("kc-1").emailVerified(false).build();

    @BeforeEach
    void setUp() {
        user.setId(UUID.randomUUID());
        when(users.findById(user.getId())).thenReturn(Optional.of(user));
    }

    private EmailVerification link(boolean verified, Instant verifiedAt, Instant expiresAt) {
        EmailVerification v = EmailVerification.builder().email("ada@example.com").token("t").verificationType(VerificationType.TENANT_ADMIN)
                .verified(verified).verifiedAt(verifiedAt).expiresAt(expiresAt)
                .metadata("{\"userId\":\"" + user.getId() + "\",\"keycloakUserId\":\"kc-1\",\"tenantId\":\"x\",\"recipientName\":\"Ada Obi\"}").build();
        when(rows.findByToken("t")).thenReturn(Optional.of(v));
        return v;
    }

    private static Instant days(int n) {
        return Instant.now().plus(n, ChronoUnit.DAYS);
    }

    @Test
    void aPasswordIsNeverStored_evenIfACallerPassesOne() {
        service.createVerificationAndSendEmail("ada@example.com", "Ada", VerificationType.TENANT_ADMIN,
                Map.of("userId", "u", "tempPassword", "Secret123!"));

        ArgumentCaptor<EmailVerification> saved = ArgumentCaptor.forClass(EmailVerification.class);
        verify(rows).save(saved.capture());
        assertThat(saved.getValue().getMetadata()).contains("userId").doesNotContain("tempPassword").doesNotContain("Secret123!");
    }

    @Test
    void openingTheLink_makesATemporaryPassword_andShowsNoIds() {
        EmailVerification v = link(false, null, days(1));
        when(keycloak.isWaitingForFirstPassword("kc-1")).thenReturn(true);

        Map<String, Object> out = service.verifyEmail("t");

        String password = (String) out.get("tempPassword");
        assertThat(password).isNotBlank();
        verify(keycloak).setUserPassword("kc-1", password, true);
        verify(keycloak).setEmailVerified("kc-1", true);
        assertThat(out).doesNotContainKeys("keycloakUserId", "userId", "tenantId");
        assertThat(v.isVerified()).isTrue();
        assertThat(v.getMetadata()).doesNotContain(password);
    }

    @Test
    void openingItAgainBeforeTheFirstSignIn_makesANewOne() {
        link(true, days(-2), days(-1));
        when(keycloak.isWaitingForFirstPassword("kc-1")).thenReturn(true);
        assertThat(service.verifyEmail("t")).containsKey("tempPassword").containsEntry("alreadyVerified", true);
    }

    @Test
    void afterTheFirstSignIn_orAWeek_theLinkNeverTouchesThePassword() {
        link(true, days(-1), days(0));
        when(keycloak.isWaitingForFirstPassword("kc-1")).thenReturn(false);
        assertThat(service.verifyEmail("t")).doesNotContainKey("tempPassword");

        link(true, days(-8), days(-7));
        when(keycloak.isWaitingForFirstPassword("kc-1")).thenReturn(true);
        assertThat(service.verifyEmail("t")).doesNotContainKey("tempPassword");

        verify(keycloak, never()).setUserPassword(any(), any(), anyBoolean());
    }

    @Test
    void aLinkSentToAnOldAddress_isRefused() {
        link(false, null, days(1));
        user.setEmail("new@example.com");
        assertThatThrownBy(() -> service.verifyEmail("t")).isInstanceOf(BusinessException.class).hasMessageContaining("email address has changed");
        verifyNoInteractions(keycloak);
    }

    @Test
    void anExpiredLink_isRefused() {
        link(false, null, days(-1));
        assertThatThrownBy(() -> service.verifyEmail("t")).isInstanceOf(BusinessException.class).hasMessageContaining("expired");
        verifyNoInteractions(keycloak);
    }

    @Test
    void theCleanup_removesOldStoredPasswords_andKeepsTheRest() {
        EmailVerification old = EmailVerification.builder().metadata("{\"userId\":\"u\",\"tempPassword\":\"Secret123!\"}").build();
        EmailVerification broken = EmailVerification.builder().metadata("{tempPassword Secret123!").build();
        when(rows.findByMetadataContaining("tempPassword")).thenReturn(List.of(old, broken));

        new StoredPasswordCleanup(rows, new ObjectMapper()).run();

        assertThat(old.getMetadata()).isEqualTo("{\"userId\":\"u\"}");
        assertThat(broken.getMetadata()).isNull();
        verify(rows).saveAll(List.of(old, broken));
    }
}
