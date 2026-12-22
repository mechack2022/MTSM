package com.school.attendance.academiccalendar.service;

import com.school.attendance.academiccalendar.entity.AcademicSession;
import com.school.attendance.academiccalendar.entity.SessionStatus;
import com.school.attendance.academiccalendar.repository.AcademicSessionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Which academic sessions a school runs on. Every module that needs a school's sessions or
 * terms goes through here, so they all agree.
 *
 * <p>A school uses its own sessions where it has them, and the tenant's sessions for every
 * other stretch of time. A tenant session is left out only if it overlaps one of the school's
 * own sessions (but the tenant's current session stays until the school makes its own current). Own sessions the school has returned to the tenant ({@code returnedToTenantOn})
 * no longer count, so the tenant session for those dates comes back.</p>
 *
 * <p>With {@code schoolId == null} (the tenant admin) this is just the tenant calendar.</p>
 */
@Component
@RequiredArgsConstructor
public class CalendarScope {

    private final AcademicSessionRepository sessionRepository;

    /** The sessions this school runs on, newest first. */
    public List<AcademicSession> sessionsFor(UUID tenantId, UUID schoolId) {
        List<AcademicSession> tenant = sessionRepository.findByScope(tenantId, null);
        if (schoolId == null) return tenant;
        List<AcademicSession> own = ownSessions(tenantId, schoolId);
        List<AcademicSession> out = new ArrayList<>(own);
        for (AcademicSession t : tenant) {
            // The tenant's current session stays until the school makes its own one current,
            // so a school preparing its own calendar keeps running meanwhile
            boolean covered = own.stream().anyMatch(o -> overlaps(o, t)
                    && !(t.getStatus() == SessionStatus.CURRENT && o.getStatus() == SessionStatus.UPCOMING));
            if (!covered) out.add(t);
        }
        out.sort(Comparator.comparing(AcademicSession::getStartDate).reversed());
        return out;
    }

    /** The school's own sessions that still count (not returned to the tenant), newest first. */
    public List<AcademicSession> ownSessions(UUID tenantId, UUID schoolId) {
        return sessionRepository.findByScope(tenantId, schoolId).stream()
                .filter(s -> !s.isReturnedToTenant())
                .toList();
    }

    /** The session the school is in now: its own current session, else the tenant's. */
    public Optional<AcademicSession> currentFor(UUID tenantId, UUID schoolId) {
        List<AcademicSession> all = sessionsFor(tenantId, schoolId);
        return all.stream()
                .filter(s -> s.getStatus() == SessionStatus.CURRENT && s.getSchoolId() != null)
                .findFirst()
                .or(() -> all.stream().filter(s -> s.getStatus() == SessionStatus.CURRENT).findFirst());
    }

    static boolean overlaps(AcademicSession a, AcademicSession b) {
        return !a.getEndDate().isBefore(b.getStartDate()) && !a.getStartDate().isAfter(b.getEndDate());
    }
}
