package com.school.attendance.academiccalendar.dto;

import com.school.attendance.academiccalendar.entity.TermStatus;
import lombok.*;

import java.time.LocalDate;
import java.util.UUID;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TermResponse {
    private UUID id;
    private Integer sequence;
    private String name;
    private LocalDate startDate;
    private LocalDate endDate;
    private LocalDate midTermStart;
    private LocalDate midTermEnd;
    private Integer weeks;
    /** Computed from today's date. */
    private TermStatus status;
    /** Week number within the term when ACTIVE, else null. */
    private Integer currentWeek;
}
