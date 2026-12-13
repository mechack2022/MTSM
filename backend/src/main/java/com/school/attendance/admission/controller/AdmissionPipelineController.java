package com.school.attendance.admission.controller;

import com.school.attendance.admission.dto.AdmissionRequests;
import com.school.attendance.admission.dto.AdmissionResponses;
import com.school.attendance.admission.service.AdmissionPipelineService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** The tenant's admission pipeline. Every school follows the latest published version. */
@RestController
@RequestMapping("/api/v1/admission-pipeline")
@RequiredArgsConstructor
public class AdmissionPipelineController {

    private static final String VIEW = "hasAnyRole('TENANT_ADMIN', 'SCHOOL_ADMIN', 'REGISTRAR', 'PRINCIPAL', 'HEAD_TEACHER')";

    private final AdmissionPipelineService service;

    @GetMapping
    @PreAuthorize(VIEW)
    public AdmissionResponses.Pipeline current(@AuthenticationPrincipal Jwt jwt) {
        return AdmissionResponses.Pipeline.of(service.current(Sessions.tenant(jwt)));
    }

    @GetMapping("/versions")
    @PreAuthorize(VIEW)
    public List<AdmissionResponses.Pipeline> versions(@AuthenticationPrincipal Jwt jwt) {
        service.current(Sessions.tenant(jwt));
        return service.versions(Sessions.tenant(jwt)).stream().map(AdmissionResponses.Pipeline::of).toList();
    }

    @PostMapping
    @PreAuthorize("hasRole('TENANT_ADMIN')")
    public AdmissionResponses.Pipeline publish(@Valid @RequestBody AdmissionRequests.PublishPipeline request, @AuthenticationPrincipal Jwt jwt) {
        return AdmissionResponses.Pipeline.of(service.publish(Sessions.tenant(jwt), request.stages(), request.note(), Sessions.actor(jwt)));
    }
}
