package com.school.attendance.student.controller;

import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.student.service.Actor;
import com.school.attendance.student.service.GuardianLookupService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

/** Guardian email check for the registration, enrolment and add-guardian forms. */
@RestController
@RequestMapping("/api/v1/guardians")
@RequiredArgsConstructor
public class GuardianLookupController {

    /** Staff who register applicants, enrol learners or add guardians. */
    private static final String TAKES_GUARDIANS = "hasAnyRole('SCHOOL_ADMIN', 'REGISTRAR', 'PRINCIPAL', 'HEAD_TEACHER')";

    private final GuardianLookupService lookup;

    @GetMapping("/lookup")
    @PreAuthorize(TAKES_GUARDIANS)
    public GuardianLookupService.Result lookup(@RequestParam String email, @AuthenticationPrincipal Jwt jwt) {
        return lookup.lookup(claim(jwt, "tenant_id"), claim(jwt, "school_id"), email, actor(jwt));
    }

    private static UUID claim(Jwt jwt, String name) {
        String value = jwt.getClaimAsString(name);
        if (value == null || value.isBlank()) throw new BusinessException("Missing " + name + " in your session. Sign in with a school account.");
        return UUID.fromString(value);
    }

    private static Actor actor(Jwt jwt) {
        String id = jwt.getClaimAsString("user_id");
        String name = jwt.getClaimAsString("name");
        if (name == null || name.isBlank()) name = jwt.getClaimAsString("email");
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        boolean admin = auth != null && auth.getAuthorities().stream().anyMatch(a -> "ROLE_SCHOOL_ADMIN".equals(a.getAuthority()));
        return new Actor(UUID.fromString(id != null ? id : jwt.getSubject()), name, admin);
    }
}
