package com.school.attendance.student.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Link between a learner and a guardian's user account.
 *
 * <p>A learner can have several guardians (one primary) and a guardian can be linked to
 * several learners (siblings). Links are never deleted: unlinking sets {@code unlinkedAt},
 * so the table is also the learner's guardian history.</p>
 */
@Entity
@Table(name = "student_guardians", indexes = {
        @Index(name = "idx_student_guardian_student", columnList = "student_id"),
        @Index(name = "idx_student_guardian_user", columnList = "guardian_user_id"),
        @Index(name = "idx_student_guardian_school", columnList = "school_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class StudentGuardian {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(name = "school_id", nullable = false)
    private UUID schoolId;

    @Column(name = "student_id", nullable = false)
    private UUID studentId;

    @Column(name = "guardian_user_id", nullable = false)
    private UUID guardianUserId;

    /** RELATIONSHIP code set code, e.g. FATHER. */
    @Column(name = "relationship", length = 40)
    private String relationship;

    @Column(name = "is_primary", nullable = false)
    @Builder.Default
    private Boolean isPrimary = false;

    @Column(name = "linked_at", nullable = false)
    private LocalDateTime linkedAt;

    @Column(name = "linked_by")
    private UUID linkedBy;

    @Column(name = "unlinked_at")
    private LocalDateTime unlinkedAt;

    @Column(name = "unlinked_by")
    private UUID unlinkedBy;

    @Column(name = "unlink_reason", length = 500)
    private String unlinkReason;

    public boolean isActive() {
        return unlinkedAt == null;
    }
}
