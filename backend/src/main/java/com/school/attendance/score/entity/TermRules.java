package com.school.attendance.score.entity;

import com.school.attendance.assessment.entity.AssessmentScheme.Band;
import com.school.attendance.assessment.entity.AssessmentScheme.Component;
import com.school.attendance.assessment.entity.AssessmentScheme.RatingLevel;
import io.hypersistence.utils.hibernate.type.json.JsonBinaryType;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.Type;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * The assessment rules one section of a school uses in one term, copied from the set-up when the
 * first score of that term is saved. Later changes to the set-up apply to later terms only.
 */
@Entity
@Table(name = "term_assessment_rules", uniqueConstraints = {
        @UniqueConstraint(name = "uk_term_rules", columnNames = {"school_id", "term_id", "section"})
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TermRules {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(name = "school_id", nullable = false)
    private UUID schoolId;

    @Column(name = "term_id", nullable = false)
    private UUID termId;

    @Column(name = "section", nullable = false, length = 30)
    private String section;

    @Column(name = "mode", nullable = false, length = 20)
    private String mode;

    @Column(name = "pass_mark", nullable = false)
    private Integer passMark;

    @Type(JsonBinaryType.class)
    @Column(name = "components", columnDefinition = "jsonb", nullable = false)
    private List<Component> components;

    @Type(JsonBinaryType.class)
    @Column(name = "bands", columnDefinition = "jsonb", nullable = false)
    private List<Band> bands;

    @Type(JsonBinaryType.class)
    @Column(name = "rating_levels", columnDefinition = "jsonb", nullable = false)
    private List<RatingLevel> ratingLevels;

    @Column(name = "fixed_at", nullable = false)
    private LocalDateTime fixedAt;

    @PrePersist
    void onCreate() {
        if (fixedAt == null) fixedAt = LocalDateTime.now();
    }
}
