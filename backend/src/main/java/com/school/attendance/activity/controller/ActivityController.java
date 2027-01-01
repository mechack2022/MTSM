package com.school.attendance.activity.controller;

import com.school.attendance.activity.dto.ActivityDtos.ActivityPage;
import com.school.attendance.activity.dto.ActivityDtos.Charts;
import com.school.attendance.activity.dto.ActivityDtos.Filters;
import com.school.attendance.activity.dto.ActivityDtos.Overview;
import com.school.attendance.activity.service.ActivityService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.UUID;

/** The platform admin's dashboard and activity log. Read only: rows are written by ActivityRecorder. */
@RestController
@RequestMapping("/api/v1/platform")
@RequiredArgsConstructor
@PreAuthorize("hasRole('PLATFORM_ADMIN')")
public class ActivityController {

    private final ActivityService service;

    @GetMapping("/overview")
    public Overview overview() {
        return service.overview();
    }

    @GetMapping("/charts")
    public Charts charts() {
        return service.charts();
    }

    @GetMapping("/activity/filters")
    public Filters filters() {
        return service.filters();
    }

    @GetMapping("/activity")
    public ActivityPage activity(@RequestParam(required = false) String q, @RequestParam(required = false) UUID tenantId,
                                 @RequestParam(required = false) UUID schoolId, @RequestParam(required = false) String area,
                                 @RequestParam(required = false) String show,
                                 @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
                                 @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
                                 @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "20") int size) {
        return service.search(new ActivityService.Search(q, tenantId, schoolId, area, show, from, to), page, size);
    }
}
