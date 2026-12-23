package com.school.attendance.assessment.service;

import com.school.attendance.assessment.entity.AssessmentMode;
import com.school.attendance.assessment.entity.AssessmentScheme;
import com.school.attendance.assessment.entity.AssessmentScheme.Band;
import com.school.attendance.assessment.entity.AssessmentScheme.Component;
import com.school.attendance.assessment.entity.AssessmentScheme.RatingLevel;
import com.school.attendance.user.entity.SchoolSection;

import java.util.ArrayList;
import java.util.List;

/**
 * The standard a tenant starts from: two continuous assessments of 20 and an exam of 60, the WAEC
 * A1–F9 grades for Senior Secondary, A–F for Primary and JSS, a pass mark of 40, and four rating levels
 * that Early Years uses by default.
 */
final class DefaultSchemes {

    private DefaultSchemes() {}

    static final List<Component> COMPONENTS = List.of(
            new Component("CA_1", "CA 1", 20), new Component("CA_2", "CA 2", 20), new Component("EXAM", "Examination", 60));

    static final List<Band> BASIC = List.of(
            new Band("A", 70, 100, "Excellent"), new Band("B", 60, 69, "Very good"), new Band("C", 50, 59, "Good"),
            new Band("D", 45, 49, "Fair"), new Band("E", 40, 44, "Pass"), new Band("F", 0, 39, "Fail"));

    static final List<Band> WAEC = List.of(
            new Band("A1", 75, 100, "Excellent"), new Band("B2", 70, 74, "Very good"), new Band("B3", 65, 69, "Good"),
            new Band("C4", 60, 64, "Credit"), new Band("C5", 55, 59, "Credit"), new Band("C6", 50, 54, "Credit"),
            new Band("D7", 45, 49, "Pass"), new Band("E8", 40, 44, "Pass"), new Band("F9", 0, 39, "Fail"));

    static final List<RatingLevel> LEVELS = List.of(
            new RatingLevel("EMERGING", "Emerging", "Beginning to show this"),
            new RatingLevel("DEVELOPING", "Developing", "Shows this with some help"),
            new RatingLevel("SECURE", "Secure", "Shows this confidently"),
            new RatingLevel("EXCEEDING", "Exceeding", "Goes beyond what is expected"));

    static AssessmentScheme forSection(SchoolSection section) {
        return AssessmentScheme.builder()
                .section(section.name())
                .mode(section == SchoolSection.EARLY_YEARS ? AssessmentMode.RATINGS.name() : AssessmentMode.SCORES.name())
                .passMark(40)
                .components(new ArrayList<>(COMPONENTS))
                .bands(new ArrayList<>(section == SchoolSection.SENIOR_SECONDARY ? WAEC : BASIC))
                .ratingLevels(new ArrayList<>(LEVELS))
                .locked(false)
                .active(true)
                .build();
    }
}
