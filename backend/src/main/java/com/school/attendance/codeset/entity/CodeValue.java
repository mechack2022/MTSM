package com.school.attendance.codeset.entity;

import io.hypersistence.utils.hibernate.type.json.JsonBinaryType;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.Type;

import java.time.LocalDateTime;
import java.util.Map;
import java.util.UUID;

/**
 * One option inside a code set (e.g. BLOOD_GROUP → O_POS "O+").
 *
 * <p>Records store the value's {@code id} (and may denormalise {@code code}).
 * {@code code} is unique within its code set across all scopes and is never
 * reused: values that might be in use are retired ({@code active = false})
 * rather than deleted.</p>
 */
@Entity
@Table(name = "code_values", uniqueConstraints = {
        // Codes are unique within a set across scopes, retired values included (never reused)
        @UniqueConstraint(name = "uk_code_values_set_code", columnNames = {"code_set_id", "code"})
}, indexes = {
        @Index(name = "idx_code_values_code_set", columnList = "code_set_id"),
        @Index(name = "idx_code_values_tenant", columnList = "tenant_id"),
        @Index(name = "idx_code_values_school", columnList = "school_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CodeValue {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "code_set_id", nullable = false)
    private UUID codeSetId;

    /** Denormalised from the code set so every query can filter by tenant. Null in a general list. */
    @Column(name = "tenant_id")
    private UUID tenantId;

    @Enumerated(EnumType.STRING)
    @Column(name = "scope", nullable = false, length = 20)
    private CodeValueScope scope;

    /** Set only for SCHOOL-scope values. */
    @Column(name = "school_id")
    private UUID schoolId;

    /** Machine identifier, UPPER_SNAKE_CASE, immutable after creation. */
    @Column(name = "code", nullable = false, length = 40)
    private String code;

    @Column(name = "label", nullable = false, length = 150)
    private String label;

    @Column(name = "description", length = 500)
    private String description;

    @Column(name = "sort_order", nullable = false)
    private Integer sortOrder;

    /** Code of a value in another set this one depends on (e.g. LGA → state). */
    @Column(name = "parent_code", length = 40)
    private String parentCode;

    /** Free-form metadata: hours, points, weight, min/max, colour, … */
    @Type(JsonBinaryType.class)
    @Column(name = "attributes", columnDefinition = "jsonb")
    private Map<String, Object> attributes;

    /** false = retired: hidden from new selections, still resolvable for existing records. */
    @Column(name = "active", nullable = false)
    private Boolean active;

    @Column(name = "retired_at")
    private LocalDateTime retiredAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @Column(name = "created_by", length = 64)
    private String createdBy;

    @Column(name = "updated_by", length = 64)
    private String updatedBy;

    @Version
    @Column(name = "lock_version", nullable = false)
    private Long lockVersion;

    @PrePersist
    protected void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        createdAt = now;
        updatedAt = now;
        if (active == null) active = true;
        if (scope == null) scope = CodeValueScope.TENANT;
        if (sortOrder == null) sortOrder = 0;
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }
}
