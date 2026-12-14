package com.school.attendance.codeset.dto;

import lombok.*;

import java.time.LocalDateTime;
import java.util.Map;
import java.util.UUID;

/**
 * Every published code set for the caller's tenant (and school), in one payload.
 *
 * <p>The client loads this once and every form field reads from it, so a form
 * with ten code set fields costs zero extra requests. {@code version} changes
 * whenever any set is published, archived, edited or has a value changed; the
 * client sends it back as {@code If-None-Match} and gets {@code 304} when
 * nothing changed. Options include retired values ({@code active=false}) so
 * existing records can still show their labels.</p>
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CodeSetBundleResponse {
    private String version;
    private UUID schoolId;
    private LocalDateTime generatedAt;
    private Map<String, CodeSetLookupResponse> codeSets;
}
