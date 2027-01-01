package com.school.attendance.user.controller;

import com.school.attendance.user.dto.AppointeeDtos.Appoint;
import com.school.attendance.user.dto.AppointeeDtos.AppointExisting;
import com.school.attendance.user.dto.AppointeeDtos.Edit;
import com.school.attendance.user.dto.AppointeeDtos.Overview;
import com.school.attendance.user.dto.AppointeeDtos.Reassign;
import com.school.attendance.user.dto.AppointeeDtos.Result;
import com.school.attendance.user.service.AppointeeService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

/** The tenant admin's leaders in every school of the tenant. Each school still runs its own staff on /staff. */
@RestController
@RequestMapping("/api/v1/appointees")
@RequiredArgsConstructor
@PreAuthorize("hasRole('TENANT_ADMIN')")
public class AppointeeController {

    private final AppointeeService service;

    @GetMapping
    public Overview overview() {
        return service.overview();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Result appoint(@Valid @RequestBody Appoint request) {
        return service.appoint(request);
    }

    /** Someone who already works at one of the tenant's schools, a teacher for example. */
    @PostMapping("/{id}/appoint")
    public Result appointExisting(@PathVariable UUID id, @Valid @RequestBody AppointExisting request) {
        return service.appointExisting(id, request);
    }

    @PutMapping("/{id}")
    public Result edit(@PathVariable UUID id, @Valid @RequestBody Edit request) {
        return service.edit(id, request);
    }

    @PostMapping("/{id}/reassign")
    public Result reassign(@PathVariable UUID id, @Valid @RequestBody Reassign request) {
        return service.reassign(id, request);
    }

    @PostMapping("/{id}/suspend")
    public Result suspend(@PathVariable UUID id) {
        return service.setSuspended(id, true);
    }

    @PostMapping("/{id}/restore")
    public Result restore(@PathVariable UUID id) {
        return service.setSuspended(id, false);
    }

    /** For staff the login email again; for a School Admin their private link. */
    @PostMapping("/{id}/resend")
    public Result resend(@PathVariable UUID id) {
        return service.resend(id);
    }
}
