package com.school.attendance.student.service;

import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.user.entity.SchoolSection;

import java.time.LocalDate;
import java.time.Period;
import java.util.Map;

/**
 * Allowed age per tier, in completed years/months on the day of enrolment (or of a date
 * of birth correction). Follows the Nigerian 1-6-3-3 system with room for early/late
 * starters and repeaters. Keep in step with the frontend (lib/validations/student-age.ts).
 */
public final class StudentAgePolicy {

    private record Band(int minMonths, int maxYears, String label) {}

    private static final Map<SchoolSection, Band> BANDS = Map.of(
            SchoolSection.EARLY_YEARS, new Band(3, 6, "3 months to 6 years"),
            SchoolSection.PRIMARY, new Band(5 * 12, 13, "5 to 13 years"),
            SchoolSection.JUNIOR_SECONDARY, new Band(9 * 12, 17, "9 to 17 years"),
            SchoolSection.SENIOR_SECONDARY, new Band(12 * 12, 21, "12 to 21 years"));

    private StudentAgePolicy() {}

    public static void requireAllowed(SchoolSection section, LocalDate dateOfBirth) {
        requireAllowed(section, dateOfBirth, LocalDate.now());
    }

    static void requireAllowed(SchoolSection section, LocalDate dateOfBirth, LocalDate today) {
        if (dateOfBirth == null) return;
        if (dateOfBirth.isAfter(today)) throw new BusinessException("Date of birth cannot be in the future.");
        Band band = BANDS.get(section);
        Period age = Period.between(dateOfBirth, today);
        long months = age.toTotalMonths();
        if (months < band.minMonths() || age.getYears() > band.maxYears()) {
            String actual = months < 12 ? months + " month" + (months == 1 ? "" : "s")
                    : age.getYears() + " year" + (age.getYears() == 1 ? "" : "s");
            throw new BusinessException(section.getDisplayName() + " learners must be " + band.label()
                    + " old. This date of birth makes the learner " + actual + ".");
        }
    }
}
