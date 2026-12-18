package com.school.attendance.score.repository;

import com.school.attendance.score.entity.LearnerScore;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface LearnerScoreRepository extends JpaRepository<LearnerScore, UUID> {
    List<LearnerScore> findBySheetId(UUID sheetId);

    List<LearnerScore> findBySheetIdIn(Collection<UUID> sheetIds);
}
