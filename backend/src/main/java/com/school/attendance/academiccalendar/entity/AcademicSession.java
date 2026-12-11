package com.school.attendance.academiccalendar.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

/**
 * An academic session (e.g. 2026/2027) of a tenant's calendar.
 *
 * <p>{@code schoolId == null} → the tenant's default calendar, inherited by all
 * schools. A non-null {@code schoolId} is reserved for school-specific calendars
 * (configuration inheritance); v1 endpoints manage the tenant calendar.</p>
 *
 * <p>The session id is what other modules reference as "academic year"
 * (e.g. {@code class_arms.academic_year_id}).</p>
 */
@Entity
@Table(name = "academic_sessions", indexes = {
        @Index(name = "idx_academic_sessions_tenant", columnList = "tenant_id"),
        @Index(name = "idx_academic_sessions_tenant_status", columnList = "tenant_id, status"),
        @Index(name = "idx_academic_sessions_school", columnList = "school_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AcademicSession {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    /** null = tenant default calendar. */
    @Column(name = "school_id")
    private UUID schoolId;

    /** "2026/2027" — unique per calendar scope. */
    @Column(name = "name", nullable = false, length = 9)
    private String name;

    /** Display label, e.g. "2026/2027 Academic Session". */
    @Column(name = "label", nullable = false, length = 120)
    private String label;

    @Column(name = "start_date", nullable = false)
    private LocalDate startDate;

    @Column(name = "end_date", nullable = false)
    private LocalDate endDate;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private SessionStatus status;

    @Column(name = "inherit_statutory_holidays", nullable = false)
    private Boolean inheritStatutoryHolidays;

    @Column(name = "notes", length = 500)
    private String notes;

    @Column(name = "activated_at")
    private LocalDateTime activatedAt;

    @Column(name = "archived_at")
    private LocalDateTime archivedAt;

    @Column(name = "archived_by", length = 64)
    private String archivedBy;

    /** Bumped on every change (session, terms or holidays) for replica sync. */
    @Column(name = "revision", nullable = false)
    private Long revision;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @Column(name = "created_by", length = 64)
    private String createdBy;

    @Column(name = "updated_by", length = 64)
    private String updatedBy;

    @Version
    @Column(name = "lock_version", nullable = false)
    private Long lockVersion;

    @PrePersist
    protected void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        createdAt = now;
        updatedAt = now;
        if (revision == null) revision = 1L;
        if (status == null) status = SessionStatus.UPCOMING;
        if (inheritStatutoryHolidays == null) inheritStatutoryHolidays = true;
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }

    public void touch(String userId) {
        revision = (revision == null ? 0 : revision) + 1;
        updatedBy = userId;
        updatedAt = LocalDateTime.now();
    }

    public boolean isArchived() {
        return status == SessionStatus.ARCHIVED;
    }

    public boolean wasEverActivated() {
        return activatedAt != null;
    }
}
