package com.school.attendance.result.controller;

import com.school.attendance.attendance.controller.AttendanceViewers;
import com.school.attendance.result.service.ReportCardService;
import com.school.attendance.result.service.ReportCardService.*;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

/** Report cards. Leaders for any class, a class teacher for their own (checked in the service). */
@RestController
@RequestMapping("/api/v1/report-cards/terms/{termId}/arms/{armId}")
@RequiredArgsConstructor
public class ReportCardController {

    private static final String STAFF = "hasAnyRole('SCHOOL_ADMIN', 'HEAD_TEACHER', 'PRINCIPAL', 'CLASS_TEACHER', 'TEACHER', 'SUBJECT_TEACHER', 'STAFF')";
    private static final String LEADERS = "hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'HEAD_TEACHER')";

    private final ReportCardService service;

    /** studentId left out: the whole class, one learner per page. */
    @GetMapping("/pdf")
    @PreAuthorize(STAFF)
    public ResponseEntity<byte[]> pdf(@PathVariable UUID termId, @PathVariable UUID armId, @RequestParam(required = false) UUID studentId,
                                      @RequestParam(defaultValue = "false") boolean download, @AuthenticationPrincipal Jwt jwt) {
        Pdf p = service.pdf(AttendanceViewers.of(jwt), termId, armId, studentId);
        ContentDisposition cd = (download ? ContentDisposition.attachment() : ContentDisposition.inline()).filename(p.fileName()).build();
        return ResponseEntity.ok().contentType(MediaType.APPLICATION_PDF).header(HttpHeaders.CONTENT_DISPOSITION, cd.toString())
                .header(HttpHeaders.CACHE_CONTROL, "no-store").body(p.bytes());
    }

    @GetMapping("/deliveries")
    @PreAuthorize(LEADERS)
    public Deliveries deliveries(@PathVariable UUID termId, @PathVariable UUID armId, @AuthenticationPrincipal Jwt jwt) {
        return service.deliveries(AttendanceViewers.of(jwt), termId, armId);
    }

    /** studentIds left out or empty: every learner in the class. */
    @PostMapping("/email")
    @PreAuthorize(LEADERS)
    public EmailResult email(@PathVariable UUID termId, @PathVariable UUID armId, @RequestBody(required = false) EmailRequest req,
                             @AuthenticationPrincipal Jwt jwt) {
        return service.emailGuardians(AttendanceViewers.of(jwt), termId, armId, req);
    }
}
