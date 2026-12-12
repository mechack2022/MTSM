package com.school.attendance.startup;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * Learners enrolled before student_guardians / student_history existed had their guardian
 * only in students.guardian_user_id. Copies that into a primary guardian link and adds an
 * ENROLLED history entry. Idempotent (same as migration V12; Flyway is disabled in dev).
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class StudentGuardianBackfill {

    private final JdbcTemplate jdbcTemplate;

    @EventListener(ApplicationReadyEvent.class)
    @Order(10)
    public void backfill() {
        try {
            int links = jdbcTemplate.update("""
                    INSERT INTO student_guardians (id, tenant_id, school_id, student_id, guardian_user_id,
                                                   relationship, is_primary, linked_at, linked_by)
                    SELECT gen_random_uuid(), s.tenant_id, s.school_id, s.id, s.guardian_user_id,
                           s.guardian_relationship, true, s.created_at, s.created_by
                    FROM students s
                    WHERE s.guardian_user_id IS NOT NULL
                      AND NOT EXISTS (SELECT 1 FROM student_guardians g WHERE g.student_id = s.id)
                    """);
            int events = jdbcTemplate.update("""
                    INSERT INTO student_history (id, tenant_id, school_id, student_id, action, summary,
                                                 changes, actor_id, actor_name, created_at)
                    SELECT gen_random_uuid(), s.tenant_id, s.school_id, s.id, 'ENROLLED',
                           'Enrolled' || COALESCE(' into ' || a.full_name, ''), '[]'::jsonb,
                           s.created_by, NULL, s.created_at
                    FROM students s
                    LEFT JOIN class_arms a ON a.id = s.class_arm_id
                    WHERE NOT EXISTS (SELECT 1 FROM student_history h WHERE h.student_id = s.id)
                    """);
            if (links + events > 0) {
                log.info("Backfilled {} guardian link(s) and {} enrollment history entr(ies)", links, events);
            }
        } catch (Exception e) {
            log.warn("Student guardian backfill skipped: {}", e.getMessage());
        }
    }
}
