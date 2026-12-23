package com.school.attendance.user.service;

import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.keycloak.KeycloakUserService;
import com.school.attendance.student.service.GuardianAccountService;
import com.school.attendance.user.entity.User;
import com.school.attendance.user.entity.UserRole;
import com.school.attendance.user.repository.UserRepository;
import com.school.attendance.user.repository.UserRoleRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/**
 * One parent, one login across tenants: a guardian account is reused by another organisation,
 * a staff login is not; once the parent has signed in, schools can't edit their details.
 */
@ExtendWith(MockitoExtension.class)
class GuardianAcrossTenantsTest {

    @Mock UserRepository users;
    @Mock UserRoleRepository roles;
    @Mock KeycloakUserService keycloak;
    @InjectMocks UserContactRules rules;

    final UUID tenantA = UUID.randomUUID();
    final UUID tenantB = UUID.randomUUID();

    @Test
    void aGuardianFromAnotherTenantCanBeLinked() {
        User parent = user(tenantA);
        when(users.findByEmail("folake@example.com")).thenReturn(Optional.of(parent));
        when(roles.findByUserId(parent.getId())).thenReturn(List.of(role("GUARDIAN")));

        assertThat(rules.guardianProblem(tenantB, "Folake@Example.com", "+2348035550142")).isEmpty();
    }

    @Test
    void aStaffLoginFromAnotherTenantIsRefused() {
        User teacher = user(tenantA);
        when(users.findByEmail("folake@example.com")).thenReturn(Optional.of(teacher));
        when(roles.findByUserId(teacher.getId())).thenReturn(List.of(role("GUARDIAN"), role("TEACHER")));

        assertThat(rules.guardianProblem(tenantB, "folake@example.com", null)).get().asString().contains("another organisation");
    }

    @Test
    void anAccountWithNoGuardianRoleFromAnotherTenantIsRefused() {
        User someone = user(tenantA);
        when(users.findByEmail("folake@example.com")).thenReturn(Optional.of(someone));
        when(roles.findByUserId(someone.getId())).thenReturn(List.of());

        assertThat(rules.guardianProblem(tenantB, "folake@example.com", null)).isPresent();
    }

    @Test
    void anyAccountOfTheSameTenantIsReused_butNeverAPlatformAdmin() {
        User staffParent = user(tenantA);
        when(users.findByEmail("folake@example.com")).thenReturn(Optional.of(staffParent));
        assertThat(rules.guardianProblem(tenantA, "folake@example.com", null)).isEmpty();

        staffParent.setIsPlatformAdmin(true);
        assertThat(rules.guardianProblem(tenantA, "folake@example.com", null)).isPresent();
    }

    // ---- signed in: the details are the parent's ----------------------------------------------

    @Test
    void signedInIsKnownFromOurRecord_orFromKeycloak_whichIsThenRecorded() {
        GuardianAccountService accounts = accounts();
        User recorded = user(tenantA);
        recorded.setFirstSignedInAt(LocalDateTime.now());
        assertThat(accounts.hasSignedIn(recorded)).isTrue();
        verifyNoInteractions(keycloak);

        User viaKeycloak = user(tenantA);
        when(keycloak.hasCompletedFirstSignIn(viaKeycloak.getKeycloakId())).thenReturn(true);
        assertThat(accounts.hasSignedIn(viaKeycloak)).isTrue();
        assertThat(viaKeycloak.getFirstSignedInAt()).isNotNull();
        verify(users).save(viaKeycloak);

        User notYet = user(tenantA);
        when(keycloak.hasCompletedFirstSignIn(notYet.getKeycloakId())).thenReturn(false);
        assertThat(accounts.hasSignedIn(notYet)).isFalse();
    }

    @Test
    void whenKeycloakCantBeAsked_theSchoolsEditIsRefused() {
        User parent = user(tenantA);
        when(keycloak.hasCompletedFirstSignIn(any())).thenThrow(new RuntimeException("down"));
        assertThatThrownBy(() -> accounts().hasSignedIn(parent)).isInstanceOf(BusinessException.class);
    }

    private GuardianAccountService accounts() {
        return new GuardianAccountService(users, roles, keycloak, null, rules, null, null);
    }

    private static User user(UUID tenant) {
        User u = User.builder().email("folake@example.com").firstName("Folake").lastName("Adeyemi")
                .keycloakId(UUID.randomUUID().toString()).tenantId(tenant).isPlatformAdmin(false).build();
        u.setId(UUID.randomUUID());
        return u;
    }

    private static UserRole role(String name) {
        return UserRole.builder().role(name).isActive(true).build();
    }
}
