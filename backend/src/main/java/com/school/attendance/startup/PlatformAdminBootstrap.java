package com.school.attendance.startup;

import com.school.attendance.keycloak.KeycloakUserService;
import com.school.attendance.user.entity.User;
import com.school.attendance.user.entity.UserRole;
import com.school.attendance.user.repository.UserRepository;
import com.school.attendance.user.repository.UserRoleRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;

/**
 * Bootstrap service to create the platform admin user on first startup.
 * This runs BEFORE KeycloakDatabaseSyncService to ensure the platform admin
 * exists in the database before Keycloak sync happens.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class PlatformAdminBootstrap {

    private final UserRepository userRepository;
    private final UserRoleRepository userRoleRepository;
    private final KeycloakUserService keycloakUserService;

    /** Set from the environment; never written in code. Blank email or password: no admin is created. */
    @Value("${app.platform-admin.email:}")
    private String platformAdminEmail;
    @Value("${app.platform-admin.password:}")
    private String platformAdminPassword;
    @Value("${app.platform-admin.first-name:Platform}")
    private String platformAdminFirstName;
    @Value("${app.platform-admin.last-name:Admin}")
    private String platformAdminLastName;

    @EventListener(ApplicationReadyEvent.class)
    @Order(1) // Run before KeycloakDatabaseSyncService
    public void createPlatformAdminIfNotExists() {
        log.info("=".repeat(80));
        log.info("Checking for platform administrator...");
        log.info("=".repeat(80));

        if (platformAdminEmail.isBlank() || platformAdminPassword.isBlank()) {
            log.warn("PLATFORM_ADMIN_EMAIL / PLATFORM_ADMIN_PASSWORD not set: skipping platform admin creation");
            return;
        }

        try {
            // Check if platform admin already exists in database
            if (userRepository.existsByEmail(platformAdminEmail)) {
                log.info("✅ Platform administrator already exists: {}", platformAdminEmail);
                log.info("=".repeat(80));
                return;
            }

            log.info("🔧 Creating platform administrator...");

            // Check if user exists in Keycloak
            var keycloakUser = keycloakUserService.getUserByEmail(platformAdminEmail);
            String keycloakUserId;

            if (keycloakUser.isPresent()) {
                // User exists in Keycloak, use existing ID
                keycloakUserId = keycloakUser.get().getId();
                log.info("Found existing Keycloak user: {}", platformAdminEmail);
            } else {
                // Create new user in Keycloak with platform_admin role, enabled by default
                keycloakUserId = keycloakUserService.createUser(
                        platformAdminEmail,
                        platformAdminFirstName,
                        platformAdminLastName,
                        platformAdminPassword,
                        "platform_admin",
                        true // enabled
                );
                log.info("Created Keycloak platform admin: {}", keycloakUserId);
            }

            // Create User entity in database
            User platformAdmin = User.builder()
                    .email(platformAdminEmail)
                    .firstName(platformAdminFirstName)
                    .lastName(platformAdminLastName)
                    .phone(null)
                    .keycloakId(keycloakUserId)
                    .emailVerified(true) // Platform admin is pre-verified
                    .tenantId(null) // Platform admin has no tenant scope
                    .isPlatformAdmin(true)
                    .build();

            User savedUser = userRepository.save(platformAdmin);
            log.info("✅ Created platform admin user in database: {} ({})",
                    savedUser.getEmail(), savedUser.getId());

            // Create UserRole assignment for PLATFORM_ADMIN
            UserRole platformAdminRole = UserRole.builder()
                    .userId(savedUser.getId())
                    .role("PLATFORM_ADMIN")
                    .tenantId(null) // Global scope
                    .schoolId(null)
                    .isActive(true)
                    .assignedAt(LocalDateTime.now())
                    .assignedBy(savedUser.getId()) // Self-assigned
                    .build();

            userRoleRepository.save(platformAdminRole);
            log.info("✅ Assigned PLATFORM_ADMIN role to user: {}", savedUser.getEmail());

            log.info("=".repeat(80));
            log.info("✅ Platform administrator created successfully!");
            log.info("   Email: {}", platformAdminEmail);
            log.info("   Password: the PLATFORM_ADMIN_PASSWORD you set (never logged)");
            log.info("=".repeat(80));

        } catch (Exception e) {
            log.error("❌ Failed to create platform administrator: {}", e.getMessage(), e);
            log.warn("Continuing with application startup despite bootstrap error");
        }
    }
}
