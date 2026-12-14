package com.school.attendance.academiccalendar.repository;

import com.school.attendance.academiccalendar.entity.AcademicSession;
import com.school.attendance.academiccalendar.entity.SessionStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface AcademicSessionRepository extends JpaRepository<AcademicSession, UUID> {

    List<AcademicSession> findByTenantIdAndSchoolIdIsNullOrderByStartDateDesc(UUID tenantId);

    List<AcademicSession> findByTenantIdAndSchoolIdOrderByStartDateDesc(UUID tenantId, UUID schoolId);

    List<AcademicSession> findByTenantIdAndSchoolIdIsNullAndStatus(UUID tenantId, SessionStatus status);

    List<AcademicSession> findByTenantIdAndSchoolIdAndStatus(UUID tenantId, UUID schoolId, SessionStatus status);

    Optional<AcademicSession> findByIdAndTenantId(UUID id, UUID tenantId);

    /** Sessions of one calendar scope (schoolId null = tenant default), newest first. */
    default List<AcademicSession> findByScope(UUID tenantId, UUID schoolId) {
        return schoolId == null
                ? findByTenantIdAndSchoolIdIsNullOrderByStartDateDesc(tenantId)
                : findByTenantIdAndSchoolIdOrderByStartDateDesc(tenantId, schoolId);
    }

    default List<AcademicSession> findByScopeAndStatus(UUID tenantId, UUID schoolId, SessionStatus status) {
        return schoolId == null
                ? findByTenantIdAndSchoolIdIsNullAndStatus(tenantId, status)
                : findByTenantIdAndSchoolIdAndStatus(tenantId, schoolId, status);
    }
}
