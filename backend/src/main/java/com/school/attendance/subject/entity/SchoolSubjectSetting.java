package com.school.attendance.subject.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.util.UUID;

/** How one school uses a tenant subject: whether it offers it, and its own periods per week. No row = inherited as is. */
@Entity
@Table(name = "school_subject_settings", uniqueConstraints = {
        @UniqueConstraint(name = "uk_school_subject_settings", columnNames = {"school_id", "subject_id"})
}, indexes = @Index(name = "idx_school_subject_settings_school", columnList = "school_id"))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SchoolSubjectSetting {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(name = "school_id", nullable = false)
    private UUID schoolId;

    @Column(name = "subject_id", nullable = false)
    private UUID subjectId;

    @Column(name = "offered", nullable = false)
    private Boolean offered;

    /** Null: the tenant's periods. */
    @Column(name = "periods_per_week")
    private Integer periodsPerWeek;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @Column(name = "updated_by", length = 64)
    private String updatedBy;

    @PrePersist
    @PreUpdate
    protected void touch() {
        updatedAt = LocalDateTime.now();
    }
}
