package com.school.attendance.student.service;

import com.school.attendance.academiccalendar.service.SessionUsage;
import com.school.attendance.student.repository.StudentRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.UUID;

/** Learners are placed in a session. */
@Component
@RequiredArgsConstructor
class LearnerSessionUsage implements SessionUsage {

    private final StudentRepository students;

    @Override
    public String describeUses(UUID sessionId) {
        long n = students.countByAcademicSessionIdAndDeletedAtIsNull(sessionId);
        return n == 0 ? null : n + (n == 1 ? " learner" : " learners");
    }
}
