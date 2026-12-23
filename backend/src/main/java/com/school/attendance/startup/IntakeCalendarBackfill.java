package com.school.attendance.startup;

import com.school.attendance.academiccalendar.entity.AcademicSession;
import com.school.attendance.academiccalendar.entity.AcademicTerm;
import com.school.attendance.academiccalendar.repository.AcademicTermRepository;
import com.school.attendance.academiccalendar.service.CalendarScope;
import com.school.attendance.admission.entity.AdmissionIntake;
import com.school.attendance.admission.repository.AdmissionIntakeRepository;
import com.school.attendance.admission.service.AdmissionIntakeService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

/**
 * Intakes are now linked to a calendar session and joining term. On every start, idempotently:
 *
 * <ol>
 *   <li>lets {@code opens_on} / {@code closes_on} be null (legacy intakes have no dates; ddl-auto
 *       update never drops a NOT NULL);</li>
 *   <li>links each intake made before the change to the session of the same name in the calendar
 *       its school runs on, starting in that session's first term. An intake whose session isn't
 *       in the calendar stays unlinked: it keeps working, and must be given a session when next
 *       edited.</li>
 *   <li>gives each linked intake whose name was typed by hand the built name (session, joining
 *       term, kind), keeping the distinguishing words of the old name as its label.</li>
 * </ol>
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class IntakeCalendarBackfill {

    private final JdbcTemplate jdbcTemplate;
    private final AdmissionIntakeRepository intakes;
    private final CalendarScope calendarScope;
    private final AcademicTermRepository terms;

    @EventListener(ApplicationReadyEvent.class)
    @Order(5)
    @Transactional
    public void backfill() {
        jdbcTemplate.execute("ALTER TABLE admission_intakes ALTER COLUMN opens_on DROP NOT NULL");
        jdbcTemplate.execute("ALTER TABLE admission_intakes ALTER COLUMN closes_on DROP NOT NULL");

        int linked = 0, unlinked = 0;
        for (AdmissionIntake i : intakes.findBySessionIdIsNull()) {
            Optional<AcademicSession> session = calendarScope.sessionsFor(i.getTenantId(), i.getSchoolId()).stream()
                    .filter(s -> s.getName().equals(i.getSession())).findFirst();
            List<AcademicTerm> sessionTerms = session.map(s -> terms.findBySessionIdOrderBySequenceAsc(s.getId())).orElse(List.of());
            if (session.isEmpty() || sessionTerms.isEmpty()) {
                unlinked++;
                log.warn("Intake '{}' ({}) has no {} session with terms in its school's calendar; left unlinked",
                        i.getName(), i.getId(), i.getSession());
                continue;
            }
            i.setSessionId(session.get().getId());
            i.setTermId(sessionTerms.get(0).getId());
            intakes.save(i);
            linked++;
        }
        if (linked + unlinked > 0) {
            log.info("Intake calendar backfill: {} linked to their session, {} left unlinked", linked, unlinked);
        }

        int renamed = 0;
        for (AdmissionIntake i : intakes.findAll()) {
            if (i.getSessionId() == null || i.getTermId() == null || i.getLabel() != null) continue;
            Optional<AcademicTerm> term = terms.findById(i.getTermId());
            if (term.isEmpty()) continue;
            String built = AdmissionIntakeService.nameFor(i.getSession(), term.get().getName(), i.isLegacy(), null);
            if (built.equals(i.getName())) continue;
            String label = AdmissionIntakeService.labelFromOldName(i.getName(), i.getSession(), term.get().getName());
            String name = AdmissionIntakeService.nameFor(i.getSession(), term.get().getName(), i.isLegacy(), label);
            log.info("Intake '{}' renamed to '{}'", i.getName(), name);
            i.setLabel(label);
            i.setName(name);
            intakes.save(i);
            renamed++;
        }
        if (renamed > 0) log.info("Intake names: {} built from their session and term", renamed);
    }
}
