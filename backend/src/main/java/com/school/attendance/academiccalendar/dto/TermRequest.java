package com.school.attendance.academiccalendar.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.*;

import java.time.LocalDate;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TermRequest {

    /** Optional; defaults to "First Term", "Second Term", "Third Term", ... */
    @Size(max = 60)
    private String name;

    @NotNull(message = "Term start date is required")
    private LocalDate startDate;

    @NotNull(message = "Term end date is required")
    private LocalDate endDate;

    /** Optional mid-term break; give both or neither. */
    private LocalDate midTermStart;
    private LocalDate midTermEnd;
}
