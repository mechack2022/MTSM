package com.school.attendance.result.repository;

import com.school.attendance.result.entity.ClassTermResult;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ClassTermResultRepository extends JpaRepository<ClassTermResult, UUID> {
    Optional<ClassTermResult> findByTermIdAndClassArmId(UUID termId, UUID classArmId);

    List<ClassTermResult> findBySchoolIdAndClassArmIdInAndPublishedTrue(UUID schoolId, java.util.Collection<UUID> classArmIds);

    List<ClassTermResult> findBySchoolIdAndTermId(UUID schoolId, UUID termId);
}
