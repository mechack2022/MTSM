package com.school.attendance.result.controller;

import com.school.attendance.attendance.controller.AttendanceViewers;
import com.school.attendance.result.dto.OutsideDtos.*;
import com.school.attendance.result.service.OutsideResultService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

/** Results from outside this app (previous school, previous system), and the school's result settings. */
@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class OutsideResultController {

    private static final String LEADERS = "hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'HEAD_TEACHER')";
    private static final String ADMIN = "hasRole('SCHOOL_ADMIN')";

    private final OutsideResultService service;

    @GetMapping("/students/{studentId}/outside-results")
    @PreAuthorize(LEADERS)
    public LearnerOutside list(@PathVariable UUID studentId, @AuthenticationPrincipal Jwt jwt) {
        return service.forLearner(AttendanceViewers.of(jwt), studentId);
    }

    @PostMapping("/students/{studentId}/outside-results")
    @PreAuthorize(ADMIN)
    public LearnerOutside create(@PathVariable UUID studentId, @RequestBody OutsideRequest req, @AuthenticationPrincipal Jwt jwt) {
        return service.create(AttendanceViewers.of(jwt), studentId, req);
    }

    @PutMapping("/students/{studentId}/outside-results/{id}")
    @PreAuthorize(ADMIN)
    public LearnerOutside update(@PathVariable UUID studentId, @PathVariable UUID id, @RequestBody OutsideRequest req,
                                 @AuthenticationPrincipal Jwt jwt) {
        return service.update(AttendanceViewers.of(jwt), studentId, id, req);
    }

    @DeleteMapping("/students/{studentId}/outside-results/{id}")
    @PreAuthorize(ADMIN)
    public LearnerOutside delete(@PathVariable UUID studentId, @PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
        return service.delete(AttendanceViewers.of(jwt), studentId, id);
    }

    /** apply false: check the file and show what would be imported; apply true: import it. */
    @PostMapping("/outside-results/import")
    @PreAuthorize(ADMIN)
    public ImportResult importCsv(@RequestBody ImportRequest req, @AuthenticationPrincipal Jwt jwt) {
        return service.importCsv(AttendanceViewers.of(jwt), req);
    }

    @GetMapping("/result-settings")
    @PreAuthorize(LEADERS)
    public Settings settings(@AuthenticationPrincipal Jwt jwt) {
        return service.settings(AttendanceViewers.of(jwt));
    }

    @PutMapping("/result-settings")
    @PreAuthorize(ADMIN)
    public Settings updateSettings(@RequestBody SettingsRequest req, @AuthenticationPrincipal Jwt jwt) {
        return service.updateSettings(AttendanceViewers.of(jwt), req);
    }
}
