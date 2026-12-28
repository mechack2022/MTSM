package com.school.attendance.academiccalendar.service;

import com.school.attendance.academiccalendar.entity.AcademicSession;
import com.school.attendance.academiccalendar.entity.AcademicTerm;
import com.school.attendance.academiccalendar.entity.SessionStatus;
import com.school.attendance.academiccalendar.repository.AcademicSessionRepository;
import com.school.attendance.academiccalendar.repository.AcademicTermRepository;
import com.school.attendance.academiccalendar.repository.CalendarHolidayRepository;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.school.entity.School;
import com.school.attendance.school.repository.SchoolRepository;
import com.school.attendance.security.TenantContext;
import com.school.attendance.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

/**
 * The Tenant Admin's view of the group calendar across its schools: which schools follow it
 * and which run their own, learners per session, who closed each archived session, and a
 * fingerprint of each session's dates. Everything comes from the database; nothing is synced,
 * because schools read the group calendar directly.
 */
@Service
@RequiredArgsConstructor
public class TenantCalendarOverview {

    public record SchoolRow(UUID id, String name, String tiers, String location, boolean ownCalendar,
                            String ownCurrent, LocalDate ownSince, long learners) {}

    public record SessionStats(UUID sessionId, long learners, long schools, String archivedBy,
                               LocalDateTime archivedAt, String createdBy, String checksum) {}

    public record Overview(String policy, List<SchoolRow> schools, List<SessionStats> sessions) {}

    private final TenantContext tenantContext;
    private final SchoolRepository schools;
    private final AcademicSessionRepository sessions;
    private final AcademicTermRepository terms;
    private final CalendarHolidayRepository holidays;
    private final UserRepository users;
    private final CalendarScope calendarScope;
    private final AcademicCalendarService calendar;
    private final JdbcTemplate jdbc;

    @Transactional(readOnly = true)
    public Overview overview() {
        if (!tenantContext.isTenantAdmin()) throw new BusinessException("Only the tenant admin sees the group calendar overview.");
        UUID tenantId = tenantContext.getCurrentTenantId().orElseThrow(() -> new BusinessException("Your login is not linked to a tenant."));

        // Active learners per school; learners (any status) and schools per session
        Map<UUID, Long> learnersBySchool = new HashMap<>();
        jdbc.query("SELECT school_id, count(*) FROM students WHERE tenant_id = ? AND deleted_at IS NULL AND status = 'ACTIVE' GROUP BY school_id",
                rs -> { learnersBySchool.put((UUID) rs.getObject(1), rs.getLong(2)); }, tenantId);
        Map<UUID, long[]> bySession = new HashMap<>();
        jdbc.query("SELECT academic_session_id, count(*), count(DISTINCT school_id) FROM students WHERE tenant_id = ? AND deleted_at IS NULL "
                        + "AND academic_session_id IS NOT NULL GROUP BY academic_session_id",
                rs -> { bySession.put((UUID) rs.getObject(1), new long[]{rs.getLong(2), rs.getLong(3)}); }, tenantId);

        List<SchoolRow> rows = schools.findAllByTenantId(tenantId).stream()
                .filter(s -> s.getDeletedAt() == null)
                .sorted(Comparator.comparing(School::getName, String.CASE_INSENSITIVE_ORDER))
                .map(s -> {
                    List<AcademicSession> own = calendarScope.ownSessions(tenantId, s.getId()).stream()
                            .filter(x -> !x.isArchived()).toList();
                    AcademicSession ownCurrent = own.stream().filter(x -> x.getStatus() == SessionStatus.CURRENT).findFirst()
                            .orElse(own.stream().min(Comparator.comparing(AcademicSession::getStartDate)).orElse(null));
                    String tiers = s.getEducationalTiers() == null ? "" : s.getEducationalTiers().stream()
                            .map(t -> pretty(t.name())).sorted().collect(Collectors.joining(", "));
                    String location = s.getState() == null ? "" : s.getState().getName()
                            + (s.getLocalGovernment() == null ? "" : ", " + s.getLocalGovernment().getName());
                    return new SchoolRow(s.getId(), s.getName(), tiers, location, !own.isEmpty(),
                            ownCurrent == null ? null : ownCurrent.getName() + (ownCurrent.getStatus() == SessionStatus.CURRENT ? "" : " (upcoming)"),
                            own.stream().map(x -> x.getCreatedAt() == null ? null : x.getCreatedAt().toLocalDate()).filter(Objects::nonNull).min(Comparator.naturalOrder()).orElse(null),
                            learnersBySchool.getOrDefault(s.getId(), 0L));
                }).toList();

        List<AcademicSession> group = sessions.findByScope(tenantId, null);
        Map<String, String> names = new HashMap<>();
        List<SessionStats> stats = group.stream().map(x -> {
            long[] n = bySession.getOrDefault(x.getId(), new long[]{0, 0});
            return new SessionStats(x.getId(), n[0], n[1], who(x.getArchivedBy(), names), x.getArchivedAt(), who(x.getCreatedBy(), names), checksum(x));
        }).toList();
        return new Overview(calendar.calendarPolicy(tenantId), rows, stats);
    }

    private String who(String userId, Map<String, String> cache) {
        if (userId == null || userId.isBlank()) return null;
        if ("system".equalsIgnoreCase(userId)) return "System";
        return cache.computeIfAbsent(userId, id -> users.findByKeycloakId(id).map(u -> u.getFullName())
                .or(() -> {
                    try { return users.findById(UUID.fromString(id)).map(u -> u.getFullName()); } catch (IllegalArgumentException e) { return Optional.empty(); }
                }).orElse("a former user"));
    }

    /** A short SHA-256 fingerprint of the session's dates, terms and holidays: it changes when any of them change. */
    private String checksum(AcademicSession s) {
        StringBuilder b = new StringBuilder(s.getId() + "|" + s.getName() + "|" + s.getStartDate() + "|" + s.getEndDate());
        for (AcademicTerm t : terms.findBySessionIdOrderBySequenceAsc(s.getId())) {
            b.append("|T").append(t.getSequence()).append(t.getStartDate()).append(t.getEndDate()).append(t.getMidTermStart()).append(t.getMidTermEnd());
        }
        holidays.findBySessionIdOrderByStartDateAsc(s.getId()).forEach(h -> b.append("|H").append(h.getStartDate()).append(h.getEndDate()).append(h.getName()));
        try {
            byte[] d = MessageDigest.getInstance("SHA-256").digest(b.toString().getBytes(StandardCharsets.UTF_8));
            return "SHA-256 " + HexFormat.of().formatHex(d).substring(0, 12);
        } catch (Exception e) {
            return null;
        }
    }

    private static String pretty(String enumName) {
        String s = enumName.replace('_', ' ').toLowerCase(Locale.ROOT);
        return Arrays.stream(s.split(" ")).map(w -> w.isEmpty() ? w : Character.toUpperCase(w.charAt(0)) + w.substring(1)).collect(Collectors.joining(" "));
    }
}
