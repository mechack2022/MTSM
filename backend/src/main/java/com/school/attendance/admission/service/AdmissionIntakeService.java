package com.school.attendance.admission.service;

import com.school.attendance.academiccalendar.entity.AcademicSession;
import com.school.attendance.academiccalendar.entity.AcademicTerm;
import com.school.attendance.academiccalendar.entity.SessionStatus;
import com.school.attendance.academiccalendar.repository.AcademicSessionRepository;
import com.school.attendance.academiccalendar.repository.AcademicTermRepository;
import com.school.attendance.academiccalendar.service.CalendarMath;
import com.school.attendance.academiccalendar.service.CalendarScope;
import com.school.attendance.admission.dto.AdmissionRequests;
import com.school.attendance.admission.dto.AdmissionResponses;
import com.school.attendance.admission.entity.AdmissionIntake;
import com.school.attendance.admission.repository.AdmissionApplicationRepository;
import com.school.attendance.admission.repository.AdmissionIntakeRepository;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.common.exception.FieldValidationException;
import com.school.attendance.common.exception.ResourceNotFoundException;
import com.school.attendance.security.TenantContext;
import com.school.attendance.student.service.Actor;
import com.school.attendance.school.entity.School;
import com.school.attendance.school.enums.EducationalTier;
import com.school.attendance.school.repository.SchoolRepository;
import com.school.attendance.user.entity.SchoolSection;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Admission intakes of one school. An intake belongs to a session of the school's academic
 * calendar (the one {@link CalendarScope} says the school runs on) and a joining term:
 *
 * <ul>
 *   <li>a normal intake is for the current or an upcoming session, its joining term hasn't ended,
 *       and applications close by the end of that term;</li>
 *   <li>a legacy intake holds records from before the system: any session (past ones included),
 *       always closed, no dates, seats or tests.</li>
 * </ul>
 *
 * Lookups check the tenant as well as the school.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class AdmissionIntakeService {

    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("d MMM yyyy", Locale.ENGLISH);

    private final AdmissionIntakeRepository repository;
    private final AdmissionApplicationRepository applications;
    private final SchoolRepository schoolRepository;
    private final AdmissionAudit audit;
    private final CalendarScope calendarScope;
    private final AcademicSessionRepository sessionRepository;
    private final AcademicTermRepository termRepository;
    private final TenantContext tenantContext;

    @Transactional(readOnly = true)
    public List<AdmissionIntake> list(UUID schoolId) {
        return repository.findBySchoolIdOrderByOpensOnDesc(schoolId).stream().filter(this::inCallerTenant).toList();
    }

    @Transactional(readOnly = true)
    public AdmissionIntake get(UUID id, UUID schoolId) {
        return repository.findByIdAndSchoolId(id, schoolId).filter(this::inCallerTenant)
                .orElseThrow(() -> new ResourceNotFoundException("Intake not found"));
    }

    /** Responses with the session's status and the joining term filled in. */
    @Transactional(readOnly = true)
    public List<AdmissionResponses.Intake> responses(List<AdmissionIntake> intakes) {
        Set<UUID> sessionIds = intakes.stream().map(AdmissionIntake::getSessionId).filter(Objects::nonNull).collect(Collectors.toSet());
        Set<UUID> termIds = intakes.stream().map(AdmissionIntake::getTermId).filter(Objects::nonNull).collect(Collectors.toSet());
        Map<UUID, AcademicSession> sessions = sessionRepository.findAllById(sessionIds).stream()
                .collect(Collectors.toMap(AcademicSession::getId, Function.identity()));
        Map<UUID, AcademicTerm> terms = termRepository.findAllById(termIds).stream()
                .collect(Collectors.toMap(AcademicTerm::getId, Function.identity()));
        return intakes.stream()
                .map(i -> AdmissionResponses.Intake.of(i, sessions.get(i.getSessionId()), terms.get(i.getTermId())))
                .toList();
    }

    public AdmissionResponses.Intake response(AdmissionIntake i) {
        return responses(List.of(i)).get(0);
    }

    public AdmissionIntake create(UUID tenantId, UUID schoolId, AdmissionRequests.SaveIntake r, Actor actor) {
        AdmissionIntake intake = AdmissionIntake.builder().tenantId(tenantId).schoolId(schoolId).build();
        apply(intake, r);
        AdmissionIntake saved = repository.save(intake);
        if (!saved.getSeats().isEmpty()) {
            audit.intake(tenantId, schoolId, saved.getId(), saved.getName(), "Admission seats set", seatText(saved), AdmissionAudit.By.of(actor));
        }
        return saved;
    }

    public AdmissionIntake update(UUID id, UUID schoolId, AdmissionRequests.SaveIntake r, Actor actor) {
        AdmissionIntake intake = get(id, schoolId);
        String before = seatText(intake);
        apply(intake, r);
        AdmissionIntake saved = repository.save(intake);
        String after = seatText(saved);
        if (!before.equals(after)) {
            audit.intake(saved.getTenantId(), schoolId, saved.getId(), saved.getName(), "Admission seats changed",
                    "Was: " + before + ". Now: " + after, AdmissionAudit.By.of(actor));
        }
        return saved;
    }

    /**
     * The intake's name: session, joining term and kind, then the label if any.
     * "2027/2028 First Term Intake", "2027/2028 Second Term Intake – Second batch",
     * "2019/2020 First Term Admissions (imported)".
     */
    public static String nameFor(String session, String term, boolean legacy, String label) {
        String base = session + " " + term + (legacy ? " Admissions (imported)" : " Intake");
        return label == null || label.isBlank() ? base : base + " – " + label.trim();
    }

    /**
     * Words from an old free-text name worth keeping as the label: what's left after taking out
     * the session, the term's words and "intake"/"session"/"term". "2027/2028 second batch admission
     * intake" → "Second batch admission"; "2027/2028 First Intake" (First Term) → null.
     */
    public static String labelFromOldName(String oldName, String session, String term) {
        if (oldName == null) return null;
        String s = oldName.replace(session, " ");
        Set<String> drop = new HashSet<>(List.of("intake", "intakes", "session", "term", "-", "–", "·", "(", ")"));
        for (String w : term.toLowerCase(Locale.ROOT).split("\\s+")) drop.add(w);
        String kept = Arrays.stream(s.trim().split("\\s+"))
                .filter(w -> !w.isBlank() && !drop.contains(w.toLowerCase(Locale.ROOT)))
                .collect(Collectors.joining(" "));
        if (kept.isBlank()) return null;
        kept = kept.length() > 60 ? kept.substring(0, 60).trim() : kept;
        return Character.toUpperCase(kept.charAt(0)) + kept.substring(1);
    }

    /** The session just before this one in the school's calendar, if there is one. */
    static Optional<AcademicSession> sessionBefore(List<AcademicSession> calendar, AcademicSession session) {
        return calendar.stream()
                .filter(s -> s.getStartDate() != null && session.getStartDate() != null && s.getStartDate().isBefore(session.getStartDate()))
                .max(Comparator.comparing(AcademicSession::getStartDate));
    }

    /** The first day an intake may open: the start of the session before, else 12 months before the term. */
    static LocalDate earliestOpening(List<AcademicSession> calendar, AcademicSession session, AcademicTerm term) {
        return sessionBefore(calendar, session).map(AcademicSession::getStartDate).orElse(term.getStartDate().minusMonths(12));
    }

    private static String earliestReason(List<AcademicSession> calendar, AcademicSession session) {
        return sessionBefore(calendar, session)
                .map(p -> "the start of the " + p.getName() + " session (admissions can run during the session before)")
                .orElse("12 months before the joining term starts (there's no earlier session in the calendar)");
    }

    /** Applicants can only be registered, and test papers set, in a normal intake. */
    public static void requireNotLegacy(AdmissionIntake intake, String what) {
        if (intake.isLegacy()) {
            throw new BusinessException(intake.getName() + " is a legacy intake for records from before the system, so " + what
                    + " can't be added to it.");
        }
    }

    private boolean inCallerTenant(AdmissionIntake i) {
        return tenantContext.getCurrentTenantId().map(t -> t.equals(i.getTenantId())).orElse(true);
    }

    private static String seatText(AdmissionIntake i) {
        String seats = i.getSeats() == null || i.getSeats().isEmpty() ? "no seat limits"
                : new java.util.TreeMap<>(i.getSeats()).entrySet().stream().map(e -> e.getKey() + " " + e.getValue()).collect(java.util.stream.Collectors.joining(", "));
        return seats + (i.isAutoOffer() ? "; freed seats offered automatically" : "");
    }

    private void apply(AdmissionIntake intake, AdmissionRequests.SaveIntake r) {
        boolean legacy = Boolean.TRUE.equals(r.legacy());
        Map<String, String> errors = new LinkedHashMap<>();

        // ---- Session and joining term, from the calendar this school runs on
        List<AcademicSession> calendar = calendarScope.sessionsFor(intake.getTenantId(), intake.getSchoolId());
        AcademicSession session = calendar.stream()
                .filter(s -> s.getId().equals(r.sessionId())).findFirst()
                .orElseThrow(() -> new FieldValidationException(Map.of("sessionId", "Pick a session from your school's academic calendar.")));
        List<AcademicTerm> terms = termRepository.findBySessionIdOrderBySequenceAsc(session.getId());
        if (terms.isEmpty()) {
            throw new FieldValidationException(Map.of("sessionId",
                    "The " + session.getName() + " session has no terms yet. Add them in the Academic Calendar first."));
        }
        AcademicTerm term = r.termId() == null ? terms.get(0) : terms.stream().filter(t -> t.getId().equals(r.termId())).findFirst()
                .orElseThrow(() -> new FieldValidationException(Map.of("termId", "Pick a term of the " + session.getName() + " session.")));

        // Applicants already registered expect this session: it can't move under them
        boolean hasApplicants = intake.getId() != null && !applications.findByIntakeId(intake.getId()).isEmpty();
        if (hasApplicants && intake.getSessionId() != null && !intake.getSessionId().equals(session.getId())) {
            errors.put("sessionId", "Applicants are already registered in this intake, so its session can't change.");
        }
        if (hasApplicants && intake.isLegacy() != legacy) {
            errors.put("legacy", "Applicants are already registered in this intake, so it can't switch between legacy and normal.");
        }

        LocalDate opens = r.opensOn();
        LocalDate closes = r.closesOn();
        if (!legacy) {
            if (session.getStatus() == SessionStatus.ARCHIVED) {
                errors.put("sessionId", "The " + session.getName() + " session is over. Pick the current or an upcoming session, "
                        + "or mark this a legacy intake for records from before the system.");
            } else if (term.getEndDate().isBefore(CalendarMath.today())) {
                errors.put("termId", term.getName() + " of " + session.getName() + " has already ended. Pick a later term.");
            }
            if (opens == null) errors.put("opensOn", "Enter the opening date.");
            if (closes == null) errors.put("closesOn", "Enter the closing date.");
            // Admissions run ahead of the term: an intake may open from the start of the session
            // before (or, with none in the calendar, 12 months before the term), and by the term's end
            LocalDate earliest = earliestOpening(calendar, session, term);
            if (opens != null) {
                if (opens.isBefore(earliest)) {
                    errors.put("opensOn", "The intake can't open before " + earliest.format(DAY) + ", "
                            + earliestReason(calendar, session) + ".");
                } else if (opens.isAfter(term.getEndDate())) {
                    errors.put("opensOn", "The intake must open by the end of " + term.getName() + " ("
                            + term.getEndDate().format(DAY) + ").");
                }
            }
            if (opens != null && closes != null) {
                if (closes.isBefore(opens)) {
                    errors.put("closesOn", "The closing date must be on or after the opening date.");
                } else if (closes.isAfter(term.getEndDate())) {
                    errors.put("closesOn", "Applications must close by the end of " + term.getName() + " ("
                            + term.getEndDate().format(DAY) + "), the term applicants join.");
                }
            }
            if (r.status() == AdmissionIntake.Status.OPEN && closes != null && closes.isBefore(CalendarMath.today())) {
                errors.put("status", "The closing date has passed, so the intake can't be open. Move the closing date or close it.");
            }
        } else if (opens != null && closes != null && closes.isBefore(opens)) {
            errors.put("closesOn", "The closing date must be on or after the opening date.");
        }

        School school = schoolRepository.findById(intake.getSchoolId()).orElseThrow(() -> new ResourceNotFoundException("School not found"));
        for (SchoolSection s : r.sections()) {
            if (!school.getEducationalTiers().contains(EducationalTier.valueOf(s.name()))) {
                errors.put("sections", school.getName() + " does not offer the " + s.getDisplayName() + " tier.");
            }
        }
        // ---- The name comes from the session and term; the label only tells intakes apart
        String label = r.label() == null || r.label().isBlank() ? null : r.label().trim().replaceAll("\\s+", " ");
        if (label != null) {
            if (label.matches(".*\\d{4}\\s*/\\s*\\d{4}.*")) {
                errors.put("label", "Leave the session out of the label: it's added from the calendar.");
            } else if (label.toLowerCase(Locale.ROOT).contains(term.getName().toLowerCase(Locale.ROOT))) {
                errors.put("label", "Leave the term out of the label: it's added from the joining term.");
            }
        }
        String name = nameFor(session.getName(), term.getName(), legacy, label);
        boolean taken = repository.findBySchoolIdOrderByOpensOnDesc(intake.getSchoolId()).stream()
                .anyMatch(o -> !Objects.equals(o.getId(), intake.getId()) && o.getName().equalsIgnoreCase(name));
        if (taken) {
            errors.put("label", "Another intake is already called \"" + name + "\" (same session and joining term). "
                    + "Pick a different joining term, or add a label to tell them apart, e.g. Second batch.");
        }
        if (!errors.isEmpty()) throw new FieldValidationException(errors);

        intake.setName(name);
        intake.setLabel(label);
        intake.setSession(session.getName());
        intake.setSessionId(session.getId());
        intake.setTermId(term.getId());
        intake.setLegacy(legacy ? true : null);
        intake.setSections(r.sections().stream().distinct().toList());
        intake.setOpensOn(opens);
        intake.setClosesOn(closes);
        // A legacy intake is a record of the past: closed, no seats
        intake.setStatus(legacy ? AdmissionIntake.Status.CLOSED : r.status());
        java.util.Map<String, Integer> seats = new java.util.HashMap<>();
        if (!legacy && r.seats() != null) {
            r.seats().forEach((level, n) -> {
                if (n == null) return;
                String canonical = AdmissionLevels.canonical(null, level);
                SchoolSection section = AdmissionLevels.sectionOf(canonical);
                if (section == null || !intake.getSections().contains(section)) {
                    throw new BusinessException(canonical + " is not in a tier this intake accepts.");
                }
                seats.put(canonical, n);
            });
        }
        intake.setSeats(seats);
        intake.setAutoOffer(!legacy && Boolean.TRUE.equals(r.autoOffer()));
    }
}
