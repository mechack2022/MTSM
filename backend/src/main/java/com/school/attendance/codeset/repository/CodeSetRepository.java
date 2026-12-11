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
}
