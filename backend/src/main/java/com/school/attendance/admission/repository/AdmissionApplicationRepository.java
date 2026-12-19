package com.school.attendance.admission.repository;

import com.school.attendance.admission.entity.AdmissionApplication;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AdmissionApplicationRepository extends JpaRepository<AdmissionApplication, UUID> {

    List<AdmissionApplication> findBySchoolIdOrderByCreatedAtDesc(UUID schoolId);

    Optional<AdmissionApplication> findByIdAndSchoolId(UUID id, UUID schoolId);

    List<AdmissionApplication> findByIntakeId(UUID intakeId);

    /** Offers still waiting for an answer across all schools, for the reminder and lapse job. */
    List<AdmissionApplication> findByStatusAndOfferRespondByNotNull(AdmissionApplication.Status status);

    /** The guardian's offer link. Locked so two answers cannot race. */
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    Optional<AdmissionApplication> findByOfferTokenHash(String offerTokenHash);

    /** The guardian's offer link, without a lock: for showing the offer (read-only). */
    Optional<AdmissionApplication> readByOfferTokenHash(String offerTokenHash);

    List<AdmissionApplication> findBySchoolIdAndIdIn(UUID schoolId, Collection<UUID> ids);

    @Query("SELECT COUNT(a) > 0 FROM AdmissionApplication a WHERE a.intakeId = :intakeId AND a.status <> 'WITHDRAWN' " +
           "AND LOWER(a.firstName) = LOWER(:firstName) AND LOWER(a.lastName) = LOWER(:lastName) AND a.dateOfBirth = :dob")
    boolean existsActiveDuplicate(@Param("intakeId") UUID intakeId, @Param("firstName") String firstName,
                                  @Param("lastName") String lastName, @Param("dob") java.time.LocalDate dob);

    @Query("SELECT COUNT(a) FROM AdmissionApplication a WHERE a.schoolId = :schoolId AND a.ref LIKE :prefix")
    long countRefs(@Param("schoolId") UUID schoolId, @Param("prefix") String prefix);

    @Query("SELECT COUNT(a) > 0 FROM AdmissionApplication a WHERE a.intakeId = :intakeId AND a.status <> 'WITHDRAWN' AND a.id <> :id " +
           "AND LOWER(a.firstName) = LOWER(:firstName) AND LOWER(a.lastName) = LOWER(:lastName) AND a.dateOfBirth = :dob")
    boolean existsOtherActiveDuplicate(@Param("id") UUID id, @Param("intakeId") UUID intakeId, @Param("firstName") String firstName,
                                       @Param("lastName") String lastName, @Param("dob") java.time.LocalDate dob);
}
