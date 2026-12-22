package com.school.attendance.codeset.controller;

import com.school.attendance.codeset.dto.*;
import com.school.attendance.codeset.entity.CodeSetCategory;
import com.school.attendance.codeset.entity.CodeSetStatus;
import com.school.attendance.codeset.service.CodeGenerator;
import com.school.attendance.codeset.service.CodeSetImportService;
import com.school.attendance.codeset.service.CodeSetLookupService;
import com.school.attendance.codeset.service.CodeSetService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ContentDisposition;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Application code sets.
 *
 * <p>The tenant (and school) always come from the caller's token, never from the
 * request, so the same endpoints serve every tenant with no risk of crossing over.</p>
 *
 * <ul>
 *   <li><b>Management</b> (Tenant Settings → Code Sets Hub): tenant admins for their own lists;
 *       the platform admin for the general lists every tenant shares.</li>
 *   <li><b>School values</b>: school admins append values when the policy is APPEND.</li>
 *   <li><b>Lookup</b>: any signed-in user; this is what form fields call.</li>
 * </ul>
 */
@RestController
@RequestMapping("/api/v1/application-code-sets")
@RequiredArgsConstructor
public class CodeSetController {

    private static final String TENANT_ADMIN = "hasRole('TENANT_ADMIN')";
    /** Tenant admins manage their tenant's lists; the platform admin the general lists (see CodeSetService). */
    private static final String OWNERS = "hasAnyRole('TENANT_ADMIN', 'PLATFORM_ADMIN')";
    private static final String CAN_VIEW =
            "hasAnyRole('TENANT_ADMIN', 'PLATFORM_ADMIN', 'SCHOOL_ADMIN', 'PRINCIPAL', 'HEAD_TEACHER')";
    private static final String SCHOOL_MANAGERS = "hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'HEAD_TEACHER')";
    private static final String VALUE_EDITORS =
            "hasAnyRole('TENANT_ADMIN', 'PLATFORM_ADMIN', 'SCHOOL_ADMIN', 'PRINCIPAL', 'HEAD_TEACHER')";

    private final CodeSetService codeSetService;
    private final CodeSetLookupService lookupService;
    private final CodeSetImportService importService;

    // ------------------------------------------------------------------ bundle

    /**
     * Every published code set for the caller's tenant/school in one response.
     * Clients cache it and send its version back as {@code If-None-Match};
     * when nothing changed the server answers {@code 304} after reading only
     * the code set rows (no values), so revalidation is very cheap.
     */
    @GetMapping("/bundle")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<CodeSetBundleResponse> bundle(
            @RequestParam(required = false) UUID schoolId,
            @RequestHeader(value = HttpHeaders.IF_NONE_MATCH, required = false) String ifNoneMatch) {
        String version = lookupService.bundleVersion(schoolId);
        String etag = "\"" + version + "\"";
        if (ifNoneMatch != null && matches(ifNoneMatch, version)) {
            return ResponseEntity.status(HttpStatus.NOT_MODIFIED).eTag(etag).build();
        }
        return ResponseEntity.ok()
                .eTag(etag)
                .cacheControl(CacheControl.noCache().cachePrivate())
                .body(lookupService.bundle(schoolId));
    }

    /** Accepts {@code "v"}, {@code W/"v"} or a bare {@code v}, possibly in a comma-separated list. */
    private static boolean matches(String ifNoneMatch, String version) {
        for (String tag : ifNoneMatch.split(",")) {
            String t = tag.trim();
            if (t.startsWith("W/")) t = t.substring(2);
            if (t.startsWith("\"") && t.endsWith("\"") && t.length() >= 2) t = t.substring(1, t.length() - 1);
            if (t.equals(version) || t.equals("*")) return true;
        }
        return false;
    }

    // ------------------------------------------------------------------ lookup

    /** Options for one form field, resolved for the caller's tenant and school. */
    @GetMapping("/lookup/{code}")
    @PreAuthorize("isAuthenticated()")
    public CodeSetLookupResponse lookup(@PathVariable String code,
                                        @RequestParam(required = false) UUID schoolId,
                                        @RequestParam(defaultValue = "false") boolean includeRetired) {
        return lookupService.lookup(code, schoolId, includeRetired);
    }

    /** Batch lookup for a whole form: {@code ?codes=GENDER,BLOOD_GROUP,GENOTYPE}. */
    @GetMapping("/lookup")
    @PreAuthorize("isAuthenticated()")
    public Map<String, CodeSetLookupResponse> lookupMany(@RequestParam String codes,
                                                         @RequestParam(required = false) UUID schoolId,
                                                         @RequestParam(defaultValue = "false") boolean includeRetired) {
        List<String> list = Arrays.stream(codes.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .distinct()
                .limit(50)
                .toList();
        return lookupService.lookupMany(list, schoolId, includeRetired);
    }

    /** Preview of the code the server would generate for a label (before uniqueness suffixes). */
    @GetMapping("/generate-code")
    @PreAuthorize("isAuthenticated()")
    public Map<String, String> generateCode(@RequestParam String label) {
        return Map.of("code", CodeGenerator.fromLabel(label));
    }

    // -------------------------------------------------------------- code sets

    @GetMapping
    @PreAuthorize(CAN_VIEW)
    public List<CodeSetResponse> list(@RequestParam(required = false) CodeSetStatus status,
                                      @RequestParam(required = false) CodeSetCategory category,
                                      @RequestParam(required = false) String q) {
        return codeSetService.listCodeSets(status, category, q);
    }

    @GetMapping("/{id}")
    @PreAuthorize(CAN_VIEW)
    public CodeSetResponse get(@PathVariable UUID id) {
        return codeSetService.getCodeSet(id);
    }

    @PostMapping
    @PreAuthorize(OWNERS)
    public ResponseEntity<CodeSetResponse> create(@Valid @RequestBody CreateCodeSetRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(codeSetService.createCodeSet(request));
    }

    @PutMapping("/{id}")
    @PreAuthorize(OWNERS)
    public CodeSetResponse update(@PathVariable UUID id, @Valid @RequestBody UpdateCodeSetRequest request) {
        return codeSetService.updateCodeSet(id, request);
    }

    @PostMapping("/{id}/publish")
    @PreAuthorize(OWNERS)
    public CodeSetResponse publish(@PathVariable UUID id) {
        return codeSetService.publish(id);
    }

    @PostMapping("/{id}/archive")
    @PreAuthorize(OWNERS)
    public CodeSetResponse archive(@PathVariable UUID id) {
        return codeSetService.archive(id);
    }

    @PostMapping("/{id}/restore")
    @PreAuthorize(OWNERS)
    public CodeSetResponse restore(@PathVariable UUID id) {
        return codeSetService.restore(id);
    }

    @PostMapping("/{id}/duplicate")
    @PreAuthorize(OWNERS)
    public ResponseEntity<CodeSetResponse> duplicate(@PathVariable UUID id,
                                                     @Valid @RequestBody DuplicateCodeSetRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(codeSetService.duplicate(id, request));
    }

    /** Only drafts that were never published; otherwise archive. */
    @DeleteMapping("/{id}")
    @PreAuthorize(OWNERS)
    public ResponseEntity<Void> delete(@PathVariable UUID id) {
        codeSetService.delete(id);
        return ResponseEntity.noContent().build();
    }

    // ---------------------------------------------------------- excel import

    private static final MediaType XLSX =
            MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");

    /**
     * Upload an Excel workbook of code sets and values. Safe to repeat: existing
     * code sets and values are skipped, only new ones are added.
     * Use {@code dryRun=true} to preview the outcome without saving anything.
     */
    @PostMapping(value = "/import", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize(TENANT_ADMIN)
    public CodeSetImportResult importExcel(@RequestParam("file") MultipartFile file,
                                           @RequestParam(defaultValue = "true") boolean publish,
                                           @RequestParam(defaultValue = "false") boolean dryRun) {
        return importService.importWorkbook(file, publish, dryRun);
    }

    /** Blank workbook with examples and instructions. */
    @GetMapping("/import/template")
    @PreAuthorize(TENANT_ADMIN)
    public ResponseEntity<byte[]> importTemplate() {
        return excel(importService.template(), "code-sets-template.xlsx");
    }

    /** Current code sets in the import format (export, edit, re-import). */
    @GetMapping("/export")
    @PreAuthorize(TENANT_ADMIN)
    public ResponseEntity<byte[]> exportExcel(@RequestParam(defaultValue = "false") boolean includeArchived) {
        return excel(importService.export(includeArchived), "code-sets.xlsx");
    }

    private static ResponseEntity<byte[]> excel(byte[] body, String filename) {
        return ResponseEntity.ok()
                .contentType(XLSX)
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename(filename).build().toString())
                .body(body);
    }


    // ----------------------------------------------------------------- values

    @PostMapping("/{id}/values")
    @PreAuthorize(OWNERS)
    public ResponseEntity<CodeSetResponse> addValue(@PathVariable UUID id,
                                                    @Valid @RequestBody CreateCodeValueRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(codeSetService.addValue(id, request));
    }

    @PostMapping("/{id}/values/bulk")
    @PreAuthorize(OWNERS)
    public CodeSetResponse bulkAddValues(@PathVariable UUID id,
                                         @Valid @RequestBody BulkCreateCodeValuesRequest request) {
        return codeSetService.bulkAddValues(id, request);
    }

    /** School staff append a value for their own school (policy APPEND only). */
    @PostMapping("/{id}/school-values")
    @PreAuthorize(SCHOOL_MANAGERS)
    public ResponseEntity<CodeSetResponse> addSchoolValue(@PathVariable UUID id,
                                                          @Valid @RequestBody CreateCodeValueRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(codeSetService.addSchoolValue(id, request));
    }

    @PutMapping("/{id}/values/order")
    @PreAuthorize(OWNERS)
    public CodeSetResponse reorder(@PathVariable UUID id, @Valid @RequestBody ReorderCodeValuesRequest request) {
        return codeSetService.reorderValues(id, request);
    }

    @PutMapping("/{id}/values/{valueId}")
    @PreAuthorize(VALUE_EDITORS)
    public CodeSetResponse updateValue(@PathVariable UUID id, @PathVariable UUID valueId,
                                       @Valid @RequestBody UpdateCodeValueRequest request) {
        return codeSetService.updateValue(id, valueId, request);
    }

    @PostMapping("/{id}/values/{valueId}/retire")
    @PreAuthorize(VALUE_EDITORS)
    public CodeSetResponse retireValue(@PathVariable UUID id, @PathVariable UUID valueId) {
        return codeSetService.retireValue(id, valueId);
    }

    @PostMapping("/{id}/values/{valueId}/restore")
    @PreAuthorize(VALUE_EDITORS)
    public CodeSetResponse restoreValue(@PathVariable UUID id, @PathVariable UUID valueId) {
        return codeSetService.restoreValue(id, valueId);
    }

    /** Only while the set has never been published; otherwise retire. */
    @DeleteMapping("/{id}/values/{valueId}")
    @PreAuthorize(VALUE_EDITORS)
    public CodeSetResponse deleteValue(@PathVariable UUID id, @PathVariable UUID valueId) {
        return codeSetService.deleteValue(id, valueId);
    }
}
