package com.school.attendance.lessonnote.repository;

import com.school.attendance.lessonnote.entity.SchemeWeek;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface SchemeWeekRepository extends JpaRepository<SchemeWeek, UUID> {
    List<SchemeWeek> findByTermIdAndClassNameAndSubjectIdOrderByWeekAsc(UUID termId, String className, UUID subjectId);

    List<SchemeWeek> findBySchoolIdAndTermId(UUID schoolId, UUID termId);

    List<SchemeWeek> findBySchoolIdAndClassNameAndSubjectId(UUID schoolId, String className, UUID subjectId);
}
