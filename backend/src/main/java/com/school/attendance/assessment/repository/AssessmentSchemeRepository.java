package com.school.attendance.assessment.repository;

import com.school.attendance.assessment.entity.AssessmentScheme;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AssessmentSchemeRepository extends JpaRepository<AssessmentScheme, UUID> {

    @Query("select s from AssessmentScheme s where s.tenantId = :tenantId and s.schoolId is null")
    List<AssessmentScheme> findTenantSchemes(UUID tenantId);

    List<AssessmentScheme> findByTenantIdAndSchoolId(UUID tenantId, UUID schoolId);

    Optional<AssessmentScheme> findByTenantIdAndSchoolIdAndSection(UUID tenantId, UUID schoolId, String section);

    @Query("select s.section, count(s) from AssessmentScheme s where s.tenantId = :tenantId and s.schoolId is not null and s.active = true group by s.section")
    List<Object[]> customCountsBySection(UUID tenantId);
}
