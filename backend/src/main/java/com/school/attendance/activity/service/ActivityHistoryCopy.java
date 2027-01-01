package com.school.attendance.activity.service;

import com.school.attendance.activity.entity.Activity;
import com.school.attendance.audit.repository.AuditLogRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

/** Once: brings what the older audit log held before recording began into the activity log. */
@Slf4j
@Component
@RequiredArgsConstructor
public class ActivityHistoryCopy {

    private final ActivityRepository activities;
    private final AuditLogRepository audits;
    private final ActivityRecorder recorder;

    @EventListener(ApplicationReadyEvent.class)
    @Transactional
    public void copyOnce() {
        if (activities.existsBySource("HISTORY")) return;
        // A start-up job may already have recorded something: anything from then on is in the log
        Instant began = activities.findFirstByOrderByHappenedAtAsc().map(Activity::getHappenedAt).orElse(Instant.MAX);
        List<Activity> rows = audits.findAll().stream().filter(a -> ActivityRecorder.instant(a).isBefore(began))
                .map(a -> recorder.fromAudit(a, "HISTORY")).toList();
        if (rows.isEmpty()) return;
        activities.saveAll(rows);
        log.info("Copied {} older audit entries into the activity log", rows.size());
    }
}
