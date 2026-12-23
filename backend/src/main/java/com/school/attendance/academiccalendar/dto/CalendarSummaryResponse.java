package com.school.attendance.academiccalendar.dto;

import lombok.*;

/** Header / dashboard summary: "2024/2025 Session • Term 2 Active". */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CalendarSummaryResponse {
    /** null when no session is current yet. */
    private SessionResponse currentSession;
    private TermResponse currentTerm;
    /** "TENANT" or "SCHOOL" — which calendar the current session comes from. */
    private String source;
    private long upcomingCount;
    private long archivedCount;
    private long totalSessions;
    /**
     * A session that has begun but is still Upcoming: shown as a warning (it starts automatically
     * the next night unless another session is still current). null when there is none.
     */
    private com.school.attendance.academiccalendar.service.CalendarScope.StartDue startDue;
}
