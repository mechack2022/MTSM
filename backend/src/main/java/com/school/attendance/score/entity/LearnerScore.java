package com.school.attendance.score.entity;

import io.hypersistence.utils.hibernate.type.json.JsonBinaryType;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.Type;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * One learner's line on a score sheet: a score per assessment (by component code), the assessments
 * they were absent for (count as 0), or "doesn't take this subject". Early Years on ratings: a rating and a comment.
 */
@Entity
@Table(name = "learner_scores", uniqueConstraints = {
        @UniqueConstraint(name = "uk_learner_score", columnNames = {"sheet_id", "student_id"})
}, indexes = @Index(name = "idx_learner_scores_student", columnList = "student_id"))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class LearnerScore {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "sheet_id", nullable = false)
    private UUID sheetId;

    @Column(name = "student_id", nullable = false)
    private UUID studentId;

    @Type(JsonBinaryType.class)
    @Column(name = "scores", columnDefinition = "jsonb", nullable = false)
    private Map<String, BigDecimal> scores;

    @Type(JsonBinaryType.class)
    @Column(name = "absent", columnDefinition = "jsonb", nullable = false)
    private List<String> absent;

    /** Doesn't take this subject (e.g. an elective): left out of the subject's results. */
    @Column(name = "exempt", nullable = false)
    private Boolean exempt;

    @Column(name = "rating", length = 30)
    private String rating;

    @Column(name = "comment", length = 300)
    private String comment;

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
