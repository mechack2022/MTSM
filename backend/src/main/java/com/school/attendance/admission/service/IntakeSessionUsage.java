package com.school.attendance.admission.service;

import com.school.attendance.academiccalendar.service.SessionUsage;
import com.school.attendance.admission.repository.AdmissionIntakeRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.UUID;

/** Admission intakes point at the session applicants join. */
@Component
@RequiredArgsConstructor
class IntakeSessionUsage implements SessionUsage {

    private final AdmissionIntakeRepository intakes;

    @Override
    public String describeUses(UUID sessionId) {
        long n = intakes.countBySessionId(sessionId);
        return n == 0 ? null : n + (n == 1 ? " intake" : " intakes");
    }
}
