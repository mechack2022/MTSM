package com.school.attendance.startup;

import com.school.attendance.keycloak.KeycloakUserService;
import com.school.attendance.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.keycloak.representations.idm.UserRepresentation;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Service;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * Startup service to sync Keycloak users with the application database.
 *
 * This service addresses the critical issue where Keycloak maintains its own
 * persistent database while the application database was configured with
 * create-drop, causing users to exist in Keycloak but not in the application.
 *
 * This service runs on application startup and:
 * 1. Identifies orphaned Keycloak users (users that don't have corresponding user records)
 * 2. Removes these orphaned users from Keycloak
 * 3. Ensures database and Keycloak are in sync
 *
 * Now uses the unified users table which contains ALL user types:
 * - Tenant administrators
 * - School administrators
 * - Platform administrators
 * - Teachers, staff, etc.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class KeycloakDatabaseSyncService {

    private final KeycloakUserService keycloakUserService;
    private final UserRepository userRepository;

    /**
     * Deletes Keycloak users whose email is not in the users table. Off by default: if the
     * database is ever empty, restored or pointed at the wrong place, this would wipe every
     * real account. Turn on only deliberately, never in production.
     */
    @Value("${app.keycloak.delete-orphans:false}")
    private boolean deleteOrphans;

    @EventListener(ApplicationReadyEvent.class)
    @Order(2) // Run after PlatformAdminBootstrap
    public void syncKeycloakWithDatabase() {
        if (!deleteOrphans) {
            log.info("Keycloak orphan clean-up is off (KEYCLOAK_DELETE_ORPHANS=false): no Keycloak users are deleted at startup");
            return;
        }
        log.info("=".repeat(80));
        log.info("Starting Keycloak-Database synchronization check...");
        log.info("=".repeat(80));

        try {
            // Get all email addresses from the unified users table (includes all user types)
            Set<String> validEmails = new HashSet<>(userRepository.findAllEmails());
            log.info("Found {} user emails in database", validEmails.size());

            // Get all users from Keycloak
            List<UserRepresentation> keycloakUsers = getAllKeycloakUsers();
            log.info("Found {} users in Keycloak", keycloakUsers.size());

            int orphanedCount = 0;
            int syncedCount = 0;

            for (UserRepresentation keycloakUser : keycloakUsers) {
                String email = keycloakUser.getEmail();

                // Skip if email is null
                if (email == null || email.isBlank()) {
                    log.warn("Keycloak user {} has no email, skipping", keycloakUser.getId());
                    continue;
                }

                // Check if this email exists in our database
                if (!validEmails.contains(email)) {
                    // Orphaned user - exists in Keycloak but not in database
                    log.warn("Found orphaned Keycloak user: {} ({}). Deleting from Keycloak...",
                            email, keycloakUser.getId());

                    try {
                        keycloakUserService.deleteUser(keycloakUser.getId());
                        orphanedCount++;
                        log.info("Successfully deleted orphaned user: {}", email);
                    } catch (Exception e) {
                        log.error("Failed to delete orphaned user {}: {}", email, e.getMessage());
                    }
                } else {
                    syncedCount++;
                }
            }

            log.info("=".repeat(80));
            log.info("Keycloak-Database synchronization completed!");
            log.info("  - Users in sync: {}", syncedCount);
            log.info("  - Orphaned users cleaned up: {}", orphanedCount);
            log.info("  - Total users in database: {}", validEmails.size());
            log.info("=".repeat(80));

        } catch (Exception e) {
            log.error("Error during Keycloak-Database synchronization: {}", e.getMessage(), e);
            log.warn("Continuing with application startup despite sync errors");
        }
    }

    /**
     * Get all Keycloak users from the configured realm
     */
    private List<UserRepresentation> getAllKeycloakUsers() {
        try {
            var realmResource = keycloakUserService.getKeycloak().realm(keycloakUserService.getConfig().getRealm());

            // Get all users from Keycloak realm
            // Note: For large user bases, consider implementing pagination
            return realmResource.users().list();
        } catch (Exception e) {
            log.error("Failed to fetch users from Keycloak: {}", e.getMessage());
            return List.of();
        }
    }
}
