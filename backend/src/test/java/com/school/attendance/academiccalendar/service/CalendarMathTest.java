package com.school.attendance.academiccalendar.service;

import com.school.attendance.academiccalendar.dto.SessionResponse;
import com.school.attendance.academiccalendar.entity.AcademicSession;
import com.school.attendance.academiccalendar.entity.AcademicTerm;
import com.school.attendance.academiccalendar.entity.SessionStatus;
import com.school.attendance.academiccalendar.entity.TermStatus;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

/** Pure unit tests: no Spring context, no database. */
class CalendarMathTest {

    private static final LocalDate T1_START = LocalDate.of(2024, 9, 2);
    private static final LocalDate T1_END = LocalDate.of(2024, 12, 13);

    @Test
    void weeksAndTermStatus() {
        assertEquals(15, CalendarMath.weeks(T1_START, T1_END));
        assertEquals(1, CalendarMath.weeks(T1_START, T1_START));
        assertEquals(TermStatus.UPCOMING, CalendarMath.termStatus(T1_START, T1_END, LocalDate.of(2024, 9, 1)));
        assertEquals(TermStatus.ACTIVE, CalendarMath.termStatus(T1_START, T1_END, T1_START));
        assertEquals(TermStatus.ACTIVE, CalendarMath.termStatus(T1_START, T1_END, T1_END));
        assertEquals(TermStatus.COMPLETED, CalendarMath.termStatus(T1_START, T1_END, T1_END.plusDays(1)));
    }

    @Test
    void weekOfAndProgress() {
        assertEquals(1, CalendarMath.weekOf(T1_START, T1_END, T1_START));
        assertEquals(2, CalendarMath.weekOf(T1_START, T1_END, T1_START.plusDays(7)));
        assertEquals(0, CalendarMath.weekOf(T1_START, T1_END, T1_START.minusDays(1)));
        assertEquals(15, CalendarMath.weekOf(T1_START, T1_END, T1_END.plusDays(30)));
        assertEquals(0, CalendarMath.percentElapsed(T1_START, T1_END, T1_START.minusDays(1)));
        assertEquals(100, CalendarMath.percentElapsed(T1_START, T1_END, T1_END.plusDays(1)));
        assertTrue(CalendarMath.percentElapsed(T1_START, T1_END, LocalDate.of(2024, 10, 23)) == 50);
    }

    @Test
    void easterDatesAreCorrect() {
        assertEquals(LocalDate.of(2024, 3, 31), CalendarMath.easterSunday(2024));
        assertEquals(LocalDate.of(2025, 4, 20), CalendarMath.easterSunday(2025));
        assertEquals(LocalDate.of(2026, 4, 5), CalendarMath.easterSunday(2026));
        assertEquals(LocalDate.of(2027, 3, 28), CalendarMath.easterSunday(2027));
    }

    @Test
    void statutoryHolidaysWithinSession() {
        List<StatutoryHolidays.Holiday> h = StatutoryHolidays.between(LocalDate.of(2024, 9, 2), LocalDate.of(2025, 7, 25));
        List<String> names = h.stream().map(StatutoryHolidays.Holiday::name).toList();
        assertEquals("Independence Day", names.get(0));
        assertTrue(names.containsAll(List.of("Christmas Day", "Boxing Day", "New Year's Day", "Good Friday",
                "Easter Monday", "Workers' Day", "Children's Day", "Democracy Day")));
        assertTrue(h.stream().anyMatch(x -> x.date().equals(LocalDate.of(2025, 4, 18)))); // Good Friday 2025
        assertFalse(names.contains("Independence Day") && names.indexOf("Independence Day") != names.lastIndexOf("Independence Day"));
        assertEquals(9, h.size());
    }

    @Test
    void currentSessionResponseComputesTermAndBreak() {
        UUID sid = UUID.randomUUID();
        AcademicSession s = AcademicSession.builder().id(sid).tenantId(UUID.randomUUID()).name("2024/2025")
                .label("2024/2025 Academic Session").startDate(T1_START).endDate(LocalDate.of(2025, 7, 25))
                .status(SessionStatus.CURRENT).inheritStatutoryHolidays(true).revision(1L).build();
        AcademicTerm t1 = term(sid, 1, T1_START, T1_END, LocalDate.of(2024, 10, 28), LocalDate.of(2024, 10, 31));
        AcademicTerm t2 = term(sid, 2, LocalDate.of(2025, 1, 6), LocalDate.of(2025, 4, 11), null, null);

        // During first term, outside mid-term
        SessionResponse r = AcademicCalendarService.toResponse(s, List.of(t1, t2), 3, LocalDate.of(2024, 10, 7));
        assertEquals(t1.getId(), r.getCurrentTermId());
        assertFalse(r.getOnBreak());
        assertEquals(TermStatus.ACTIVE, r.getTerms().get(0).getStatus());
        assertEquals(6, r.getTerms().get(0).getCurrentWeek());

        // Mid-term break
        assertTrue(AcademicCalendarService.toResponse(s, List.of(t1, t2), 3, LocalDate.of(2024, 10, 29)).getOnBreak());

        // Christmas holiday: between terms → next term is "current", on break
        SessionResponse xmas = AcademicCalendarService.toResponse(s, List.of(t1, t2), 3, LocalDate.of(2024, 12, 24));
        assertEquals(t2.getId(), xmas.getCurrentTermId());
        assertTrue(xmas.getOnBreak());
    }

    private static AcademicTerm term(UUID sessionId, int seq, LocalDate start, LocalDate end, LocalDate mtS, LocalDate mtE) {
        return AcademicTerm.builder().id(UUID.randomUUID()).sessionId(sessionId).sequence(seq)
                .name("Term " + seq).startDate(start).endDate(end).midTermStart(mtS).midTermEnd(mtE).build();
    }
}
