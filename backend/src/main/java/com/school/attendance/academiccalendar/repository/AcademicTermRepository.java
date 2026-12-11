package com.school.attendance.academiccalendar.repository;

import com.school.attendance.academiccalendar.entity.AcademicTerm;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

@Repository
public interface AcademicTermRepository extends JpaRepository<AcademicTerm, UUID> {

    List<AcademicTerm> findBySessionIdOrderBySequenceAsc(UUID sessionId);

    List<AcademicTerm> findBySessionIdInOrderBySequenceAsc(Collection<UUID> sessionIds);

    @Modifying
    @Query("DELETE FROM AcademicTerm t WHERE t.sessionId = :sessionId")
    void deleteAllBySession(@Param("sessionId") UUID sessionId);
}
