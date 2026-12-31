package com.school.attendance.meeting.controller;

import com.school.attendance.meeting.dto.MeetingDtos.Answer;
import com.school.attendance.meeting.dto.MeetingDtos.FreeDay;
import com.school.attendance.meeting.dto.MeetingDtos.SchoolMeeting;
import com.school.attendance.meeting.service.SchoolMeetingService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Meetings parents asked for. The service gives staff their own and the school's leaders all of them. */
@RestController
@RequestMapping("/api/v1/meetings")
@RequiredArgsConstructor
@PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'HEAD_TEACHER', 'TEACHER', 'CLASS_TEACHER', 'SUBJECT_TEACHER', 'REGISTRAR', 'STAFF')")
public class SchoolMeetingController {

    private final SchoolMeetingService service;

    @GetMapping
    public List<SchoolMeeting> list() {
        return service.list();
    }

    @GetMapping("/{id}/times")
    public List<FreeDay> times(@PathVariable Long id) {
        return service.times(id);
    }

    @PostMapping("/{id}/answer")
    public SchoolMeeting answer(@PathVariable Long id, @Valid @RequestBody Answer request) {
        return service.answer(id, request);
    }
}
