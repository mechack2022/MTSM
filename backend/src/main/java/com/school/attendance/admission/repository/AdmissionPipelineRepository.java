package com.school.attendance.admission.repository;

import com.school.attendance.admission.entity.AdmissionPipeline;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AdmissionPipelineRepository extends JpaRepository<AdmissionPipeline, UUID> {

    Optional<AdmissionPipeline> findFirstByTenantIdOrderByVersionDesc(UUID tenantId);

    List<AdmissionPipeline> findByTenantIdOrderByVersionDesc(UUID tenantId);

    Optional<AdmissionPipeline> findByIdAndTenantId(UUID id, UUID tenantId);
}
