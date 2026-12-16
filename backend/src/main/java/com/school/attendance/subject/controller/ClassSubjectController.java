package com.school.attendance.subject.controller;

import com.school.attendance.subject.dto.ClassSubjectDtos.*;
import com.school.attendance.subject.service.ClassSubjectService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

/** The subjects each class level takes this session; the stream of each SSS arm. */
@RestController
@RequestMapping("/api/v1/class-subjects")
@RequiredArgsConstructor
public class ClassSubjectController {

    private static final String VIEW = "hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'HEAD_TEACHER')";
    private static final String EDIT = "hasRole('SCHOOL_ADMIN')";

    private final ClassSubjectService service;

    @GetMapping
    @PreAuthorize(VIEW)
    public Overview overview() {
        return service.overview();
    }

    @GetMapping("/{className}")
    @PreAuthorize(VIEW)
    public Level level(@PathVariable String className) {
        return service.level(className);
    }

    @PutMapping("/{className}")
    @PreAuthorize(EDIT)
    public Level save(@PathVariable String className, @RequestBody SaveRequest req) {
        return service.save(className, req);
    }

    @PutMapping("/arms/{armId}/stream")
    @PreAuthorize(EDIT)
    public Arm setArmStream(@PathVariable UUID armId, @RequestBody StreamRequest req) {
        return service.setArmStream(armId, req.stream());
    }
}
