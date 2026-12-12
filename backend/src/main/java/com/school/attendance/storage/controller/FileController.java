package com.school.attendance.storage.controller;

import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.storage.dto.StoredFileResponse;
import com.school.attendance.storage.service.ImageCategory;
import com.school.attendance.storage.service.StorageService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/files")
@RequiredArgsConstructor
public class FileController {

    private final StorageService storageService;

    /**
     * Uploads an image (JPEG/PNG/WebP, max 5 MB) and returns its key plus a short-lived URL.
     * Save the key on the record it belongs to (e.g. a student's photoKey).
     */
    @PostMapping(value = "/images", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<StoredFileResponse> uploadImage(@RequestParam("file") MultipartFile file,
                                                          @RequestParam ImageCategory category,
                                                          @AuthenticationPrincipal Jwt jwt) {
        UUID tenantId = uuidClaim(jwt, "tenant_id");
        if (tenantId == null) {
            throw new BusinessException("Missing tenant_id in your session.");
        }
        StoredFileResponse stored = storageService.uploadImage(file, category, tenantId, uuidClaim(jwt, "school_id"));
        return ResponseEntity.status(HttpStatus.CREATED).body(stored);
    }

    /** Fresh presigned URL for a stored file of the caller's tenant (URLs expire). */
    @GetMapping("/url")
    @PreAuthorize("isAuthenticated()")
    public Map<String, String> url(@RequestParam String key, @AuthenticationPrincipal Jwt jwt) {
        UUID tenantId = uuidClaim(jwt, "tenant_id");
        if (tenantId == null) {
            throw new BusinessException("Missing tenant_id in your session.");
        }
        return Map.of("url", storageService.presignedUrlForTenant(key, tenantId));
    }

    private static UUID uuidClaim(Jwt jwt, String name) {
        String v = jwt.getClaimAsString(name);
        return v == null || v.isBlank() ? null : UUID.fromString(v);
    }
}
