package com.school.attendance.teaching.service;

import java.util.UUID;

/** Told when an arm's subject gets a new teacher (or none) in a term, e.g. so the timetable follows. */
public interface TeachingChangeListener {
    void teacherChanged(UUID schoolId, UUID termId, UUID armId, UUID subjectId, UUID staffId);
}
