package com.school.attendance.student.service;

import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.email.service.EmailVerificationService;
import com.school.attendance.keycloak.KeycloakUserService;
import com.school.attendance.student.dto.EnrollStudentRequest.GuardianDetails;
import com.school.attendance.user.entity.User;
import com.school.attendance.user.repository.UserRepository;
import com.school.attendance.user.repository.UserRoleRepository;
import com.school.attendance.user.service.UserContactRules;
import org.junit.jupiter.api.Test;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

/** A learner import can make guardian logins without emailing them; the school sends them later. */
class GuardianLoginHoldTest {

    UserRepository users = mock(UserRepository.class);
    UserRoleRepository roles = mock(UserRoleRepository.class);
    KeycloakUserService keycloak = mock(KeycloakUserService.class);
    EmailVerificationService verification = mock(EmailVerificationService.class);
    UserContactRules rules = mock(UserContactRules.class);
    GuardianAccountService accounts = new GuardianAccountService(users, roles, keycloak, verification, rules, null, null);
    UUID tenant = UUID.randomUUID(), school = UUID.randomUUID(), by = UUID.randomUUID();

    private GuardianDetails parent() {
        GuardianDetails d = new GuardianDetails();
        d.setFirstName("Chidi");
        d.setLastName("Okafor");
        d.setEmail("chidi@example.com");
        d.setPhone("08031234567");
        d.setRelationship("FATHER");
        return d;
    }

    @Test
    void heldBack_theLoginIsMadeButNothingIsEmailed() {
        when(rules.reusableGuardian(any(), any())).thenReturn(Optional.empty());
        when(users.findByEmail("chidi@example.com")).thenReturn(Optional.empty());
        when(keycloak.createUserWithTenantAndSchool(any(), any(), any(), any(), any(), any(), any())).thenReturn("kc-1");
        when(users.save(any(User.class))).thenAnswer(a -> {
            User u = a.getArgument(0);
            if (u.getId() == null) u.setId(UUID.randomUUID());
            return u;
        });

        var account = accounts.findOrCreate(tenant, school, by, parent(), false);

        assertThat(account.created()).isTrue();
        assertThat(account.user().getLoginEmailPending()).isTrue();
        verify(keycloak).createUserWithTenantAndSchool(eq("chidi@example.com"), any(), any(), any(), any(), eq(tenant), eq(school));
        verifyNoInteractions(verification);
    }

    @Test
    void sendingLater_givesANewPasswordAndEmailsIt() {
        User u = User.builder().email("chidi@example.com").firstName("Chidi").lastName("Okafor").keycloakId("kc-1")
                .loginEmailPending(true).build();
        u.setId(UUID.randomUUID());

        accounts.sendLogin(u, tenant, school);

        verify(keycloak).setUserPassword(eq("kc-1"), anyString(), eq(true));
        verify(verification).createVerificationAndSendEmail(eq("chidi@example.com"), any(), any(), anyMap());
        assertThat(u.getLoginEmailPending()).isNull();
        assertThatThrownBy(() -> accounts.sendLogin(u, tenant, school))
                .isInstanceOf(BusinessException.class).hasMessageContaining("already has their login");
    }
}
