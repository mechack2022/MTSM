package com.school.attendance.announcement.service;

import java.time.Duration;

public final class AnnouncementRules {

    private AnnouncementRules() {}

    /** URGENT is shown as "Important" and is always emailed when email is chosen. */
    public enum Kind { URGENT, ACADEMIC, FINANCE, EVENT, GENERAL }

    public enum Audience { SCHOOL, SECTIONS, CLASSES }

    /** Older notices leave the lists; the rows stay. */
    static final Duration SHOWN_FOR = Duration.ofDays(365);
}
