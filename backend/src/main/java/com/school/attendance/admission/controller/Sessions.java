package com.school.attendance.admission.controller;

import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.student.service.Actor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;

import java.util.Set;
import java.util.UUID;

/** Reads the caller's tenant, school and identity from the JWT. Never taken from the request. */
final class Sessions {

    private Sessions() {}

    static UUID school(Jwt jwt) {
        return claim(jwt, "school_id", "Sign in with a school account.");
    }

    static UUID tenant(Jwt jwt) {
        return claim(jwt, "tenant_id", "Sign in with a tenant or school account.");
    }

    /** School admins and registrars run admissions, so they may see candidates' access codes. */
    static boolean isAdmissionsManager() {
        return hasAnyRole(Set.of("ROLE_SCHOOL_ADMIN", "ROLE_REGISTRAR"));
    }

    static boolean isTenantAdmin() {
        return hasAnyRole(Set.of("ROLE_TENANT_ADMIN"));
    }

    static Actor actor(Jwt jwt) {
        String id = jwt.getClaimAsString("user_id");
        String name = jwt.getClaimAsString("name");
        if (name == null || name.isBlank()) name = jwt.getClaimAsString("email");
        return new Actor(UUID.fromString(id != null ? id : jwt.getSubject()), name, hasAnyRole(Set.of("ROLE_SCHOOL_ADMIN")));
    }

    private static boolean hasAnyRole(Set<String> roles) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        return auth != null && auth.getAuthorities().stream().anyMatch(a -> roles.contains(a.getAuthority()));
    }

    private static UUID claim(Jwt jwt, String name, String hint) {
        String value = jwt.getClaimAsString(name);
        if (value == null || value.isBlank()) throw new BusinessException("Missing " + name + " in your session. " + hint);
        return UUID.fromString(value);
    }
}
