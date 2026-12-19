package com.school.attendance.attendance.entity;

/** How a staff attendance record was made. */
public enum StaffEntrySource {
    /** The staff member signed in themselves; the time is the server's. */
    SELF,
    /** Entered or changed by hand by the School Admin, Head Teacher or Principal. */
    OFFICE,
    /** Set from the staff member's correction request, once a supervisor approved it. */
    REQUEST
}
