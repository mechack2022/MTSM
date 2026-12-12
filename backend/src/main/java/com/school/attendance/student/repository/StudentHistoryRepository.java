package com.school.attendance.student.repository;

import com.school.attendance.student.entity.StudentHistory;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface StudentHistoryRepository extends JpaRepository<StudentHistory, UUID> {

    List<StudentHistory> findByStudentIdOrderByCreatedAtDesc(UUID studentId);

    boolean existsByStudentId(UUID studentId);
}
