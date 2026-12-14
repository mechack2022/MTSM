package com.school.attendance.codeset.dto;

import com.school.attendance.codeset.entity.CodeSetCategory;
import com.school.attendance.codeset.entity.CodeSetPolicy;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.*;

/** The code is deliberately absent: codes are immutable. */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UpdateCodeSetRequest {

    @NotBlank(message = "Name is required")
    @Size(max = 120)
    private String name;

    @Size(max = 500)
    private String description;

    @NotNull(message = "Category is required")
    private CodeSetCategory category;

    @NotNull(message = "Policy is required")
    private CodeSetPolicy policy;
}
