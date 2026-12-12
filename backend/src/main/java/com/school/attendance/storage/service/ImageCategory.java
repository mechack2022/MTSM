package com.school.attendance.storage.service;

/** Folder an image is stored under; also limits what clients can upload. */
public enum ImageCategory {
    STUDENT_PHOTO("student-photos"),
    STAFF_PHOTO("staff-photos"),
    GUARDIAN_PHOTO("guardian-photos"),
    SCHOOL_LOGO("school-logos");

    private final String folder;

    ImageCategory(String folder) {
        this.folder = folder;
    }

    public String folder() {
        return folder;
    }
}
