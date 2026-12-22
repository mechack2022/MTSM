package com.school.attendance.academiccalendar.service;

import java.util.UUID;

/**
 * Something outside the calendar that points at a session (intakes, learners, class arms).
 * A session in use can't be deleted. Implemented by the modules that hold the references, so the
 * calendar doesn't depend on them.
 */
public interface SessionUsage {

    /** e.g. "2 intakes"; null or blank when nothing here uses the session. */
    String describeUses(UUID sessionId);
}
