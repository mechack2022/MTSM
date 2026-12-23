package com.school.attendance.classmanagement.service;

import com.school.attendance.academiccalendar.service.SessionUsage;
import com.school.attendance.classmanagement.repository.ClassArmRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.UUID;

/** Class arms can be tied to one session. */
@Component
@RequiredArgsConstructor
class ClassArmSessionUsage implements SessionUsage {

    private final ClassArmRepository arms;

    @Override
    public String describeUses(UUID sessionId) {
        long n = arms.countByAcademicYearIdAndDeletedAtIsNull(sessionId);
        return n == 0 ? null : n + (n == 1 ? " class arm" : " class arms");
    }
}
