package com.school.attendance.student.repository;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.school.attendance.student.entity.Student;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface StudentRepository extends JpaRepository<Student, UUID> {

    long countByAcademicSessionIdAndDeletedAtIsNull(UUID academicSessionId);

    List<Student> findBySchoolIdAndDeletedAtIsNullOrderByCreatedAtDesc(UUID schoolId);

    /** Learners enrolled in a period, for the direct-enrolment report. */
    List<Student> findByTenantIdAndDeletedAtIsNullAndCreatedAtBetweenOrderByCreatedAtDesc(UUID tenantId, java.time.LocalDateTime from, java.time.LocalDateTime to);

    Optional<Student> findByIdAndSchoolIdAndDeletedAtIsNull(UUID id, UUID schoolId);

    boolean existsBySchoolIdAndNinAndDeletedAtIsNull(UUID schoolId, String nin);

    boolean existsBySchoolIdAndNinAndDeletedAtIsNullAndIdNot(UUID schoolId, String nin, UUID id);

    List<Student> findBySchoolIdAndStatusAndDeletedAtIsNullOrderByCreatedAtDesc(UUID schoolId, String status);

    /** Locks the learner row so concurrent archive / class changes can't double-count arm seats. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT s FROM Student s WHERE s.id = :id AND s.schoolId = :schoolId AND s.deletedAt IS NULL")
    Optional<Student> findForUpdate(@Param("id") UUID id, @Param("schoolId") UUID schoolId);

    /** Counts soft-deleted rows too, so admission numbers are never reused. */
    long countBySchoolId(UUID schoolId);

    /** Any learner of the school with this number, deleted ones too: numbers are never reused. */
    boolean existsBySchoolIdAndAdmissionNumberIgnoreCase(UUID schoolId, String admissionNumber);

    /** Learners of the school who may be the same child: same name and date of birth, or the same admission number ("" = none). */
    @org.springframework.data.jpa.repository.Query("""
            SELECT s FROM Student s WHERE s.schoolId = :schoolId AND s.deletedAt IS NULL AND (
              (lower(s.firstName) = lower(:firstName) AND lower(s.lastName) = lower(:lastName) AND s.dateOfBirth = :dob)
              OR (:admissionNumber <> '' AND lower(s.admissionNumber) = lower(:admissionNumber)))
            ORDER BY s.createdAt DESC""")
    List<Student> findPossibleMatches(@org.springframework.data.repository.query.Param("schoolId") UUID schoolId,
                                      @org.springframework.data.repository.query.Param("firstName") String firstName,
                                      @org.springframework.data.repository.query.Param("lastName") String lastName,
                                      @org.springframework.data.repository.query.Param("dob") java.time.LocalDate dob,
                                      @org.springframework.data.repository.query.Param("admissionNumber") String admissionNumber);
}
