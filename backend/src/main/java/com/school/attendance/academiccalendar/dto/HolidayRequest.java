package com.school.attendance.academiccalendar.dto;

import com.school.attendance.academiccalendar.entity.HolidayType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.*;

import java.time.LocalDate;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class HolidayRequest {

    @NotBlank(message = "Name is required")
    @Size(max = 120)
    private String name;

    @NotNull(message = "Start date is required")
    private LocalDate startDate;

    /** Optional; defaults to the start date (single day). */
    private LocalDate endDate;

    @NotNull(message = "Type is required")
    private HolidayType type;

    @Size(max = 300)
    private String notes;
}
