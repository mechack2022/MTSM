package com.school.attendance.meeting.controller;

import com.school.attendance.meeting.dto.MeetingDtos.FreeDay;
import com.school.attendance.meeting.dto.MeetingDtos.MyMeeting;
import com.school.attendance.meeting.dto.MeetingDtos.NewMeeting;
import com.school.attendance.meeting.dto.MeetingDtos.NewTime;
import com.school.attendance.meeting.dto.MeetingDtos.Person;
import com.school.attendance.meeting.service.FamilyMeetingService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

/** The parent's Meetings & Appointments page. */
@RestController
@RequestMapping("/api/v1/family/meetings")
@RequiredArgsConstructor
@PreAuthorize("hasRole('GUARDIAN')")
public class FamilyMeetingController {

    private final FamilyMeetingService service;

    @GetMapping
    public List<MyMeeting> list() {
        return service.list();
    }

    /** Who they can meet about this child. */
    @GetMapping("/people")
    public List<Person> people(@RequestParam UUID childId) {
        return service.people(childId);
    }

    /** When that person is free; no staffId: the school's leaders. */
    @GetMapping("/times")
    public List<FreeDay> times(@RequestParam UUID childId, @RequestParam(required = false) UUID staffId) {
        return service.times(childId, staffId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public MyMeeting ask(@Valid @RequestBody NewMeeting request) {
        return service.ask(request);
    }

    @PostMapping("/{id}/change")
    public MyMeeting change(@PathVariable Long id, @Valid @RequestBody NewTime request) {
        return service.change(id, request);
    }

    @PostMapping("/{id}/accept")
    public MyMeeting accept(@PathVariable Long id) {
        return service.accept(id);
    }

    @PostMapping("/{id}/cancel")
    public MyMeeting cancel(@PathVariable Long id) {
        return service.cancel(id);
    }
}
