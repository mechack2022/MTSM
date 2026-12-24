package com.school.attendance.student.service;

import org.junit.jupiter.api.Test;

import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;

/** A new learner is in their class from the day they are enrolled, never from earlier in the term. */
class LearnerStartTest {

    final LocalDate today = LocalDate.of(2026, 12, 24);

    @Test
    void midTerm_theyStartToday() {
        assertThat(LearnerPlacements.startFor(LocalDate.of(2026, 9, 7), today)).isEqualTo(today);
    }

    @Test
    void beforeTheTerm_theyStartOnItsFirstDay() {
        assertThat(LearnerPlacements.startFor(LocalDate.of(2027, 1, 11), today)).isEqualTo(LocalDate.of(2027, 1, 11));
    }

    @Test
    void anExistingLearnersStartStaysInTheirTermAndNotAfterTheLatestDay() {
        LocalDate start = LocalDate.of(2026, 9, 7), end = LocalDate.of(2026, 12, 18);
        LearnerPlacements.requireSince(LocalDate.of(2026, 9, 7), start, end, today);
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> LearnerPlacements.requireSince(LocalDate.of(2026, 9, 4), start, end, today))
                .hasMessageContaining("before the term began (7 Sep 2026)");
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> LearnerPlacements.requireSince(LocalDate.of(2026, 10, 2), start, end, LocalDate.of(2026, 10, 1)))
                .hasMessageContaining("after 1 Oct 2026");
    }

    @Test
    void noTerm_theyStartToday() {
        assertThat(LearnerPlacements.startFor(null, today)).isEqualTo(today);
    }
}
