package com.school.attendance.result.entity;

import io.hypersistence.utils.hibernate.type.json.JsonBinaryType;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.Type;

import java.time.LocalDateTime;
import java.util.Map;
import java.util.UUID;

/** What the class teacher and the head add to one learner's term result: remarks and the 1–5 trait ratings. */
@Entity
@Table(name = "learner_term_reports", uniqueConstraints = {
        @UniqueConstraint(name = "uk_learner_term_report", columnNames = {"term_id", "student_id"})
}, indexes = @Index(name = "idx_term_reports_arm", columnList = "term_id, class_arm_id"))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class LearnerTermReport {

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

    @Column(name = "student_id", nullable = false)
    private UUID studentId;

    @Column(name = "class_teacher_remark", length = 400)
    private String classTeacherRemark;

    @Column(name = "head_remark", length = 400)
    private String headRemark;

    /** Trait code → 1 (poor) … 5 (excellent). */
    @Type(JsonBinaryType.class)
    @Column(name = "traits", columnDefinition = "jsonb", nullable = false)
    private Map<String, Integer> traits;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @Column(name = "updated_by", length = 150)
    private String updatedBy;

    @PrePersist
    @PreUpdate
    void touch() {
        updatedAt = LocalDateTime.now();
    }
}
