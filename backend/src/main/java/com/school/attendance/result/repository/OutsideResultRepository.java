package com.school.attendance.result.repository;

import com.school.attendance.result.entity.OutsideResult;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface OutsideResultRepository extends JpaRepository<OutsideResult, UUID> {
    List<OutsideResult> findByStudentIdOrderBySessionNameAscTermNumberAsc(UUID studentId);

    Optional<OutsideResult> findByStudentIdAndSessionNameAndTermNumber(UUID studentId, String sessionName, Integer termNumber);

    Optional<OutsideResult> findByIdAndSchoolId(UUID id, UUID schoolId);

    List<OutsideResult> findBySchoolIdAndTermIdIn(UUID schoolId, List<UUID> termIds);
}
