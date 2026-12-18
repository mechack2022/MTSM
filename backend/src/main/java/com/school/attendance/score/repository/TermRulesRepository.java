package com.school.attendance.score.repository;

import com.school.attendance.score.entity.TermRules;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface TermRulesRepository extends JpaRepository<TermRules, UUID> {
    Optional<TermRules> findBySchoolIdAndTermIdAndSection(UUID schoolId, UUID termId, String section);
}
