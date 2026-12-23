package com.school.attendance.codeset.service;

import com.school.attendance.codeset.dto.*;
import com.school.attendance.codeset.entity.*;
import com.school.attendance.codeset.repository.CodeSetRepository;
import com.school.attendance.codeset.repository.CodeValueRepository;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.common.exception.DuplicateResourceException;
import com.school.attendance.common.exception.ResourceNotFoundException;
import com.school.attendance.school.entity.School;
import com.school.attendance.school.repository.SchoolRepository;
import com.school.attendance.security.TenantContext;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Management of application code sets.
 *
 * <p>Two owners: the <b>platform admin</b> manages the general lists (no tenant: one copy that every
 * tenant reads), and a <b>tenant admin</b> manages their tenant's own lists. Tenants see the general
 * lists but can't change them. The tenant always comes from the session ({@link TenantContext});
 * it is never accepted from the request, so an id from another tenant behaves exactly like a
 * non-existent id.</p>
 *
 * <p>Lifecycle rules:</p>
 * <ul>
 *   <li>Codes (set and value) are immutable and never reused.</li>
 *   <li>DRAFT sets that were never published can be deleted outright.</li>
 *   <li>Once published, codes may be stored on records, so sets are archived and
 *       values are retired instead of deleted.</li>
 *   <li>SYSTEM sets can only be relabelled and reordered.</li>
 *   <li>Archived sets are read-only until restored.</li>
 * </ul>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class CodeSetService {

    private final CodeSetRepository codeSetRepository;
    private final CodeValueRepository codeValueRepository;
    private final SchoolRepository schoolRepository;
    private final TenantContext tenantContext;

    // =========================================================================
    // Queries
    // =========================================================================

    @Transactional(readOnly = true)
    public List<CodeSetResponse> listCodeSets(CodeSetStatus status, CodeSetCategory category, String search) {
        String q = search == null ? null : search.trim().toLowerCase(Locale.ROOT);
        Map<UUID, long[]> counts = new HashMap<>();
        List<CodeSet> sets = new ArrayList<>(codeSetRepository.findByTenantIdIsNullAndDeletedAtIsNullOrderByNameAsc());
        collectCounts(counts, codeValueRepository.countByCodeSetForGeneral());
        if (!platform()) {
            UUID tenantId = requireTenant();
            Set<String> general = sets.stream().map(CodeSet::getCode).collect(Collectors.toSet());
            // A tenant's old copy of a general list is never used again, so it isn't shown
            codeSetRepository.findByTenantIdAndDeletedAtIsNullOrderByNameAsc(tenantId).stream()
                    .filter(s -> !general.contains(s.getCode()))
                    .forEach(sets::add);
            collectCounts(counts, codeValueRepository.countByCodeSetForTenant(tenantId));
        }

        return sets.stream()
                .filter(s -> status == null || s.getStatus() == status)
                .filter(s -> category == null || s.getCategory() == category)
                .filter(s -> q == null || q.isEmpty()
                        || s.getName().toLowerCase(Locale.ROOT).contains(q)
                        || s.getCode().toLowerCase(Locale.ROOT).contains(q)
                        || (s.getDescription() != null && s.getDescription().toLowerCase(Locale.ROOT).contains(q)))
                .map(s -> toResponse(s, counts.getOrDefault(s.getId(), new long[]{0, 0}), null))
                .toList();
    }

    @Transactional(readOnly = true)
    public CodeSetResponse getCodeSet(UUID id) {
        return detail(loadSet(id));
    }

    // =========================================================================
    // Code set lifecycle
    // =========================================================================

    @Transactional
    public CodeSetResponse createCodeSet(CreateCodeSetRequest request) {
        UUID tenantId = ownerTenant();
        String name = request.getName().trim();
        String code = resolveSetCode(tenantId, request.getCode(), name);

        CodeSet set = CodeSet.builder()
                .tenantId(tenantId)
                .code(code)
                .name(name)
                .description(blankToNull(request.getDescription()))
                .category(request.getCategory())
                .kind(CodeSetKind.CUSTOM)
                .policy(request.getPolicy() == null ? CodeSetPolicy.ENFORCED : request.getPolicy())
                .status(CodeSetStatus.DRAFT)
                .revision(1L)
                .createdBy(userId())
                .build();
        set = codeSetRepository.save(set);

        addValuesInternal(set, request.getValues(), CodeValueScope.TENANT, null, null, false);

        if (request.isPublish()) {
            publishInternal(set);
        }
        log.info("{} created code set {} ({} values, status {})",
                tenantId == null ? "Platform (general list)" : "Tenant " + tenantId, code, request.getValues().size(), set.getStatus());
        return detail(set);
    }

    @Transactional
    public CodeSetResponse updateCodeSet(UUID id, UpdateCodeSetRequest request) {
        CodeSet set = loadEditableSet(id);
        if (set.isSystem() && (request.getCategory() != set.getCategory() || request.getPolicy() != set.getPolicy())) {
            throw new BusinessException("System code sets can only be renamed; category and policy are fixed.");
        }
        set.setName(request.getName().trim());
        set.setDescription(blankToNull(request.getDescription()));
        set.setCategory(request.getCategory());
        set.setPolicy(request.getPolicy());
        set.bumpRevision(userId());
        return detail(codeSetRepository.save(set));
    }

    @Transactional
    public CodeSetResponse publish(UUID id) {
        CodeSet set = loadForChange(id);
        if (set.isArchived()) {
            throw new BusinessException("Restore the code set before publishing it.");
        }
        if (set.getStatus() != CodeSetStatus.PUBLISHED) {
            publishInternal(set);
        }
        return detail(set);
    }

    @Transactional
    public CodeSetResponse archive(UUID id) {
        CodeSet set = loadForChange(id);
        if (set.isSystem()) {
            throw new BusinessException("System code sets cannot be archived; the application depends on them.");
        }
        if (!set.isArchived()) {
            set.setStatus(CodeSetStatus.ARCHIVED);
            set.setArchivedAt(LocalDateTime.now());
            set.bumpRevision(userId());
            codeSetRepository.save(set);
        }
        return detail(set);
    }

    @Transactional
    public CodeSetResponse restore(UUID id) {
        CodeSet set = loadForChange(id);
        if (set.isArchived()) {
            set.setStatus(set.wasEverPublished() ? CodeSetStatus.PUBLISHED : CodeSetStatus.DRAFT);
            set.setArchivedAt(null);
            set.bumpRevision(userId());
            codeSetRepository.save(set);
        }
        return detail(set);
    }

    /** Hard delete — only for drafts that were never published (so no record can use their codes). */
    @Transactional
    public void delete(UUID id) {
        CodeSet set = loadForChange(id);
        if (set.isSystem()) {
            throw new BusinessException("System code sets cannot be deleted.");
        }
        if (set.wasEverPublished()) {
            throw new BusinessException("'" + set.getName() + "' has been published, so records may already use its "
                    + "codes. Archive it instead of deleting it.");
        }
        codeValueRepository.deleteAllBySet(set.getId());
        codeSetRepository.delete(set);
        log.info("{} deleted draft code set {}", set.isGeneral() ? "Platform" : "Tenant " + set.getTenantId(), set.getCode());
    }

    /** Copies a set (active tenant values only, same codes) into a new CUSTOM draft. */
    @Transactional
    public CodeSetResponse duplicate(UUID id, DuplicateCodeSetRequest request) {
        CodeSet source = loadForChange(id);
        UUID tenantId = source.getTenantId();
        String name = request.getName().trim();
        String code = resolveSetCode(tenantId, request.getCode(), name);

        CodeSet copy = codeSetRepository.save(CodeSet.builder()
                .tenantId(tenantId)
                .code(code)
                .name(name)
                .description(source.getDescription())
                .category(source.getCategory())
                .kind(CodeSetKind.CUSTOM)
                .policy(source.getPolicy())
                .status(CodeSetStatus.DRAFT)
                .revision(1L)
                .createdBy(userId())
                .build());

        List<CodeValue> values = codeValueRepository
                .findByCodeSetIdOrderBySortOrderAscLabelAsc(source.getId()).stream()
                .filter(v -> v.getScope() == CodeValueScope.TENANT && Boolean.TRUE.equals(v.getActive()))
                .map(v -> CodeValue.builder()
                        .codeSetId(copy.getId())
                        .tenantId(tenantId)
                        .scope(CodeValueScope.TENANT)
                        .code(v.getCode())
                        .label(v.getLabel())
                        .description(v.getDescription())
                        .sortOrder(v.getSortOrder())
                        .parentCode(v.getParentCode())
                        .attributes(v.getAttributes() == null ? null : new HashMap<>(v.getAttributes()))
                        .active(true)
                        .createdBy(userId())
                        .build())
                .toList();
        codeValueRepository.saveAll(values);
        return detail(copy);
    }

    // =========================================================================
    // Values
    // =========================================================================

    /** Tenant admin adds tenant-wide values. */
    @Transactional
    public CodeSetResponse addValue(UUID setId, CreateCodeValueRequest request) {
        CodeSet set = loadEditableSet(setId);
        requireStructureEditable(set);
        addValuesInternal(set, List.of(request), CodeValueScope.TENANT, null, null, false);
        set.bumpRevision(userId());
        return detail(codeSetRepository.save(set));
    }

    /** Paste / CSV import. Labels that already exist are skipped rather than failing the batch. */
    @Transactional
    public CodeSetResponse bulkAddValues(UUID setId, BulkCreateCodeValuesRequest request) {
        CodeSet set = loadEditableSet(setId);
        requireStructureEditable(set);
        addValuesInternal(set, request.getValues(), CodeValueScope.TENANT, null, null, true);
        set.bumpRevision(userId());
        return detail(codeSetRepository.save(set));
    }

    /** A school admin appends a value for their own school (policy APPEND only). */
    @Transactional
    public CodeSetResponse addSchoolValue(UUID setId, CreateCodeValueRequest request) {
        CodeSet set = loadForChange(setId);
        UUID schoolId = tenantContext.getCurrentSchoolId()
                .orElseThrow(() -> new BusinessException("Your session is not linked to a school."));
        School school = schoolRepository.findById(schoolId)
                .filter(s -> set.getTenantId().equals(s.getTenantId()))
                .orElseThrow(() -> new AccessDeniedException("School does not belong to this tenant."));

        if (set.getStatus() != CodeSetStatus.PUBLISHED) {
            throw new BusinessException("Only published code sets can be extended by schools.");
        }
        if (set.isSystem() || set.getPolicy() != CodeSetPolicy.APPEND) {
            throw new BusinessException("'" + set.getName() + "' is enforced by your tenant; schools cannot add values.");
        }
        addValuesInternal(set, List.of(request), CodeValueScope.SCHOOL, schoolId, school.getCampusCode(), false);
        set.bumpRevision(userId());
        return detail(codeSetRepository.save(set));
    }

    @Transactional
    public CodeSetResponse updateValue(UUID setId, UUID valueId, UpdateCodeValueRequest request) {
        CodeSet set = loadEditableSet(setId);
        CodeValue value = loadValue(set, valueId);
        requireValueAccess(value);

        String label = request.getLabel().trim();
        ensureLabelFree(set, value.getScope(), value.getSchoolId(), label, value.getId());
        value.setLabel(label);
        value.setDescription(blankToNull(request.getDescription()));
        if (!set.isSystem()) {
            // System values keep their parent / attributes: application logic reads them
            value.setParentCode(blankToNull(request.getParentCode()));
            value.setAttributes(request.getAttributes());
        }
        value.setUpdatedBy(userId());
        codeValueRepository.save(value);

        set.bumpRevision(userId());
        return detail(codeSetRepository.save(set));
    }

    /** Hides a value from new selections; records that already use it keep resolving it. */
    @Transactional
    public CodeSetResponse retireValue(UUID setId, UUID valueId) {
        CodeSet set = loadEditableSet(setId);
        requireStructureEditable(set);
        CodeValue value = loadValue(set, valueId);
        requireValueAccess(value);

        if (Boolean.TRUE.equals(value.getActive())) {
            if (set.getStatus() == CodeSetStatus.PUBLISHED && value.getScope() == CodeValueScope.TENANT
                    && activeTenantValueCount(set) <= 1) {
                throw new BusinessException("A published code set needs at least one active value. "
                        + "Add another value first, or archive the code set.");
            }
            value.setActive(false);
            value.setRetiredAt(LocalDateTime.now());
            value.setUpdatedBy(userId());
            codeValueRepository.save(value);
            set.bumpRevision(userId());
            codeSetRepository.save(set);
        }
        return detail(set);
    }

    @Transactional
    public CodeSetResponse restoreValue(UUID setId, UUID valueId) {
        CodeSet set = loadEditableSet(setId);
        CodeValue value = loadValue(set, valueId);
        requireValueAccess(value);

        if (!Boolean.TRUE.equals(value.getActive())) {
            ensureLabelFree(set, value.getScope(), value.getSchoolId(), value.getLabel(), value.getId());
            value.setActive(true);
            value.setRetiredAt(null);
            value.setUpdatedBy(userId());
            codeValueRepository.save(value);
            set.bumpRevision(userId());
            codeSetRepository.save(set);
        }
        return detail(set);
    }

    /** Hard delete — only while the set has never been published. */
    @Transactional
    public CodeSetResponse deleteValue(UUID setId, UUID valueId) {
        CodeSet set = loadEditableSet(setId);
        requireStructureEditable(set);
        CodeValue value = loadValue(set, valueId);
        requireValueAccess(value);

        if (set.wasEverPublished()) {
            throw new BusinessException("'" + set.getName() + "' has been published, so records may use '"
                    + value.getCode() + "'. Retire the value instead of deleting it.");
        }
        codeValueRepository.delete(value);
        set.bumpRevision(userId());
        return detail(codeSetRepository.save(set));
    }

    @Transactional
    public CodeSetResponse reorderValues(UUID setId, ReorderCodeValuesRequest request) {
        CodeSet set = loadEditableSet(setId);
        Map<UUID, CodeValue> byId = codeValueRepository
                .findByCodeSetIdOrderBySortOrderAscLabelAsc(set.getId()).stream()
                .collect(Collectors.toMap(CodeValue::getId, Function.identity()));

        int order = 1;
        for (UUID id : request.getValueIds()) {
            CodeValue v = byId.remove(id);
            if (v == null) {
                throw new ResourceNotFoundException("Value " + id + " does not belong to this code set.");
            }
            v.setSortOrder(order++);
        }
        // Values not mentioned keep their relative order after the listed ones
        for (CodeValue v : byId.values().stream().sorted(Comparator.comparing(CodeValue::getSortOrder)).toList()) {
            v.setSortOrder(order++);
        }
        set.bumpRevision(userId());
        codeSetRepository.save(set);
        return detail(set);
    }

    // =========================================================================
    // Seeding
    // =========================================================================

    /** Creates one platform template, published with its values ({@code tenantId} null for a general list). */
    @Transactional
    public CodeSet createFromTemplate(UUID tenantId, DefaultCodeSets.Template t) {
        CodeSet set = codeSetRepository.save(CodeSet.builder()
                .tenantId(tenantId)
                .code(t.code())
                .name(t.name())
                .description(t.description())
                .category(t.category())
                .kind(t.kind())
                .policy(t.policy())
                .status(CodeSetStatus.PUBLISHED)
                .publishedAt(LocalDateTime.now())
                .revision(1L)
                .createdBy(userId())
                .build());

        List<CodeValue> values = new ArrayList<>();
        int order = 1;
        for (DefaultCodeSets.ValueTemplate vt : t.values()) {
            values.add(CodeValue.builder()
                    .codeSetId(set.getId())
                    .tenantId(tenantId)
                    .scope(CodeValueScope.TENANT)
                    .code(vt.code())
                    .label(vt.label())
                    .sortOrder(order++)
                    .attributes(vt.attributes() == null ? null : new HashMap<>(vt.attributes()))
                    .active(true)
                    .createdBy(userId())
                    .build());
        }
        codeValueRepository.saveAll(values);
        return set;
    }

    // =========================================================================
    // Internals
    // =========================================================================

    private void publishInternal(CodeSet set) {
        if (activeTenantValueCount(set) == 0) {
            throw new BusinessException("Add at least one value before publishing '" + set.getName() + "'.");
        }
        set.setStatus(CodeSetStatus.PUBLISHED);
        if (set.getPublishedAt() == null) {
            set.setPublishedAt(LocalDateTime.now());
        }
        set.bumpRevision(userId());
        codeSetRepository.save(set);
    }

    /**
     * Adds values, generating codes where none were supplied.
     *
     * @param schoolPrefix school campus code, used to disambiguate a school value whose
     *                     generated code is already taken (e.g. ROUTE_1 → LKK_ROUTE_1)
     * @param skipDuplicateLabels true for bulk import (skip), false for single adds (fail)
     */
    private List<CodeValue> addValuesInternal(CodeSet set, List<CreateCodeValueRequest> requests,
                                              CodeValueScope scope, UUID schoolId, String schoolPrefix,
                                              boolean skipDuplicateLabels) {
        if (requests == null || requests.isEmpty()) return List.of();

        List<CodeValue> existing = codeValueRepository
                .findByCodeSetIdOrderBySortOrderAscLabelAsc(set.getId());
        // Codes are unique across the whole set, retired values included, and never reused
        Set<String> takenCodes = existing.stream().map(CodeValue::getCode).collect(Collectors.toCollection(HashSet::new));
        Set<String> visibleLabels = existing.stream()
                .filter(v -> Boolean.TRUE.equals(v.getActive()) && visibleTogether(v, scope, schoolId))
                .map(v -> normalizeLabel(v.getLabel()))
                .collect(Collectors.toCollection(HashSet::new));
        int sort = existing.stream().mapToInt(CodeValue::getSortOrder).max().orElse(0);

        List<CodeValue> toSave = new ArrayList<>();
        for (CreateCodeValueRequest r : requests) {
            String label = r.getLabel() == null ? "" : r.getLabel().trim();
            if (label.isEmpty()) continue;

            if (visibleLabels.contains(normalizeLabel(label))) {
                if (skipDuplicateLabels) continue;
                throw new DuplicateResourceException("'" + label + "' already exists in " + set.getName() + ".");
            }

            String code;
            if (r.getCode() != null && !r.getCode().isBlank()) {
                code = r.getCode().trim();
                if (!CodeGenerator.isValid(code)) {
                    throw new BusinessException("Invalid code '" + code + "'.");
                }
                if (takenCodes.contains(code)) {
                    throw new DuplicateResourceException("Code '" + code + "' is already used in " + set.getName()
                            + " (codes are never reused, even after a value is retired).");
                }
            } else {
                String base = CodeGenerator.fromLabel(label);
                if (base.isEmpty()) {
                    throw new BusinessException("Cannot generate a code from '" + label + "'. Please enter a code.");
                }
                if (scope == CodeValueScope.SCHOOL && takenCodes.contains(base) && schoolPrefix != null) {
                    String prefixed = CodeGenerator.fromLabel(schoolPrefix + " " + base);
                    if (!prefixed.isEmpty()) base = prefixed;
                }
                code = CodeGenerator.unique(base, takenCodes);
            }

            toSave.add(CodeValue.builder()
                    .codeSetId(set.getId())
                    .tenantId(set.getTenantId())
                    .scope(scope)
                    .schoolId(schoolId)
                    .code(code)
                    .label(label)
                    .description(blankToNull(r.getDescription()))
                    .sortOrder(r.getSortOrder() != null ? r.getSortOrder() : ++sort)
                    .parentCode(blankToNull(r.getParentCode()))
                    .attributes(r.getAttributes())
                    .active(true)
                    .createdBy(userId())
                    .build());
            takenCodes.add(code);
            visibleLabels.add(normalizeLabel(label));
        }
        return codeValueRepository.saveAll(toSave);
    }

    /** Would a value with this scope/school appear in the same dropdown as {@code v}? */
    private static boolean visibleTogether(CodeValue v, CodeValueScope scope, UUID schoolId) {
        if (v.getScope() == CodeValueScope.TENANT || scope == CodeValueScope.TENANT) return true;
        return Objects.equals(v.getSchoolId(), schoolId);
    }

    private void ensureLabelFree(CodeSet set, CodeValueScope scope, UUID schoolId, String label, UUID exceptId) {
        String normalized = normalizeLabel(label);
        boolean clash = codeValueRepository
                .findByCodeSetIdOrderBySortOrderAscLabelAsc(set.getId()).stream()
                .filter(v -> !v.getId().equals(exceptId))
                .filter(v -> Boolean.TRUE.equals(v.getActive()) && visibleTogether(v, scope, schoolId))
                .anyMatch(v -> normalizeLabel(v.getLabel()).equals(normalized));
        if (clash) {
            throw new DuplicateResourceException("'" + label.trim() + "' already exists in " + set.getName() + ".");
        }
    }

    private String resolveSetCode(UUID tenantId, String requested, String name) {
        String code;
        if (requested != null && !requested.isBlank()) {
            code = requested.trim();
            if (!CodeGenerator.isValid(code)) {
                throw new BusinessException("Invalid code '" + code + "'.");
            }
        } else {
            code = CodeGenerator.fromLabel(name);
            if (code.isEmpty()) {
                throw new BusinessException("Cannot generate a code from '" + name + "'. Please enter a code.");
            }
        }
        if (DefaultCodeSets.GENERAL_CODES.contains(code)
                || (tenantId != null && codeSetRepository.findByTenantIdIsNullAndCodeAndDeletedAtIsNull(code).isPresent())) {
            throw new DuplicateResourceException("'" + code + "' is a general list, kept by the platform for every school. "
                    + "Choose another name or code.");
        }
        if (DefaultCodeSets.isReserved(code)) {
            throw new DuplicateResourceException("'" + code + "' is reserved for a built-in code set. "
                    + "Choose another name or code.");
        }
        boolean taken = tenantId == null
                // A new general list must not clash with any tenant's own list of the same code
                ? codeSetRepository.existsByCodeAndDeletedAtIsNull(code)
                : codeSetRepository.existsByTenantIdAndCodeAndDeletedAtIsNull(tenantId, code);
        if (taken) {
            throw new DuplicateResourceException(tenantId == null
                    ? "A code set with code '" + code + "' already exists (in a tenant or as a general list)."
                    : "A code set with code '" + code + "' already exists.");
        }
        return code;
    }

    private long activeTenantValueCount(CodeSet set) {
        return codeValueRepository
                .findByCodeSetIdOrderBySortOrderAscLabelAsc(set.getId()).stream()
                .filter(v -> v.getScope() == CodeValueScope.TENANT && Boolean.TRUE.equals(v.getActive()))
                .count();
    }

    private void requireStructureEditable(CodeSet set) {
        if (set.isSystem()) {
            throw new BusinessException("'" + set.getName() + "' is a system code set: values can be relabelled "
                    + "and reordered, but not added, retired or deleted.");
        }
    }

    /** Tenant admins may change any value; school staff only their own school's values. */
    private void requireValueAccess(CodeValue value) {
        if (tenantContext.isTenantAdmin() || platform()) return;
        UUID schoolId = tenantContext.getCurrentSchoolId().orElse(null);
        if (value.getScope() != CodeValueScope.SCHOOL || schoolId == null || !schoolId.equals(value.getSchoolId())) {
            throw new AccessDeniedException("You can only change values your school added.");
        }
    }

    /** A set the caller may read: the platform admin the general lists; a tenant its own and the general ones. */
    private CodeSet loadSet(UUID id) {
        Optional<CodeSet> set = platform()
                ? codeSetRepository.findByIdAndTenantIdIsNullAndDeletedAtIsNull(id)
                : codeSetRepository.findByIdAndTenantIdAndDeletedAtIsNull(id, requireTenant())
                        .or(() -> codeSetRepository.findByIdAndTenantIdIsNullAndDeletedAtIsNull(id));
        return set.orElseThrow(() -> new ResourceNotFoundException("Code set not found."));
    }

    /** A set the caller may change: tenants never change a general list. */
    private CodeSet loadForChange(UUID id) {
        CodeSet set = loadSet(id);
        if (set.isGeneral() && !platform()) {
            throw new BusinessException("'" + set.getName() + "' is a general list, kept by the platform for every "
                    + "school, so it can't be changed here. Ask the platform admin if a value is missing.");
        }
        return set;
    }

    private CodeSet loadEditableSet(UUID id) {
        CodeSet set = loadForChange(id);
        if (set.isArchived()) {
            throw new BusinessException("'" + set.getName() + "' is archived. Restore it before making changes.");
        }
        return set;
    }

    private CodeValue loadValue(CodeSet set, UUID valueId) {
        return codeValueRepository.findByIdAndCodeSetId(valueId, set.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Value not found in this code set."));
    }

    private CodeSetResponse detail(CodeSet set) {
        List<CodeValue> values = codeValueRepository
                .findByCodeSetIdOrderBySortOrderAscLabelAsc(set.getId());

        // School staff see tenant values plus their own school's additions only
        if (!tenantContext.isTenantAdmin() && !platform()) {
            UUID schoolId = tenantContext.getCurrentSchoolId().orElse(null);
            values = values.stream()
                    .filter(v -> v.getScope() == CodeValueScope.TENANT || Objects.equals(v.getSchoolId(), schoolId))
                    .toList();
        }
        long active = values.stream().filter(v -> Boolean.TRUE.equals(v.getActive())).count();
        return toResponse(set, new long[]{values.size(), active},
                values.stream().map(CodeSetService::toValueResponse).toList());
    }

    private static void collectCounts(Map<UUID, long[]> counts, List<Object[]> rows) {
        for (Object[] row : rows) {
            counts.put((UUID) row[0], new long[]{((Number) row[1]).longValue(), ((Number) row[2]).longValue()});
        }
    }

    private static CodeSetResponse toResponse(CodeSet s, long[] counts, List<CodeValueResponse> values) {
        return CodeSetResponse.builder()
                .id(s.getId())
                .code(s.getCode())
                .name(s.getName())
                .description(s.getDescription())
                .category(s.getCategory())
                .kind(s.getKind())
                .general(s.isGeneral())
                .policy(s.getPolicy())
                .status(s.getStatus())
                .revision(s.getRevision())
                .valueCount(counts[0])
                .activeValueCount(counts[1])
                .publishedAt(s.getPublishedAt())
                .archivedAt(s.getArchivedAt())
                .createdAt(s.getCreatedAt())
                .updatedAt(s.getUpdatedAt())
                .values(values)
                .build();
    }

    static CodeValueResponse toValueResponse(CodeValue v) {
        return CodeValueResponse.builder()
                .id(v.getId())
                .code(v.getCode())
                .label(v.getLabel())
                .description(v.getDescription())
                .sortOrder(v.getSortOrder())
                .parentCode(v.getParentCode())
                .attributes(v.getAttributes())
                .active(v.getActive())
                .scope(v.getScope())
                .schoolId(v.getSchoolId())
                .retiredAt(v.getRetiredAt())
                .createdAt(v.getCreatedAt())
                .updatedAt(v.getUpdatedAt())
                .build();
    }

    /** The platform admin manages the general lists. */
    private boolean platform() {
        return tenantContext.isPlatformAdmin();
    }

    /** Who a new set belongs to: no tenant (a general list) for the platform admin, else the caller's tenant. */
    private UUID ownerTenant() {
        return platform() ? null : requireTenant();
    }

    private UUID requireTenant() {
        return tenantContext.getCurrentTenantId()
                .orElseThrow(() -> new AccessDeniedException("Your session is not linked to a tenant."));
    }

    private String userId() {
        return tenantContext.getCurrentUserId().orElse(null);
    }

    private static String normalizeLabel(String label) {
        return label.trim().replaceAll("\\s+", " ").toLowerCase(Locale.ROOT);
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
