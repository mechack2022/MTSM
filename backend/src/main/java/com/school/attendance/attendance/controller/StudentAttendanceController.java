package com.school.attendance.attendance.controller;

import com.school.attendance.attendance.dto.AttendanceDtos;
import com.school.attendance.attendance.service.StudentAttendanceService;
import com.school.attendance.attendance.service.StudentAttendanceService.Viewer;
import com.school.attendance.common.exception.BusinessException;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import java.util.UUID;

/**
 * Daily student attendance. Teaching staff see the arms they lead as class teacher; the
 * School Admin, Head Teacher and Principal see every arm of the school.
 */
@RestController
@RequestMapping("/api/v1/attendance/students")
@RequiredArgsConstructor
public class StudentAttendanceController {

    private static final String STAFF = "hasAnyRole('SCHOOL_ADMIN', 'HEAD_TEACHER', 'PRINCIPAL', 'CLASS_TEACHER', 'TEACHER', 'SUBJECT_TEACHER')";
    /** Most senior first: the role shown in the audit log. */
    private static final List<String> ROLES = List.of("SCHOOL_ADMIN", "PRINCIPAL", "HEAD_TEACHER", "CLASS_TEACHER", "SUBJECT_TEACHER", "TEACHER");
    private static final List<String> SUPERVISORS = List.of("SCHOOL_ADMIN", "PRINCIPAL", "HEAD_TEACHER");

    private final StudentAttendanceService service;

    @GetMapping("/overview")
    @PreAuthorize(STAFF)
    public AttendanceDtos.Overview overview(@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
                                            @AuthenticationPrincipal Jwt jwt) {
        return service.overview(viewer(jwt), date);
    }

    @GetMapping("/arms/{armId}/register")
    @PreAuthorize(STAFF)
    public AttendanceDtos.Register register(@PathVariable UUID armId,
                                            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
                                            @AuthenticationPrincipal Jwt jwt) {
        return service.register(viewer(jwt), armId, date);
    }

    @PutMapping("/arms/{armId}/register")
    @PreAuthorize(STAFF)
    public AttendanceDtos.Register save(@PathVariable UUID armId,
                                        @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
                                        @Valid @RequestBody AttendanceDtos.SaveRegister request,
                                        @AuthenticationPrincipal Jwt jwt) {
        return service.save(viewer(jwt), armId, date, request);
    }

    /** The date picker's month: {@code month=2026-12}. */
    @GetMapping("/calendar")
    @PreAuthorize(STAFF)
    public List<AttendanceDtos.CalendarDay> calendar(@RequestParam String month, @AuthenticationPrincipal Jwt jwt) {
        YearMonth m;
        try {
            m = YearMonth.parse(month);
        } catch (Exception e) {
            throw new BusinessException("Give the month as YYYY-MM.");
        }
        return service.month(viewer(jwt), m);
    }

    @GetMapping("/students/{studentId}")
    @PreAuthorize(STAFF)
    public AttendanceDtos.StudentRecord student(@PathVariable UUID studentId, @AuthenticationPrincipal Jwt jwt) {
        return service.student(viewer(jwt), studentId);
    }

    @GetMapping("/settings")
    @PreAuthorize(STAFF)
    public AttendanceDtos.Settings settings(@AuthenticationPrincipal Jwt jwt) {
        return service.getSettings(viewer(jwt));
    }

    @PutMapping("/settings")
    @PreAuthorize("hasRole('SCHOOL_ADMIN')")
    public AttendanceDtos.Settings saveSettings(@Valid @RequestBody AttendanceDtos.SaveSettings request, @AuthenticationPrincipal Jwt jwt) {
        return service.saveSettings(viewer(jwt), request);
    }

    private static Viewer viewer(Jwt jwt) {
        String name = jwt.getClaimAsString("name");
        if (name == null || name.isBlank()) name = jwt.getClaimAsString("email");
        String role = ROLES.stream().filter(StudentAttendanceController::hasRole).findFirst().orElse("STAFF");
        return new Viewer(claim(jwt, "tenant_id"), claim(jwt, "school_id"), UUID.fromString(jwt.getSubject()), name, role,
                SUPERVISORS.stream().anyMatch(StudentAttendanceController::hasRole));
    }

    private static boolean hasRole(String role) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        return auth != null && auth.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROLE_" + role));
    }

    private static UUID claim(Jwt jwt, String name) {
        String value = jwt.getClaimAsString(name);
        if (value == null || value.isBlank()) throw new BusinessException("Sign in with a school account to use attendance.");
        return UUID.fromString(value);
    }
}
