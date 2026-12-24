package com.school.attendance.timetable.repository;

import com.school.attendance.timetable.entity.TimetableRun;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface TimetableRunRepository extends JpaRepository<TimetableRun, UUID> {
    Optional<TimetableRun> findBySchoolIdAndTermId(UUID schoolId, UUID termId);
}
