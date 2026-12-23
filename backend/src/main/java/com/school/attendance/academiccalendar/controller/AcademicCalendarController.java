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
 * Academic calendar. The tenant admin keeps the tenant calendar (Tenant Settings → Academic
 * Calendar); a school admin can give their school its own sessions (School Settings → Academic
 * Calendar). Tenant and school come from the token. Reading is open to any signed-in user, and
 * school users read the sessions their school runs on.
 *
 * <p>Session and holiday writes take either admin; the service checks the session is theirs.</p>
 */
@RestController
@RequestMapping("/api/v1/academic-calendar")
@RequiredArgsConstructor
public class AcademicCalendarController {

    private static final String TENANT_ADMIN = "hasRole('TENANT_ADMIN')";
    private static final String SCHOOL_ADMIN = "hasRole('SCHOOL_ADMIN')";
    private static final String MANAGERS = "hasAnyRole('TENANT_ADMIN', 'SCHOOL_ADMIN')";

    private final AcademicCalendarService service;
    private final com.school.attendance.academiccalendar.service.TenantCalendarOverview tenantOverview;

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

    // ------------------------------------------------------- school calendar

    /** The sessions the school runs on (own + tenant) and the tenant calendar for reference. */
    @GetMapping("/school")
    @PreAuthorize(SCHOOL_ADMIN)
    public SchoolCalendarResponse schoolCalendar() {
        return service.schoolCalendar();
    }

    /** A session of the school's own calendar, used instead of the tenant's for those dates. */
    @PostMapping("/school/sessions")
    @PreAuthorize(SCHOOL_ADMIN)
    public ResponseEntity<SessionResponse> createSchoolSession(@Valid @RequestBody SessionRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.createSchoolSession(request));
    }

    /** Go back to the tenant calendar: unused own sessions deleted, the current one archived. */
    @PostMapping("/school/return-to-tenant")
    @PreAuthorize(SCHOOL_ADMIN)
    public SchoolCalendarResponse returnToTenantCalendar() {
        return service.returnToTenantCalendar();
    }

    // -------------------------------------------------------------- sessions

    /** Tenant Admin: the group calendar across its schools (who follows it, learners per session). */
    @GetMapping("/tenant-overview")
    @PreAuthorize(TENANT_ADMIN)
    public com.school.attendance.academiccalendar.service.TenantCalendarOverview.Overview tenantOverview() {
        return tenantOverview.overview();
    }

    public record PolicyRequest(String policy) {}
    public record PolicyResult(String policy, int schoolsMoved) {}

    /** Tenant Admin: ALLOW schools their own calendar, or ENFORCE the group calendar (moves them back). */
    @PutMapping("/policy")
    @PreAuthorize(TENANT_ADMIN)
    public PolicyResult setPolicy(@RequestBody PolicyRequest body) {
        int moved = service.setCalendarPolicy(body == null ? null : body.policy());
        return new PolicyResult(body.policy().trim().toUpperCase(java.util.Locale.ROOT), moved);
    }

    @PostMapping("/sessions")
    @PreAuthorize(TENANT_ADMIN)
    public ResponseEntity<SessionResponse> createSession(@Valid @RequestBody SessionRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.createSession(request));
    }

    /** Replaces the session's details and terms. Archived sessions are read-only. */
    @PutMapping("/sessions/{id}")
    @PreAuthorize(MANAGERS)
    public SessionResponse updateSession(@PathVariable UUID id, @Valid @RequestBody SessionRequest request) {
        return service.updateSession(id, request);
    }

    /** Set as current. The previous current session is archived. */
    @PostMapping("/sessions/{id}/activate")
    @PreAuthorize(MANAGERS)
    public SessionResponse activate(@PathVariable UUID id) {
        return service.activate(id);
    }

    @PostMapping("/sessions/{id}/archive")
    @PreAuthorize(MANAGERS)
    public SessionResponse archive(@PathVariable UUID id) {
        return service.archive(id);
    }

    /** Only sessions that were never current. */
    @DeleteMapping("/sessions/{id}")
    @PreAuthorize(MANAGERS)
    public ResponseEntity<Void> deleteSession(@PathVariable UUID id) {
        service.deleteSession(id);
        return ResponseEntity.noContent().build();
    }

    // -------------------------------------------------------------- holidays

    @PostMapping("/sessions/{id}/holidays")
    @PreAuthorize(MANAGERS)
    public ResponseEntity<HolidayResponse> addHoliday(@PathVariable UUID id, @Valid @RequestBody HolidayRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.addHoliday(id, request));
    }

    @PutMapping("/sessions/{id}/holidays/{holidayId}")
    @PreAuthorize(MANAGERS)
    public HolidayResponse updateHoliday(@PathVariable UUID id, @PathVariable UUID holidayId,
                                         @Valid @RequestBody HolidayRequest request) {
        return service.updateHoliday(id, holidayId, request);
    }

    @DeleteMapping("/sessions/{id}/holidays/{holidayId}")
    @PreAuthorize(MANAGERS)
    public ResponseEntity<Void> deleteHoliday(@PathVariable UUID id, @PathVariable UUID holidayId) {
        service.deleteHoliday(id, holidayId);
        return ResponseEntity.noContent().build();
    }

    /** Adds missing Nigerian public holidays (fixed dates + Easter). Safe to repeat. */
    @PostMapping("/sessions/{id}/holidays/statutory")
    @PreAuthorize(MANAGERS)
    public List<HolidayResponse> generateStatutory(@PathVariable UUID id) {
        return service.generateStatutoryHolidays(id);
    }
}
