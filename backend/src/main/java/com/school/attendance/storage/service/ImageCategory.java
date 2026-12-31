package com.school.attendance.storage.service;

/** Folder an image is stored under; also limits what clients can upload. */
public enum ImageCategory {
    STUDENT_PHOTO("student-photos"),
    STAFF_PHOTO("staff-photos"),
    GUARDIAN_PHOTO("guardian-photos"),
    SCHOOL_LOGO("school-logos"),
    /** A photo or scan of a report card from another school or a previous system. */
    RESULT_SCAN("result-scans"),
    /** A screenshot sent with a help request. */
    SUPPORT("support"),
    /** A photo of a letter sent with a parent's request. */
    FAMILY_REQUEST("family-requests");

    private final String folder;

    ImageCategory(String folder) {
        this.folder = folder;
    }

    public String folder() {
        return folder;
    }
}
