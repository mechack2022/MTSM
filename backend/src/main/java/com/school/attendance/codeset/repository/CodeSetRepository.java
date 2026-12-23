package com.school.attendance.codeset.repository;

import com.school.attendance.codeset.entity.CodeSet;
import com.school.attendance.codeset.entity.CodeSetStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Every query is scoped by tenant: a code set id alone is never enough. */
@Repository
public interface CodeSetRepository extends JpaRepository<CodeSet, UUID> {

    List<CodeSet> findByTenantIdAndDeletedAtIsNullOrderByNameAsc(UUID tenantId);

    Optional<CodeSet> findByIdAndTenantIdAndDeletedAtIsNull(UUID id, UUID tenantId);

    Optional<CodeSet> findByTenantIdAndCodeAndDeletedAtIsNull(UUID tenantId, String code);

    List<CodeSet> findByTenantIdAndCodeInAndStatusAndDeletedAtIsNull(
            UUID tenantId, Collection<String> codes, CodeSetStatus status);

    boolean existsByTenantIdAndCodeAndDeletedAtIsNull(UUID tenantId, String code);

    List<CodeSet> findByTenantIdAndDeletedAtIsNull(UUID tenantId);

    List<CodeSet> findByTenantIdAndStatusAndDeletedAtIsNull(UUID tenantId, CodeSetStatus status);

    // ---- general lists (tenant_id is null): one copy, read by every tenant ----

    List<CodeSet> findByTenantIdIsNullAndDeletedAtIsNullOrderByNameAsc();

    Optional<CodeSet> findByIdAndTenantIdIsNullAndDeletedAtIsNull(UUID id);

    Optional<CodeSet> findByTenantIdIsNullAndCodeAndDeletedAtIsNull(String code);

    List<CodeSet> findByTenantIdIsNullAndCodeInAndStatusAndDeletedAtIsNull(Collection<String> codes, CodeSetStatus status);

    List<CodeSet> findByTenantIdIsNullAndStatusAndDeletedAtIsNull(CodeSetStatus status);

    /** Any tenant's set or a general one: a new general code must not clash with either. */
    boolean existsByCodeAndDeletedAtIsNull(String code);

    /** Tenant copies of the given codes that are still live (to archive them). */
    List<CodeSet> findByTenantIdIsNotNullAndCodeInAndStatusNotAndDeletedAtIsNull(Collection<String> codes, CodeSetStatus status);
}
