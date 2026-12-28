package com.school.attendance.teaching.controller;

import com.school.attendance.teaching.dto.TeachingDtos.*;
import com.school.attendance.teaching.service.TeachingAssignmentService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

/** Who teaches which subject to which class arm, per term. Leaders assign; every teacher sees their own. */
@RestController
@RequestMapping("/api/v1/teaching-assignments")
@RequiredArgsConstructor
public class TeachingAssignmentController {

    private static final String LEADERS = "hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'HEAD_TEACHER')";
    private static final String STAFF = "hasAnyRole('SCHOOL_ADMIN', 'HEAD_TEACHER', 'PRINCIPAL', 'REGISTRAR', 'CLASS_TEACHER', 'TEACHER', 'SUBJECT_TEACHER', 'STAFF')";

    private final TeachingAssignmentService service;

    @GetMapping
    @PreAuthorize(LEADERS)
    public Overview overview(@RequestParam(required = false) UUID termId) {
        return service.overview(termId);
    }

    @PutMapping("/terms/{termId}/arms/{armId}/subjects/{subjectId}")
    @PreAuthorize(LEADERS)
    public Overview assign(@PathVariable UUID termId, @PathVariable UUID armId, @PathVariable UUID subjectId,
                           @RequestBody AssignRequest req) {
        return service.assign(termId, armId, subjectId, req.staffId(), req.reason(), req.note());
    }

    @PostMapping("/terms/{termId}/copy-previous")
    @PreAuthorize(LEADERS)
    public CopyResult copyFromPrevious(@PathVariable UUID termId) {
        return service.copyFromPrevious(termId);
    }

    /** School Admin: the school's most periods a week for a teacher. */
    @PutMapping("/limits/school")
    @PreAuthorize("hasRole('SCHOOL_ADMIN')")
    public Overview setSchoolLimit(@RequestBody LimitRequest req, @RequestParam(required = false) UUID termId) {
        return service.setSchoolLimit(req.maxPeriods(), termId);
    }

    /** A teacher's own most periods a week; null maxPeriods = the school's. */
    @PutMapping("/limits/staff/{staffId}")
    @PreAuthorize(LEADERS)
    public Overview setTeacherLimit(@PathVariable UUID staffId, @RequestBody LimitRequest req, @RequestParam(required = false) UUID termId) {
        return service.setTeacherLimit(staffId, req.maxPeriods(), termId);
    }

        @GetMapping("/mine")
    @PreAuthorize(STAFF)
    public MyTeaching mine(@AuthenticationPrincipal Jwt jwt) {
        return service.mine(UUID.fromString(jwt.getSubject()));
    }
}
