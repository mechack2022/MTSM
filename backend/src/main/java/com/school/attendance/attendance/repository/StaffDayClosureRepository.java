package com.school.attendance.attendance.repository;

import com.school.attendance.attendance.entity.StaffDayClosure;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.Optional;
import java.util.UUID;

public interface StaffDayClosureRepository extends JpaRepository<StaffDayClosure, UUID> {

    Optional<StaffDayClosure> findBySchoolIdAndDate(UUID schoolId, LocalDate date);

    boolean existsBySchoolId(UUID schoolId);

    Optional<StaffDayClosure> findFirstBySchoolIdOrderByDateDesc(UUID schoolId);
}
