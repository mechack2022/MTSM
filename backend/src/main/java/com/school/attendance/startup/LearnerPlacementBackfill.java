package com.school.attendance.startup;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * Learners enrolled before learner_placements existed get one placement in their current arm,
 * from the start of the term they were enrolled into (else the session, else the day the record
 * was made); an archived learner's ends on the day they were archived. Idempotent.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class LearnerPlacementBackfill {

    private final JdbcTemplate jdbcTemplate;

    @EventListener(ApplicationReadyEvent.class)
    @Order(20)
    public void backfill() {
        try {
            int n = jdbcTemplate.update("""
                    INSERT INTO learner_placements (id, tenant_id, school_id, student_id, session_id, class_arm_id,
                                                    start_date, end_date, reason, created_at, created_by)
                    SELECT gen_random_uuid(), s.tenant_id, s.school_id, s.id, s.academic_session_id, s.class_arm_id,
                           LEAST(COALESCE(t.start_date, ss.start_date, s.created_at::date), s.created_at::date),
                           CASE WHEN s.status = 'ARCHIVED' THEN COALESCE(s.archived_at::date, CURRENT_DATE) END,
                           'RECORDED', now(), NULL
                    FROM students s
                    LEFT JOIN academic_terms t ON t.id = s.academic_term_id
                    LEFT JOIN academic_sessions ss ON ss.id = s.academic_session_id
                    WHERE s.deleted_at IS NULL
                      AND NOT EXISTS (SELECT 1 FROM learner_placements p WHERE p.student_id = s.id)
                    """);
            if (n > 0) log.info("Recorded the current class of {} learner(s)", n);
        } catch (Exception e) {
            log.warn("Learner placement backfill skipped: {}", e.getMessage());
        }
    }
}
