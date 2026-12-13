package com.school.attendance.admission.repository;

import com.school.attendance.admission.entity.EntranceTestPaper;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface EntranceTestPaperRepository extends JpaRepository<EntranceTestPaper, UUID> {

    List<EntranceTestPaper> findBySchoolIdOrderByTestDateDesc(UUID schoolId);

    Optional<EntranceTestPaper> findByIdAndSchoolId(UUID id, UUID schoolId);
}
