package com.school.attendance.timetable.repository;

import com.school.attendance.timetable.entity.TimetablePeriod;
import com.school.attendance.user.entity.SchoolSection;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface TimetablePeriodRepository extends JpaRepository<TimetablePeriod, UUID> {
    List<TimetablePeriod> findBySchoolIdOrderBySchoolSectionAscSequenceAsc(UUID schoolId);

    List<TimetablePeriod> findBySchoolIdAndSchoolSectionOrderBySequenceAsc(UUID schoolId, SchoolSection section);
}
