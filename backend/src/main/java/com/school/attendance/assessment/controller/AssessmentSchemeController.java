package com.school.attendance.assessment.controller;

import com.school.attendance.assessment.dto.AssessmentDtos.*;
import com.school.attendance.assessment.service.AssessmentSchemeService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Assessment set-up: the group's rules per section, and each school's. Tenant and school come from the token. */
@RestController
@RequestMapping("/api/v1/assessment-schemes")
@RequiredArgsConstructor
public class AssessmentSchemeController {

    private static final String TENANT_ADMIN = "hasRole('TENANT_ADMIN')";
    private static final String SCHOOL_VIEW = "hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'HEAD_TEACHER')";
    private static final String SCHOOL_EDIT = "hasRole('SCHOOL_ADMIN')";
    private static final String STAFF = "hasAnyRole('SCHOOL_ADMIN', 'HEAD_TEACHER', 'PRINCIPAL', 'REGISTRAR', 'CLASS_TEACHER', 'TEACHER', 'SUBJECT_TEACHER', 'STAFF')";

    private final AssessmentSchemeService service;

    @GetMapping("/tenant")
    @PreAuthorize(TENANT_ADMIN)
    public List<TenantScheme> tenant() {
        return service.tenantSchemes();
    }

    @PutMapping("/tenant/{section}")
    @PreAuthorize(TENANT_ADMIN)
    public TenantScheme updateTenant(@PathVariable String section, @RequestBody SchemeRequest req) {
        return service.updateTenantScheme(section, req);
    }

    @GetMapping("/school")
    @PreAuthorize(SCHOOL_VIEW)
    public List<SchoolScheme> school() {
        return service.schoolSchemes();
    }

    @PutMapping("/school/{section}")
    @PreAuthorize(SCHOOL_EDIT)
    public SchoolScheme updateSchool(@PathVariable String section, @RequestBody SchemeRequest req) {
        return service.updateSchoolScheme(section, req);
    }

    @PostMapping("/school/{section}/use-group")
    @PreAuthorize(SCHOOL_EDIT)
    public SchoolScheme useGroup(@PathVariable String section) {
        return service.useGroupScheme(section);
    }

    /** The rules the caller's school uses for a section; for teachers entering scores. */
    @GetMapping("/effective/{section}")
    @PreAuthorize(STAFF)
    public Scheme effective(@PathVariable String section) {
        return service.effective(section);
    }
}
