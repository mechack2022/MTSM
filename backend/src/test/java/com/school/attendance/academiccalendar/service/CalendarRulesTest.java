package com.school.attendance.academiccalendar.service;

import com.school.attendance.academiccalendar.dto.TermRequest;
import com.school.attendance.academiccalendar.entity.AcademicSession;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/** Pure unit tests for the session and term date rules. */
class CalendarRulesTest {

    private static final String[] NAMES = {"First Term", "Second Term", "Third Term"};
    private static final LocalDate S = d("2026-09-07");
    private static final LocalDate E = d("2027-07-23");

    private static LocalDate d(String iso) {
        return LocalDate.parse(iso);
    }

    private static TermRequest term(String start, String end, String midStart, String midEnd) {
        return TermRequest.builder()
                .startDate(start == null ? null : d(start))
                .endDate(end == null ? null : d(end))
                .midTermStart(midStart == null ? null : d(midStart))
                .midTermEnd(midEnd == null ? null : d(midEnd))
                .build();
    }

    /** A valid three-term year with gaps between terms. */
    private static List<TermRequest> goodTerms() {
        return new ArrayList<>(List.of(
                term("2026-09-07", "2026-12-18", "2026-10-26", "2026-10-30"),
                term("2027-01-11", "2027-04-09", "2027-02-22", "2027-02-26"),
                term("2027-04-26", "2027-07-23", null, null)));
    }

    private static Map<String, String> check(LocalDate start, LocalDate end, List<TermRequest> terms,
                                             List<AcademicSession> others) {
        return CalendarRules.check(2026, start, end, terms, others, null, (t, i) -> NAMES[i]);
    }

    @Test
    void aValidYearWithGapsAndAnyTermLengthPasses() {
        assertThat(check(S, E, goodTerms(), List.of())).isEmpty();

        // An eight-week term and a sixteen-week term are both fine: lengths aren't fixed
        List<TermRequest> terms = goodTerms();
        terms.set(0, term("2026-09-07", "2026-10-30", null, null));
        terms.set(1, term("2026-11-09", "2027-02-26", null, null));
        assertThat(check(S, E, terms, List.of())).isEmpty();
    }

    @Test
    void sessionDatesAreRequiredAndEndMustBeAfterStart() {
        Map<String, String> missing = check(null, null, goodTerms(), List.of());
        assertThat(missing).containsKeys("startDate", "endDate");

        assertThat(check(S, S, goodTerms(), List.of()))
                .containsEntry("endDate", "Session end date must be after the start date.");
    }

    @Test
    void sessionDatesStayWithinTheSessionYears() {
        // 2026/2027 can't end in 2037 or start in 2025
        Map<String, String> errors = check(d("2025-12-01"), d("2037-07-23"), goodTerms(), List.of());
        assertThat(errors.get("startDate")).startsWith("Session start date must fall within the session's years");
        assertThat(errors.get("endDate")).contains("runs from 1 Jan 2026 to 31 Dec 2027");
    }

    @Test
    void sessionsOfTheSameCalendarMustNotOverlap() {
        AcademicSession previous = AcademicSession.builder().id(UUID.randomUUID()).name("2025/2026")
                .startDate(d("2025-09-08")).endDate(d("2026-09-07")).build();
        Map<String, String> errors = check(S, E, goodTerms(), List.of(previous));
        assertThat(errors.get("startDate")).contains("overlap the 2025/2026 session");

        // Editing a session never clashes with itself
        assertThat(CalendarRules.check(2025, previous.getStartDate(), previous.getEndDate(),
                List.of(term("2025-09-08", "2025-12-12", null, null)), List.of(previous), previous.getId(),
                (t, i) -> NAMES[i])).isEmpty();
    }

    @Test
    void termsNeedDatesAndEndAfterStart() {
        List<TermRequest> terms = goodTerms();
        terms.set(0, term(null, null, null, null));
        terms.set(2, term("2027-05-03", "2027-05-03", null, null));
        Map<String, String> errors = check(S, E, terms, List.of());
        assertThat(errors).containsKeys("terms[0].startDate", "terms[0].endDate");
        assertThat(errors.get("terms[2].endDate")).isEqualTo("Third Term: end date must be after the start date.");
    }

    @Test
    void termsMustStayInsideTheSession() {
        List<TermRequest> terms = goodTerms();
        terms.set(0, term("2026-09-01", "2026-12-18", null, null));
        terms.set(2, term("2027-04-26", "2027-07-30", null, null));
        Map<String, String> errors = check(S, E, terms, List.of());
        assertThat(errors.get("terms[0].startDate")).contains("can't start before the session starts");
        assertThat(errors.get("terms[2].endDate")).contains("must end on or before the session end date");
    }

    @Test
    void eachTermStartsAfterThePreviousOneEnds() {
        List<TermRequest> terms = goodTerms();
        terms.set(1, term("2026-12-18", "2027-04-09", null, null));   // same day First Term ends
        terms.set(2, term("2027-04-01", "2027-07-23", null, null));   // overlaps Second Term
        Map<String, String> errors = check(S, E, terms, List.of());
        assertThat(errors.get("terms[1].startDate")).isEqualTo("Second Term must start after First Term ends (18 Dec 2026).");
        assertThat(errors.get("terms[2].startDate")).isEqualTo("Third Term must start after Second Term ends (9 Apr 2027).");
    }

    @Test
    void midTermBreakIsOptionalButMustSitInsideTheTerm() {
        List<TermRequest> terms = goodTerms();
        terms.set(0, term("2026-09-07", "2026-12-18", "2026-10-26", null));
        terms.set(1, term("2027-01-11", "2027-04-09", "2027-01-11", "2027-04-09"));
        terms.set(2, term("2027-04-26", "2027-07-23", "2027-06-18", "2027-06-14"));
        Map<String, String> errors = check(S, E, terms, List.of());
        assertThat(errors).containsKey("terms[0].midTermEnd");
        assertThat(errors.get("terms[1].midTermStart")).contains("must start after the term starts");
        assertThat(errors.get("terms[1].midTermEnd")).contains("must end before the term ends");
        assertThat(errors.get("terms[2].midTermEnd")).contains("ends before it starts");
    }
}
