package com.school.attendance.admission.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/**
 * One published version of a tenant's admission pipeline. Rows are never changed:
 * publishing adds a new version. Each application keeps the version it started on,
 * so later edits never strand an applicant on a stage that no longer exists.
 */
@Entity
@Table(name = "admission_pipelines",
        uniqueConstraints = @UniqueConstraint(name = "uk_admission_pipeline_version", columnNames = {"tenant_id", "version"}))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AdmissionPipeline {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(name = "version", nullable = false)
    private int version;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "stages", columnDefinition = "jsonb", nullable = false)
    @Builder.Default
    private List<PipelineStage> stages = new ArrayList<>();

    @Column(name = "note", length = 500)
    private String note;

    @Column(name = "published_at", nullable = false)
    private LocalDateTime publishedAt;

    @Column(name = "published_by")
    private UUID publishedBy;

    @Column(name = "published_by_name", length = 200)
    private String publishedByName;

    public List<PipelineStage> activeStages() {
        return stages.stream().filter(PipelineStage::active).toList();
    }
}
