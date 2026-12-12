package com.school.attendance.student.service;

import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.user.entity.SchoolSection;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class StudentAgePolicyTest {

    private static final LocalDate TODAY = LocalDate.of(2026, 12, 11);

    @Test
    void acceptsAgesInsideEachBand() {
        assertThatCode(() -> StudentAgePolicy.requireAllowed(SchoolSection.EARLY_YEARS, TODAY.minusMonths(3), TODAY)).doesNotThrowAnyException();
        assertThatCode(() -> StudentAgePolicy.requireAllowed(SchoolSection.PRIMARY, TODAY.minusYears(5), TODAY)).doesNotThrowAnyException();
        // 13 years and 364 days is still "13"
        assertThatCode(() -> StudentAgePolicy.requireAllowed(SchoolSection.PRIMARY, TODAY.minusYears(14).plusDays(1), TODAY)).doesNotThrowAnyException();
        assertThatCode(() -> StudentAgePolicy.requireAllowed(SchoolSection.JUNIOR_SECONDARY, TODAY.minusYears(12), TODAY)).doesNotThrowAnyException();
        assertThatCode(() -> StudentAgePolicy.requireAllowed(SchoolSection.SENIOR_SECONDARY, TODAY.minusYears(21), TODAY)).doesNotThrowAnyException();
    }

    @Test
    void rejectsAdultsAndInfantsOutsideTheBand() {
        assertThatThrownBy(() -> StudentAgePolicy.requireAllowed(SchoolSection.SENIOR_SECONDARY, TODAY.minusYears(35), TODAY))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("12 to 21 years")
                .hasMessageContaining("35 years");
        assertThatThrownBy(() -> StudentAgePolicy.requireAllowed(SchoolSection.PRIMARY, TODAY.minusYears(14), TODAY))
                .isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> StudentAgePolicy.requireAllowed(SchoolSection.EARLY_YEARS, TODAY.minusMonths(2), TODAY))
                .hasMessageContaining("2 months");
        assertThatThrownBy(() -> StudentAgePolicy.requireAllowed(SchoolSection.JUNIOR_SECONDARY, TODAY.plusDays(1), TODAY))
                .hasMessageContaining("future");
    }
}
