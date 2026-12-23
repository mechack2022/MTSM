package com.school.attendance.result.service;

import com.school.attendance.assessment.dto.AssessmentDtos.Scheme;
import com.school.attendance.assessment.entity.AssessmentScheme.Band;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.result.entity.OutsideResult.Line;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.assertj.core.api.Assertions.*;

/** Turning another school's figures into a mark out of 100. */
class OutsideResultRulesTest {

    static final Scheme SCHEME = new Scheme("JUNIOR_SECONDARY", "Junior Secondary", "SCORES", "Scores", false, 40, List.of(),
            List.of(new Band("A", 70, 100, "Excellent"), new Band("B", 60, 69, "Very good"), new Band("C", 50, 59, "Good"),
                    new Band("D", 45, 49, "Fair"), new Band("E", 40, 44, "Pass"), new Band("F", 0, 39, "Fail")), List.of(), null);

    @Test
    void aScoreOutOfAnythingBecomesAMarkOutOf100() {
        Line l = OutsideResultService.line(null, "Maths", new BigDecimal("45"), new BigDecimal("60"), "B3", null, SCHEME);
        assertThat(l.mark()).isEqualByComparingTo("75.0");
        assertThat(l.estimated()).isFalse();
        assertThat(OutsideResultService.line(null, "English", new BigDecimal("62"), null, null, null, SCHEME).mark()).isEqualByComparingTo("62");
        assertThat(OutsideResultService.line(null, "Basic Science", new BigDecimal("2"), new BigDecimal("3"), null, null, SCHEME).mark())
                .isEqualByComparingTo("66.7");
    }

    @Test
    void aGradeWithNoMarkCountsAtTheMiddleOfThatGradeAndIsEstimated() {
        Line l = OutsideResultService.line(null, "Maths", null, null, "Very good", "B", SCHEME);
        assertThat(l.mark()).isEqualByComparingTo("64.5");
        assertThat(l.estimated()).isTrue();
        Line kept = OutsideResultService.line(null, "French", null, null, "Merit", null, SCHEME);
        assertThat(kept.mark()).isNull();
        assertThat(kept.gradeText()).isEqualTo("Merit");
    }

    @Test
    void impossibleFiguresAreRefused() {
        assertThatThrownBy(() -> OutsideResultService.line(null, "Maths", new BigDecimal("70"), new BigDecimal("60"), null, null, SCHEME))
                .isInstanceOf(BusinessException.class).hasMessageContaining("more than it was out of");
        assertThatThrownBy(() -> OutsideResultService.line(null, "Maths", null, null, null, null, SCHEME))
                .isInstanceOf(BusinessException.class).hasMessageContaining("score, or the grade");
    }

    @Test
    void sessionsAndTermsAreReadForgivingly() {
        assertThat(OutsideResultService.session("2025/26")).isEqualTo("2025/2026");
        assertThat(OutsideResultService.session(" 2019-2020 session")).isEqualTo("2019/2020");
        assertThatThrownBy(() -> OutsideResultService.session("2025/2027")).isInstanceOf(BusinessException.class);
        assertThat(OutsideResultService.termFromText("First Term")).isEqualTo(1);
        assertThat(OutsideResultService.termFromText("2nd")).isEqualTo(2);
        assertThat(OutsideResultService.termFromText("Term 3")).isEqualTo(3);
        assertThatThrownBy(() -> OutsideResultService.termFromText("Fourth")).isInstanceOf(BusinessException.class);
    }

    @Test
    void theCsvReaderTakesQuotesSemicolonsAndWindowsLineEnds() {
        var rows = OutsideResultService.Csv.parse("﻿a;b;c\r\n\"x; y\";\"say \"\"hi\"\"\";3\r\n");
        assertThat(rows).containsExactly(List.of("a", "b", "c"), List.of("x; y", "say \"hi\"", "3"));
    }
}
