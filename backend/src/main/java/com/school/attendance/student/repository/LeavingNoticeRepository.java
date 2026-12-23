package com.school.attendance.student.repository;

import com.school.attendance.student.entity.LeavingNotice;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface LeavingNoticeRepository extends JpaRepository<LeavingNotice, UUID> {

    List<LeavingNotice> findBySchoolIdAndStatusOrderByReportedAtDesc(UUID schoolId, String status);

    Optional<LeavingNotice> findFirstByStudentIdAndStatus(UUID studentId, String status);

    List<LeavingNotice> findByStudentIdAndStatus(UUID studentId, String status);
}
