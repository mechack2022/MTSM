package com.school.attendance.student.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Which class a learner was in, from one date to another. A learner has one open placement
 * (endDate null) while active; enrolling, changing class, archiving, restoring and (later)
 * promotion close one and open the next. Past terms' results use the class a learner was
 * in at the end of that term, so promotion never rewrites last session's results.
 */
@Entity
@Table(name = "learner_placements", indexes = {
        @Index(name = "idx_placements_student", columnList = "student_id"),
        @Index(name = "idx_placements_arm", columnList = "class_arm_id, start_date")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class LearnerPlacement {

    public enum Reason { ENROLLED, CLASS_CHANGED, RESTORED, PROMOTED, REPEATED, RECORDED }

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(name = "school_id", nullable = false)
    private UUID schoolId;

    @Column(name = "student_id", nullable = false)
    private UUID studentId;

    @Column(name = "session_id")
    private UUID sessionId;

    @Column(name = "class_arm_id", nullable = false)
    private UUID classArmId;

    /** First day in this class. */
    @Column(name = "start_date", nullable = false)
    private LocalDate startDate;

    /** The day the learner left this class (they are not in it on that day); null while still in it. */
    @Column(name = "end_date")
    private LocalDate endDate;

    @Enumerated(EnumType.STRING)
    @Column(name = "reason", nullable = false, length = 20)
    private Reason reason;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "created_by")
    private UUID createdBy;

    @PrePersist
    void created() {
        if (createdAt == null) createdAt = LocalDateTime.now();
    }
}
