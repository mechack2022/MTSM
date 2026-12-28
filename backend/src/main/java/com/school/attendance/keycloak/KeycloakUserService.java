package com.school.attendance.keycloak;

import jakarta.ws.rs.core.Response;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.keycloak.admin.client.Keycloak;
import org.keycloak.admin.client.resource.RealmResource;
import org.keycloak.admin.client.resource.UserResource;
import org.keycloak.representations.idm.CredentialRepresentation;
import org.keycloak.representations.idm.RoleRepresentation;
import org.keycloak.representations.idm.UserRepresentation;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class KeycloakUserService {

    private final Keycloak keycloak;
    private final KeycloakAdminConfig config;

    /**
     * The tenant admin's Keycloak user, without a tenant_id yet: the tenant's id is set once the
     * tenant is saved (TenantService). Never store the tenant code there: every tenant screen
     * reads tenant_id as the tenant's UUID.
     */
    public String createTenantAdmin(String fullName, String email, String tempPassword) {
        String[] names = fullName != null ? fullName.split(" ", 2) : new String[]{"", ""};
        String firstName = names.length > 0 && !names[0].isEmpty() ? names[0] : "Admin";
        String lastName = names.length > 1 ? names[1] : "";

        // Create user as DISABLED initially - will be enabled when tenant is activated
        String userId = createUser(email, firstName, lastName, tempPassword, "tenant_admin", false);
        log.info("Created tenant admin: {} (disabled until tenant activation)", email);
        return userId;
    }

    public String createUser(String email, String firstName, String lastName, String password, String role) {
        return createUser(email, firstName, lastName, password, role, true);
    }

    public String createUser(String email, String firstName, String lastName, String password, String role, boolean enabled) {
        RealmResource realmResource = keycloak.realm(config.getRealm());

        // Check if user already exists
        Optional<UserRepresentation> existingUser = getUserByEmail(email);
        if (existingUser.isPresent()) {
            String userId = existingUser.get().getId();
            log.warn("User already exists in Keycloak: {}. Reusing existing user.", email);

            // Try to update password, but don't fail if it doesn't work
            try {
                // Temporary, as for a new login; only the platform admin's configured password is kept as it is
                setUserPassword(userId, password, !"platform_admin".equals(role));
                log.info("Updated password for existing user: {}", email);
            } catch (Exception e) {
                log.warn("Could not update password for existing user {}: {}. User can still login with their existing password.",
                        email, e.getMessage());
            }

            // Try to assign role
            assignRoleToUser(userId, role);

            return userId;
        }

        // Create password credential (marked as temporary to force password change on first login)
        CredentialRepresentation credential = new CredentialRepresentation();
        credential.setType(CredentialRepresentation.PASSWORD);
        credential.setValue(password);
        credential.setTemporary(true);  // Force password change on first login

        UserRepresentation user = new UserRepresentation();
        user.setUsername(email);
        user.setEmail(email);
        user.setFirstName(firstName);
        user.setLastName(lastName);
        user.setEnabled(enabled);  // Controlled by caller - disabled for tenant admins until activation
        user.setEmailVerified(false);  // Email verification required
        user.setCredentials(List.of(credential));  // Set password during creation

        Response response = realmResource.users().create(user);

        if (response.getStatus() != 201) {
            throw new RuntimeException("Failed to create user: " + response.getStatusInfo());
        }

        String userId = extractUserIdFromResponse(response);

        assignRoleToUser(userId, role);

        log.info("Created Keycloak user: {} with role: {} (enabled: {})", email, role, enabled);
        return userId;
    }

    public String createUserWithTenantAndSchool(String email, String firstName, String lastName,
                                                 String password, String role, UUID tenantId, UUID schoolId) {
        String userId = createUser(email, firstName, lastName, password, role);

        setUserAttributes(userId, Map.of(
            "tenant_id", List.of(tenantId.toString()),
            "school_id", List.of(schoolId.toString())
        ));

        return userId;
    }

    public void updateUserTenantAndSchool(String userId, UUID tenantId, List<UUID> schoolIds) {
        setUserAttributes(userId, Map.of(
            "tenant_id", List.of(tenantId.toString()),
            "school_ids", schoolIds.stream().map(UUID::toString).toList()
        ));
    }

    public void assignRoleToUser(String userId, String roleName) {
        try {
            RealmResource realmResource = keycloak.realm(config.getRealm());
            UserResource userResource = realmResource.users().get(userId);

            var role = realmResource.roles().get(roleName).toRepresentation();
            userResource.roles().realmLevel().add(List.of(role));
            log.info("Assigned role {} to user {}", roleName, userId);
        } catch (Exception e) {
            log.warn("Could not assign role {} to user {}: {}. Role may not exist or user may already have it.",
                    roleName, userId, e.getMessage());
        }
    }

    /** Creates the realm role if missing, puts it on the user, and fails loudly if it cannot. */
    public void assignRealmRoleStrict(String userId, String roleName) {
        RealmResource realm = keycloak.realm(config.getRealm());
        RoleRepresentation role;
        try {
            role = realm.roles().get(roleName).toRepresentation();
        } catch (jakarta.ws.rs.NotFoundException missing) {
            RoleRepresentation created = new RoleRepresentation();
            created.setName(roleName);
            realm.roles().create(created);
            role = realm.roles().get(roleName).toRepresentation();
            log.info("Created missing realm role {}", roleName);
        }
        realm.users().get(userId).roles().realmLevel().add(List.of(role));
    }

    /** Whether a login with this id exists in the realm. */
    public boolean userExists(String userId) {
        try {
            keycloak.realm(config.getRealm()).users().get(userId).toRepresentation();
            return true;
        } catch (jakarta.ws.rs.NotFoundException e) {
            return false;
        }
    }

    /** The login's realm role names. */
    public java.util.Set<String> realmRoleNames(String userId) {
        return keycloak.realm(config.getRealm()).users().get(userId).roles().realmLevel().listAll().stream()
                .map(RoleRepresentation::getName).collect(java.util.stream.Collectors.toSet());
    }

    /** Gives the login {@code roleName} and takes away every other role in {@code family}. Adds before it removes. */
    public void replaceRealmRole(String userId, String roleName, java.util.Set<String> family) {
        assignRealmRoleStrict(userId, roleName);
        RealmResource realm = keycloak.realm(config.getRealm());
        List<RoleRepresentation> drop = realm.users().get(userId).roles().realmLevel().listAll().stream()
                .filter(r -> family.contains(r.getName()) && !r.getName().equals(roleName))
                .toList();
        if (!drop.isEmpty()) realm.users().get(userId).roles().realmLevel().remove(drop);
    }

    public void removeRoleFromUser(String userId, String roleName) {
        RealmResource realmResource = keycloak.realm(config.getRealm());
        UserResource userResource = realmResource.users().get(userId);

        var role = realmResource.roles().get(roleName).toRepresentation();
        userResource.roles().realmLevel().remove(List.of(role));
    }

    public void setUserPassword(String userId, String password, boolean temporary) {
        RealmResource realmResource = keycloak.realm(config.getRealm());
        UserResource userResource = realmResource.users().get(userId);

        CredentialRepresentation credential = new CredentialRepresentation();
        credential.setType(CredentialRepresentation.PASSWORD);
        credential.setValue(password);
        credential.setTemporary(temporary);

        userResource.resetPassword(credential);
    }

    public void setUserAttributes(String userId, Map<String, List<String>> attributes) {
        RealmResource realmResource = keycloak.realm(config.getRealm());
        UserResource userResource = realmResource.users().get(userId);

        UserRepresentation user = userResource.toRepresentation();
        user.setAttributes(attributes);
        userResource.update(user);
    }

    /** One attribute of a user, or null. */
    public String getUserAttribute(String userId, String name) {
        Map<String, List<String>> attrs = keycloak.realm(config.getRealm()).users().get(userId).toRepresentation().getAttributes();
        List<String> values = attrs == null ? null : attrs.get(name);
        return values == null || values.isEmpty() ? null : values.get(0);
    }

    /** Sets one attribute and keeps the others (setUserAttributes replaces them all). */
    public void setUserAttribute(String userId, String name, String value) {
        UserResource userResource = keycloak.realm(config.getRealm()).users().get(userId);
        UserRepresentation user = userResource.toRepresentation();
        Map<String, List<String>> attrs = user.getAttributes() == null ? new java.util.HashMap<>() : new java.util.HashMap<>(user.getAttributes());
        attrs.put(name, List.of(value));
        user.setAttributes(attrs);
        userResource.update(user);
    }

    public Optional<UserRepresentation> getUserByEmail(String email) {
        RealmResource realmResource = keycloak.realm(config.getRealm());
        List<UserRepresentation> users = realmResource.users().searchByEmail(email, true);
        return users.isEmpty() ? Optional.empty() : Optional.of(users.get(0));
    }

    public void deleteUser(String userId) {
        RealmResource realmResource = keycloak.realm(config.getRealm());
        realmResource.users().get(userId).remove();
        log.info("Deleted Keycloak user: {}", userId);
    }

    public void enableUser(String userId) {
        updateUserStatus(userId, true);
    }

    public void disableUser(String userId) {
        updateUserStatus(userId, false);
    }

    private void updateUserStatus(String userId, boolean enabled) {
        RealmResource realmResource = keycloak.realm(config.getRealm());
        UserResource userResource = realmResource.users().get(userId);

        UserRepresentation user = userResource.toRepresentation();
        user.setEnabled(enabled);
        userResource.update(user);
    }

    private String extractUserIdFromResponse(Response response) {
        String location = response.getHeaderString("Location");
        return location.substring(location.lastIndexOf('/') + 1);
    }

    /**
     * Updates name and email. The realm uses email as username, so the username follows
     * the email; a changed email is marked unverified until the user confirms it.
     */
    public void updateUserProfile(String userId, String email, String firstName, String lastName) {
        RealmResource realmResource = keycloak.realm(config.getRealm());
        UserResource userResource = realmResource.users().get(userId);
        UserRepresentation user = userResource.toRepresentation();
        boolean emailChanged = email != null && !email.equalsIgnoreCase(user.getEmail());
        user.setFirstName(firstName);
        user.setLastName(lastName);
        if (emailChanged) {
            user.setEmail(email);
            user.setUsername(email);
            user.setEmailVerified(false);
        }
        userResource.update(user);
        log.info("Updated Keycloak profile for user {} (email changed: {})", userId, emailChanged);
    }

    /**
     * True once the person has signed in and replaced their temporary password: Keycloak
     * keeps the UPDATE_PASSWORD action on a login until its first sign-in.
     */
    public boolean hasCompletedFirstSignIn(String userId) {
        UserRepresentation user = keycloak.realm(config.getRealm()).users().get(userId).toRepresentation();
        List<String> pending = user.getRequiredActions();
        return Boolean.TRUE.equals(user.isEnabled()) && (pending == null || !pending.contains("UPDATE_PASSWORD"));
    }

    /** True while the login still has a temporary password nobody has replaced (enabled or not). */
    public boolean isWaitingForFirstPassword(String userId) {
        List<String> pending = keycloak.realm(config.getRealm()).users().get(userId).toRepresentation().getRequiredActions();
        return pending != null && pending.contains("UPDATE_PASSWORD");
    }

    public boolean isUserEnabled(String userId) {
        RealmResource realmResource = keycloak.realm(config.getRealm());
        return Boolean.TRUE.equals(realmResource.users().get(userId).toRepresentation().isEnabled());
    }

    /**
     * The email address is known to work (the school emailed this login its temporary password,
     * which is only in that inbox): mark it verified and drop the verify-email step, so the first
     * sign-in only asks for a new password. Returns true when something changed.
     */
    public boolean confirmEmail(String userId) {
        UserResource userResource = keycloak.realm(config.getRealm()).users().get(userId);
        UserRepresentation user = userResource.toRepresentation();
        List<String> pending = user.getRequiredActions() == null ? List.of() : user.getRequiredActions();
        if (Boolean.TRUE.equals(user.isEmailVerified()) && !pending.contains("VERIFY_EMAIL")) return false;
        user.setEmailVerified(true);
        user.setRequiredActions(pending.stream().filter(a -> !"VERIFY_EMAIL".equals(a)).toList());
        userResource.update(user);
        log.info("Email confirmed by the school's invitation for user: {}", userId);
        return true;
    }

    public void setEmailVerified(String userId, boolean verified) {
        RealmResource realmResource = keycloak.realm(config.getRealm());
        UserResource userResource = realmResource.users().get(userId);

        UserRepresentation user = userResource.toRepresentation();
        user.setEmailVerified(verified);
        userResource.update(user);

        log.info("Set emailVerified={} for user: {}", verified, userId);
    }

    /**
     * Sends a verification email to the user via Keycloak.
     * The user must verify their email before they can login.
     * @param userId The Keycloak user ID
     */
    public void sendVerificationEmail(String userId) {
        try {
            RealmResource realmResource = keycloak.realm(config.getRealm());
            UserResource userResource = realmResource.users().get(userId);

            // Send verification email via Keycloak
            userResource.sendVerifyEmail();

            log.info("Sent verification email to user: {}", userId);
        } catch (Exception e) {
            log.error("Failed to send verification email to user {}: {}", userId, e.getMessage());
            throw new RuntimeException("Failed to send verification email", e);
        }
    }

    // Expose Keycloak client for advanced operations (e.g., sync service)
    public Keycloak getKeycloak() {
        return keycloak;
    }

    // Expose config for realm operations
    public KeycloakAdminConfig getConfig() {
        return config;
    }
}
