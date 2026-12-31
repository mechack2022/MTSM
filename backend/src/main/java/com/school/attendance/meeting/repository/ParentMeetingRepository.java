package com.school.attendance.meeting.repository;

import com.school.attendance.meeting.entity.ParentMeeting;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ParentMeetingRepository extends JpaRepository<ParentMeeting, Long> {

    List<ParentMeeting> findByGuardianUserIdAndStudentIdInOrderByDateAscTimeAsc(UUID guardianUserId, Collection<UUID> studentIds);

    Optional<ParentMeeting> findByIdAndGuardianUserId(Long id, UUID guardianUserId);

    Optional<ParentMeeting> findByIdAndSchoolId(Long id, UUID schoolId);

    List<ParentMeeting> findBySchoolIdAndDateGreaterThanEqualOrderByDateAscTimeAsc(UUID schoolId, LocalDate from);

    List<ParentMeeting> findBySchoolIdAndStaffIdAndDateGreaterThanEqualOrderByDateAscTimeAsc(UUID schoolId, UUID staffId, LocalDate from);

    /** Times already taken in these days, by anyone at the school or by this parent anywhere. */
    @Query("""
            SELECT m FROM ParentMeeting m WHERE m.date BETWEEN :from AND :to AND m.status IN ('REQUESTED', 'PROPOSED', 'CONFIRMED')
              AND (m.schoolId = :schoolId OR m.guardianUserId = :guardian)""")
    List<ParentMeeting> held(@Param("schoolId") UUID schoolId, @Param("guardian") UUID guardian, @Param("from") LocalDate from, @Param("to") LocalDate to);

    @Query("SELECT COUNT(m) FROM ParentMeeting m WHERE m.guardianUserId = :guardian AND m.status = 'REQUESTED' AND m.date >= :today")
    long waiting(@Param("guardian") UUID guardian, @Param("today") LocalDate today);

    /** One booking at a time per school until the transaction ends, so two parents can't take the same time. */
    @Query(value = "SELECT CAST(pg_advisory_xact_lock(hashtextextended('meeting:' || :school, 0)) AS text)", nativeQuery = true)
    String oneAtATime(@Param("school") String school);
}
