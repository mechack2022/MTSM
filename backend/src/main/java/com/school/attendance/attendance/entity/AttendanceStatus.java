package com.school.attendance.attendance.entity;

/**
 * A day's mark. Shared by student attendance now and staff attendance later.
 * Present and late count as attended; absent and excused do not (excused is an absence
 * with an accepted reason, shown apart so it is not chased).
 */
public enum AttendanceStatus {
    PRESENT, LATE, ABSENT, EXCUSED;

    public boolean attended() {
        return this == PRESENT || this == LATE;
    }
}
