package com.school.attendance.timetable.controller;

import com.school.attendance.timetable.dto.TimetableDtos.*;
import com.school.attendance.timetable.service.TimetableService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

/** The school day (bell schedule per section) and each term's timetable. Leaders build it; teachers see their own week. */
@RestController
@RequestMapping("/api/v1/timetable")
@RequiredArgsConstructor
public class TimetableController {

    private static final String LEADERS = "hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'HEAD_TEACHER')";
    private static final String STAFF = "hasAnyRole('SCHOOL_ADMIN', 'HEAD_TEACHER', 'PRINCIPAL', 'REGISTRAR', 'CLASS_TEACHER', 'TEACHER', 'SUBJECT_TEACHER', 'STAFF')";

    private final TimetableService service;

    @GetMapping("/school-day")
    @PreAuthorize(LEADERS)
    public SchoolDay schoolDay() {
        return service.schoolDay();
    }

    @PutMapping("/school-day/days")
    @PreAuthorize(LEADERS)
    public SchoolDay saveDays(@RequestBody SaveDays req) {
        return service.saveDays(req);
    }

    @PutMapping("/school-day/{section}")
    @PreAuthorize(LEADERS)
    public SchoolDay saveSectionDay(@PathVariable String section, @RequestBody SaveSectionDay req) {
        return service.saveSectionDay(section, req);
    }

    /** Gives one weekday its own periods in this section (e.g. a short Friday). */
    @PutMapping("/school-day/{section}/days/{day}")
    @PreAuthorize(LEADERS)
    public SchoolDay saveOwnDay(@PathVariable String section, @PathVariable int day, @RequestBody SaveSectionDay req) {
        return service.saveOwnDay(section, day, req);
    }

    /** That weekday follows the section's usual day again. */
    @DeleteMapping("/school-day/{section}/days/{day}")
    @PreAuthorize(LEADERS)
    public SchoolDay removeOwnDay(@PathVariable String section, @PathVariable int day) {
        return service.removeOwnDay(section, day);
    }

    @GetMapping
    @PreAuthorize(LEADERS)
    public Overview overview(@RequestParam(required = false) UUID termId) {
        return service.overview(termId);
    }

    @PostMapping("/terms/{termId}/generate")
    @PreAuthorize(LEADERS)
    public GenerateResult generate(@PathVariable UUID termId, @AuthenticationPrincipal Jwt jwt) {
        return service.generate(termId, who(jwt));
    }

    @PostMapping("/terms/{termId}/publish")
    @PreAuthorize(LEADERS)
    public Overview publish(@PathVariable UUID termId, @RequestParam(defaultValue = "true") boolean publish, @AuthenticationPrincipal Jwt jwt) {
        return service.publish(termId, publish, who(jwt));
    }

    @DeleteMapping("/terms/{termId}/lessons")
    @PreAuthorize(LEADERS)
    public Overview clear(@PathVariable UUID termId) {
        return service.clear(termId);
    }

    @PutMapping("/lessons/{id}/move")
    @PreAuthorize(LEADERS)
    public Overview move(@PathVariable UUID id, @RequestBody MoveRequest req) {
        return service.move(id, req);
    }

    @PutMapping("/lessons/{id}/lock")
    @PreAuthorize(LEADERS)
    public Overview lock(@PathVariable UUID id, @RequestBody LockRequest req) {
        return service.lock(id, req.locked());
    }

    @GetMapping("/mine")
    @PreAuthorize(STAFF)
    public MyTimetable mine(@AuthenticationPrincipal Jwt jwt, @RequestParam(required = false) UUID termId) {
        return service.mine(UUID.fromString(jwt.getSubject()), termId);
    }

    private static String who(Jwt jwt) {
        String name = jwt.getClaimAsString("name");
        return name != null && !name.isBlank() ? name : jwt.getClaimAsString("preferred_username");
    }
}
