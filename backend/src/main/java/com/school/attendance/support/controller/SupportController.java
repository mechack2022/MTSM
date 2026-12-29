package com.school.attendance.support.controller;

import com.school.attendance.support.dto.SupportDtos.MyTicket;
import com.school.attendance.support.dto.SupportDtos.MyTicketDetail;
import com.school.attendance.support.dto.SupportDtos.NewTicket;
import com.school.attendance.support.dto.SupportDtos.Reply;
import com.school.attendance.support.dto.SupportDtos.Unread;
import com.school.attendance.support.service.SupportService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** Help & Support for school and tenant admins: their own requests to the platform admin. */
@RestController
@RequestMapping("/api/v1/support/tickets")
@RequiredArgsConstructor
@PreAuthorize("hasAnyRole('TENANT_ADMIN', 'SCHOOL_ADMIN')")
public class SupportController {

    private final SupportService service;

    @GetMapping
    public List<MyTicket> mine() {
        return service.mine();
    }

    @GetMapping("/unread")
    public Unread unread() {
        return new Unread(service.unread());
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public MyTicketDetail open(@Valid @RequestBody NewTicket request, @RequestHeader(value = HttpHeaders.USER_AGENT, required = false) String device) {
        return service.open(request, device);
    }

    @GetMapping("/{id}")
    public MyTicketDetail view(@PathVariable Long id) {
        return service.view(id);
    }

    @PostMapping("/{id}/messages")
    public MyTicketDetail reply(@PathVariable Long id, @Valid @RequestBody Reply request) {
        return service.reply(id, request);
    }

    @PostMapping("/{id}/solved")
    public MyTicketDetail solved(@PathVariable Long id) {
        return service.solved(id);
    }
}
