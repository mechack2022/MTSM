package com.school.attendance.academiccalendar.dto;

import com.school.attendance.academiccalendar.entity.SessionStatus;
import lombok.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SessionResponse {
    private UUID id;
    /** null = tenant calendar; otherwise the school's own session. */
    private UUID schoolId;
    private String name;
    private String label;
    private LocalDate startDate;
    private LocalDate endDate;
    private SessionStatus status;
    private Boolean inheritStatutoryHolidays;
    private String notes;

    // ---- computed
    private Integer totalWeeks;
    /** Week of the session (CURRENT sessions only). */
    private Integer currentWeek;
    /** 0–100 (CURRENT sessions only). */
    private Integer progressPercent;
    /** The ACTIVE term, or the next one during a break (CURRENT sessions only). */
    private UUID currentTermId;
    /** true while between terms or inside a mid-term break. */
    private Boolean onBreak;
    private Long holidayCount;

    private List<TermResponse> terms;

    private LocalDateTime activatedAt;
    private LocalDateTime archivedAt;
    private String archivedBy;
    /** A past session added for records from before the system. */
    private Boolean historical;
    /** School sessions only: the day the school went back to the tenant calendar. */
    private LocalDate returnedToTenantOn;
    private Long revision;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
