package com.school.attendance.admission.repository;

import com.school.attendance.admission.entity.CandidateSitting;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CandidateSittingRepository extends JpaRepository<CandidateSitting, UUID> {

    List<CandidateSitting> findByPaperId(UUID paperId);

    Optional<CandidateSitting> findByApplicationId(UUID applicationId);

    List<CandidateSitting> findByApplicationIdIn(Collection<UUID> applicationIds);

    /** Locked for the exam portal, so autosaves from one browser are applied one at a time. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT s FROM CandidateSitting s WHERE s.sessionTokenHash = :hash")
    Optional<CandidateSitting> lockBySessionTokenHash(@Param("hash") String hash);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT s FROM CandidateSitting s WHERE s.accessCode = :code")
    Optional<CandidateSitting> lockByAccessCode(@Param("code") String code);

    boolean existsByAccessCode(String accessCode);

    boolean existsByPaperIdAndCandidateNo(UUID paperId, String candidateNo);
}
