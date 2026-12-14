package com.school.attendance.codeset.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.*;

import java.util.Map;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CreateCodeValueRequest {

    @NotBlank(message = "Label is required")
    @Size(max = 150, message = "Label must be at most 150 characters")
    private String label;

    /** Optional. Generated from the label when omitted. Cannot be changed later. */
    @Pattern(regexp = "^[A-Z][A-Z0-9_]{0,39}$",
            message = "Code must be UPPER_SNAKE_CASE, start with a letter and be at most 40 characters")
    private String code;

    @Size(max = 500)
    private String description;

    private Integer sortOrder;

    @Pattern(regexp = "^[A-Z][A-Z0-9_]{0,39}$", message = "Parent code must be UPPER_SNAKE_CASE")
    private String parentCode;

    private Map<String, Object> attributes;
}
