package com.school.attendance.family.repository;

import com.school.attendance.family.entity.GuardianSettings;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface GuardianSettingsRepository extends JpaRepository<GuardianSettings, UUID> {
}
