package com.school.attendance.subject.entity;

/** Senior Secondary streams. Other sections use {@link #ALL}: one list for the whole class level. */
public enum ClassStream {
    ALL("Whole class"),
    SCIENCE("Science"),
    ARTS("Arts"),
    COMMERCIAL("Commercial");

    private final String label;
    ClassStream(String label) { this.label = label; }
    public String label() { return label; }

    public static final java.util.List<ClassStream> SSS = java.util.List.of(SCIENCE, ARTS, COMMERCIAL);
}
