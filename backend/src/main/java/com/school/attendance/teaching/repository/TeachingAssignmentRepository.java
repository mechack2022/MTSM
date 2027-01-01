package com.school.attendance.teaching.repository;

import com.school.attendance.teaching.entity.TeachingAssignment;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TeachingAssignmentRepository extends JpaRepository<TeachingAssignment, UUID> {

    List<TeachingAssignment> findBySchoolIdAndTermId(UUID schoolId, UUID termId);

    List<TeachingAssignment> findBySchoolIdAndTermIdAndStaffId(UUID schoolId, UUID termId, UUID staffId);

    List<TeachingAssignment> findBySchoolIdAndStaffId(UUID schoolId, UUID staffId);

    Optional<TeachingAssignment> findByTermIdAndClassArmIdAndSubjectId(UUID termId, UUID classArmId, UUID subjectId);

    long countBySchoolIdAndTermId(UUID schoolId, UUID termId);
}
