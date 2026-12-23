package com.school.attendance.attendance.service;

import com.school.attendance.academiccalendar.service.CalendarScope;
import com.school.attendance.academiccalendar.entity.AcademicSession;
import com.school.attendance.academiccalendar.entity.AcademicTerm;
import com.school.attendance.academiccalendar.entity.CalendarHoliday;
import com.school.attendance.academiccalendar.entity.HolidayType;
import com.school.attendance.academiccalendar.repository.AcademicTermRepository;
import com.school.attendance.academiccalendar.repository.CalendarHolidayRepository;
import com.school.attendance.academiccalendar.service.CalendarMath;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.*;

/**
 * Which days the school is open, from the academic calendar: inside a term, not a weekend,
 * not the mid-term break and not a holiday or break. School events and exam periods are
 * school days (registers are taken). A school's own calendar is used for dates it covers,
 * otherwise the tenant's. Shared by student and (later) staff attendance.
 */
@Component
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class SchoolDays {

    /** Holiday types that close the school. */
    static final Set<HolidayType> CLOSED = EnumSet.of(HolidayType.PUBLIC_HOLIDAY, HolidayType.STATE_HOLIDAY, HolidayType.SCHOOL_BREAK);

    private final AcademicTermRepository termRepository;
    private final CalendarHolidayRepository holidayRepository;
    private final CalendarScope calendarScope;

    public record Term(UUID id, String name, String session, LocalDate start, LocalDate end, LocalDate midStart, LocalDate midEnd, UUID sessionId) {
        boolean contains(LocalDate d) {
            return !d.isBefore(start) && !d.isAfter(end);
        }
    }

    /** {@code closedReason} is null on a school day. */
    public record Day(LocalDate date, boolean schoolDay, String closedReason, Term term) {}

    public Calendar calendar(UUID tenantId, UUID schoolId) {
        // One list: the school's own sessions where it has them, the tenant's elsewhere
        return new Calendar(load(calendarScope.sessionsFor(tenantId, schoolId)), new Scope(List.of(), Map.of()));
    }

    private Scope load(List<AcademicSession> sessions) {
        // Archived sessions are kept: they still describe past days
        if (sessions.isEmpty()) return new Scope(List.of(), Map.of());
        Map<UUID, String> names = new HashMap<>();
        sessions.forEach(s -> names.put(s.getId(), s.getName()));
        List<Term> terms = termRepository.findBySessionIdInOrderBySequenceAsc(names.keySet()).stream()
                .filter(t -> t.getStartDate() != null && t.getEndDate() != null)
                .map(t -> term(t, names.get(t.getSessionId())))
                .sorted(Comparator.comparing(Term::start))
                .toList();
        Map<UUID, List<CalendarHoliday>> holidays = new HashMap<>();
        for (UUID id : names.keySet()) holidays.put(id, holidayRepository.findBySessionIdOrderByStartDateAsc(id));
        return new Scope(terms, holidays);
    }

    private static Term term(AcademicTerm t, String session) {
        return new Term(t.getId(), t.getName(), session, t.getStartDate(), t.getEndDate(), t.getMidTermStart(), t.getMidTermEnd(), t.getSessionId());
    }

    private record Scope(List<Term> terms, Map<UUID, List<CalendarHoliday>> holidays) {
        Optional<Term> termOf(LocalDate d) {
            return terms.stream().filter(t -> t.contains(d)).findFirst();
        }
    }

    /** A school's calendar, loaded once and asked about many days. */
    public static final class Calendar {
        private final Scope school;
        private final Scope tenant;

        Calendar(Scope school, Scope tenant) {
            this.school = school;
            this.tenant = tenant;
        }

        private Optional<Map.Entry<Scope, Term>> find(LocalDate d) {
            Optional<Term> t = school.termOf(d);
            if (t.isPresent()) return Optional.of(Map.entry(school, t.get()));
            return tenant.termOf(d).map(x -> Map.entry(tenant, x));
        }

        public Optional<Term> termOf(LocalDate d) {
            return find(d).map(Map.Entry::getValue);
        }

        public Day day(LocalDate d) {
            Optional<Map.Entry<Scope, Term>> found = find(d);
            if (found.isEmpty()) return new Day(d, false, "Not in a term: the school is on holiday between terms.", null);
            Term term = found.get().getValue();
            if (d.getDayOfWeek() == DayOfWeek.SATURDAY || d.getDayOfWeek() == DayOfWeek.SUNDAY) {
                return new Day(d, false, "Weekend: no school.", term);
            }
            if (term.midStart() != null && term.midEnd() != null && !d.isBefore(term.midStart()) && !d.isAfter(term.midEnd())) {
                return new Day(d, false, "Mid-term break.", term);
            }
            for (CalendarHoliday h : found.get().getKey().holidays().getOrDefault(term.sessionId(), List.of())) {
                if (h.getType() != null && CLOSED.contains(h.getType()) && !d.isBefore(h.getStartDate())
                        && !d.isAfter(h.getEndDate() == null ? h.getStartDate() : h.getEndDate())) {
                    return new Day(d, false, h.getName() + ": no school.", term);
                }
            }
            return new Day(d, true, null, term);
        }

        /** School days from {@code from} to {@code to}, both included. */
        public List<LocalDate> schoolDays(LocalDate from, LocalDate to) {
            List<LocalDate> days = new ArrayList<>();
            for (LocalDate d = from; !d.isAfter(to); d = d.plusDays(1)) {
                if (day(d).schoolDay()) days.add(d);
            }
            return days;
        }

        /** The term today is in, else the latest term that has started (for "this term" figures). */
        public Optional<Term> currentOrLast(LocalDate today) {
            Optional<Term> now = termOf(today);
            if (now.isPresent()) return now;
            return java.util.stream.Stream.concat(school.terms().stream(), tenant.terms().stream())
                    .filter(t -> !t.start().isAfter(today))
                    .max(Comparator.comparing(Term::start));
        }

        /** The most recent school day on or before {@code d} within the last 30 days, or {@code d}. */
        public LocalDate lastSchoolDayOnOrBefore(LocalDate d) {
            for (int i = 0; i < 30; i++) {
                LocalDate x = d.minusDays(i);
                if (day(x).schoolDay()) return x;
            }
            return d;
        }
    }

    public static LocalDate today() {
        return CalendarMath.today();
    }
}
