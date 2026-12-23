package com.school.attendance.teacher.controller;

import com.school.attendance.attendance.controller.AttendanceViewers;
import com.school.attendance.student.dto.StudentResponse;
import com.school.attendance.teacher.dto.TeacherDtos.ClassLearners;
import com.school.attendance.teacher.dto.TeacherDtos.Home;
import com.school.attendance.teacher.service.TeacherService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

/** The signed-in teacher's own pages. Learners only for the classes they lead as class teacher. */
@RestController
@RequestMapping("/api/v1/teacher")
@RequiredArgsConstructor
public class TeacherController {

    private static final String STAFF = "hasAnyRole('SCHOOL_ADMIN', 'HEAD_TEACHER', 'PRINCIPAL', 'REGISTRAR', 'CLASS_TEACHER', 'TEACHER', 'SUBJECT_TEACHER', 'STAFF')";

    private final TeacherService service;

    @GetMapping("/me")
    @PreAuthorize(STAFF)
    public Home me(@AuthenticationPrincipal Jwt jwt) {
        return service.home(AttendanceViewers.of(jwt));
    }

    @GetMapping("/classes/{armId}/learners")
    @PreAuthorize(STAFF)
    public ClassLearners learners(@PathVariable UUID armId, @AuthenticationPrincipal Jwt jwt) {
        return service.learners(AttendanceViewers.of(jwt), armId);
    }

    @GetMapping("/learners/{studentId}")
    @PreAuthorize(STAFF)
    public StudentResponse learner(@PathVariable UUID studentId, @AuthenticationPrincipal Jwt jwt) {
        return service.learner(AttendanceViewers.of(jwt), studentId);
    }
}
