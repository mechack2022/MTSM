package com.school.attendance.attendance.repository;

import com.school.attendance.attendance.entity.StudentRegister;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface StudentRegisterRepository extends JpaRepository<StudentRegister, UUID> {

    Optional<StudentRegister> findByClassArmIdAndDate(UUID classArmId, LocalDate date);

    List<StudentRegister> findBySchoolIdAndDate(UUID schoolId, LocalDate date);

    List<StudentRegister> findBySchoolIdAndDateBetween(UUID schoolId, LocalDate from, LocalDate to);
}
