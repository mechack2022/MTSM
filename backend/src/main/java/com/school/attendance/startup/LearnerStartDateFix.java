package com.school.attendance.startup;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * Learners used to be placed in their class from the first day of the term they joined, even
 * when enrolled weeks later, so registers listed them (and could mark them) for days before they
 * were in the school. Their first placement now starts on the day they were enrolled. Marks
 * dated before that stay in the database but are no longer shown or counted
 * ({@code StudentMarkRepository}). Idempotent: placements already starting on or after the
 * enrolment day are left alone, as is one that ended before it.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class LearnerStartDateFix {

    private final JdbcTemplate jdbcTemplate;

    @EventListener(ApplicationReadyEvent.class)
    @Order(21)
    public void fix() {
        try {
            int n = jdbcTemplate.update("""
                    UPDATE learner_placements p SET start_date = s.created_at::date
                    FROM students s
                    WHERE s.id = p.student_id
                      AND p.reason IN ('ENROLLED', 'RECORDED')
                      AND p.start_date < s.created_at::date
                      AND (p.end_date IS NULL OR p.end_date > s.created_at::date)
                      AND NOT EXISTS (SELECT 1 FROM learner_placements q
                                      WHERE q.student_id = p.student_id AND q.id <> p.id AND q.start_date < p.start_date)
                    """);
            if (n > 0) log.info("Learner start dates: {} learner(s) now start in their class on the day they were enrolled", n);
        } catch (Exception e) {
            log.warn("Learner start date fix skipped: {}", e.getMessage());
        }
    }
}
