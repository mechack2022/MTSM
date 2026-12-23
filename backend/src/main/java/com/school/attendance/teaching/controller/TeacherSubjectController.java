package com.school.attendance.teaching.controller;

import com.school.attendance.teaching.dto.TeacherSubjectDtos.*;
import com.school.attendance.teaching.service.TeacherSubjectService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

/** "Subjects I can teach": leaders keep each teacher's list; teachers propose additions. */
@RestController
@RequestMapping("/api/v1/teacher-subjects")
@RequiredArgsConstructor
public class TeacherSubjectController {

    private static final String LEADERS = "hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'HEAD_TEACHER')";
    private static final String STAFF = "hasAnyRole('SCHOOL_ADMIN', 'HEAD_TEACHER', 'PRINCIPAL', 'REGISTRAR', 'CLASS_TEACHER', 'TEACHER', 'SUBJECT_TEACHER', 'STAFF')";

    private final TeacherSubjectService service;

    @GetMapping("/staff/{staffId}")
    @PreAuthorize(LEADERS)
    public Profile profile(@PathVariable UUID staffId) {
        return service.profile(staffId);
    }

    @PutMapping("/staff/{staffId}")
    @PreAuthorize(LEADERS)
    public Profile setList(@PathVariable UUID staffId, @RequestBody SetListRequest body) {
        return service.setList(staffId, body == null ? null : body.subjectIds());
    }

    @GetMapping("/proposals")
    @PreAuthorize(LEADERS)
    public List<Proposal> pending() {
        return service.pending();
    }

    @PostMapping("/proposals/{id}/approve")
    @PreAuthorize(LEADERS)
    public Profile approve(@PathVariable UUID id) {
        return service.approve(id);
    }

    @PostMapping("/proposals/{id}/decline")
    @PreAuthorize(LEADERS)
    public Profile decline(@PathVariable UUID id, @RequestBody(required = false) DecideRequest body) {
        return service.decline(id, body == null ? null : body.note());
    }

    @PutMapping("/policy")
    @PreAuthorize("hasRole('SCHOOL_ADMIN')")
    public PolicyResult setPolicy(@RequestBody PolicyRequest body) {
        return new PolicyResult(service.setPolicy(body == null ? null : body.policy()));
    }

    @GetMapping("/mine")
    @PreAuthorize(STAFF)
    public Profile mine() {
        return service.mine();
    }

    @PostMapping("/mine/proposals")
    @PreAuthorize(STAFF)
    public Profile propose(@RequestBody ProposeRequest body) {
        return service.propose(body == null ? null : body.subjectId(), body == null ? null : body.note());
    }

    @DeleteMapping("/mine/proposals/{id}")
    @PreAuthorize(STAFF)
    public Profile withdraw(@PathVariable UUID id) {
        return service.withdraw(id);
    }
}
