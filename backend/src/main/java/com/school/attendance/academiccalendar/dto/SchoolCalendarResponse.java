package com.school.attendance.academiccalendar.dto;

import lombok.*;

import java.util.List;
import java.util.UUID;

/** School Settings → Academic Calendar. */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SchoolCalendarResponse {
    private UUID schoolId;
    /** true while the school has its own current or upcoming session. */
    private boolean usesOwnCalendar;
    /** The sessions the school runs on, newest first: its own ({@code schoolId} set) and the tenant's. */
    private List<SessionResponse> sessions;
    /** The tenant calendar as the tenant admin made it. */
    private List<SessionResponse> tenantSessions;
    /** The school's own past sessions, including any it returned to the tenant. */
    private List<SessionResponse> ownArchived;
}
