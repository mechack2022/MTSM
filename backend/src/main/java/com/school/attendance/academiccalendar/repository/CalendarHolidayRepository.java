package com.school.attendance.academiccalendar.repository;

import com.school.attendance.academiccalendar.entity.CalendarHoliday;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface CalendarHolidayRepository extends JpaRepository<CalendarHoliday, UUID> {

    List<CalendarHoliday> findBySessionIdOrderByStartDateAsc(UUID sessionId);

    Optional<CalendarHoliday> findByIdAndSessionIdAndTenantId(UUID id, UUID sessionId, UUID tenantId);

    @Query("SELECT h.sessionId, COUNT(h) FROM CalendarHoliday h WHERE h.sessionId IN :ids GROUP BY h.sessionId")
    List<Object[]> countBySessions(@Param("ids") Collection<UUID> sessionIds);

    @Modifying
    @Query("DELETE FROM CalendarHoliday h WHERE h.sessionId = :sessionId")
    void deleteAllBySession(@Param("sessionId") UUID sessionId);
}
