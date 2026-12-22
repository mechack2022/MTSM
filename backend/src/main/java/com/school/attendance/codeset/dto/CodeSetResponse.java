package com.school.attendance.codeset.dto;

import com.school.attendance.codeset.entity.*;
import lombok.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/** A code set with counts; {@code values} is populated only on the detail endpoint. */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CodeSetResponse {
    private UUID id;
    private String code;
    private String name;
    private String description;
    private CodeSetCategory category;
    private CodeSetKind kind;
    /** A general list: one copy kept by the platform for every tenant; read-only for tenants. */
    private boolean general;
    private CodeSetPolicy policy;
    private CodeSetStatus status;
    private Long revision;
    private long valueCount;
    private long activeValueCount;
    private LocalDateTime publishedAt;
    private LocalDateTime archivedAt;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
    private List<CodeValueResponse> values;
}
