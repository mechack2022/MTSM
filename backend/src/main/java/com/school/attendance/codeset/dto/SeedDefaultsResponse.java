package com.school.attendance.codeset.dto;

import lombok.*;

import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SeedDefaultsResponse {
    private List<String> created;
    private List<String> skipped;
}
