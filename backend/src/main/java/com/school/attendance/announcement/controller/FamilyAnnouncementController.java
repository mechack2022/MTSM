package com.school.attendance.announcement.controller;

import com.school.attendance.announcement.dto.AnnouncementDtos.FamilyAnnouncement;
import com.school.attendance.announcement.dto.AnnouncementDtos.MarkRead;
import com.school.attendance.announcement.service.FamilyAnnouncementService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** The parent's Announcements page. */
@RestController
@RequestMapping("/api/v1/family/announcements")
@RequiredArgsConstructor
@PreAuthorize("hasRole('GUARDIAN')")
public class FamilyAnnouncementController {

    private final FamilyAnnouncementService service;

    @GetMapping
    public List<FamilyAnnouncement> list() {
        return service.list();
    }

    @PostMapping("/read")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void markRead(@Valid @RequestBody MarkRead request) {
        service.markRead(request.ids());
    }
}
