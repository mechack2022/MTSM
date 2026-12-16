package com.school.attendance.subject.controller;

import com.school.attendance.subject.dto.SubjectDtos.*;
import com.school.attendance.subject.service.SubjectService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

/**
 * Subjects. {@code /tenant}: the Tenant Admin's catalogue. {@code /school}: the caller's school's
 * subjects (inherited, changed, and its own). Tenant and school come from the token.
 */
@RestController
@RequestMapping("/api/v1/subjects")
@RequiredArgsConstructor
public class SubjectController {

    private static final String TENANT_ADMIN = "hasRole('TENANT_ADMIN')";
    private static final String SCHOOL_VIEW = "hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'HEAD_TEACHER')";
    private static final String SCHOOL_EDIT = "hasRole('SCHOOL_ADMIN')";

    private final SubjectService service;

    public record ActiveRequest(boolean active) {}

    @GetMapping("/options")
    @PreAuthorize("isAuthenticated()")
    public Options options() {
        return service.options();
    }

    // ---- tenant catalogue

    @GetMapping("/tenant")
    @PreAuthorize(TENANT_ADMIN)
    public List<TenantSubject> tenantCatalogue() {
        return service.tenantCatalogue();
    }

    @PostMapping("/tenant")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize(TENANT_ADMIN)
    public TenantSubject createTenantSubject(@RequestBody SubjectRequest req) {
        return service.createTenantSubject(req);
    }

    @PutMapping("/tenant/{id}")
    @PreAuthorize(TENANT_ADMIN)
    public TenantSubject updateTenantSubject(@PathVariable UUID id, @RequestBody SubjectRequest req) {
        return service.updateTenantSubject(id, req);
    }

    @PutMapping("/tenant/{id}/active")
    @PreAuthorize(TENANT_ADMIN)
    public TenantSubject setTenantSubjectActive(@PathVariable UUID id, @RequestBody ActiveRequest req) {
        return service.setTenantSubjectActive(id, req.active());
    }

    // ---- one school

    @GetMapping("/school")
    @PreAuthorize(SCHOOL_VIEW)
    public List<SchoolSubject> schoolSubjects() {
        return service.schoolSubjects();
    }

    @PutMapping("/school/{id}/setting")
    @PreAuthorize(SCHOOL_EDIT)
    public SchoolSubject setSchoolSetting(@PathVariable UUID id, @RequestBody SchoolSettingRequest req) {
        return service.setSchoolSetting(id, req);
    }

    @PostMapping("/school")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize(SCHOOL_EDIT)
    public SchoolSubject createSchoolSubject(@RequestBody SubjectRequest req) {
        return service.createSchoolSubject(req);
    }

    @PutMapping("/school/{id}")
    @PreAuthorize(SCHOOL_EDIT)
    public SchoolSubject updateSchoolSubject(@PathVariable UUID id, @RequestBody SubjectRequest req) {
        return service.updateSchoolSubject(id, req);
    }

    @PutMapping("/school/{id}/active")
    @PreAuthorize(SCHOOL_EDIT)
    public SchoolSubject setSchoolSubjectActive(@PathVariable UUID id, @RequestBody ActiveRequest req) {
        return service.setSchoolSubjectActive(id, req.active());
    }
}
