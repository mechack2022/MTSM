package com.school.attendance.score.controller;

import com.school.attendance.attendance.controller.AttendanceViewers;
import com.school.attendance.score.dto.ScoreDtos.*;
import com.school.attendance.score.service.ScoreService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

/**
 * Score sheets: one per term, class arm and subject. A teacher reaches only the sheets of what they are
 * assigned to teach; the School Admin, Principal and Head Teacher reach every sheet (checked in the service).
 */
@RestController
@RequestMapping("/api/v1/score-sheets")
@RequiredArgsConstructor
public class ScoreController {

    private static final String STAFF = "hasAnyRole('SCHOOL_ADMIN', 'HEAD_TEACHER', 'PRINCIPAL', 'CLASS_TEACHER', 'TEACHER', 'SUBJECT_TEACHER', 'STAFF', 'REGISTRAR')";
    private static final String LEADERS = "hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'HEAD_TEACHER')";

    private final ScoreService service;

    @GetMapping("/mine")
    @PreAuthorize(STAFF)
    public MySheets mine(@RequestParam(required = false) UUID termId, @AuthenticationPrincipal Jwt jwt) {
        return service.mine(AttendanceViewers.of(jwt), termId);
    }

    @GetMapping("/progress")
    @PreAuthorize(LEADERS)
    public Progress progress(@RequestParam(required = false) UUID termId, @AuthenticationPrincipal Jwt jwt) {
        return service.progress(AttendanceViewers.of(jwt), termId);
    }

    @GetMapping("/terms/{termId}/arms/{armId}/subjects/{subjectId}")
    @PreAuthorize(STAFF)
    public Sheet sheet(@PathVariable UUID termId, @PathVariable UUID armId, @PathVariable UUID subjectId, @AuthenticationPrincipal Jwt jwt) {
        return service.sheet(AttendanceViewers.of(jwt), termId, armId, subjectId);
    }

    @PutMapping("/terms/{termId}/arms/{armId}/subjects/{subjectId}")
    @PreAuthorize(STAFF)
    public Sheet save(@PathVariable UUID termId, @PathVariable UUID armId, @PathVariable UUID subjectId,
                      @RequestBody SaveRequest req, @AuthenticationPrincipal Jwt jwt) {
        return service.save(AttendanceViewers.of(jwt), termId, armId, subjectId, req);
    }

    @PostMapping("/terms/{termId}/arms/{armId}/subjects/{subjectId}/submit")
    @PreAuthorize(STAFF)
    public Sheet submit(@PathVariable UUID termId, @PathVariable UUID armId, @PathVariable UUID subjectId, @AuthenticationPrincipal Jwt jwt) {
        return service.submit(AttendanceViewers.of(jwt), termId, armId, subjectId);
    }

    @PostMapping("/terms/{termId}/arms/{armId}/subjects/{subjectId}/send-back")
    @PreAuthorize(LEADERS)
    public Sheet sendBack(@PathVariable UUID termId, @PathVariable UUID armId, @PathVariable UUID subjectId,
                          @RequestBody ReturnRequest req, @AuthenticationPrincipal Jwt jwt) {
        return service.sendBack(AttendanceViewers.of(jwt), termId, armId, subjectId, req.note());
    }
}
