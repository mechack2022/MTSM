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

    /**
     * A session whose start date has passed but which is still Upcoming, in the calendar this
     * school (or, with schoolId null, the tenant) runs on. {@code currentName} is set when another
     * session is still current, which is why it wasn't started automatically.
     */
    public record StartDue(UUID sessionId, String name, java.time.LocalDate startDate, boolean groupCalendar,
                           String currentName, java.time.LocalDate currentEnds) {}

    public Optional<StartDue> startDue(UUID tenantId, UUID schoolId, java.time.LocalDate today) {
        List<AcademicSession> all = sessionsFor(tenantId, schoolId);
        Optional<AcademicSession> current = currentFor(tenantId, schoolId);
        return dueToStart(all, today).map(s -> new StartDue(s.getId(), s.getName(), s.getStartDate(), s.getSchoolId() == null,
                current.map(AcademicSession::getName).orElse(null), current.map(AcademicSession::getEndDate).orElse(null)));
    }

    /** The Upcoming session that has begun and not yet ended (the latest, if several), not a past session. */
    static Optional<AcademicSession> dueToStart(List<AcademicSession> sessions, java.time.LocalDate today) {
        return sessions.stream()
                .filter(s -> s.getStatus() == SessionStatus.UPCOMING && !s.isHistorical())
                .filter(s -> !s.getStartDate().isAfter(today) && !s.getEndDate().isBefore(today))
                .max(Comparator.comparing(AcademicSession::getStartDate));
    }

    /**
     * The school's current session, or an error that says what is wrong and who must fix it:
     * a session that has started but was never set as current, the next one not started yet,
     * or no session at all. Schools on the group's calendar can't change it: the Tenant Admin does.
     */
    public AcademicSession requireCurrent(UUID tenantId, UUID schoolId) {
        return currentFor(tenantId, schoolId).orElseThrow(() -> new com.school.attendance.common.exception.BusinessException(
                noCurrentMessage(sessionsFor(tenantId, schoolId), java.time.LocalDate.now())));
    }

    static String noCurrentMessage(List<AcademicSession> sessions, java.time.LocalDate today) {
        java.time.format.DateTimeFormatter d = java.time.format.DateTimeFormatter.ofPattern("d MMM yyyy", java.util.Locale.ENGLISH);
        List<AcademicSession> upcoming = sessions.stream().filter(x -> x.getStatus() == SessionStatus.UPCOMING)
                .sorted(Comparator.comparing(AcademicSession::getStartDate)).toList();
        java.util.function.Function<AcademicSession, String> where = x -> x.getSchoolId() == null
                ? "The Tenant Admin does this in Tenant Settings › Academic Calendar (this school runs on the group's calendar)."
                : "A School Admin does this in School Settings › Academic Calendar.";
        AcademicSession started = upcoming.stream().filter(x -> !x.getStartDate().isAfter(today)).reduce((a, b) -> b).orElse(null);
        if (started != null) {
            return "There is no current academic session. " + started.getName() + " began on " + started.getStartDate().format(d)
                    + " but is still marked Upcoming: it needs to be set as current. " + where.apply(started);
        }
        if (!upcoming.isEmpty()) {
            AcademicSession next = upcoming.get(0);
            return "There is no current academic session: " + next.getName() + " starts on " + next.getStartDate().format(d)
                    + ". It can be set as current once it begins. " + where.apply(next);
        }
        return "There is no current academic session, and no upcoming one. Add the session first: the Tenant Admin in "
                + "Tenant Settings › Academic Calendar, or a School Admin in School Settings › Academic Calendar for a school with its own calendar.";
    }

    static boolean overlaps(AcademicSession a, AcademicSession b) {
        return !a.getEndDate().isBefore(b.getStartDate()) && !a.getStartDate().isAfter(b.getEndDate());
    }
}
