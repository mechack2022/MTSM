package com.school.attendance.result.controller;

import com.school.attendance.attendance.controller.AttendanceViewers;
import com.school.attendance.result.dto.ResultDtos.*;
import com.school.attendance.result.service.ResultService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

/** Term results per class. Leaders see every class; a class teacher sees their own (checked in the service). */
@RestController
@RequestMapping("/api/v1/results")
@RequiredArgsConstructor
public class ResultController {

    private static final String STAFF = "hasAnyRole('SCHOOL_ADMIN', 'HEAD_TEACHER', 'PRINCIPAL', 'CLASS_TEACHER', 'TEACHER', 'SUBJECT_TEACHER', 'STAFF')";
    private static final String LEADERS = "hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'HEAD_TEACHER')";

    private final ResultService service;

    @GetMapping
    @PreAuthorize(STAFF)
    public ResultsOverview overview(@RequestParam(required = false) UUID termId, @AuthenticationPrincipal Jwt jwt) {
        return service.overview(AttendanceViewers.of(jwt), termId);
    }

    /** termId left out: the current term. */
    @GetMapping("/arms/{armId}")
    @PreAuthorize(STAFF)
    public ClassResult classResult(@RequestParam(required = false) UUID termId, @PathVariable UUID armId, @AuthenticationPrincipal Jwt jwt) {
        return service.classResult(AttendanceViewers.of(jwt), termId, armId);
    }

    @PutMapping("/terms/{termId}/arms/{armId}/remarks")
    @PreAuthorize(STAFF)
    public ClassResult saveRemarks(@PathVariable UUID termId, @PathVariable UUID armId, @RequestBody RemarksRequest req,
                                   @AuthenticationPrincipal Jwt jwt) {
        return service.saveRemarks(AttendanceViewers.of(jwt), termId, armId, req);
    }

    @PostMapping("/terms/{termId}/arms/{armId}/publish")
    @PreAuthorize(LEADERS)
    public ClassResult publish(@PathVariable UUID termId, @PathVariable UUID armId, @AuthenticationPrincipal Jwt jwt) {
        return service.publish(AttendanceViewers.of(jwt), termId, armId);
    }

    @PostMapping("/terms/{termId}/arms/{armId}/unpublish")
    @PreAuthorize(LEADERS)
    public ClassResult unpublish(@PathVariable UUID termId, @PathVariable UUID armId, @RequestBody ReasonRequest req,
                                 @AuthenticationPrincipal Jwt jwt) {
        return service.unpublish(AttendanceViewers.of(jwt), termId, armId, req.reason());
    }
}
