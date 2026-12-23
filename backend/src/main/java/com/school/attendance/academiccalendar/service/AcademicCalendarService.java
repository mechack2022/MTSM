package com.school.attendance.academiccalendar.service;

import com.school.attendance.academiccalendar.dto.*;
import com.school.attendance.academiccalendar.entity.*;
import com.school.attendance.academiccalendar.repository.AcademicSessionRepository;
import com.school.attendance.academiccalendar.repository.AcademicTermRepository;
import com.school.attendance.academiccalendar.repository.CalendarHolidayRepository;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.common.exception.DuplicateResourceException;
import com.school.attendance.common.exception.FieldValidationException;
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
 *   <li>Date rules (session and term dates, no overlaps, mid-term breaks) are in
 *       {@link CalendarRules}; the client mirrors them.</li>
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
    private final CalendarScope calendarScope;
    private final com.school.attendance.tenant.repository.TenantRepository tenants;
    private final org.springframework.beans.factory.ObjectProvider<SessionUsage> sessionUsages;
    private final org.springframework.beans.factory.ObjectProvider<com.school.attendance.audit.service.AuditLogService> auditLogs;

    // =========================================================================
    // Queries
    // =========================================================================

    @Transactional(readOnly = true)
    public List<SessionResponse> listSessions(SessionStatus status) {
        UUID tenantId = requireTenant();
        // Tenant admin: the tenant calendar. School users: the sessions their school runs on
        List<AcademicSession> sessions = calendarScope.sessionsFor(tenantId, viewerSchool()).stream()
                .filter(s -> status == null || s.getStatus() == status)
                .toList();
        return toResponses(sessions);
    }

    @Transactional(readOnly = true)
    public SessionResponse getSession(UUID id) {
        return toResponses(List.of(load(id))).get(0);
    }

    /**
     * The calendar a user should see right now. School users get their school's own current
     * session if it has one, otherwise the tenant's ({@link CalendarScope}).
     */
    @Transactional(readOnly = true)
    public CalendarSummaryResponse summary() {
        UUID tenantId = requireTenant();
        UUID schoolId = viewerSchool();
        List<AcademicSession> scope = calendarScope.sessionsFor(tenantId, schoolId);
        Optional<AcademicSession> current = calendarScope.currentFor(tenantId, schoolId);
        String source = current.map(c -> c.getSchoolId() != null ? "SCHOOL" : "TENANT").orElse("TENANT");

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
                .startDue(calendarScope.startDue(tenantId, schoolId, java.time.LocalDate.now(java.time.ZoneId.of("Africa/Lagos"))).orElse(null))
                .build();
    }

    /**
     * School Settings → Academic Calendar: the sessions the school runs on (its own and the
     * tenant's, each marked by {@code schoolId}) and the tenant calendar for reference.
     */
    @Transactional(readOnly = true)
    public SchoolCalendarResponse schoolCalendar() {
        UUID tenantId = requireTenant();
        UUID schoolId = requireSchool();
        List<AcademicSession> own = calendarScope.ownSessions(tenantId, schoolId);
        return SchoolCalendarResponse.builder()
                .schoolId(schoolId)
                .usesOwnCalendar(own.stream().anyMatch(x -> !x.isArchived()))
                .sessions(toResponses(calendarScope.sessionsFor(tenantId, schoolId)))
                .tenantSessions(toResponses(sessionRepository.findByScope(tenantId, null)))
                .ownArchived(toResponses(sessionRepository.findByScope(tenantId, schoolId).stream()
                        .filter(x -> x.isArchived()).toList()))
                .build();
    }

    // =========================================================================
    // Sessions
    // =========================================================================

    /** A session of the tenant calendar (tenant admin). */
    @Transactional
    public SessionResponse createSession(SessionRequest request) {
        if (!tenantContext.isTenantAdmin()) {
            throw new AccessDeniedException("Only the tenant admin can add sessions to the tenant calendar.");
        }
        return createIn(null, request);
    }

    /** A session of the school's own calendar (school admin, school from the token). */
    @Transactional
    public SessionResponse createSchoolSession(SessionRequest request) {
        if ("ENFORCE".equals(calendarPolicy(requireTenant()))) {
            throw new BusinessException("Your group requires every school to use the group calendar, so schools can't add their own sessions. Ask the Tenant Admin.");
        }
        return createIn(requireSchool(), request);
    }

    /**
     * The school goes back to the tenant calendar. Its own sessions that were never used are
     * deleted; the current one is archived and marked returned, so the tenant's session for
     * those dates applies again. Earlier, finished sessions stay: they describe past years.
     */
    @Transactional
    public SchoolCalendarResponse returnToTenantCalendar() {
        returnToTenant(requireTenant(), requireSchool(), userId());
        return schoolCalendar();
    }

    /** Moves one school back onto the group calendar (also used when the tenant enforces it). Returns the sessions archived. */
    int returnToTenant(UUID tenantId, UUID schoolId, String user) {
        LocalDate today = CalendarMath.today();
        int deleted = 0, returned = 0;
        for (AcademicSession s : calendarScope.ownSessions(tenantId, schoolId)) {
            if (s.getStatus() == SessionStatus.ARCHIVED) continue;
            // Unused and never current: nothing refers to it, so it goes
            if (!s.wasEverActivated() && usesOf(s) == null) {
                holidayRepository.deleteAllBySession(s.getId());
                termRepository.deleteAllBySession(s.getId());
                sessionRepository.delete(s);
                deleted++;
                continue;
            }
            s.setStatus(SessionStatus.ARCHIVED);
            s.setArchivedAt(LocalDateTime.now());
            s.setArchivedBy(user);
            s.setReturnedToTenantOn(today);
            s.touch(user);
            sessionRepository.save(s);
            returned++;
        }
        log.info("School {} returned to the tenant calendar ({} session(s) archived, {} deleted)", schoolId, returned, deleted);
        return returned;
    }

    /** "ENFORCE" when schools must use the group calendar, else "ALLOW". */
    @Transactional(readOnly = true)
    public String calendarPolicy(UUID tenantId) {
        return tenants.findById(tenantId).map(t -> "ENFORCE".equals(t.getCalendarPolicy()) ? "ENFORCE" : "ALLOW").orElse("ALLOW");
    }

    /**
     * Tenant Admin: may schools keep their own calendar? Enforcing moves every school with its
     * own calendar back onto the group calendar (their used sessions are archived, never deleted).
     * Returns how many schools were moved.
     */
    @Transactional
    public int setCalendarPolicy(String policy) {
        if (!tenantContext.isTenantAdmin()) throw new AccessDeniedException("Only the tenant admin sets the calendar policy.");
        String p = policy == null ? "" : policy.trim().toUpperCase(Locale.ROOT);
        if (!p.equals("ALLOW") && !p.equals("ENFORCE")) throw new BusinessException("The policy is ALLOW or ENFORCE.");
        UUID tenantId = requireTenant();
        var tenant = tenants.findById(tenantId).orElseThrow(() -> new BusinessException("Tenant not found."));
        tenant.setCalendarPolicy(p);
        tenants.save(tenant);
        int moved = 0;
        if (p.equals("ENFORCE")) {
            Set<UUID> schools = sessionRepository.findAll().stream()
                    .filter(x -> tenantId.equals(x.getTenantId()) && x.getSchoolId() != null
                            && x.getStatus() != SessionStatus.ARCHIVED && !x.isReturnedToTenant())
                    .map(AcademicSession::getSchoolId).collect(Collectors.toSet());
            for (UUID school : schools) {
                returnToTenant(tenantId, school, userId());
                moved++;
            }
        }
        log.info("Tenant {} calendar policy {} ({} school(s) moved to the group calendar)", tenantId, p, moved);
        return moved;
    }

    private SessionResponse createIn(UUID schoolId, SessionRequest request) {
        UUID tenantId = requireTenant();
        String user = userId();
        List<AcademicSession> existing = sameCalendar(tenantId, schoolId);

        Validated v = validate(request, existing, null);
        boolean historical = Boolean.TRUE.equals(request.getHistorical());
        if (historical) requireEndedBeforeToday(v.end);

        AcademicSession session = sessionRepository.save(AcademicSession.builder()
                .tenantId(tenantId)
                .schoolId(schoolId)
                .name(v.name)
                .label(v.label)
                .startDate(v.start)
                .endDate(v.end)
                // A past session is a record of an earlier year: archived from the start
                .status(historical ? SessionStatus.ARCHIVED : SessionStatus.UPCOMING)
                .historical(historical ? true : null)
                .archivedAt(historical ? LocalDateTime.now() : null)
                .archivedBy(historical ? user : null)
                .inheritStatutoryHolidays(!historical && !Boolean.FALSE.equals(request.getInheritStatutoryHolidays()))
                .notes(blankToNull(request.getNotes()))
                .revision(1L)
                .createdBy(user)
                .build());
        saveTerms(session, request.getTerms());

        if (Boolean.TRUE.equals(session.getInheritStatutoryHolidays())) {
            generateStatutory(session, user);
        }
        if (!historical && Boolean.TRUE.equals(request.getMakeCurrent())) {
            activateInternal(session, existing, user);
        }
        log.info("Tenant {} {} created academic session {} ({})", tenantId,
                schoolId == null ? "calendar" : "school " + schoolId, session.getName(), session.getStatus());
        return getSession(session.getId());
    }

    @Transactional
    public SessionResponse updateSession(UUID id, SessionRequest request) {
        AcademicSession session = loadEditable(id);
        List<AcademicSession> others = sameCalendar(session.getTenantId(), session.getSchoolId());
        Validated v = validate(request, others, session.getId());
        if (session.isHistorical()) requireEndedBeforeToday(v.end);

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
        AcademicSession session = loadManaged(id);
        if (session.getStatus() == SessionStatus.CURRENT) return getSession(id);
        if (session.isArchived()) {
            throw new BusinessException("Archived sessions can't be made current.");
        }
        List<AcademicSession> scope = sameCalendar(session.getTenantId(), session.getSchoolId());
        activateInternal(session, scope, userId());
        return getSession(id);
    }

    @Transactional
    public SessionResponse archive(UUID id) {
        AcademicSession session = loadManaged(id);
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
        AcademicSession session = loadManaged(id);
        if (session.getStatus() == SessionStatus.CURRENT || session.wasEverActivated()) {
            throw new BusinessException("'" + session.getName() + "' has been in use, so records may reference it. "
                    + "Archive it instead.");
        }
        String uses = usesOf(session);
        if (uses != null) {
            throw new BusinessException("'" + session.getName() + "' is used by " + uses + ", so it can't be deleted."
                    + (session.isHistorical() ? " Fix its dates instead." : " Archive it instead."));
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

        LocalDate start = r.getStartDate();
        LocalDate end = r.getEndDate();
        Map<String, String> errors = CalendarRules.check(y1, start, end, r.getTerms(), scope, selfId,
                AcademicCalendarService::termName);
        if (!errors.isEmpty()) {
            throw new FieldValidationException(errors);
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

    /**
     * Sessions whose start date has come, in a calendar with nothing current: they become current,
     * as if "Set as current" were pressed, and it is audited. A calendar where another session is
     * still current is left alone (its users see a warning instead). Run nightly and at start-up.
     */
    @Transactional
    public List<AcademicSession> autoStartDue(java.time.LocalDate today) {
        List<AcademicSession> started = new ArrayList<>();
        Map<String, List<AcademicSession>> calendars = sessionRepository.findAll().stream()
                .collect(Collectors.groupingBy(s -> s.getTenantId() + "|" + s.getSchoolId()));
        for (List<AcademicSession> rows : calendars.values()) {
            UUID tenantId = rows.get(0).getTenantId();
            UUID schoolId = rows.get(0).getSchoolId();
            List<AcademicSession> calendar = sameCalendar(tenantId, schoolId);
            // Nothing current where this calendar's users look: the group calendar itself, or what the school runs on
            boolean somethingCurrent = schoolId == null
                    ? calendar.stream().anyMatch(s -> s.getStatus() == SessionStatus.CURRENT)
                    : calendarScope.currentFor(tenantId, schoolId).isPresent();
            if (somethingCurrent) continue;
            Optional<AcademicSession> due = CalendarScope.dueToStart(calendar, today);
            if (due.isEmpty()) continue;
            AcademicSession s = due.get();
            activateInternal(s, calendar, "system");
            started.add(s);
            log.info("Session {} started automatically on its start date ({})", s.getName(), s.getStartDate());
            try {
                var auditLogService = auditLogs.getIfAvailable();
                if (auditLogService != null) auditLogService.createAuditLog(com.school.attendance.audit.dto.CreateAuditLogRequest.builder()
                        .tenantId(tenantId).schoolId(schoolId).userName("System").userRole("SYSTEM")
                        .category(com.school.attendance.audit.enums.AuditLogCategory.AUDIT_TRAIL)
                        .eventTitle("Academic session started automatically")
                        .eventDescription(s.getName() + " began on " + s.getStartDate() + " and nothing else was current, so it was set as current.")
                        .affectedEntity(s.getName()).affectedEntityType("ACADEMIC_SESSION")
                        .severity("INFO").isSystemGenerated(true)
                        .build());
            } catch (Exception e) {
                log.warn("Could not audit the automatic start of {}: {}", s.getName(), e.getMessage());
            }
        }
        return started;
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
                .returnedToTenantOn(s.getReturnedToTenantOn())
                .historical(s.isHistorical())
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

    /**
     * A session the caller may change: the tenant calendar for the tenant admin, the school's
     * own sessions for that school's admin. Anyone else gets 403.
     */
    private AcademicSession loadManaged(UUID id) {
        AcademicSession s = load(id);
        if (s.getSchoolId() == null) {
            if (!tenantContext.isTenantAdmin()) {
                throw new AccessDeniedException("This session belongs to the tenant calendar. Only the tenant admin can change it; "
                        + "your school can add its own sessions instead.");
            }
        } else if (!(tenantContext.isSchoolAdmin() && callerSchools().contains(s.getSchoolId()))) {
            throw new AccessDeniedException("This session belongs to a school's own calendar. Only that school's admin can change it.");
        }
        return s;
    }

    private AcademicSession loadEditable(UUID id) {
        AcademicSession s = loadManaged(id);
        // Past (historical) sessions stay editable so migration mistakes can be fixed
        if (s.isArchived() && !s.isHistorical()) {
            throw new BusinessException("The " + s.getName() + " session is archived and read-only.");
        }
        return s;
    }

    /** What outside the calendar uses the session ("2 intakes, 14 learners"), or null. */
    private String usesOf(AcademicSession s) {
        String uses = sessionUsages.orderedStream()
                .map(u -> u.describeUses(s.getId()))
                .filter(x -> x != null && !x.isBlank())
                .collect(Collectors.joining(", "));
        return uses.isEmpty() ? null : uses;
    }

    private static void requireEndedBeforeToday(LocalDate end) {
        LocalDate today = CalendarMath.today();
        if (!end.isBefore(today)) {
            throw new FieldValidationException(Map.of("endDate",
                    "A past session must have ended before today (" + CalendarRules.fmt(today) + "). "
                            + "For this or a coming year, add a normal session."));
        }
    }

    /** The sessions one calendar holds: the tenant's, or a school's own (returned ones left out). */
    private List<AcademicSession> sameCalendar(UUID tenantId, UUID schoolId) {
        return schoolId == null ? sessionRepository.findByScope(tenantId, null) : calendarScope.ownSessions(tenantId, schoolId);
    }

    /** The school whose calendar the caller sees; null for the tenant admin (tenant calendar). */
    private UUID viewerSchool() {
        if (tenantContext.isTenantAdmin()) return null;
        return callerSchools().stream().findFirst().orElse(null);
    }

    private List<UUID> callerSchools() {
        return tenantContext.getCurrentSchoolIds();
    }

    private UUID requireSchool() {
        UUID school = tenantContext.getCurrentSchoolId().or(() -> callerSchools().stream().findFirst())
                .orElseThrow(() -> new AccessDeniedException("Your sign-in is not linked to a school."));
        return school;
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
