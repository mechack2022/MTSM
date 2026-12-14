package com.school.attendance.codeset.dto;

import com.school.attendance.codeset.entity.CodeValueScope;
import lombok.*;

import java.time.LocalDateTime;
import java.util.Map;
import java.util.UUID;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CodeValueResponse {
    private UUID id;
    private String code;
    private String label;
    private String description;
    private Integer sortOrder;
    private String parentCode;
    private Map<String, Object> attributes;
    private Boolean active;
    private CodeValueScope scope;
    private UUID schoolId;
    private LocalDateTime retiredAt;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
