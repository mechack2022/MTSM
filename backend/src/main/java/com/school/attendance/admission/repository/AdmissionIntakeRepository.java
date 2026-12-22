package com.school.attendance.admission.repository;

import com.school.attendance.admission.entity.AdmissionIntake;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AdmissionIntakeRepository extends JpaRepository<AdmissionIntake, UUID> {

    List<AdmissionIntake> findBySchoolIdOrderByOpensOnDesc(UUID schoolId);

    Optional<AdmissionIntake> findByIdAndSchoolId(UUID id, UUID schoolId);

    long countBySessionId(UUID sessionId);

    /** Intakes made before intakes were linked to the calendar. */
    List<AdmissionIntake> findBySessionIdIsNull();
}
