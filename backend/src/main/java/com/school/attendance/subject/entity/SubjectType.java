package com.school.attendance.subject.entity;

public enum SubjectType {
    CORE("Core (compulsory)"),
    ELECTIVE("Elective"),
    ELECTIVE_MANDATORY("Elective, pick one"),
    PRE_VOCATIONAL("Pre-vocational"),
    TRADE("Trade / vocational");

    private final String label;
    SubjectType(String label) { this.label = label; }
    public String label() { return label; }
}
