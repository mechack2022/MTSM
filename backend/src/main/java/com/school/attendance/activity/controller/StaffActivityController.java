package com.school.attendance.activity.controller;

import com.school.attendance.activity.dto.ActivityDtos.StaffAction;
import com.school.attendance.activity.service.ActivityService;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.security.TenantContext;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

/** A staff member's recent actions in the school, on their profile. */
@RestController
@RequiredArgsConstructor
public class StaffActivityController {

    private final ActivityService service;
    private final TenantContext context;

    @GetMapping("/api/v1/staff/{staffId}/activity")
    @PreAuthorize("hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'HEAD_TEACHER')")
    public List<StaffAction> activity(@PathVariable UUID staffId) {
        UUID school = context.getCurrentSchoolId().orElseThrow(() -> new BusinessException("Your login has no school"));
        return service.ofStaff(school, staffId);
    }
}
