package com.school.attendance.codeset.dto;

import com.school.attendance.codeset.entity.CodeSetCategory;
import com.school.attendance.codeset.entity.CodeSetPolicy;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.*;

import java.util.ArrayList;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CreateCodeSetRequest {

    @NotBlank(message = "Name is required")
    @Size(max = 120)
    private String name;

    /** Optional. Generated from the name when omitted. Cannot be changed later. */
    @Pattern(regexp = "^[A-Z][A-Z0-9_]{0,39}$",
            message = "Code must be UPPER_SNAKE_CASE, start with a letter and be at most 40 characters")
    private String code;

    @Size(max = 500)
    private String description;

    @NotNull(message = "Category is required")
    private CodeSetCategory category;

    @Builder.Default
    private CodeSetPolicy policy = CodeSetPolicy.ENFORCED;

    /** true = publish immediately (requires at least one value); false = save as draft. */
    @Builder.Default
    private boolean publish = false;

    @Valid
    @Builder.Default
    private List<CreateCodeValueRequest> values = new ArrayList<>();
}
