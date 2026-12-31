package com.school.attendance.attendance.repository;

import com.school.attendance.attendance.entity.StudentMark;
import com.school.attendance.student.entity.Student;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public interface StudentMarkRepository extends JpaRepository<StudentMark, UUID> {

    List<StudentMark> findByRegisterId(UUID registerId);

    @Query("SELECT m FROM StudentMark m WHERE m.studentId = :studentId AND m.date BETWEEN :from AND :to"
            + " AND (NOT EXISTS (SELECT 1 FROM LearnerPlacement p0 WHERE p0.studentId = m.studentId) OR EXISTS (SELECT 1 FROM LearnerPlacement p1 WHERE p1.studentId = m.studentId AND p1.startDate <= m.date)) ORDER BY m.date DESC")
    List<StudentMark> findByStudentIdAndDateBetweenOrderByDateDesc(@Param("studentId") UUID studentId, @Param("from") LocalDate from, @Param("to") LocalDate to);

    /**
     * A register's marks, without any dated before the learner joined. All the counting queries
     * here do the same: a mark counts only from the learner's first day in a class (their earliest
     * placement), so marks dated before they were enrolled are never shown or counted. Learners
     * with no placement at all (from before placements) count every mark.
     */
    @Query("SELECT m FROM StudentMark m WHERE m.registerId = :registerId"
            + " AND (NOT EXISTS (SELECT 1 FROM LearnerPlacement p0 WHERE p0.studentId = m.studentId) OR EXISTS (SELECT 1 FROM LearnerPlacement p1 WHERE p1.studentId = m.studentId AND p1.startDate <= m.date))")
    List<StudentMark> findCountedByRegisterId(@Param("registerId") UUID registerId);

    /** Rows of [date, status, count] for the school's figures by day. */
    @Query("SELECT m.date, m.status, COUNT(m) FROM StudentMark m WHERE m.schoolId = :schoolId AND m.classArmId IN :armIds AND m.date BETWEEN :from AND :to"
            + " AND (NOT EXISTS (SELECT 1 FROM LearnerPlacement p0 WHERE p0.studentId = m.studentId) OR EXISTS (SELECT 1 FROM LearnerPlacement p1 WHERE p1.studentId = m.studentId AND p1.startDate <= m.date)) GROUP BY m.date, m.status")
    List<Object[]> countByDay(@Param("schoolId") UUID schoolId, @Param("armIds") List<UUID> armIds, @Param("from") LocalDate from, @Param("to") LocalDate to);

    /** Rows of [classArmId, status, count]. */
    @Query("SELECT m.classArmId, m.status, COUNT(m) FROM StudentMark m WHERE m.schoolId = :schoolId AND m.classArmId IN :armIds AND m.date BETWEEN :from AND :to"
            + " AND (NOT EXISTS (SELECT 1 FROM LearnerPlacement p0 WHERE p0.studentId = m.studentId) OR EXISTS (SELECT 1 FROM LearnerPlacement p1 WHERE p1.studentId = m.studentId AND p1.startDate <= m.date)) GROUP BY m.classArmId, m.status")
    List<Object[]> countByArm(@Param("schoolId") UUID schoolId, @Param("armIds") List<UUID> armIds, @Param("from") LocalDate from, @Param("to") LocalDate to);

    /** Rows of [studentId, status, count] for one arm's students (marks in any arm, e.g. after a move). */
    @Query("SELECT m.studentId, m.status, COUNT(m) FROM StudentMark m WHERE m.schoolId = :schoolId AND m.studentId IN :ids AND m.date BETWEEN :from AND :to"
            + " AND (NOT EXISTS (SELECT 1 FROM LearnerPlacement p0 WHERE p0.studentId = m.studentId) OR EXISTS (SELECT 1 FROM LearnerPlacement p1 WHERE p1.studentId = m.studentId AND p1.startDate <= m.date)) GROUP BY m.studentId, m.status")
    List<Object[]> countByStudent(@Param("schoolId") UUID schoolId, @Param("ids") List<UUID> studentIds,
                                  @Param("from") LocalDate from, @Param("to") LocalDate to);

    /** Rows of [studentId, status, count] for marks taken in these arms, for the "most absent" list. */
    @Query("SELECT m.studentId, m.status, COUNT(m) FROM StudentMark m WHERE m.schoolId = :schoolId AND m.classArmId IN :armIds AND m.date BETWEEN :from AND :to"
            + " AND (NOT EXISTS (SELECT 1 FROM LearnerPlacement p0 WHERE p0.studentId = m.studentId) OR EXISTS (SELECT 1 FROM LearnerPlacement p1 WHERE p1.studentId = m.studentId AND p1.startDate <= m.date)) GROUP BY m.studentId, m.status")
    List<Object[]> countByStudentInArms(@Param("schoolId") UUID schoolId, @Param("armIds") List<UUID> armIds, @Param("from") LocalDate from, @Param("to") LocalDate to);

    /** Students currently in the arm: the register's rows. */
    @Query("SELECT s FROM Student s WHERE s.classArmId = :armId AND s.status = 'ACTIVE' AND s.deletedAt IS NULL ORDER BY LOWER(s.lastName), LOWER(s.firstName)")
    List<Student> activeStudentsOfArm(@Param("armId") UUID armId);

    /** Active learners in an arm with no placement at all (from before placements): on every register of the arm. */
    @Query("SELECT s FROM Student s WHERE s.schoolId = :schoolId AND s.status = 'ACTIVE' AND s.deletedAt IS NULL AND s.classArmId IS NOT NULL "
            + "AND NOT EXISTS (SELECT 1 FROM LearnerPlacement p WHERE p.studentId = s.id)")
    List<Student> activeWithoutPlacement(@Param("schoolId") UUID schoolId);

    @Query("SELECT s.classArmId, COUNT(s) FROM Student s WHERE s.schoolId = :schoolId AND s.status = 'ACTIVE' AND s.deletedAt IS NULL AND s.classArmId IS NOT NULL GROUP BY s.classArmId")
    List<Object[]> activeCountsByArm(@Param("schoolId") UUID schoolId);

    /** Rows of [email, first name] of the student's linked guardians who want absence emails. */
    @Query("SELECT u.email, u.firstName FROM StudentGuardian g JOIN User u ON u.id = g.guardianUserId " +
           "LEFT JOIN GuardianSettings p ON p.userId = u.id WHERE g.studentId = :studentId " +
           "AND g.unlinkedAt IS NULL AND u.email IS NOT NULL AND (p.userId IS NULL OR p.absenceEmails = true)")
    List<Object[]> guardianContacts(@Param("studentId") UUID studentId);
}
