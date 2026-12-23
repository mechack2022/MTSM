package com.school.attendance.lessonnote.repository;

import com.school.attendance.lessonnote.entity.LessonNoteSettings;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface LessonNoteSettingsRepository extends JpaRepository<LessonNoteSettings, UUID> {
    Optional<LessonNoteSettings> findBySchoolId(UUID schoolId);
}
