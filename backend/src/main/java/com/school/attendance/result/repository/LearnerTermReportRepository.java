package com.school.attendance.result.repository;

import com.school.attendance.result.entity.LearnerTermReport;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface LearnerTermReportRepository extends JpaRepository<LearnerTermReport, UUID> {
    List<LearnerTermReport> findByTermIdAndClassArmId(UUID termId, UUID classArmId);

    List<LearnerTermReport> findBySchoolIdAndTermId(UUID schoolId, UUID termId);
}
