package com.school.attendance.academiccalendar.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.*;

import java.time.LocalDate;
import java.util.List;

/** Create or update a session (terms are replaced as a whole on update). */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SessionRequest {

    /** "2026/2027" — the second year must follow the first. */
    @NotBlank(message = "Session name is required")
    @Pattern(regexp = "^\\d{4}/\\d{4}$", message = "Session name must look like 2026/2027")
    private String name;

    /** Optional display label; defaults to "<name> Academic Session". */
    @Size(max = 120)
    private String label;

    @NotNull(message = "Session start date is required.")
    private LocalDate startDate;

    @NotNull(message = "Session end date is required.")
    private LocalDate endDate;

    @NotEmpty(message = "At least one term is required")
    @Size(max = 4, message = "At most 4 terms")
    @Valid
    private List<TermRequest> terms;

    /** Generate Nigerian public holidays for the session (create only). */
    @Builder.Default
    private Boolean inheritStatutoryHolidays = true;

    /**
     * Create only: a past session for records from before the system. It must have ended before
     * today; it is saved archived, with no holidays generated, and can never be made current.
     */
    @Builder.Default
    private Boolean historical = false;

    /** Create only: make this the current session right away (archives the previous one). */
    @Builder.Default
    private Boolean makeCurrent = false;

    @Size(max = 500)
    private String notes;
}
