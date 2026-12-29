package com.school.attendance.support.service;

import java.time.Duration;
import java.time.Instant;

/** What a ticket can be, and how long a solved one can still be answered. */
public final class SupportRules {

    public enum Category { SIGN_IN, NOT_WORKING, QUESTION, REQUEST }

    public enum Priority { URGENT, NORMAL, LOW }

    /** WAITING = for the person who opened it. CLOSED is worked out from SOLVED and never saved. */
    public enum Status { NEW, IN_PROGRESS, WAITING, SOLVED, CLOSED }

    static final Duration REOPEN_WITHIN = Duration.ofDays(7);
    static final int NEW_TICKETS_A_DAY = 10;

    private SupportRules() {}

    static Status shown(String saved, Instant solvedAt, Instant now) {
        Status s = Status.valueOf(saved);
        return s == Status.SOLVED && solvedAt != null && solvedAt.isBefore(now.minus(REOPEN_WITHIN)) ? Status.CLOSED : s;
    }
}
