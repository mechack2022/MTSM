package com.school.attendance.result.repository;

import com.school.attendance.result.entity.ResultSettings;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface ResultSettingsRepository extends JpaRepository<ResultSettings, UUID> {
    Optional<ResultSettings> findBySchoolId(UUID schoolId);
}
