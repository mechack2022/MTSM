package com.school.attendance.activity.service;

import com.school.attendance.audit.entity.AuditLog;
import jakarta.persistence.PostPersist;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Component;

/** Passes each new audit entry on, so the activity log carries the detail the module wrote itself. */
@Component
public class AuditSavedListener {

    public record AuditSaved(AuditLog log) {}

    private final ApplicationEventPublisher events;

    public AuditSavedListener(ApplicationEventPublisher events) {
        this.events = events;
    }

    @PostPersist
    public void saved(AuditLog log) {
        events.publishEvent(new AuditSaved(log));
    }
}
