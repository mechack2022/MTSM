package com.school.attendance.codeset.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DuplicateCodeSetRequest {

    @NotBlank(message = "Name is required")
    @Size(max = 120)
    private String name;

    @Pattern(regexp = "^[A-Z][A-Z0-9_]{0,39}$", message = "Code must be UPPER_SNAKE_CASE")
    private String code;
}
