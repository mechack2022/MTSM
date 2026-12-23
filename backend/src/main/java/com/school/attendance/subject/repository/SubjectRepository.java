package com.school.attendance.subject.repository;

import com.school.attendance.subject.entity.Subject;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SubjectRepository extends JpaRepository<Subject, UUID> {

    @Query("select s from Subject s where s.tenantId = :tenantId and s.schoolId is null order by s.sortOrder, s.name")
    List<Subject> findTenantSubjects(UUID tenantId);

    @Query("select count(s) from Subject s where s.tenantId = :tenantId and s.schoolId is null")
    long countTenantSubjects(UUID tenantId);

    List<Subject> findByTenantIdAndSchoolIdOrderBySortOrderAscNameAsc(UUID tenantId, UUID schoolId);

    boolean existsByTenantIdAndCode(UUID tenantId, String code);

    Optional<Subject> findByIdAndTenantId(UUID id, UUID tenantId);
}
