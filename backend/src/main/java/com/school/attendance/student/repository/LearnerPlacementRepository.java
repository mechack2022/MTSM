package com.school.attendance.student.repository;

import com.school.attendance.student.entity.LearnerPlacement;
import com.school.attendance.student.entity.Student;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public interface LearnerPlacementRepository extends JpaRepository<LearnerPlacement, UUID> {

    @Query("SELECT p FROM LearnerPlacement p WHERE p.studentId = :id AND p.endDate IS NULL")
    List<LearnerPlacement> findOpen(@Param("id") UUID studentId);

    List<LearnerPlacement> findByStudentIdOrderByStartDateAsc(UUID studentId);

    /** Of these learners, the ones with any placement (learners from before placements have none). */
    @Query("SELECT DISTINCT p.studentId FROM LearnerPlacement p WHERE p.studentId IN :ids")
    List<UUID> withPlacements(@Param("ids") java.util.Collection<UUID> ids);

    /** The school's placements that overlap the days {@code from} to {@code to} (deleted learners left out). */
    @Query("""
            SELECT p FROM LearnerPlacement p, Student s
            WHERE s.id = p.studentId AND p.schoolId = :schoolId AND s.deletedAt IS NULL
              AND p.startDate <= :to AND (p.endDate IS NULL OR p.endDate > :from)""")
    List<LearnerPlacement> overlapping(@Param("schoolId") UUID schoolId, @Param("from") LocalDate from, @Param("to") LocalDate to);

    List<LearnerPlacement> findBySchoolIdAndStudentId(UUID schoolId, UUID studentId);

    /** The learners in an arm on a date (deleted records left out), by surname. */
    @Query("""
            SELECT s FROM LearnerPlacement p, Student s
            WHERE s.id = p.studentId AND p.schoolId = :schoolId AND p.classArmId = :armId
              AND p.startDate <= :on AND (p.endDate IS NULL OR p.endDate > :on) AND s.deletedAt IS NULL
            ORDER BY LOWER(s.lastName), LOWER(s.firstName)""")
    List<Student> learnersOn(@Param("schoolId") UUID schoolId, @Param("armId") UUID armId, @Param("on") LocalDate on);
}
