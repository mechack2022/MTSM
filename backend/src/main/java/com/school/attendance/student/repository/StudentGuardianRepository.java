package com.school.attendance.student.repository;

import com.school.attendance.student.entity.StudentGuardian;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface StudentGuardianRepository extends JpaRepository<StudentGuardian, UUID> {

    List<StudentGuardian> findByStudentIdOrderByLinkedAtAsc(UUID studentId);

    @Query("SELECT g FROM StudentGuardian g WHERE g.studentId = :studentId AND g.unlinkedAt IS NULL ORDER BY g.isPrimary DESC, g.linkedAt ASC")
    List<StudentGuardian> findActiveByStudentId(@Param("studentId") UUID studentId);

    @Query("SELECT g FROM StudentGuardian g WHERE g.studentId IN :studentIds AND g.unlinkedAt IS NULL ORDER BY g.isPrimary DESC, g.linkedAt ASC")
    List<StudentGuardian> findActiveByStudentIds(@Param("studentIds") Collection<UUID> studentIds);

    Optional<StudentGuardian> findByIdAndStudentId(UUID id, UUID studentId);

    boolean existsByStudentId(UUID studentId);

    /** Active links from this guardian to ACTIVE (not archived, not deleted) learners in the school. */
    @Query("""
            SELECT COUNT(g) FROM StudentGuardian g, Student s
            WHERE s.id = g.studentId AND g.guardianUserId = :userId AND g.schoolId = :schoolId
              AND g.unlinkedAt IS NULL AND s.deletedAt IS NULL AND s.status = 'ACTIVE'
            """)
    long countActiveLearnerLinks(@Param("userId") UUID userId, @Param("schoolId") UUID schoolId);

    @Query("SELECT g FROM StudentGuardian g WHERE g.guardianUserId = :userId AND g.unlinkedAt IS NULL ORDER BY g.linkedAt ASC")
    List<StudentGuardian> findActiveLinksForGuardian(@Param("userId") UUID userId);

    @Query("SELECT g.studentId FROM StudentGuardian g WHERE g.guardianUserId = :userId AND g.unlinkedAt IS NULL")
    List<UUID> findActiveStudentIdsForGuardian(@Param("userId") UUID userId);
}
