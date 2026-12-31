package com.school.attendance.familyrequest.controller;

import com.school.attendance.familyrequest.dto.RequestDtos.Message;
import com.school.attendance.familyrequest.dto.RequestDtos.MyRequest;
import com.school.attendance.familyrequest.dto.RequestDtos.NewRequest;
import com.school.attendance.familyrequest.service.FamilyRequestService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** The parent's Requests & Applications page. */
@RestController
@RequestMapping("/api/v1/family/requests")
@RequiredArgsConstructor
@PreAuthorize("hasRole('GUARDIAN')")
public class FamilyRequestController {

    private final FamilyRequestService service;

    @GetMapping
    public List<MyRequest> list() {
        return service.list();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public MyRequest send(@Valid @RequestBody NewRequest request) {
        return service.send(request);
    }

    @PostMapping("/{id}/messages")
    public MyRequest write(@PathVariable Long id, @Valid @RequestBody Message request) {
        return service.write(id, request.body());
    }

    @PostMapping("/{id}/cancel")
    public MyRequest cancel(@PathVariable Long id) {
        return service.cancel(id);
    }

    @PostMapping("/{id}/seen")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void seen(@PathVariable Long id) {
        service.seen(id);
    }
}
