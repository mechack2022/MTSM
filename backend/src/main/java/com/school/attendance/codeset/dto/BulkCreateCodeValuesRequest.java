package com.school.attendance.codeset.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import lombok.*;

import java.util.List;

/** Paste / CSV import: many values in one call. Duplicate labels are skipped. */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class BulkCreateCodeValuesRequest {

    @NotEmpty(message = "At least one value is required")
    @Size(max = 1000, message = "At most 1000 values per request")
    @Valid
    private List<CreateCodeValueRequest> values;
}
