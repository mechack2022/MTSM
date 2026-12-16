package com.school.attendance.attendance.controller;

import com.school.attendance.attendance.service.StudentAttendanceService.Viewer;
import com.school.attendance.common.exception.BusinessException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;

import java.util.List;
import java.util.UUID;

/** The signed-in person, for learner and staff attendance. */
public final class AttendanceViewers {

    /** Most senior first: the role shown in the audit log. */
    private static final List<String> ROLES = List.of("SCHOOL_ADMIN", "PRINCIPAL", "HEAD_TEACHER", "CLASS_TEACHER", "SUBJECT_TEACHER", "TEACHER");
    private static final List<String> SUPERVISORS = List.of("SCHOOL_ADMIN", "PRINCIPAL", "HEAD_TEACHER");

    private AttendanceViewers() {}

    public static Viewer of(Jwt jwt) {
        String name = jwt.getClaimAsString("name");
        if (name == null || name.isBlank()) name = jwt.getClaimAsString("email");
        String role = ROLES.stream().filter(AttendanceViewers::hasRole).findFirst().orElse("STAFF");
        return new Viewer(claim(jwt, "tenant_id"), claim(jwt, "school_id"), UUID.fromString(jwt.getSubject()), name, role,
                SUPERVISORS.stream().anyMatch(AttendanceViewers::hasRole));
    }

    private static boolean hasRole(String role) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        return auth != null && auth.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROLE_" + role));
    }

    private static UUID claim(Jwt jwt, String name) {
        String value = jwt.getClaimAsString(name);
        if (value == null || value.isBlank()) throw new BusinessException("Sign in with a school account to use attendance.");
        return UUID.fromString(value);
    }
}
