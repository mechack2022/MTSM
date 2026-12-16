package com.school.attendance.attendance.repository;

import com.school.attendance.attendance.entity.StaffCorrectionRequest;
import com.school.attendance.attendance.entity.StaffCorrectionRequest.Status;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface StaffCorrectionRequestRepository extends JpaRepository<StaffCorrectionRequest, UUID> {

    Optional<StaffCorrectionRequest> findFirstByStaffIdAndDateAndStatus(UUID staffId, LocalDate date, Status status);

    List<StaffCorrectionRequest> findBySchoolIdAndStatusOrderByRequestedAtAsc(UUID schoolId, Status status);

    List<StaffCorrectionRequest> findTop20ByStaffIdOrderByRequestedAtDesc(UUID staffId);

    long countBySchoolIdAndStatus(UUID schoolId, Status status);
}
