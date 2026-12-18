package com.school.attendance.result.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.util.UUID;

/** Whether one class's results for a term are published. No row = not published. */
@Entity
@Table(name = "class_term_results", uniqueConstraints = {
        @UniqueConstraint(name = "uk_class_term_result", columnNames = {"term_id", "class_arm_id"})
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ClassTermResult {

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

    @Column(name = "published", nullable = false)
    private Boolean published;

    @Column(name = "published_at")
    private LocalDateTime publishedAt;

    @Column(name = "published_by", length = 150)
    private String publishedBy;

    @Column(name = "unpublished_at")
    private LocalDateTime unpublishedAt;

    @Column(name = "unpublished_by", length = 150)
    private String unpublishedBy;

    @Column(name = "unpublish_reason", length = 500)
    private String unpublishReason;
}
