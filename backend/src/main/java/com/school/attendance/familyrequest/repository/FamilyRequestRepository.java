package com.school.attendance.familyrequest.repository;

import com.school.attendance.familyrequest.entity.FamilyRequest;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface FamilyRequestRepository extends JpaRepository<FamilyRequest, Long> {

    List<FamilyRequest> findByGuardianUserIdAndStudentIdInOrderByLastActivityAtDesc(UUID guardianUserId, Collection<UUID> studentIds);

    Optional<FamilyRequest> findByIdAndGuardianUserId(Long id, UUID guardianUserId);

    long countByGuardianUserIdAndCreatedAtAfter(UUID guardianUserId, Instant after);

    Optional<FamilyRequest> findByIdAndSchoolId(Long id, UUID schoolId);

    /** A year of them, and older ones the school never finished. */
    @Query("SELECT r FROM FamilyRequest r WHERE r.schoolId = :schoolId AND (r.createdAt > :after OR r.status IN ('SUBMITTED', 'IN_REVIEW')) ORDER BY r.lastActivityAt DESC")
    List<FamilyRequest> forSchool(@Param("schoolId") UUID schoolId, @Param("after") Instant after);

    /** Days off the school approved that include this day. */
    @Query("""
            SELECT r FROM FamilyRequest r WHERE r.schoolId = :schoolId AND r.studentId IN :students
              AND r.type = 'ABSENCE' AND r.status = 'APPROVED' AND r.fromDate <= :day AND r.toDate >= :day ORDER BY r.id""")
    List<FamilyRequest> approvedAbsences(@Param("schoolId") UUID schoolId, @Param("students") Collection<UUID> students, @Param("day") LocalDate day);

    /** Only looking at it: it must not clash with the school answering at the same moment. */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("UPDATE FamilyRequest r SET r.guardianSeenAt = :at WHERE r.id = :id AND r.guardianUserId = :guardian")
    void markSeen(@Param("id") Long id, @Param("guardian") UUID guardian, @Param("at") Instant at);
}
