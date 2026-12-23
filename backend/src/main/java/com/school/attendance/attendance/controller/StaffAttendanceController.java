package com.school.attendance.attendance.controller;

import com.school.attendance.attendance.dto.AttendanceDtos.CalendarDay;
import com.school.attendance.attendance.dto.StaffAttendanceDtos.*;
import com.school.attendance.attendance.service.StaffAttendanceService;
import com.school.attendance.common.exception.BusinessException;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.UUID;

/**
 * Staff attendance. Every staff member signs themselves in and out under {@code /me}; the
 * School Admin, Head Teacher and Principal keep the daily staff register.
 */
@RestController
@RequestMapping("/api/v1/attendance/staff")
@RequiredArgsConstructor
public class StaffAttendanceController {

    private static final String SUPERVISORS = "hasAnyRole('SCHOOL_ADMIN', 'HEAD_TEACHER', 'PRINCIPAL')";

    private final StaffAttendanceService service;

    @GetMapping("/me")
    @PreAuthorize("isAuthenticated()")
    public Me me(@AuthenticationPrincipal Jwt jwt) {
        return service.me(AttendanceViewers.of(jwt));
    }

    @PostMapping("/me/sign-in")
    @PreAuthorize("isAuthenticated()")
    public Me signIn(@AuthenticationPrincipal Jwt jwt) {
        return service.signIn(AttendanceViewers.of(jwt));
    }

    @PostMapping("/me/sign-out")
    @PreAuthorize("isAuthenticated()")
    public Me signOut(@AuthenticationPrincipal Jwt jwt) {
        return service.signOut(AttendanceViewers.of(jwt));
    }

    /** Ask for a day to be corrected (forgot to sign in, wrong time). */
    @PostMapping("/me/requests")
    @PreAuthorize("isAuthenticated()")
    public Me requestCorrection(@Valid @RequestBody NewCorrectionRequest request, @AuthenticationPrincipal Jwt jwt) {
        return service.requestCorrection(AttendanceViewers.of(jwt), request);
    }

    @PostMapping("/me/requests/{id}/withdraw")
    @PreAuthorize("isAuthenticated()")
    public Me withdraw(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
        return service.withdrawRequest(AttendanceViewers.of(jwt), id);
    }

    @GetMapping("/requests")
    @PreAuthorize(SUPERVISORS)
    public List<CorrectionRequest> requests(@AuthenticationPrincipal Jwt jwt) {
        return service.pendingRequests(AttendanceViewers.of(jwt));
    }

    @PostMapping("/requests/{id}/approve")
    @PreAuthorize(SUPERVISORS)
    public CorrectionRequest approve(@PathVariable UUID id, @Valid @RequestBody(required = false) Decision decision, @AuthenticationPrincipal Jwt jwt) {
        return service.approve(AttendanceViewers.of(jwt), id, decision);
    }

    @PostMapping("/requests/{id}/reject")
    @PreAuthorize(SUPERVISORS)
    public CorrectionRequest reject(@PathVariable UUID id, @Valid @RequestBody Decision decision, @AuthenticationPrincipal Jwt jwt) {
        return service.reject(AttendanceViewers.of(jwt), id, decision);
    }

    @GetMapping("/register")
    @PreAuthorize(SUPERVISORS)
    public StaffDay register(@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
                             @AuthenticationPrincipal Jwt jwt) {
        return service.day(AttendanceViewers.of(jwt), date);
    }

    @PutMapping("/register")
    @PreAuthorize(SUPERVISORS)
    public StaffDay save(@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
                         @Valid @RequestBody SaveStaffRegister request, @AuthenticationPrincipal Jwt jwt) {
        return service.save(AttendanceViewers.of(jwt), date, request);
    }

    /** Close a day: everyone not signed in or marked becomes absent (on leave: excused). */
    @PostMapping("/register/close")
    @PreAuthorize(SUPERVISORS)
    public CloseResult close(@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
                             @AuthenticationPrincipal Jwt jwt) {
        return service.closeDay(AttendanceViewers.of(jwt), date);
    }

    /** The date picker's month: {@code month=2026-12}. */
    @GetMapping("/calendar")
    @PreAuthorize(SUPERVISORS)
    public List<CalendarDay> calendar(@RequestParam String month, @AuthenticationPrincipal Jwt jwt) {
        YearMonth m;
        try {
            m = YearMonth.parse(month);
        } catch (Exception e) {
            throw new BusinessException("Give the month as YYYY-MM.");
        }
        return service.month(AttendanceViewers.of(jwt), m);
    }

    @GetMapping("/members/{staffId}")
    @PreAuthorize("isAuthenticated()")
    public StaffRecord record(@PathVariable UUID staffId, @AuthenticationPrincipal Jwt jwt) {
        return service.record(AttendanceViewers.of(jwt), staffId);
    }

    @GetMapping("/settings")
    @PreAuthorize(SUPERVISORS)
    public StaffSettings settings(@AuthenticationPrincipal Jwt jwt) {
        return service.getSettings(AttendanceViewers.of(jwt));
    }

    @PutMapping("/settings")
    @PreAuthorize("hasRole('SCHOOL_ADMIN')")
    public StaffSettings saveSettings(@Valid @RequestBody SaveStaffSettings request, @AuthenticationPrincipal Jwt jwt) {
        return service.saveSettings(AttendanceViewers.of(jwt), request);
    }
}
