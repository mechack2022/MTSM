package com.school.attendance.codeset.dto;

import jakarta.validation.constraints.NotEmpty;
import lombok.*;

import java.util.List;
import java.util.UUID;

/** Value ids in the desired display order. */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ReorderCodeValuesRequest {

    @NotEmpty
    private List<UUID> valueIds;
}
