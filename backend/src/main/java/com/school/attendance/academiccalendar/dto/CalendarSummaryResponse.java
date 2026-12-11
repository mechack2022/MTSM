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
}
