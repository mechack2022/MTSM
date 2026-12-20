package com.school.attendance.codeset.service;

import com.school.attendance.codeset.dto.CodeSetBundleResponse;
import com.school.attendance.codeset.dto.CodeSetLookupResponse;
import com.school.attendance.codeset.entity.*;
import com.school.attendance.codeset.repository.CodeSetRepository;
import com.school.attendance.codeset.repository.CodeValueRepository;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.common.exception.ResourceNotFoundException;
import com.school.attendance.school.repository.SchoolRepository;
import com.school.attendance.security.TenantContext;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Resolves a code set for a form field (docs/APPLICATION_CODE_SETS.md §9A.3):
 *
 * <ol>
 *   <li>Tenant = caller's session tenant (never from the request).</li>
 *   <li>School = caller's session school; a tenant admin may preview a school of their own tenant.</li>
 *   <li>Only PUBLISHED sets are returned.</li>
 *   <li>Options = tenant values, plus the school's own values when the policy is APPEND.</li>
 *   <li>Retired values are excluded unless {@code includeRetired} (to display existing records).</li>
 * </ol>
 *
 * <p>Other services should call {@link #requireSelectableValue} when saving a record,
 * so a value from another tenant or school can never be stored.</p>
 */
@Service
@RequiredArgsConstructor
public class CodeSetLookupService {

    private final CodeSetRepository codeSetRepository;
    private final CodeValueRepository codeValueRepository;
    private final SchoolRepository schoolRepository;
    private final TenantContext tenantContext;

    @Transactional(readOnly = true)
    public CodeSetLookupResponse lookup(String code, UUID requestedSchoolId, boolean includeRetired) {
        Map<String, CodeSetLookupResponse> result = lookupMany(List.of(code), requestedSchoolId, includeRetired);
        CodeSetLookupResponse response = result.get(code);
        if (response == null) {
            throw new ResourceNotFoundException("Code set '" + code + "' is not available. "
                    + "It may not exist for your tenant yet, or it is a draft or archived.");
        }
        return response;
    }

    /** Batch lookup for a whole form. Unknown, draft or archived codes are simply absent. */
    @Transactional(readOnly = true)
    public Map<String, CodeSetLookupResponse> lookupMany(Collection<String> codes, UUID requestedSchoolId,
                                                         boolean includeRetired) {
        UUID tenantId = requireTenant();
        UUID schoolId = resolveSchool(tenantId, requestedSchoolId);

        List<CodeSet> sets = codeSetRepository.findByTenantIdAndCodeInAndStatusAndDeletedAtIsNull(
                tenantId, new HashSet<>(codes), CodeSetStatus.PUBLISHED);
        return build(sets, tenantId, schoolId, includeRetired);
    }

    /**
     * Code → label for each of the given code sets, as one school sees them (retired values
     * included, so old records still read well). For read-only screens that show stored codes
     * to people who have no code-set bundle, e.g. guardians. Does not read the session's school:
     * the caller passes the school the record belongs to.
     */
    @Transactional(readOnly = true)
    public Map<String, Map<String, String>> labels(UUID tenantId, UUID schoolId, Collection<String> codeSetCodes) {
        List<CodeSet> sets = codeSetRepository.findByTenantIdAndCodeInAndStatusAndDeletedAtIsNull(
                tenantId, new HashSet<>(codeSetCodes), CodeSetStatus.PUBLISHED);
        Map<String, Map<String, String>> out = new HashMap<>();
        build(sets, tenantId, schoolId, true).forEach((set, response) -> {
            Map<String, String> byCode = new HashMap<>();
            response.getOptions().forEach(o -> byCode.putIfAbsent(o.getCode(), o.getLabel()));
            out.put(set, byCode);
        });
        return out;
    }

    // =========================================================================
    // Bundle: all published code sets in one cacheable payload
    // =========================================================================

    /**
     * Cheap fingerprint of everything the bundle would contain: the code set rows plus
     * one aggregate hash over the values (no value rows are loaded). Covers changes
     * that don't bump a set's revision too, e.g. values edited directly in the DB.
     */
    @Transactional(readOnly = true)
    public String bundleVersion(UUID requestedSchoolId) {
        UUID tenantId = requireTenant();
        UUID schoolId = resolveSchool(tenantId, requestedSchoolId);
        return fingerprint(tenantId, schoolId, publishedSets(tenantId), codeValueRepository.contentHashForTenant(tenantId));
    }

    @Transactional(readOnly = true)
    public CodeSetBundleResponse bundle(UUID requestedSchoolId) {
        UUID tenantId = requireTenant();
        UUID schoolId = resolveSchool(tenantId, requestedSchoolId);
        List<CodeSet> sets = publishedSets(tenantId);
        return CodeSetBundleResponse.builder()
                .version(fingerprint(tenantId, schoolId, sets, codeValueRepository.contentHashForTenant(tenantId)))
                .schoolId(schoolId)
                .generatedAt(LocalDateTime.now())
                // Retired values included so existing records can still show their labels
                .codeSets(build(sets, tenantId, schoolId, true))
                .build();
    }

    private List<CodeSet> publishedSets(UUID tenantId) {
        return codeSetRepository.findByTenantIdAndStatusAndDeletedAtIsNull(tenantId, CodeSetStatus.PUBLISHED);
    }

    private static String fingerprint(UUID tenantId, UUID schoolId, List<CodeSet> sets, String valuesHash) {
        StringBuilder sb = new StringBuilder("v2|").append(tenantId).append('|').append(schoolId).append('|')
                .append(valuesHash).append('|');
        sets.stream()
                .sorted(Comparator.comparing(CodeSet::getCode))
                .forEach(s -> sb.append(s.getCode()).append(':').append(s.getRevision()).append(';'));
        try {
            byte[] hash = MessageDigest.getInstance("SHA-256").digest(sb.toString().getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash, 0, 12);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 not available", e);
        }
    }

    private Map<String, CodeSetLookupResponse> build(List<CodeSet> sets, UUID tenantId, UUID schoolId,
                                                     boolean includeRetired) {
        if (sets.isEmpty()) return Map.of();

        Map<UUID, List<CodeValue>> valuesBySet = codeValueRepository
                .findByCodeSetIdInAndTenantIdOrderBySortOrderAscLabelAsc(
                        sets.stream().map(CodeSet::getId).toList(), tenantId)
                .stream()
                .collect(Collectors.groupingBy(CodeValue::getCodeSetId, LinkedHashMap::new, Collectors.toList()));

        Map<String, CodeSetLookupResponse> out = new LinkedHashMap<>();
        for (CodeSet set : sets) {
            List<CodeSetLookupResponse.Option> options = valuesBySet.getOrDefault(set.getId(), List.of()).stream()
                    .filter(v -> isVisible(set, v, schoolId))
                    .filter(v -> includeRetired || Boolean.TRUE.equals(v.getActive()))
                    .map(v -> CodeSetLookupResponse.Option.builder()
                            .id(v.getId())
                            .code(v.getCode())
                            .label(v.getLabel())
                            .parentCode(v.getParentCode())
                            .attributes(v.getAttributes())
                            .scope(v.getScope())
                            .active(v.getActive())
                            .build())
                    .toList();
            out.put(set.getCode(), CodeSetLookupResponse.builder()
                    .code(set.getCode())
                    .name(set.getName())
                    .revision(set.getRevision())
                    .policy(set.getPolicy())
                    .options(options)
                    .build());
        }
        return out;
    }

    /**
     * Save-time guard for other modules (students, staff, …): returns the value if it
     * belongs to {@code codeSetCode} for the caller's tenant, is visible to {@code schoolId},
     * and is active. Throws otherwise.
     */
    @Transactional(readOnly = true)
    public CodeValue requireSelectableValue(String codeSetCode, UUID valueId, UUID schoolId) {
        UUID tenantId = requireTenant();
        CodeSet set = codeSetRepository.findByTenantIdAndCodeAndDeletedAtIsNull(tenantId, codeSetCode)
                .filter(s -> s.getStatus() == CodeSetStatus.PUBLISHED)
                .orElseThrow(() -> new BusinessException("Code set '" + codeSetCode + "' is not available."));
        CodeValue value = codeValueRepository.findByIdAndCodeSetIdAndTenantId(valueId, set.getId(), tenantId)
                .orElseThrow(() -> new BusinessException("Invalid value for " + set.getName() + "."));
        if (!isVisible(set, value, schoolId)) {
            throw new BusinessException("That " + set.getName() + " value is not available for this school.");
        }
        if (!Boolean.TRUE.equals(value.getActive())) {
            throw new BusinessException("'" + value.getLabel() + "' has been retired and can't be selected.");
        }
        return value;
    }

    /**
     * Save-time guard for modules that store value <b>codes</b> (e.g. staff.gender = "FEMALE").
     *
     * <ul>
     *   <li>blank code → accepted (the field is optional or validated elsewhere);</li>
     *   <li>tenant hasn't published this code set yet → accepted, so a tenant that hasn't
     *       finished setting up code sets isn't blocked from saving records;</li>
     *   <li>otherwise the code must be an <b>active</b> value visible to {@code schoolId}.</li>
     * </ul>
     *
     * @param fieldLabel human-readable field name used in the error message
     */
    @Transactional(readOnly = true)
    public void requireValidCode(String codeSetCode, String code, UUID schoolId, String fieldLabel) {
        if (code == null || code.isBlank()) return;
        UUID tenantId = requireTenant();
        Optional<CodeSet> set = codeSetRepository.findByTenantIdAndCodeAndDeletedAtIsNull(tenantId, codeSetCode)
                .filter(s -> s.getStatus() == CodeSetStatus.PUBLISHED);
        if (set.isEmpty()) return;

        boolean ok = codeValueRepository
                .findByCodeSetIdAndTenantIdOrderBySortOrderAscLabelAsc(set.get().getId(), tenantId).stream()
                .anyMatch(v -> v.getCode().equals(code) && Boolean.TRUE.equals(v.getActive())
                        && isVisible(set.get(), v, schoolId));
        if (!ok) {
            throw new BusinessException(fieldLabel + " '" + code + "' is not an available option in "
                    + set.get().getName() + ". Pick a value from the list.");
        }
    }

    private static boolean isVisible(CodeSet set, CodeValue v, UUID schoolId) {
        if (v.getScope() == CodeValueScope.TENANT) return true;
        return set.getPolicy() == CodeSetPolicy.APPEND && schoolId != null && schoolId.equals(v.getSchoolId());
    }

    /**
     * School staff always get their session school. Tenant admins have no school of their
     * own but may preview one, provided it belongs to their tenant.
     */
    private UUID resolveSchool(UUID tenantId, UUID requestedSchoolId) {
        Optional<UUID> sessionSchool = tenantContext.getCurrentSchoolId();
        if (sessionSchool.isPresent() && !tenantContext.isTenantAdmin()) {
            return sessionSchool.get();
        }
        if (requestedSchoolId == null) return sessionSchool.orElse(null);
        boolean ownSchool = schoolRepository.findById(requestedSchoolId)
                .map(s -> tenantId.equals(s.getTenantId()))
                .orElse(false);
        if (!ownSchool) {
            throw new AccessDeniedException("That school does not belong to your tenant.");
        }
        return requestedSchoolId;
    }

    private UUID requireTenant() {
        return tenantContext.getCurrentTenantId()
                .orElseThrow(() -> new AccessDeniedException("Your session is not linked to a tenant."));
    }
}
