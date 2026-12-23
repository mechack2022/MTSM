package com.school.attendance.score.entity;

/** A score sheet: the teacher fills it in, submits it, and a leader may send it back. */
public enum SheetStatus {
    DRAFT("In progress"),
    SUBMITTED("Submitted"),
    RETURNED("Sent back");

    private final String label;

    SheetStatus(String label) { this.label = label; }

    public String label() { return label; }
}
