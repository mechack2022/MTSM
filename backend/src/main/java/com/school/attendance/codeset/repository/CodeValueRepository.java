package com.school.attendance.codeset.repository;

import com.school.attendance.codeset.entity.CodeValue;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface CodeValueRepository extends JpaRepository<CodeValue, UUID> {

    List<CodeValue> findByCodeSetIdAndTenantIdOrderBySortOrderAscLabelAsc(UUID codeSetId, UUID tenantId);

    List<CodeValue> findByCodeSetIdInAndTenantIdOrderBySortOrderAscLabelAsc(Collection<UUID> codeSetIds, UUID tenantId);

    Optional<CodeValue> findByIdAndCodeSetIdAndTenantId(UUID id, UUID codeSetId, UUID tenantId);

    @Query("SELECT v.code FROM CodeValue v WHERE v.codeSetId = :codeSetId AND v.tenantId = :tenantId")
    List<String> findCodesByCodeSet(@Param("codeSetId") UUID codeSetId, @Param("tenantId") UUID tenantId);

    @Query("SELECT COALESCE(MAX(v.sortOrder), 0) FROM CodeValue v WHERE v.codeSetId = :codeSetId AND v.tenantId = :tenantId")
    int findMaxSortOrder(@Param("codeSetId") UUID codeSetId, @Param("tenantId") UUID tenantId);

    @Query("SELECT v.codeSetId, COUNT(v), SUM(CASE WHEN v.active = true THEN 1 ELSE 0 END) " +
           "FROM CodeValue v WHERE v.tenantId = :tenantId GROUP BY v.codeSetId")
    List<Object[]> countByCodeSetForTenant(@Param("tenantId") UUID tenantId);

    @Modifying
    @Query("DELETE FROM CodeValue v WHERE v.codeSetId = :codeSetId AND v.tenantId = :tenantId")
    void deleteAllByCodeSet(@Param("codeSetId") UUID codeSetId, @Param("tenantId") UUID tenantId);
}
