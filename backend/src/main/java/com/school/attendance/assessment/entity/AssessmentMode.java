package com.school.attendance.assessment.entity;

/** How a section is assessed. Only Early Years may use RATINGS. */
public enum AssessmentMode {
    SCORES("Scores and grades"),
    RATINGS("Descriptive ratings");

    private final String label;

    AssessmentMode(String label) { this.label = label; }

    public String label() { return label; }
}
