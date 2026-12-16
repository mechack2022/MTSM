package com.school.attendance.attendance.repository;

import com.school.attendance.attendance.entity.StaffAttendance;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface StaffAttendanceRepository extends JpaRepository<StaffAttendance, UUID> {

    Optional<StaffAttendance> findByStaffIdAndDate(UUID staffId, LocalDate date);

    List<StaffAttendance> findBySchoolIdAndDate(UUID schoolId, LocalDate date);

    List<StaffAttendance> findByStaffIdAndDateBetweenOrderByDateDesc(UUID staffId, LocalDate from, LocalDate to);

    @Query("select distinct a.date from StaffAttendance a where a.schoolId = :schoolId and a.date between :from and :to")
    List<LocalDate> datesMarked(@Param("schoolId") UUID schoolId, @Param("from") LocalDate from, @Param("to") LocalDate to);

    /** [date, status, count] */
    @Query("select a.date, a.status, count(a) from StaffAttendance a where a.schoolId = :schoolId and a.date between :from and :to group by a.date, a.status")
    List<Object[]> countByDay(@Param("schoolId") UUID schoolId, @Param("from") LocalDate from, @Param("to") LocalDate to);

    /** [staffId, status, count] */
    @Query("select a.staffId, a.status, count(a) from StaffAttendance a where a.schoolId = :schoolId and a.date between :from and :to group by a.staffId, a.status")
    List<Object[]> countByStaff(@Param("schoolId") UUID schoolId, @Param("from") LocalDate from, @Param("to") LocalDate to);
}
