package com.school.attendance.academiccalendar.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.annotation.Order;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.ZoneId;

/**
 * Starts a session on its start date: just after midnight (Lagos time), and once at start-up so a
 * night missed while the server was down is caught up. One small query; most nights it finds
 * nothing. A calendar where another session is still current is left alone (users get a warning).
 * Turn off with {@code CALENDAR_AUTO_START_ENABLED=false}.
 */
@Slf4j
@Component
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.calendar.auto-start.enabled", havingValue = "true", matchIfMissing = true)
public class SessionAutoStartJob {

    static final ZoneId LAGOS = ZoneId.of("Africa/Lagos");

    private final AcademicCalendarService calendar;

    @Scheduled(cron = "${app.calendar.auto-start.cron:0 5 0 * * *}", zone = "Africa/Lagos")
    public void nightly() {
        run();
    }

    @Order(30)
    @EventListener(ApplicationReadyEvent.class)
    public void atStartup() {
        run();
    }

    void run() {
        try {
            var started = calendar.autoStartDue(LocalDate.now(LAGOS));
            if (!started.isEmpty()) log.info("Sessions started automatically: {}", started.size());
        } catch (Exception e) {
            log.warn("Automatic session start skipped: {}", e.getMessage());
        }
    }
}
