package com.school.attendance.attendance.service;

import com.school.attendance.academiccalendar.service.CalendarMath;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Every 10 minutes (school time), closes the staff day at each school whose close time has
 * passed: staff not signed in or marked become absent (on leave: excused). One small query per
 * school, and nothing happens at a school whose day is already closed.
 */
@Slf4j
@Component
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.attendance.staff-close.enabled", havingValue = "true", matchIfMissing = true)
public class StaffDayCloseJob {

    private final StaffAttendanceService attendance;
    private final JdbcTemplate jdbc;

    @Scheduled(cron = "${app.attendance.staff-close.cron:0 */10 * * * *}", zone = "Africa/Lagos")
    public void run() {
        LocalDateTime now = LocalDateTime.now(CalendarMath.ZONE);
        jdbc.query("SELECT DISTINCT tenant_id, school_id FROM staff WHERE deleted_at IS NULL AND school_id IS NOT NULL AND tenant_id IS NOT NULL",
                rs -> {
                    UUID tenant = (UUID) rs.getObject(1);
                    UUID school = (UUID) rs.getObject(2);
                    try {
                        int n = attendance.closeIfDue(tenant, school, now);
                        if (n > 0) log.info("Staff attendance: closed {} day(s) at school {}", n, school);
                    } catch (Exception e) {
                        log.warn("Could not close the staff day at school {}: {}", school, e.getMessage());
                    }
                });
    }
}
