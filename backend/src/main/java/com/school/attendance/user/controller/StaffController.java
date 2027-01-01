package com.school.attendance.user.controller;

import com.school.attendance.common.exception.ErrorResponse;
import com.school.attendance.user.dto.CreateStaffRequest;
import com.school.attendance.user.dto.StaffResponse;
import com.school.attendance.user.dto.StaffLoginStatus;
import com.school.attendance.user.dto.UpdateStaffRequest;
import com.school.attendance.user.entity.SchoolSection;
import com.school.attendance.user.entity.StaffRole;
import com.school.attendance.user.service.StaffService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import com.school.attendance.user.entity.AccessRole;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@Slf4j
@RestController
@RequestMapping("/api/v1/staff")
@RequiredArgsConstructor
public class StaffController {

    private final StaffService staffService;
    private final com.school.attendance.user.service.StaffImportService staffImportService;

    @PostMapping
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'HEAD_TEACHER')")
    public ResponseEntity<?> createStaff(
            @Valid @RequestBody CreateStaffRequest request,
            @org.springframework.security.core.annotation.AuthenticationPrincipal Jwt jwt,
            org.springframework.security.core.Authentication auth,
            HttpServletRequest httpRequest) {
        log.info("Creating staff - JWT claims: {}", jwt.getClaims());

        String schoolId = jwt.getClaimAsString("school_id");
        String tenantId = jwt.getClaimAsString("tenant_id");
        // Try user_id first, fallback to sub (standard JWT claim for user ID)
        String userId = jwt.getClaimAsString("user_id");
        if (userId == null) {
            userId = jwt.getSubject(); // Use 'sub' claim if 'user_id' not present
        }

        log.info("Extracted - schoolId: {}, tenantId: {}, userId: {}", schoolId, tenantId, userId);

        if (schoolId == null || tenantId == null || userId == null) {
            log.error("Missing required JWT claims - schoolId: {}, tenantId: {}, userId: {}",
                schoolId, tenantId, userId);
            ErrorResponse error = new ErrorResponse(
                HttpStatus.BAD_REQUEST.value(),
                "Missing required JWT claims: school_id, tenant_id, or user_id/sub. Please ensure you're logged in with a school admin account.",
                httpRequest.getRequestURI()
            );
            return ResponseEntity.badRequest().body(error);
        }

        if (request.getPrimaryRole().isSeniorOffice()) {
            throw new com.school.attendance.common.exception.BusinessException(
                    request.getPrimaryRole().getDisplayName() + " " + StaffRole.SENIOR_OFFICE_NOTE);
        }

        StaffResponse response = staffService.createStaff(
                UUID.fromString(schoolId),
                UUID.fromString(tenantId),
                UUID.fromString(userId),
                request,
                auth.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROLE_SCHOOL_ADMIN"))
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    /**
     * Staff Directory › Import staff: a CSV file with one staff member per row. With
     * {@code check=true} nothing is saved: every row is checked and its problems listed. Without it,
     * the good rows are added (each with its login), and the others are reported.
     */
    @PostMapping(value = "/import", consumes = org.springframework.http.MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'HEAD_TEACHER')")
    public com.school.attendance.user.service.StaffImportService.Result importStaff(
            @RequestParam("file") org.springframework.web.multipart.MultipartFile file,
            @RequestParam(defaultValue = "true") boolean check,
            @RequestParam(defaultValue = "false") boolean sendInvitations,
            @org.springframework.security.core.annotation.AuthenticationPrincipal Jwt jwt,
            org.springframework.security.core.Authentication auth) throws java.io.IOException {
        String schoolId = jwt.getClaimAsString("school_id");
        String tenantId = jwt.getClaimAsString("tenant_id");
        if (schoolId == null || tenantId == null) {
            throw new com.school.attendance.common.exception.BusinessException("Your login is not linked to a school. Sign in with a school account.");
        }
        if (file == null || file.isEmpty()) throw new com.school.attendance.common.exception.BusinessException("Choose a CSV file.");
        if (file.getSize() > 2 * 1024 * 1024) throw new com.school.attendance.common.exception.BusinessException("The file is larger than 2 MB.");
        String userId = jwt.getClaimAsString("user_id") != null ? jwt.getClaimAsString("user_id") : jwt.getSubject();
        boolean byAdmin = auth.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROLE_SCHOOL_ADMIN"));
        String role = byAdmin ? "SCHOOL_ADMIN"
                : auth.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROLE_PRINCIPAL")) ? "PRINCIPAL" : "HEAD_TEACHER";
        return staffImportService.run(UUID.fromString(schoolId), UUID.fromString(tenantId), UUID.fromString(userId),
                jwt.getClaimAsString("name"), role, file.getBytes(), !check, sendInvitations, byAdmin);
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'HEAD_TEACHER')") // staff records: not for teachers
    public ResponseEntity<List<StaffResponse>> getAllStaff(
            @RequestParam(required = false) String section,
            @RequestParam(required = false) String role,
            @RequestParam(required = false) Boolean activeOnly,
            @org.springframework.security.core.annotation.AuthenticationPrincipal Jwt jwt) {
        String schoolId = jwt.getClaimAsString("school_id");
        if (schoolId == null) {
            return ResponseEntity.badRequest().build();
        }

        List<StaffResponse> staff;
        if (section != null) {
            SchoolSection schoolSection = SchoolSection.valueOf(section);
            staff = staffService.getStaffBySchoolAndSection(UUID.fromString(schoolId), schoolSection);
        } else if (role != null) {
            StaffRole staffRole = StaffRole.valueOf(role);
            staff = staffService.getStaffBySchoolAndRole(UUID.fromString(schoolId), staffRole);
        } else if (Boolean.TRUE.equals(activeOnly)) {
            staff = staffService.getActiveStaffBySchool(UUID.fromString(schoolId));
        } else {
            staff = staffService.getAllStaffBySchool(UUID.fromString(schoolId));
        }

        return ResponseEntity.ok(staff);
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'HEAD_TEACHER')") // staff records: not for teachers
    public ResponseEntity<StaffResponse> getStaffById(
            @PathVariable UUID id,
            @org.springframework.security.core.annotation.AuthenticationPrincipal Jwt jwt) {
        String schoolId = jwt.getClaimAsString("school_id");
        if (schoolId == null) {
            return ResponseEntity.badRequest().build();
        }

        StaffResponse staff = staffService.getStaffById(id, UUID.fromString(schoolId));
        return ResponseEntity.ok(staff);
    }

    @GetMapping("/search")
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'HEAD_TEACHER')")
    public ResponseEntity<List<StaffResponse>> searchStaff(
            @RequestParam String q,
            @org.springframework.security.core.annotation.AuthenticationPrincipal Jwt jwt) {
        String schoolId = jwt.getClaimAsString("school_id");
        if (schoolId == null) {
            return ResponseEntity.badRequest().build();
        }

        List<StaffResponse> staff = staffService.searchStaff(UUID.fromString(schoolId), q);
        return ResponseEntity.ok(staff);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'HEAD_TEACHER')")
    public ResponseEntity<StaffResponse> updateStaff(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateStaffRequest request,
            @org.springframework.security.core.annotation.AuthenticationPrincipal Jwt jwt) {
        String schoolId = jwt.getClaimAsString("school_id");
        String userId = jwt.getClaimAsString("user_id");
        if (userId == null) {
            userId = jwt.getSubject();
        }

        if (schoolId == null || userId == null) {
            return ResponseEntity.badRequest().build();
        }

        StaffResponse staff = staffService.updateStaff(
                id,
                UUID.fromString(schoolId),
                UUID.fromString(userId),
                request
        );
        return ResponseEntity.ok(staff);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL')")
    public ResponseEntity<Void> deleteStaff(
            @PathVariable UUID id,
            @org.springframework.security.core.annotation.AuthenticationPrincipal Jwt jwt) {
        String schoolId = jwt.getClaimAsString("school_id");
        String userId = jwt.getClaimAsString("user_id");
        if (userId == null) {
            userId = jwt.getSubject();
        }

        if (schoolId == null || userId == null) {
            return ResponseEntity.badRequest().build();
        }

        staffService.deleteStaff(id, UUID.fromString(schoolId), UUID.fromString(userId));
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/pending-activation")
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL')")
    public ResponseEntity<List<StaffResponse>> getPendingActivationStaff(
            @org.springframework.security.core.annotation.AuthenticationPrincipal Jwt jwt) {
        String schoolId = jwt.getClaimAsString("school_id");
        if (schoolId == null) {
            return ResponseEntity.badRequest().build();
        }

        List<StaffResponse> pendingStaff = staffService.getPendingActivationStaff(UUID.fromString(schoolId));
        return ResponseEntity.ok(pendingStaff);
    }

    /** Job titles for a section and the access levels, with the suggested access per title. */
    @GetMapping("/role-options")
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'HEAD_TEACHER')")
    public RoleOptions roleOptions(@RequestParam String section, org.springframework.security.core.Authentication auth) {
        boolean admin = auth.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROLE_SCHOOL_ADMIN"));
        List<JobOption> jobs = staffService.getRolesForSection(SchoolSection.valueOf(section)).stream()
                .map(r -> new JobOption(r.name(), r.getDisplayName(), r.getCategory(), AccessRole.defaultFor(r).name()))
                .toList();
        List<AccessOption> access = java.util.Arrays.stream(AccessRole.values())
                .map(a -> new AccessOption(a.name(), a.label(), a.description(), admin || !AccessRole.ADMIN_GRANTS.contains(a)))
                .toList();
        return new RoleOptions(jobs, access);
    }

    public record JobOption(String code, String label, String category, String suggestedAccess) {}
    public record AccessOption(String code, String label, String description, boolean allowed) {}
    public record RoleOptions(List<JobOption> jobs, List<AccessOption> access) {}

    // ---- Login and app access ------------------------------------------------

    private static boolean isAdmin(org.springframework.security.core.Authentication auth) {
        return auth.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROLE_SCHOOL_ADMIN"));
    }

    private static UUID caller(Jwt jwt) {
        String id = jwt.getClaimAsString("user_id");
        return UUID.fromString(id != null ? id : jwt.getSubject());
    }

    private static UUID school(Jwt jwt) {
        String id = jwt.getClaimAsString("school_id");
        if (id == null) throw new com.school.attendance.common.exception.BusinessException("Your login is not linked to a school.");
        return UUID.fromString(id);
    }

    public record AccessChange(AccessRole accessRole) {}

    @GetMapping("/{id}/login")
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'HEAD_TEACHER')")
    public StaffLoginStatus loginStatus(@PathVariable UUID id,
            @org.springframework.security.core.annotation.AuthenticationPrincipal Jwt jwt) {
        return staffService.loginStatus(id, school(jwt));
    }

    @PostMapping("/{id}/login")
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'HEAD_TEACHER')")
    public StaffLoginStatus createLogin(@PathVariable UUID id, @RequestBody AccessChange body,
            @org.springframework.security.core.annotation.AuthenticationPrincipal Jwt jwt,
            org.springframework.security.core.Authentication auth) {
        return staffService.createLogin(id, school(jwt), caller(jwt), body.accessRole(), isAdmin(auth));
    }

    @PostMapping("/{id}/login/resend")
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'HEAD_TEACHER')")
    public StaffLoginStatus resendLogin(@PathVariable UUID id,
            @org.springframework.security.core.annotation.AuthenticationPrincipal Jwt jwt) {
        return staffService.resendLogin(id, school(jwt));
    }

    @PutMapping("/{id}/access")
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'HEAD_TEACHER')")
    public StaffLoginStatus changeAccess(@PathVariable UUID id, @RequestBody AccessChange body,
            @org.springframework.security.core.annotation.AuthenticationPrincipal Jwt jwt,
            org.springframework.security.core.Authentication auth) {
        return staffService.changeAccess(id, school(jwt), caller(jwt), body.accessRole(), isAdmin(auth));
    }

    @GetMapping("/roles")
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'HEAD_TEACHER')")
    public ResponseEntity<List<StaffRole>> getRolesForSection(
            @RequestParam String section) {
        SchoolSection schoolSection = SchoolSection.valueOf(section);
        List<StaffRole> roles = staffService.getRolesForSection(schoolSection);
        return ResponseEntity.ok(roles);
    }

    @GetMapping("/stats/total-count")
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'HEAD_TEACHER')")
    public ResponseEntity<Long> getTotalStaffCount(
            @org.springframework.security.core.annotation.AuthenticationPrincipal Jwt jwt) {
        String schoolId = jwt.getClaimAsString("school_id");
        if (schoolId == null) {
            return ResponseEntity.badRequest().build();
        }

        long count = staffService.countStaffBySchool(UUID.fromString(schoolId));
        return ResponseEntity.ok(count);
    }

    @GetMapping("/stats/active-count")
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'HEAD_TEACHER')")
    public ResponseEntity<Long> getActiveStaffCount(
            @org.springframework.security.core.annotation.AuthenticationPrincipal Jwt jwt) {
        String schoolId = jwt.getClaimAsString("school_id");
        if (schoolId == null) {
            return ResponseEntity.badRequest().build();
        }

        long count = staffService.countActiveStaffBySchool(UUID.fromString(schoolId));
        return ResponseEntity.ok(count);
    }

    @PostMapping("/activate-account")
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'HEAD_TEACHER', 'REGISTRAR', 'TEACHER', 'STAFF', 'SUBJECT_TEACHER', 'CLASS_TEACHER')")
    public ResponseEntity<StaffResponse> activateAccount(
            @org.springframework.security.core.annotation.AuthenticationPrincipal Jwt jwt) {
        log.info("Staff activation request - JWT claims: {}", jwt.getClaims());

        String userId = jwt.getClaimAsString("user_id");
        if (userId == null) {
            userId = jwt.getSubject();
        }

        log.info("Activating staff account for userId: {}", userId);

        if (userId == null) {
            log.error("No user_id or sub claim found in JWT");
            return ResponseEntity.badRequest().build();
        }

        try {
            StaffResponse staff = staffService.activateStaffAccount(UUID.fromString(userId));
            log.info("Successfully activated staff account: {}", staff.getEmail());
            return ResponseEntity.ok(staff);
        } catch (Exception e) {
            log.error("Failed to activate staff account for userId {}: {}", userId, e.getMessage(), e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).build();
        }
    }
}
