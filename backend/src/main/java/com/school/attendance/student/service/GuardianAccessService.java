package com.school.attendance.student.service;

import com.school.attendance.keycloak.KeycloakUserService;
import com.school.attendance.student.repository.StudentGuardianRepository;
import com.school.attendance.user.entity.User;
import com.school.attendance.user.entity.UserRole;
import com.school.attendance.user.repository.UserRepository;
import com.school.attendance.user.repository.UserRoleRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.UUID;

/**
 * Keeps a guardian's access in step with their links to learners.
 *
 * <p>A guardian has portal access to a school while they are linked to at least one
 * ACTIVE learner there. When the last such link goes (guardian removed or replaced,
 * learner archived or deleted):</p>
 * <ul>
 *   <li>their school-scoped GUARDIAN role is revoked;</li>
 *   <li>if they are no longer a guardian anywhere, the Keycloak {@code guardian} role is removed;</li>
 *   <li>if they have no active role at all, their Keycloak login is disabled.</li>
 * </ul>
 * <p>Accounts are never deleted (audit trail). Linking them again (e.g. learner restored)
 * reactivates the role and re-enables a login that only guardian access had kept alive.
 * Keycloak is updated after the database commit, so a rolled-back action changes nothing.</p>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class GuardianAccessService {

    private static final String KEYCLOAK_GUARDIAN_ROLE = "guardian";

    private final StudentGuardianRepository linkRepository;
    private final UserRepository userRepository;
    private final UserRoleRepository userRoleRepository;
    private final KeycloakUserService keycloakUserService;

    @Transactional
    public void sync(Collection<UUID> guardianUserIds, UUID tenantId, UUID schoolId, UUID actorId) {
        for (UUID userId : new LinkedHashSet<>(guardianUserIds)) {
            User user = userRepository.findById(userId).orElse(null);
            if (user == null || user.isDeleted() || Boolean.TRUE.equals(user.getIsPlatformAdmin())) continue;

            if (linkRepository.countActiveLearnerLinks(userId, schoolId) > 0) {
                grant(user, tenantId, schoolId, actorId);
            } else {
                revoke(user, schoolId, actorId);
            }
        }
    }

    private void grant(User user, UUID tenantId, UUID schoolId, UUID actorId) {
        UserRole role = userRoleRepository.findSchoolRoleAnyState(user.getId(), GuardianAccountService.GUARDIAN_ROLE, schoolId)
                .orElse(null);
        if (role == null) {
            userRoleRepository.save(UserRole.builder()
                    .userId(user.getId())
                    .role(GuardianAccountService.GUARDIAN_ROLE)
                    .tenantId(tenantId)
                    .schoolId(schoolId)
                    .isActive(true)
                    .assignedAt(LocalDateTime.now())
                    .assignedBy(actorId)
                    .build());
        } else if (!Boolean.TRUE.equals(role.getIsActive())) {
            role.setIsActive(true);
            role.setRevokedAt(null);
            role.setRevokedBy(null);
            role.setAssignedAt(LocalDateTime.now());
            role.setAssignedBy(actorId);
            userRoleRepository.save(role);
            log.info("Reactivated guardian access for user {} at school {}", user.getId(), schoolId);
        }

        // Only re-enable a login that guardian access alone keeps alive; a staff account
        // suspended for other reasons stays suspended.
        boolean onlyGuardian = userRoleRepository.findActiveByUserId(user.getId()).stream()
                .allMatch(r -> GuardianAccountService.GUARDIAN_ROLE.equals(r.getRole()));
        String keycloakId = user.getKeycloakId();
        afterCommit(() -> {
            if (keycloakId == null) return;
            keycloakUserService.assignRoleToUser(keycloakId, KEYCLOAK_GUARDIAN_ROLE);
            if (onlyGuardian && !keycloakUserService.isUserEnabled(keycloakId)) {
                keycloakUserService.enableUser(keycloakId);
                log.info("Re-enabled guardian login {}", keycloakId);
            }
        });
    }

    private void revoke(User user, UUID schoolId, UUID actorId) {
        userRoleRepository.findSchoolRole(user.getId(), GuardianAccountService.GUARDIAN_ROLE, schoolId).ifPresent(role -> {
            role.setIsActive(false);
            role.setRevokedAt(LocalDateTime.now());
            role.setRevokedBy(actorId);
            userRoleRepository.save(role);
            log.info("Revoked guardian access for user {} at school {} (no active learners linked)", user.getId(), schoolId);
        });

        boolean stillGuardianSomewhere = userRoleRepository.hasRole(user.getId(), GuardianAccountService.GUARDIAN_ROLE);
        boolean hasAnyRole = userRoleRepository.countActiveRolesByUserId(user.getId()) > 0;
        String keycloakId = user.getKeycloakId();
        afterCommit(() -> {
            if (keycloakId == null) return;
            if (!stillGuardianSomewhere) keycloakUserService.removeRoleFromUser(keycloakId, KEYCLOAK_GUARDIAN_ROLE);
            if (!hasAnyRole) {
                keycloakUserService.disableUser(keycloakId);
                log.info("Disabled login {}: no remaining roles", keycloakId);
            }
        });
    }

    private static void afterCommit(Runnable action) {
        Runnable safe = () -> {
            try {
                action.run();
            } catch (Exception e) {
                log.error("Keycloak update for guardian access failed: {}", e.getMessage(), e);
            }
        };
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    safe.run();
                }
            });
        } else {
            safe.run();
        }
    }
}
