package com.school.attendance.teaching.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Who teaches one subject to one class arm in one term: e.g. a teacher takes SSS 1A Physics in First Term.
 * One teacher per subject, arm and term.
 */
@Entity
@Table(name = "teaching_assignments", uniqueConstraints = {
        @UniqueConstraint(name = "uk_teaching_assignment", columnNames = {"term_id", "class_arm_id", "subject_id"})
}, indexes = {
        @Index(name = "idx_teaching_school_term", columnList = "school_id, term_id"),
        @Index(name = "idx_teaching_staff_term", columnList = "staff_id, term_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TeachingAssignment {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(name = "school_id", nullable = false)
    private UUID schoolId;

    @Column(name = "session_id", nullable = false)
    private UUID sessionId;

    @Column(name = "term_id", nullable = false)
    private UUID termId;

    @Column(name = "class_arm_id", nullable = false)
    private UUID classArmId;

    @Column(name = "subject_id", nullable = false)
    private UUID subjectId;

    @Column(name = "staff_id", nullable = false)
    private UUID staffId;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "created_by", length = 100)
    private String createdBy;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @Column(name = "updated_by", length = 100)
    private String updatedBy;

    /**
     * Set when the teacher didn't have the subject on their list when given it: COVER, SHORTAGE or
     * OTHER (with {@code outsideNote}). Kept for the record; whether it is still outside is worked
     * out from the teacher's list each time.
     */
    @Column(name = "outside_reason", length = 30)
    private String outsideReason;

    @Column(name = "outside_note", length = 300)
    private String outsideNote;

    @PrePersist
    void onCreate() {
        if (createdAt == null) createdAt = LocalDateTime.now();
        updatedAt = createdAt;
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = LocalDateTime.now();
    }
}
