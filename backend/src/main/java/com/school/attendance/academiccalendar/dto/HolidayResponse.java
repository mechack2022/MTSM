package com.school.attendance.academiccalendar.dto;

import com.school.attendance.academiccalendar.entity.HolidayType;
import lombok.*;

import java.time.LocalDate;
import java.util.UUID;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class HolidayResponse {
    private UUID id;
    private String name;
    private LocalDate startDate;
    private LocalDate endDate;
    private HolidayType type;
    private Boolean statutory;
    private Long days;
    private String notes;
}
