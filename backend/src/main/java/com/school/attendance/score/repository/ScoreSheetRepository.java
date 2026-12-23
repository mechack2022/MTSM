package com.school.attendance.score.repository;

import com.school.attendance.score.entity.ScoreSheet;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ScoreSheetRepository extends JpaRepository<ScoreSheet, UUID> {
    Optional<ScoreSheet> findByTermIdAndClassArmIdAndSubjectId(UUID termId, UUID classArmId, UUID subjectId);

    List<ScoreSheet> findBySchoolIdAndTermId(UUID schoolId, UUID termId);
}
