package com.school.attendance.startup;

import com.school.attendance.keycloak.KeycloakUserService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;

/**
 * Every tenant admin's Keycloak {@code tenant_id} must be their tenant's id, as the app database
 * records it (active TENANT_ADMIN role). Older tenant creation stored the tenant code there
 * (e.g. "ACEMY"), which breaks every tenant screen for that admin. This puts the right id back.
 * The admin signs in again (or their token refreshes) to pick it up.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class TenantAdminClaimRepair {

    private final JdbcTemplate jdbc;
    private final KeycloakUserService keycloak;

    @Order(22)
    @EventListener(ApplicationReadyEvent.class)
    public void run() {
        List<Map<String, Object>> admins;
        try {
            admins = jdbc.queryForList("""
                    SELECT u.keycloak_id, min(ur.tenant_id::text) AS tenant_id
                    FROM user_roles ur JOIN users u ON u.id = ur.user_id
                    WHERE ur.role = 'TENANT_ADMIN' AND ur.is_active = true AND ur.tenant_id IS NOT NULL
                      AND u.keycloak_id IS NOT NULL AND u.deleted_at IS NULL
                    GROUP BY u.keycloak_id
                    HAVING count(DISTINCT ur.tenant_id) = 1
                    """);
            // (An admin of several tenants is left alone: which one their token carries is a choice.)
        } catch (Exception e) {
            log.warn("Tenant admin claim check skipped: {}", e.getMessage());
            return;
        }
        int fixed = 0;
        for (Map<String, Object> a : admins) {
            String keycloakId = (String) a.get("keycloak_id");
            String tenantId = (String) a.get("tenant_id");
            try {
                String current = keycloak.getUserAttribute(keycloakId, "tenant_id");
                if (!tenantId.equals(current)) {
                    keycloak.setUserAttribute(keycloakId, "tenant_id", tenantId);
                    fixed++;
                    log.info("Tenant admin {}: tenant_id was '{}', set to {}", keycloakId, current, tenantId);
                }
            } catch (Exception e) {
                log.warn("Tenant admin {}: could not check tenant_id in Keycloak ({})", keycloakId, e.getMessage());
            }
        }
        if (fixed > 0) log.info("Tenant admin claims: {} corrected", fixed);
    }
}
