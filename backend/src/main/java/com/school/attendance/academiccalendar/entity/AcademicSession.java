package com.school.attendance.academiccalendar.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

/**
 * An academic session (e.g. 2026/2027) of a tenant's calendar.
 *
 * <p>{@code schoolId == null} → the tenant's default calendar, used by every school that
 * has no session of its own for those dates. A non-null {@code schoolId} is that school's
 * own session, managed by its school admin. {@link com.school.attendance.academiccalendar.service.CalendarScope}
 * decides which sessions a school uses.</p>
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

    /**
     * School sessions only: the day the school went back to the tenant calendar. Such a
     * session is kept for its records but no longer counts as the school's calendar.
     */
    @Column(name = "returned_to_tenant_on")
    private LocalDate returnedToTenantOn;

    /**
     * A past session added for records from before the system (migration). It is archived from
     * the start, never current, has no generated holidays, and stays editable to fix mistakes.
     */
    @Column(name = "historical")
    private Boolean historical;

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

    public boolean isHistorical() {
        return Boolean.TRUE.equals(historical);
    }

    /** A school session the school has given up for the tenant calendar. */
    public boolean isReturnedToTenant() {
        return returnedToTenantOn != null;
    }

    public boolean wasEverActivated() {
        return activatedAt != null;
    }
}
