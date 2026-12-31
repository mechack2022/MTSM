package com.school.attendance.announcement.controller;

import com.school.attendance.announcement.dto.AnnouncementDtos.*;
import com.school.attendance.announcement.service.AnnouncementRules.Audience;
import com.school.attendance.announcement.service.AnnouncementService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

/** Announcements to parents, written by the school's leaders. */
@RestController
@RequestMapping("/api/v1/announcements")
@RequiredArgsConstructor
@PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'HEAD_TEACHER')")
public class AnnouncementController {

    private final AnnouncementService service;

    @GetMapping
    public List<SchoolAnnouncement> list() {
        return service.list();
    }

    /** How many parents a choice of classes reaches, before sending. */
    @GetMapping("/reach")
    public Reach reach(@RequestParam Audience audience, @RequestParam(required = false) List<String> targets) {
        return service.reach(audience, targets);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public SchoolAnnouncement publish(@Valid @RequestBody NewAnnouncement request) {
        return service.publish(request);
    }

    @PutMapping("/{id}")
    public SchoolAnnouncement edit(@PathVariable UUID id, @Valid @RequestBody EditAnnouncement request) {
        return service.edit(id, request);
    }

    @PostMapping("/{id}/withdraw")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void withdraw(@PathVariable UUID id) {
        service.withdraw(id);
    }
}
