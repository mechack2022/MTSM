package com.school.attendance.assessment.entity;

import io.hypersistence.utils.hibernate.type.json.JsonBinaryType;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.Type;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * How one section is assessed: the score components (CA 1, CA 2, Exam, adding up to 100), the grade bands,
 * the pass mark, and for Early Years the rating levels. {@code schoolId} null = the tenant's default;
 * set = a school's own version. A school's version is archived ({@code active} false), never deleted,
 * when the school goes back to the tenant's.
 */
@Entity
@Table(name = "assessment_schemes", uniqueConstraints = {
        @UniqueConstraint(name = "uk_assessment_scheme", columnNames = {"tenant_id", "school_id", "section"})
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AssessmentScheme {

    public record Component(String code, String name, int maxScore) {}

    public record Band(String grade, int min, int max, String remark) {}

    public record RatingLevel(String code, String label, String description) {}

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(name = "school_id")
    private UUID schoolId;

    /** {@link com.school.attendance.user.entity.SchoolSection} name. */
    @Column(name = "section", nullable = false, length = 30)
    private String section;

    /** {@link AssessmentMode} name. */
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

    /** Tenant row only: every school uses it as set. */
    @Column(name = "locked", nullable = false)
    private Boolean locked;

    /** School row only: false = archived (the school went back to the tenant's). */
    @Column(name = "active", nullable = false)
    private Boolean active;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @Column(name = "updated_by", length = 100)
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
