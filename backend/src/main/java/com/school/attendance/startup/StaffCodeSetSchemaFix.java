package com.school.attendance.startup;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * staff.department and staff.highest_qualification used to be Java enums. Hibernate 6
 * creates a CHECK constraint listing the enum values when it builds the table, which
 * would now reject code set codes (e.g. MATHEMATICS). Flyway is disabled in dev, so this
 * drops those constraints once at startup. Idempotent: does nothing when they're gone.
 * (Same change as migration V9.)
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class StaffCodeSetSchemaFix {

    private final JdbcTemplate jdbcTemplate;

    @EventListener(ApplicationReadyEvent.class)
    @Order(0)
    public void dropLegacyEnumChecks() {
        try {
            var names = jdbcTemplate.queryForList("""
                    SELECT con.conname
                    FROM pg_constraint con
                    JOIN pg_class rel ON rel.oid = con.conrelid
                    WHERE rel.relname = 'staff' AND con.contype = 'c'
                      AND (pg_get_constraintdef(con.oid) ILIKE '%department%'
                           OR pg_get_constraintdef(con.oid) ILIKE '%highest_qualification%')
                    """, String.class);
            for (String name : names) {
                jdbcTemplate.execute("ALTER TABLE staff DROP CONSTRAINT IF EXISTS \"" + name.replace("\"", "") + "\"");
                log.info("Dropped legacy enum constraint {} on staff (now code set codes)", name);
            }
        } catch (Exception e) {
            log.warn("Could not check legacy staff enum constraints: {}", e.getMessage());
        }
    }
}
