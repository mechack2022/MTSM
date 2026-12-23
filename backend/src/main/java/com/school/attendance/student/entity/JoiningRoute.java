package com.school.attendance.student.entity;

/**
 * How a learner joined the school. Through admissions it is set automatically; a direct
 * enrolment (no admission application) must say which of the others applies, so direct
 * enrolments stay accountable and can be reported per term.
 * Stored as text (not a Postgres enum), so values can be added safely.
 */
public enum JoiningRoute {
    ADMISSIONS("Through admissions"),
    MIGRATED("Existing learner, added when the school joined the system"),
    TRANSFER("Transfer from another school"),
    GOVERNMENT_PLACEMENT("Government placement"),
    RETURNING("Returning learner"),
    SPECIAL_PLACEMENT("Special placement");

    private final String label;

    JoiningRoute(String label) {
        this.label = label;
    }

    public String label() {
        return label;
    }
}
