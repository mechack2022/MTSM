package com.school.attendance.attendance.repository;

import com.school.attendance.attendance.entity.AttendanceSettings;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface AttendanceSettingsRepository extends JpaRepository<AttendanceSettings, UUID> {
}
