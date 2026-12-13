package com.school.attendance.admission.repository;

import com.school.attendance.admission.entity.AdmissionQuestion;
import com.school.attendance.user.entity.SchoolSection;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AdmissionQuestionRepository extends JpaRepository<AdmissionQuestion, UUID> {

    List<AdmissionQuestion> findByTenantIdOrderByCreatedAtDesc(UUID tenantId);

    /** What a school sees: the approved shared bank plus its own submissions. */
    @Query("SELECT q FROM AdmissionQuestion q WHERE q.tenantId = :tenantId " +
           "AND (q.status = 'APPROVED' OR q.authorSchoolId = :schoolId) ORDER BY q.createdAt DESC")
    List<AdmissionQuestion> findVisibleToSchool(@Param("tenantId") UUID tenantId, @Param("schoolId") UUID schoolId);

    Optional<AdmissionQuestion> findByIdAndTenantId(UUID id, UUID tenantId);

    List<AdmissionQuestion> findByTenantIdAndIdIn(UUID tenantId, Collection<UUID> ids);

    List<AdmissionQuestion> findByTenantIdAndSectionAndLevelAndSubjectAndStatus(UUID tenantId, SchoolSection section, String level,
                                                                               String subject, AdmissionQuestion.Status status);
}
