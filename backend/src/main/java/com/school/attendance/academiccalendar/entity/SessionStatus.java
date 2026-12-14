package com.school.attendance.academiccalendar.entity;

/**
 * <ul>
 *   <li>UPCOMING – planned / draft; editable; deletable while never activated.</li>
 *   <li>CURRENT  – the live session (at most one per calendar scope).</li>
 *   <li>ARCHIVED – closed; read-only. Activating a new session archives the previous one.</li>
 * </ul>
 */
public enum SessionStatus {
    UPCOMING,
    CURRENT,
    ARCHIVED
}
