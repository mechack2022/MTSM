package com.school.attendance.support.controller;

import com.school.attendance.support.dto.SupportDtos.Change;
import com.school.attendance.support.dto.SupportDtos.DeskDetail;
import com.school.attendance.support.dto.SupportDtos.DeskPage;
import com.school.attendance.support.dto.SupportDtos.DeskSummary;
import com.school.attendance.support.dto.SupportDtos.SupportReply;
import com.school.attendance.support.service.SupportDeskService;
import com.school.attendance.support.service.SupportRules.Category;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

/** The platform admin's help desk. */
@RestController
@RequestMapping("/api/v1/platform/support")
@RequiredArgsConstructor
@PreAuthorize("hasRole('PLATFORM_ADMIN')")
public class SupportDeskController {

    private final SupportDeskService service;

    @GetMapping("/summary")
    public DeskSummary summary() {
        return service.summary();
    }

    @GetMapping("/tickets")
    public DeskPage tickets(@RequestParam(required = false) String show, @RequestParam(required = false) String q,
                            @RequestParam(required = false) Category category, @RequestParam(required = false) UUID tenantId,
                            @RequestParam(required = false) UUID schoolId,
                            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return service.search(new SupportDeskService.Search(show, q, category, tenantId, schoolId), page, size);
    }

    @GetMapping("/tickets/{id}")
    public DeskDetail view(@PathVariable Long id) {
        return service.view(id);
    }

    @PostMapping("/tickets/{id}/messages")
    public DeskDetail reply(@PathVariable Long id, @Valid @RequestBody SupportReply request) {
        return service.reply(id, request);
    }

    @PutMapping("/tickets/{id}")
    public DeskDetail change(@PathVariable Long id, @RequestBody Change request) {
        return service.change(id, request);
    }
}
