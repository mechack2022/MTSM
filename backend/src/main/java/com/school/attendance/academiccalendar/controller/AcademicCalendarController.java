package com.school.attendance.academiccalendar.controller;

import com.school.attendance.academiccalendar.dto.*;
import com.school.attendance.academiccalendar.entity.SessionStatus;
import com.school.attendance.academiccalendar.service.AcademicCalendarService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

/**
 * Academic calendar (Tenant Settings → Academic Calendar).
 * The tenant always comes from the token; managing the calendar is for tenant admins,
 * reading it is open to any signed-in user of the tenant.
 */
@RestController
@RequestMapping("/api/v1/academic-calendar")
@RequiredArgsConstructor
public class AcademicCalendarController {

    private static final String TENANT_ADMIN = "hasRole('TENANT_ADMIN')";

    private final AcademicCalendarService service;

    // ---------------------------------------------------------------- reads

    /** Current session + term for the header/dashboard ("2024/2025 Session • Term 2 Active"). */
    @GetMapping("/summary")
    @PreAuthorize("isAuthenticated()")
    public CalendarSummaryResponse summary() {
        return service.summary();
    }

    /** All sessions, newest first. Optional {@code ?status=UPCOMING|CURRENT|ARCHIVED}. */
    @GetMapping("/sessions")
    @PreAuthorize("isAuthenticated()")
    public List<SessionResponse> listSessions(@RequestParam(required = false) SessionStatus status) {
        return service.listSessions(status);
    }

    @GetMapping("/sessions/{id}")
    @PreAuthorize("isAuthenticated()")
    public SessionResponse getSession(@PathVariable UUID id) {
        return service.getSession(id);
    }

    @GetMapping("/sessions/{id}/holidays")
    @PreAuthorize("isAuthenticated()")
    public List<HolidayResponse> listHolidays(@PathVariable UUID id) {
        return service.listHolidays(id);
    }

    // -------------------------------------------------------------- sessions

    @PostMapping("/sessions")
    @PreAuthorize(TENANT_ADMIN)
    public ResponseEntity<SessionResponse> createSession(@Valid @RequestBody SessionRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.createSession(request));
    }

    /** Replaces the session's details and terms. Archived sessions are read-only. */
    @PutMapping("/sessions/{id}")
    @PreAuthorize(TENANT_ADMIN)
    public SessionResponse updateSession(@PathVariable UUID id, @Valid @RequestBody SessionRequest request) {
        return service.updateSession(id, request);
    }

    /** Set as current. The previous current session is archived. */
    @PostMapping("/sessions/{id}/activate")
    @PreAuthorize(TENANT_ADMIN)
    public SessionResponse activate(@PathVariable UUID id) {
        return service.activate(id);
    }

    @PostMapping("/sessions/{id}/archive")
    @PreAuthorize(TENANT_ADMIN)
    public SessionResponse archive(@PathVariable UUID id) {
        return service.archive(id);
    }

    /** Only sessions that were never current. */
    @DeleteMapping("/sessions/{id}")
    @PreAuthorize(TENANT_ADMIN)
    public ResponseEntity<Void> deleteSession(@PathVariable UUID id) {
        service.deleteSession(id);
        return ResponseEntity.noContent().build();
    }

    // -------------------------------------------------------------- holidays

    @PostMapping("/sessions/{id}/holidays")
    @PreAuthorize(TENANT_ADMIN)
    public ResponseEntity<HolidayResponse> addHoliday(@PathVariable UUID id, @Valid @RequestBody HolidayRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.addHoliday(id, request));
    }

    @PutMapping("/sessions/{id}/holidays/{holidayId}")
    @PreAuthorize(TENANT_ADMIN)
    public HolidayResponse updateHoliday(@PathVariable UUID id, @PathVariable UUID holidayId,
                                         @Valid @RequestBody HolidayRequest request) {
        return service.updateHoliday(id, holidayId, request);
    }

    @DeleteMapping("/sessions/{id}/holidays/{holidayId}")
    @PreAuthorize(TENANT_ADMIN)
    public ResponseEntity<Void> deleteHoliday(@PathVariable UUID id, @PathVariable UUID holidayId) {
        service.deleteHoliday(id, holidayId);
        return ResponseEntity.noContent().build();
    }

    /** Adds missing Nigerian public holidays (fixed dates + Easter). Safe to repeat. */
    @PostMapping("/sessions/{id}/holidays/statutory")
    @PreAuthorize(TENANT_ADMIN)
    public List<HolidayResponse> generateStatutory(@PathVariable UUID id) {
        return service.generateStatutoryHolidays(id);
    }
}
