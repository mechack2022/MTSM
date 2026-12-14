package com.school.attendance.codeset.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * An application code set (e.g. GENDER, BLOOD_GROUP, BUS_LINES) owned by one tenant.
 *
 * <p>Every tenant has its own copy of every code set it uses, so forms simply ask
 * for a code set {@link #code} and the tenant is taken from the caller's session.
 * {@code code} is unique per tenant (enforced by a partial unique index, see V8).</p>
 */
@Entity
@Table(name = "code_sets", uniqueConstraints = {
        // Deletion is a hard delete (drafts only), so a plain unique constraint is safe
        @UniqueConstraint(name = "uk_code_sets_tenant_code", columnNames = {"tenant_id", "code"})
}, indexes = {
        @Index(name = "idx_code_sets_tenant", columnList = "tenant_id"),
        @Index(name = "idx_code_sets_tenant_status", columnList = "tenant_id, status"),
        @Index(name = "idx_code_sets_deleted_at", columnList = "deleted_at")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CodeSet {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    /** Machine identifier, UPPER_SNAKE_CASE, immutable after creation. */
    @Column(name = "code", nullable = false, length = 40)
    private String code;

    @Column(name = "name", nullable = false, length = 120)
    private String name;

    @Column(name = "description", length = 500)
    private String description;

    @Enumerated(EnumType.STRING)
    @Column(name = "category", nullable = false, length = 30)
    private CodeSetCategory category;

    @Enumerated(EnumType.STRING)
    @Column(name = "kind", nullable = false, length = 20)
    private CodeSetKind kind;

    @Enumerated(EnumType.STRING)
    @Column(name = "policy", nullable = false, length = 20)
    private CodeSetPolicy policy;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private CodeSetStatus status;

    /**
     * Incremented on every change to the set or its values. Campus replicas
     * compare it to know when to re-sync.
     */
    @Column(name = "revision", nullable = false)
    private Long revision;

    @Column(name = "published_at")
    private LocalDateTime publishedAt;

    @Column(name = "archived_at")
    private LocalDateTime archivedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @Column(name = "deleted_at")
    private LocalDateTime deletedAt;

    @Column(name = "created_by", length = 64)
    private String createdBy;

    @Column(name = "updated_by", length = 64)
    private String updatedBy;

    /** Optimistic locking so two admins can't silently overwrite each other. */
    @Version
    @Column(name = "lock_version", nullable = false)
    private Long lockVersion;

    @PrePersist
    protected void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        createdAt = now;
        updatedAt = now;
        if (revision == null) revision = 1L;
        if (status == null) status = CodeSetStatus.DRAFT;
        if (policy == null) policy = CodeSetPolicy.ENFORCED;
        if (kind == null) kind = CodeSetKind.CUSTOM;
        if (category == null) category = CodeSetCategory.GENERAL;
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }

    public void bumpRevision(String userId) {
        revision = (revision == null ? 0 : revision) + 1;
        updatedBy = userId;
        updatedAt = LocalDateTime.now();
    }

    public boolean isSystem() {
        return kind == CodeSetKind.SYSTEM;
    }

    public boolean isArchived() {
        return status == CodeSetStatus.ARCHIVED;
    }

    /** True once the set has ever been live, so its codes may be stored on records. */
    public boolean wasEverPublished() {
        return publishedAt != null;
    }
}
