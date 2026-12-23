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

    // ---- by set only: used once the set itself has been checked against the caller ----

    List<CodeValue> findByCodeSetIdOrderBySortOrderAscLabelAsc(UUID codeSetId);

    List<CodeValue> findByCodeSetIdInOrderBySortOrderAscLabelAsc(Collection<UUID> codeSetIds);

    Optional<CodeValue> findByIdAndCodeSetId(UUID id, UUID codeSetId);

    @Query("SELECT v.codeSetId, COUNT(v), SUM(CASE WHEN v.active = true THEN 1 ELSE 0 END) " +
           "FROM CodeValue v WHERE v.tenantId IS NULL GROUP BY v.codeSetId")
    List<Object[]> countByCodeSetForGeneral();

    @Modifying
    @Query("DELETE FROM CodeValue v WHERE v.codeSetId = :codeSetId")
    void deleteAllBySet(@Param("codeSetId") UUID codeSetId);

    @Modifying
    @Query("DELETE FROM CodeValue v WHERE v.codeSetId = :codeSetId AND v.tenantId = :tenantId")
    void deleteAllByCodeSet(@Param("codeSetId") UUID codeSetId, @Param("tenantId") UUID tenantId);

    /**
     * Content hash of every value of a tenant (labels, codes, active flags, order, …).
     * Feeds the bundle version so any change, including edits made straight in the
     * database that don't bump the set's revision, invalidates cached bundles.
     */
    @Query(value = "SELECT COALESCE(md5(string_agg(concat_ws('|', v.id, v.code_set_id, v.code, v.label, v.active, " +
            "v.sort_order, v.parent_code, v.scope, v.school_id, CAST(v.attributes AS text), v.description), ',' ORDER BY v.id)), '') " +
            "FROM code_values v WHERE v.tenant_id = :tenantId", nativeQuery = true)
    String contentHashForTenant(@Param("tenantId") UUID tenantId);

    /** Same as {@link #contentHashForTenant}, for the general lists. */
    @Query(value = "SELECT COALESCE(md5(string_agg(concat_ws('|', v.id, v.code_set_id, v.code, v.label, v.active, " +
            "v.sort_order, v.parent_code, v.scope, v.school_id, CAST(v.attributes AS text), v.description), ',' ORDER BY v.id)), '') " +
            "FROM code_values v WHERE v.tenant_id IS NULL", nativeQuery = true)
    String contentHashForGeneral();
}
