package com.school.attendance.admission.controller;

import com.school.attendance.admission.dto.AdmissionRequests;
import com.school.attendance.admission.dto.AdmissionResponses;
import com.school.attendance.admission.dto.QuestionImportResult;
import com.school.attendance.admission.service.QuestionBankService;
import com.school.attendance.admission.service.QuestionImportService;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.multipart.MultipartFile;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

/**
 * The tenant-shared entrance-test question bank. The Tenant Admin sees and reviews
 * everything; school staff see approved questions plus their own school's submissions.
 */
@RestController
@RequestMapping("/api/v1/admission-questions")
@RequiredArgsConstructor
public class QuestionBankController {

    private static final String SCHOOL_AUTHORS =
            "'SCHOOL_ADMIN', 'REGISTRAR', 'PRINCIPAL', 'HEAD_TEACHER', 'TEACHER', 'CLASS_TEACHER', 'SUBJECT_TEACHER'";
    private static final String AUTHORS = "hasAnyRole('TENANT_ADMIN', " + SCHOOL_AUTHORS + ")";

    private final QuestionBankService service;
    private final QuestionImportService importService;

    @GetMapping
    @PreAuthorize(AUTHORS)
    public List<AdmissionResponses.Question> list(@AuthenticationPrincipal Jwt jwt) {
        UUID tenant = Sessions.tenant(jwt);
        return (Sessions.isTenantAdmin() ? service.listForTenant(tenant) : service.listForSchool(tenant, Sessions.school(jwt)))
                .stream().map(AdmissionResponses.Question::of).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize(AUTHORS)
    public AdmissionResponses.Question create(@Valid @RequestBody AdmissionRequests.SaveQuestion request, @AuthenticationPrincipal Jwt jwt) {
        return AdmissionResponses.Question.of(service.create(Sessions.tenant(jwt), authorSchool(jwt), request, Sessions.actor(jwt)));
    }

    @PutMapping("/{id}")
    @PreAuthorize(AUTHORS)
    public AdmissionResponses.Question update(@PathVariable UUID id, @Valid @RequestBody AdmissionRequests.SaveQuestion request,
                                              @AuthenticationPrincipal Jwt jwt) {
        return AdmissionResponses.Question.of(service.update(id, Sessions.tenant(jwt), authorSchool(jwt), request));
    }

    @PostMapping("/{id}/review")
    @PreAuthorize("hasRole('TENANT_ADMIN')")
    public AdmissionResponses.Question review(@PathVariable UUID id, @Valid @RequestBody AdmissionRequests.ReviewQuestion request,
                                              @AuthenticationPrincipal Jwt jwt) {
        return AdmissionResponses.Question.of(service.review(id, Sessions.tenant(jwt), request));
    }

    /** Tenant only: approves every question awaiting approval, in one tier or all of them. */
    @PostMapping("/approve-all")
    @PreAuthorize("hasRole('TENANT_ADMIN')")
    public AdmissionResponses.ApproveAllResult approveAll(@RequestBody(required = false) AdmissionRequests.ApproveAll request,
                                                         @AuthenticationPrincipal Jwt jwt) {
        return service.approveAll(Sessions.tenant(jwt), request == null ? null : request.section());
    }

    /**
     * Bulk import from Excel or CSV. {@code dryRun=true} (the default) only previews;
     * send it again with {@code dryRun=false} to save. Duplicates are skipped.
     */
    @PostMapping(value = "/import", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize(AUTHORS)
    public QuestionImportResult importFile(@RequestParam("file") MultipartFile file,
                                           @RequestParam(defaultValue = "true") boolean dryRun,
                                           @RequestParam(defaultValue = "false") boolean asDraft,
                                           @AuthenticationPrincipal Jwt jwt) {
        return importService.importFile(Sessions.tenant(jwt), authorSchool(jwt), file, dryRun, asDraft, Sessions.actor(jwt));
    }

    @GetMapping("/import/template")
    @PreAuthorize(AUTHORS)
    public ResponseEntity<byte[]> template() {
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename("entrance-questions-template.xlsx").build().toString())
                .body(importService.template());
    }

    /** Null for the tenant (writes straight into the bank), the caller's school otherwise. */
    private static UUID authorSchool(Jwt jwt) {
        return Sessions.isTenantAdmin() ? null : Sessions.school(jwt);
    }
}
