package com.school.attendance.codeset.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.*;

import java.util.Map;

/** The code is deliberately absent: codes are immutable. */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UpdateCodeValueRequest {

    @NotBlank(message = "Label is required")
    @Size(max = 150)
    private String label;

    @Size(max = 500)
    private String description;

    @Pattern(regexp = "^[A-Z][A-Z0-9_]{0,39}$", message = "Parent code must be UPPER_SNAKE_CASE")
    private String parentCode;

    private Map<String, Object> attributes;
}
