package com.school.attendance.teaching.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * One subject a teacher can teach at their school ("subjects I can teach"). Subjects are per
 * section (JSS Mathematics and SSS Mathematics are different subjects), so this also says at
 * which level. Leaders keep the list; a teacher may propose a subject, which a leader approves
 * or declines. Removed rows are soft-deleted.
 */
@Entity
@Table(name = "teacher_subjects", indexes = {
        @Index(name = "idx_teacher_subjects_school", columnList = "school_id, status"),
        @Index(name = "idx_teacher_subjects_staff", columnList = "staff_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TeacherSubject {

    public static final String APPROVED = "APPROVED";
    public static final String PROPOSED = "PROPOSED";
    public static final String DECLINED = "DECLINED";

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(name = "school_id", nullable = false)
    private UUID schoolId;

    @Column(name = "staff_id", nullable = false)
    private UUID staffId;

    @Column(name = "subject_id", nullable = false)
    private UUID subjectId;

    /** APPROVED (on the list), PROPOSED (the teacher asked), DECLINED. */
    @Column(nullable = false, length = 20)
    private String status;

    /** How it got on the list: JOB_TITLE (suggested), ASSIGNED (they already taught it), LEADER, TEACHER, IMPORT. */
    @Column(length = 20)
    private String source;

    /** The teacher's note with a proposal. */
    @Column(length = 300)
    private String note;

    /** The leader's note when declining. */
    @Column(name = "decision_note", length = 300)
    private String decisionNote;

    @Column(name = "decided_by", length = 100)
    private String decidedBy;

    @Column(name = "decided_at")
    private LocalDateTime decidedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "created_by", length = 100)
    private String createdBy;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @Column(name = "deleted_at")
    private LocalDateTime deletedAt;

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
