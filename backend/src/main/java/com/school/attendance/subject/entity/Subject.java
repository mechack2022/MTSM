package com.school.attendance.subject.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * A subject in the catalogue. A tenant subject ({@code schoolId == null}) is kept by the
 * Tenant Admin and inherited by every school; a school subject is one a school added for itself.
 *
 * <p>Type, track and section are stored as text (no database CHECK), so new values need no migration.
 * Subjects are retired, never deleted: records will point at them.</p>
 */
@Entity
@Table(name = "subjects", uniqueConstraints = {
        @UniqueConstraint(name = "uk_subjects_tenant_code", columnNames = {"tenant_id", "code"})
}, indexes = {
        @Index(name = "idx_subjects_tenant", columnList = "tenant_id"),
        @Index(name = "idx_subjects_school", columnList = "school_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Subject {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    /** Null for a tenant subject; the school that added it otherwise. */
    @Column(name = "school_id")
    private UUID schoolId;

    /** UPPER_SNAKE_CASE, unique in the tenant, never changed or reused. */
    @Column(name = "code", nullable = false, length = 40)
    private String code;

    @Column(name = "name", nullable = false, length = 120)
    private String name;

    @Column(name = "description", length = 300)
    private String description;

    /** Material symbol name. */
    @Column(name = "icon", length = 40)
    private String icon;

    /** {@link com.school.attendance.user.entity.SchoolSection} name. */
    @Column(name = "section", nullable = false, length = 30)
    private String section;

    /** {@link SubjectType} name. */
    @Column(name = "subject_type", nullable = false, length = 30)
    private String subjectType;

    /** {@link SubjectTrack} name. */
    @Column(name = "track", nullable = false, length = 30)
    private String track;

    @Column(name = "periods_per_week", nullable = false)
    private Integer periodsPerWeek;

    /** Needs a lab, workshop or practical space. */
    @Column(name = "practical", nullable = false)
    private Boolean practical;

    /** Tenant subjects only: schools must offer it, with these periods. */
    @Column(name = "locked", nullable = false)
    private Boolean locked;

    @Column(name = "active", nullable = false)
    private Boolean active;

    @Column(name = "sort_order", nullable = false)
    private Integer sortOrder;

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
        createdAt = updatedAt = LocalDateTime.now();
        if (active == null) active = true;
        if (locked == null) locked = false;
        if (practical == null) practical = false;
        if (sortOrder == null) sortOrder = 0;
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }

    public boolean isTenantSubject() {
        return schoolId == null;
    }
}
