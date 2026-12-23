package com.school.attendance.subject.entity;

public enum SubjectTrack {
    STEM("Science & STEM"),
    ARTS("Arts & Humanities"),
    COMMERCIAL("Commercial / Business"),
    LANGUAGES("Languages"),
    GENERAL("General education");

    private final String label;
    SubjectTrack(String label) { this.label = label; }
    public String label() { return label; }
}
