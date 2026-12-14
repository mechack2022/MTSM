package com.school.attendance.academiccalendar.service;

import com.school.attendance.academiccalendar.dto.*;
import com.school.attendance.academiccalendar.entity.*;
import com.school.attendance.academiccalendar.repository.AcademicSessionRepository;
import com.school.attendance.academiccalendar.repository.AcademicTermRepository;
import com.school.attendance.academiccalendar.repository.CalendarHolidayRepository;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.common.exception.DuplicateResourceException;
import com.school.attendance.common.exception.ResourceNotFoundException;
import com.school.attendance.security.TenantContext;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Academic calendar: sessions, terms and holidays for the caller's tenant.
 *
 * <p>Management endpoints work on the tenant's default calendar ({@code schoolId = null}).
 * Reads for school users resolve the school's own calendar first, then the tenant's
 * ({@link #summary}). The tenant always comes from the session token.</p>
 *
 * <p>Rules:</p>
 * <ul>
 *   <li>Session names are "YYYY/YYYY" with consecutive years, unique per calendar.</li>
 *   <li>Sessions in the same calendar may not overlap. Terms are in order, don't overlap
 *       and lie inside the session; a mid-term break lies inside its term.</li>
 *   <li>At most one CURRENT session per calendar. Activating one archives the previous one.</li>
 *   <li>ARCHIVED sessions are read-only. Only never-activated sessions can be deleted.</li>
 * </ul>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AcademicCalendarService {

    private static final String[] DEFAULT_TERM_NAMES = {"First Term", "Second Term", "Third Term", "Fourth Term"};

    private final AcademicSessionRepository sessionRepository;
    private final AcademicTermRepository termRepository;
    private final CalendarHolidayRepository holidayRepository;
    private final TenantContext tenantContext;

    // =========================================================================
    // Queries
    // =========================================================================

    @Transactional(readOnly = true)
    public List<SessionResponse> listSessions(SessionStatus status) {
        UUID tenantId = requireTenant();
        List<AcademicSession> sessions = sessionRepository.findByScope(tenantId, null).stream()
                .filter(s -> status == null || s.getStatus() == status)
                .toList();
        return toResponses(sessions);
    }

    @Transactional(readOnly = true)
    public SessionResponse getSession(UUID id) {
        return toResponses(List.of(load(id))).get(0);
    }

    /**
     * The calendar a user should see right now. School users get their school's own
     * calendar if it has a current session, otherwise the tenant default.
     */
    @Transactional(readOnly = true)
    public CalendarSummaryResponse summary() {
        UUID tenantId = requireTenant();
        UUID schoolId = tenantContext.isTenantAdmin() ? null : tenantContext.getCurrentSchoolId().orElse(null);

        String source = "TENANT";
        List<AcademicSession> scope = sessionRepository.findByScope(tenantId, null);
        if (schoolId != null) {
            List<AcademicSession> schoolScope = sessionRepository.findByScope(tenantId, schoolId);
            if (schoolScope.stream().anyMatch(s -> s.getStatus() == SessionStatus.CURRENT)) {
                scope = schoolScope;
                source = "SCHOOL";
            }
        }

        Optional<AcademicSession> current = scope.stream().filter(s -> s.getStatus() == SessionStatus.CURRENT).findFirst();
        SessionResponse currentResponse = current.map(s -> toResponses(List.of(s)).get(0)).orElse(null);
        TermResponse currentTerm = currentResponse == null || currentResponse.getCurrentTermId() == null ? null
                : currentResponse.getTerms().stream()
                        .filter(t -> t.getId().equals(currentResponse.getCurrentTermId()))
                        .findFirst().orElse(null);

        return CalendarSummaryResponse.builder()
                .currentSession(currentResponse)
                .currentTerm(currentTerm)
                .source(source)
                .upcomingCount(scope.stream().filter(s -> s.getStatus() == SessionStatus.UPCOMING).count())
                .archivedCount(scope.stream().filter(s -> s.getStatus() == SessionStatus.ARCHIVED).count())
                .totalSessions(scope.size())
                .build();
    }

    // =========================================================================
    // Sessions
    // =========================================================================

    @Transactional
    public SessionResponse createSession(SessionRequest request) {
        UUID tenantId = requireTenant();
        String user = userId();
        List<AcademicSession> existing = sessionRepository.findByScope(tenantId, null);

        Validated v = validate(request, existing, null);

        AcademicSession session = sessionRepository.save(AcademicSession.builder()
                .tenantId(tenantId)
                .schoolId(null)
                .name(v.name)
                .label(v.label)
                .startDate(v.start)
                .endDate(v.end)
                .status(SessionStatus.UPCOMING)
                .inheritStatutoryHolidays(!Boolean.FALSE.equals(request.getInheritStatutoryHolidays()))
                .notes(blankToNull(request.getNotes()))
                .revision(1L)
                .createdBy(user)
                .build());
        saveTerms(session, request.getTerms());

        if (Boolean.TRUE.equals(session.getInheritStatutoryHolidays())) {
            generateStatutory(session, user);
        }
        if (Boolean.TRUE.equals(request.getMakeCurrent())) {
            activateInternal(session, existing, user);
        }
        log.info("Tenant {} created academic session {} ({})", tenantId, session.getName(), session.getStatus());
        return getSession(session.getId());
    }

    @Transactional
    public SessionResponse updateSession(UUID id, SessionRequest request) {
        AcademicSession session = loadEditable(id);
        List<AcademicSession> others = sessionRepository.findByScope(session.getTenantId(), session.getSchoolId());
        Validated v = validate(request, others, session.getId());

        session.setName(v.name);
        session.setLabel(v.label);
        session.setStartDate(v.start);
        session.setEndDate(v.end);
        session.setNotes(blankToNull(request.getNotes()));
        session.touch(userId());
        sessionRepository.save(session);

        termRepository.deleteAllBySession(session.getId());
        termRepository.flush();
        saveTerms(session, request.getTerms());

        // Holidays outside the new range would be orphaned: tell the admin rather than delete
        long outside = holidayRepository.findBySessionIdOrderByStartDateAsc(session.getId()).stream()
                .filter(h -> h.getStartDate().isBefore(v.start) || h.getEndDate().isAfter(v.end))
                .count();
        if (outside > 0) {
            log.info("Session {} has {} holiday(s) outside its new date range", session.getName(), outside);
        }
        return getSession(session.getId());
    }

    /** Makes the session current; the previous current session is archived. */
    @Transactional
    public SessionResponse activate(UUID id) {
        AcademicSession session = load(id);
        if (session.getStatus() == SessionStatus.CURRENT) return getSession(id);
        if (session.isArchived()) {
            throw new BusinessException("Archived sessions can't be made current.");
        }
        List<AcademicSession> scope = sessionRepository.findByScope(session.getTenantId(), session.getSchoolId());
        activateInternal(session, scope, userId());
        return getSession(id);
    }

    @Transactional
    public SessionResponse archive(UUID id) {
        AcademicSession session = load(id);
        if (session.getStatus() == SessionStatus.CURRENT) {
            throw new BusinessException("This is the current session. Set another session as current first; "
                    + "it will be archived automatically.");
        }
        if (!session.isArchived()) {
            session.setStatus(SessionStatus.ARCHIVED);
            session.setArchivedAt(LocalDateTime.now());
            session.setArchivedBy(userId());
            session.touch(userId());
            sessionRepository.save(session);
        }
        return getSession(id);
    }

    /** Only sessions that were never current can be deleted (nothing can reference them yet). */
    @Transactional
    public void deleteSession(UUID id) {
        AcademicSession session = load(id);
        if (session.getStatus() == SessionStatus.CURRENT || session.wasEverActivated()) {
            throw new BusinessException("'" + session.getName() + "' has been in use, so records may reference it. "
                    + "Archive it instead.");
        }
        holidayRepository.deleteAllBySession(session.getId());
        termRepository.deleteAllBySession(session.getId());
        sessionRepository.delete(session);
        log.info("Tenant {} deleted academic session {}", session.getTenantId(), session.getName());
    }

    // =========================================================================
    // Holidays
    // =========================================================================

    @Transactional(readOnly = true)
    public List<HolidayResponse> listHolidays(UUID sessionId) {
        AcademicSession session = load(sessionId);
        return holidayRepository.findBySessionIdOrderByStartDateAsc(session.getId()).stream()
                .map(AcademicCalendarService::toHolidayResponse)
                .toList();
    }

    @Transactional
    public HolidayResponse addHoliday(UUID sessionId, HolidayRequest request) {
        AcademicSession session = loadEditable(sessionId);
        LocalDate end = request.getEndDate() == null ? request.getStartDate() : request.getEndDate();
        validateHoliday(session, request.getStartDate(), end);

        CalendarHoliday h = holidayRepository.save(CalendarHoliday.builder()
                .sessionId(session.getId())
                .tenantId(session.getTenantId())
                .name(request.getName().trim())
                .startDate(request.getStartDate())
                .endDate(end)
                .type(request.getType())
                .statutory(false)
                .notes(blankToNull(request.getNotes()))
                .createdBy(userId())
                .build());
        session.touch(userId());
        sessionRepository.save(session);
        return toHolidayResponse(h);
    }

    @Transactional
    public HolidayResponse updateHoliday(UUID sessionId, UUID holidayId, HolidayRequest request) {
        AcademicSession session = loadEditable(sessionId);
        CalendarHoliday h = holidayRepository.findByIdAndSessionIdAndTenantId(holidayId, session.getId(), session.getTenantId())
                .orElseThrow(() -> new ResourceNotFoundException("Holiday not found."));
        LocalDate end = request.getEndDate() == null ? request.getStartDate() : request.getEndDate();
        validateHoliday(session, request.getStartDate(), end);

        h.setName(request.getName().trim());
        h.setStartDate(request.getStartDate());
        h.setEndDate(end);
        h.setType(request.getType());
        h.setNotes(blankToNull(request.getNotes()));
        holidayRepository.save(h);
        session.touch(userId());
        sessionRepository.save(session);
        return toHolidayResponse(h);
    }

    @Transactional
    public void deleteHoliday(UUID sessionId, UUID holidayId) {
        AcademicSession session = loadEditable(sessionId);
        CalendarHoliday h = holidayRepository.findByIdAndSessionIdAndTenantId(holidayId, session.getId(), session.getTenantId())
                .orElseThrow(() -> new ResourceNotFoundException("Holiday not found."));
        holidayRepository.delete(h);
        session.touch(userId());
        sessionRepository.save(session);
    }

    /** Adds any missing Nigerian public holidays within the session. Idempotent. */
    @Transactional
    public List<HolidayResponse> generateStatutoryHolidays(UUID sessionId) {
        AcademicSession session = loadEditable(sessionId);
        generateStatutory(session, userId());
        session.setInheritStatutoryHolidays(true);
        session.touch(userId());
        sessionRepository.save(session);
        return listHolidays(sessionId);
    }

    // =========================================================================
    // Internals
    // =========================================================================

    private record Validated(String name, String label, LocalDate start, LocalDate end) {
    }

    private Validated validate(SessionRequest r, List<AcademicSession> scope, UUID selfId) {
        String name = r.getName().trim();
        int y1 = Integer.parseInt(name.substring(0, 4));
        int y2 = Integer.parseInt(name.substring(5, 9));
        if (y2 != y1 + 1) {
            throw new BusinessException("The second year must follow the first, e.g. " + y1 + "/" + (y1 + 1) + ".");
        }
        boolean duplicate = scope.stream().anyMatch(s -> !s.getId().equals(selfId) && s.getName().equals(name));
        if (duplicate) {
            throw new DuplicateResourceException("The " + name + " session already exists.");
        }

        List<TermRequest> terms = r.getTerms();
        for (int i = 0; i < terms.size(); i++) {
            TermRequest t = terms.get(i);
            String label = termName(t, i);
            if (t.getEndDate().isBefore(t.getStartDate())) {
                throw new BusinessException(label + ": end date must be on or after the start date.");
            }
            if (i > 0 && !t.getStartDate().isAfter(terms.get(i - 1).getEndDate())) {
                throw new BusinessException(label + " must start after " + termName(terms.get(i - 1), i - 1) + " ends.");
            }
            if ((t.getMidTermStart() == null) != (t.getMidTermEnd() == null)) {
                throw new BusinessException(label + ": give both mid-term break dates, or neither.");
            }
            if (t.getMidTermStart() != null) {
                if (t.getMidTermEnd().isBefore(t.getMidTermStart())) {
                    throw new BusinessException(label + ": mid-term break ends before it starts.");
                }
                if (t.getMidTermStart().isBefore(t.getStartDate()) || t.getMidTermEnd().isAfter(t.getEndDate())) {
                    throw new BusinessException(label + ": the mid-term break must fall within the term.");
                }
            }
        }

        LocalDate start = r.getStartDate() != null ? r.getStartDate() : terms.get(0).getStartDate();
        LocalDate end = r.getEndDate() != null ? r.getEndDate() : terms.get(terms.size() - 1).getEndDate();
        if (end.isBefore(start)) {
            throw new BusinessException("Session end date must be after the start date.");
        }
        if (terms.get(0).getStartDate().isBefore(start) || terms.get(terms.size() - 1).getEndDate().isAfter(end)) {
            throw new BusinessException("All terms must fall within the session dates (" + start + " – " + end + ").");
        }
        if (start.getYear() < y1 || end.getYear() > y2) {
            throw new BusinessException("Session dates must fall within " + y1 + "–" + y2 + ".");
        }

        for (AcademicSession other : scope) {
            if (other.getId().equals(selfId)) continue;
            boolean overlaps = !end.isBefore(other.getStartDate()) && !start.isAfter(other.getEndDate());
            if (overlaps) {
                throw new BusinessException("These dates overlap the " + other.getName() + " session ("
                        + other.getStartDate() + " – " + other.getEndDate() + ").");
            }
        }

        String label = r.getLabel() == null || r.getLabel().isBlank() ? name + " Academic Session" : r.getLabel().trim();
        return new Validated(name, label, start, end);
    }

    private static String termName(TermRequest t, int index) {
        if (t.getName() != null && !t.getName().isBlank()) return t.getName().trim();
        return index < DEFAULT_TERM_NAMES.length ? DEFAULT_TERM_NAMES[index] : "Term " + (index + 1);
    }

    private void saveTerms(AcademicSession session, List<TermRequest> terms) {
        List<AcademicTerm> entities = new ArrayList<>();
        for (int i = 0; i < terms.size(); i++) {
            TermRequest t = terms.get(i);
            entities.add(AcademicTerm.builder()
                    .sessionId(session.getId())
                    .tenantId(session.getTenantId())
                    .sequence(i + 1)
                    .name(termName(t, i))
                    .startDate(t.getStartDate())
                    .endDate(t.getEndDate())
                    .midTermStart(t.getMidTermStart())
                    .midTermEnd(t.getMidTermEnd())
                    .build());
        }
        termRepository.saveAll(entities);
    }

    private void activateInternal(AcademicSession session, List<AcademicSession> scope, String user) {
        for (AcademicSession s : scope) {
            if (s.getStatus() == SessionStatus.CURRENT && !s.getId().equals(session.getId())) {
                s.setStatus(SessionStatus.ARCHIVED);
                s.setArchivedAt(LocalDateTime.now());
                s.setArchivedBy(user);
                s.touch(user);
                sessionRepository.save(s);
                log.info("Archived previous current session {}", s.getName());
            }
        }
        session.setStatus(SessionStatus.CURRENT);
        if (session.getActivatedAt() == null) session.setActivatedAt(LocalDateTime.now());
        session.touch(user);
        sessionRepository.save(session);
    }

    private void generateStatutory(AcademicSession session, String user) {
        Set<String> existing = holidayRepository.findBySessionIdOrderByStartDateAsc(session.getId()).stream()
                .map(h -> h.getName().toLowerCase(Locale.ROOT) + "|" + h.getStartDate())
                .collect(Collectors.toSet());
        List<CalendarHoliday> toAdd = new ArrayList<>();
        for (StatutoryHolidays.Holiday h : StatutoryHolidays.between(session.getStartDate(), session.getEndDate())) {
            if (existing.contains(h.name().toLowerCase(Locale.ROOT) + "|" + h.date())) continue;
            toAdd.add(CalendarHoliday.builder()
                    .sessionId(session.getId())
                    .tenantId(session.getTenantId())
                    .name(h.name())
                    .startDate(h.date())
                    .endDate(h.date())
                    .type(HolidayType.PUBLIC_HOLIDAY)
                    .statutory(true)
                    .createdBy(user)
                    .build());
        }
        holidayRepository.saveAll(toAdd);
    }

    private static void validateHoliday(AcademicSession session, LocalDate start, LocalDate end) {
        if (end.isBefore(start)) {
            throw new BusinessException("Holiday end date must be on or after the start date.");
        }
        if (start.isBefore(session.getStartDate()) || end.isAfter(session.getEndDate())) {
            throw new BusinessException("The holiday must fall within the " + session.getName() + " session ("
                    + session.getStartDate() + " – " + session.getEndDate() + ").");
        }
    }

    private List<SessionResponse> toResponses(List<AcademicSession> sessions) {
        if (sessions.isEmpty()) return List.of();
        List<UUID> ids = sessions.stream().map(AcademicSession::getId).toList();
        Map<UUID, List<AcademicTerm>> termsBySession = termRepository.findBySessionIdInOrderBySequenceAsc(ids).stream()
                .collect(Collectors.groupingBy(AcademicTerm::getSessionId));
        Map<UUID, Long> holidayCounts = new HashMap<>();
        for (Object[] row : holidayRepository.countBySessions(ids)) {
            holidayCounts.put((UUID) row[0], ((Number) row[1]).longValue());
        }
        LocalDate today = CalendarMath.today();
        return sessions.stream()
                .map(s -> toResponse(s, termsBySession.getOrDefault(s.getId(), List.of()),
                        holidayCounts.getOrDefault(s.getId(), 0L), today))
                .toList();
    }

    static SessionResponse toResponse(AcademicSession s, List<AcademicTerm> terms, long holidayCount, LocalDate today) {
        List<TermResponse> termResponses = terms.stream()
                .sorted(Comparator.comparing(AcademicTerm::getSequence))
                .map(t -> {
                    TermStatus st = CalendarMath.termStatus(t.getStartDate(), t.getEndDate(), today);
                    return TermResponse.builder()
                            .id(t.getId())
                            .sequence(t.getSequence())
                            .name(t.getName())
                            .startDate(t.getStartDate())
                            .endDate(t.getEndDate())
                            .midTermStart(t.getMidTermStart())
                            .midTermEnd(t.getMidTermEnd())
                            .weeks(CalendarMath.weeks(t.getStartDate(), t.getEndDate()))
                            .status(st)
                            .currentWeek(st == TermStatus.ACTIVE
                                    ? CalendarMath.weekOf(t.getStartDate(), t.getEndDate(), today) : null)
                            .build();
                })
                .toList();

        boolean current = s.getStatus() == SessionStatus.CURRENT;
        UUID currentTermId = null;
        Boolean onBreak = null;
        if (current) {
            Optional<TermResponse> active = termResponses.stream().filter(t -> t.getStatus() == TermStatus.ACTIVE).findFirst();
            Optional<TermResponse> next = termResponses.stream().filter(t -> t.getStatus() == TermStatus.UPCOMING).findFirst();
            currentTermId = active.or(() -> next).map(TermResponse::getId).orElse(null);
            onBreak = active.isEmpty() || active.filter(t -> t.getMidTermStart() != null
                    && !today.isBefore(t.getMidTermStart()) && !today.isAfter(t.getMidTermEnd())).isPresent();
        }

        return SessionResponse.builder()
                .id(s.getId())
                .schoolId(s.getSchoolId())
                .name(s.getName())
                .label(s.getLabel())
                .startDate(s.getStartDate())
                .endDate(s.getEndDate())
                .status(s.getStatus())
                .inheritStatutoryHolidays(s.getInheritStatutoryHolidays())
                .notes(s.getNotes())
                .totalWeeks(CalendarMath.weeks(s.getStartDate(), s.getEndDate()))
                .currentWeek(current ? CalendarMath.weekOf(s.getStartDate(), s.getEndDate(), today) : null)
                .progressPercent(current ? CalendarMath.percentElapsed(s.getStartDate(), s.getEndDate(), today) : null)
                .currentTermId(currentTermId)
                .onBreak(onBreak)
                .holidayCount(holidayCount)
                .terms(termResponses)
                .activatedAt(s.getActivatedAt())
                .archivedAt(s.getArchivedAt())
                .archivedBy(s.getArchivedBy())
                .revision(s.getRevision())
                .createdAt(s.getCreatedAt())
                .updatedAt(s.getUpdatedAt())
                .build();
    }

    private static HolidayResponse toHolidayResponse(CalendarHoliday h) {
        return HolidayResponse.builder()
                .id(h.getId())
                .name(h.getName())
                .startDate(h.getStartDate())
                .endDate(h.getEndDate())
                .type(h.getType())
                .statutory(h.getStatutory())
                .days(CalendarMath.days(h.getStartDate(), h.getEndDate()))
                .notes(h.getNotes())
                .build();
    }

    private AcademicSession load(UUID id) {
        // Tenant-scoped: an id from another tenant behaves like a missing one
        return sessionRepository.findByIdAndTenantId(id, requireTenant())
                .orElseThrow(() -> new ResourceNotFoundException("Academic session not found."));
    }

    private AcademicSession loadEditable(UUID id) {
        AcademicSession s = load(id);
        if (s.isArchived()) {
            throw new BusinessException("The " + s.getName() + " session is archived and read-only.");
        }
        return s;
    }

    private UUID requireTenant() {
        return tenantContext.getCurrentTenantId()
                .orElseThrow(() -> new AccessDeniedException("Your session is not linked to a tenant."));
    }

    private String userId() {
        return tenantContext.getCurrentUserId().orElse(null);
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
