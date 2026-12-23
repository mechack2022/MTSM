package com.school.attendance.startup;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * Learners enrolled from an admission application before the joining route was recorded get
 * ADMISSIONS, so the direct-enrolment report doesn't list them. The rest stay unrecorded
 * (shown as "Not recorded"): nobody knows now how they joined.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class JoiningRouteBackfill {

    private final JdbcTemplate jdbc;

    @Order(21)
    @EventListener(ApplicationReadyEvent.class)
    public void run() {
        try {
            int n = jdbc.update("""
                    UPDATE students s SET joining_route = 'ADMISSIONS'
                    WHERE s.joining_route IS NULL
                      AND EXISTS (SELECT 1 FROM admission_applications a WHERE a.student_id = s.id)
                    """);
            if (n > 0) log.info("Joining route: {} learner(s) marked as joined through admissions", n);
        } catch (Exception e) {
            log.warn("Joining route backfill skipped: {}", e.getMessage());
        }
    }
}
