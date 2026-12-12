package com.school.attendance.student.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/** Append-only record of what happened to a learner's record, by whom, and why. */
@Entity
@Table(name = "student_history", indexes = {
        @Index(name = "idx_student_history_student", columnList = "student_id, created_at")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class StudentHistory {

    public enum Action {
        ENROLLED, PROFILE_UPDATED, IDENTITY_CORRECTED, CLASS_CHANGED, ARCHIVED, RESTORED, DELETED,
        GUARDIAN_LINKED, GUARDIAN_UNLINKED, GUARDIAN_REPLACED, GUARDIAN_PRIMARY_CHANGED, GUARDIAN_UPDATED
    }

    /**
     * One changed field. {@code codeSet} is set when the values are code set codes,
     * so the UI can show their labels.
     */
    public record FieldChange(String field, String label, String from, String to, String codeSet) {}

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(name = "school_id", nullable = false)
    private UUID schoolId;

    @Column(name = "student_id", nullable = false)
    private UUID studentId;

    @Enumerated(EnumType.STRING)
    @Column(name = "action", nullable = false, length = 40)
    private Action action;

    @Column(name = "summary", nullable = false, length = 500)
    private String summary;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "changes", columnDefinition = "jsonb")
    @Builder.Default
    private List<FieldChange> changes = new ArrayList<>();

    @Column(name = "reason", length = 500)
    private String reason;

    @Column(name = "actor_id")
    private UUID actorId;

    @Column(name = "actor_name", length = 200)
    private String actorName;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        if (createdAt == null) createdAt = LocalDateTime.now();
    }
}
