package com.school.attendance.familyrequest.controller;

import com.school.attendance.familyrequest.dto.RequestDtos.Answer;
import com.school.attendance.familyrequest.dto.RequestDtos.SchoolRequest;
import com.school.attendance.familyrequest.dto.RequestDtos.SchoolRequestDetail;
import com.school.attendance.familyrequest.service.SchoolRequestService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Parents' requests, answered by the school's leaders. */
@RestController
@RequestMapping("/api/v1/parent-requests")
@RequiredArgsConstructor
@PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'HEAD_TEACHER')")
public class SchoolRequestController {

    private final SchoolRequestService service;

    @GetMapping
    public List<SchoolRequest> list() {
        return service.list();
    }

    @GetMapping("/{id}")
    public SchoolRequestDetail get(@PathVariable Long id) {
        return service.get(id);
    }

    @PostMapping("/{id}/answer")
    public SchoolRequestDetail answer(@PathVariable Long id, @Valid @RequestBody Answer request) {
        return service.answer(id, request);
    }
}
