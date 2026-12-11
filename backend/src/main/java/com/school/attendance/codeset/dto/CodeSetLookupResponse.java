package com.school.attendance.codeset.dto;

import com.school.attendance.codeset.entity.CodeSetPolicy;
import com.school.attendance.codeset.entity.CodeValueScope;
import lombok.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * The options a form field should show, already resolved for the caller's
 * tenant and school. Small on purpose: this is what campus replicas cache.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CodeSetLookupResponse {

    private String code;
    private String name;
    private Long revision;
    private CodeSetPolicy policy;
    private List<Option> options;

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class Option {
        private UUID id;
        private String code;
        private String label;
        private String parentCode;
        private Map<String, Object> attributes;
        private CodeValueScope scope;
        /** false only when includeRetired=true and the value is retired. */
        private Boolean active;
    }
}
