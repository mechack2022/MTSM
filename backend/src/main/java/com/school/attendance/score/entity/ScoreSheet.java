package com.school.attendance.score.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.util.UUID;

/** The scores of one subject for one class arm in one term. */
@Entity
@Table(name = "score_sheets", uniqueConstraints = {
        @UniqueConstraint(name = "uk_score_sheet", columnNames = {"term_id", "class_arm_id", "subject_id"})
}, indexes = @Index(name = "idx_score_sheets_school_term", columnList = "school_id, term_id"))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ScoreSheet {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(name = "school_id", nullable = false)
    private UUID schoolId;

    @Column(name = "term_id", nullable = false)
    private UUID termId;

    @Column(name = "class_arm_id", nullable = false)
    private UUID classArmId;

    @Column(name = "subject_id", nullable = false)
    private UUID subjectId;

    @Column(name = "section", nullable = false, length = 30)
    private String section;

    /** {@link SheetStatus} name. */
    @Column(name = "status", nullable = false, length = 20)
    private String status;

    @Column(name = "submitted_at")
    private LocalDateTime submittedAt;

    @Column(name = "submitted_by", length = 150)
    private String submittedBy;

    @Column(name = "returned_at")
    private LocalDateTime returnedAt;

    @Column(name = "returned_by", length = 150)
    private String returnedBy;

    @Column(name = "return_note", length = 500)
    private String returnNote;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @Column(name = "updated_by", length = 150)
    private String updatedBy;

    @Version
    @Column(name = "lock_version")
    private Long lockVersion;

    @PrePersist
    @PreUpdate
    void touch() {
        updatedAt = LocalDateTime.now();
    }
}
