package com.school.attendance.codeset.service;

import com.school.attendance.codeset.dto.CodeSetImportResult;
import com.school.attendance.codeset.dto.CodeSetImportResult.RowAction;
import com.school.attendance.codeset.dto.CodeSetImportResult.RowResult;
import com.school.attendance.codeset.dto.CodeSetImportResult.SetAction;
import com.school.attendance.codeset.dto.CodeSetImportResult.SetSummary;
import com.school.attendance.codeset.entity.*;
import com.school.attendance.codeset.repository.CodeSetRepository;
import com.school.attendance.codeset.repository.CodeValueRepository;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.security.TenantContext;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.interceptor.TransactionAspectSupport;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Excel import / export of application code sets.
 *
 * <p><b>Idempotent merge</b> — uploading the same file twice changes nothing:</p>
 * <ul>
 *   <li>A code set is matched by its code; if the row has no code, by name, then by
 *       the code generated from the name. Matched sets are never modified.</li>
 *   <li>A built-in code (BLOOD_GROUP, …) the tenant doesn't have yet is first created
 *       from the platform template, then the file's extra values are merged in.</li>
 *   <li>A value is matched by label (case/spacing-insensitive) or by code, including
 *       retired values. Matches are skipped; only genuinely new values are added.</li>
 *   <li>Rows with errors are reported and skipped; the rest of the file still imports.</li>
 * </ul>
 *
 * <p>{@code dryRun} runs the exact same logic and rolls the transaction back, so the
 * preview shows precisely what the real import will do.</p>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class CodeSetImportService {

    private final CodeSetRepository codeSetRepository;
    private final CodeValueRepository codeValueRepository;
    private final CodeSetService codeSetService;
    private final TenantContext tenantContext;

    /** Working state for one code set while the file is processed. */
    private static final class SetState {
        CodeSet set;
        SetSummary summary;
        String blockedReason; // non-null → values can't be added
        Set<String> codes = new HashSet<>();
        Set<String> labels = new HashSet<>();
        int nextSort;
        boolean created;
    }

    // =========================================================================
    // Import
    // =========================================================================

    @Transactional
    public CodeSetImportResult importWorkbook(MultipartFile file, boolean publishNew, boolean dryRun) {
        UUID tenantId = requireTenant();
        String user = tenantContext.getCurrentUserId().orElse(null);
        validateFile(file);

        List<CodeSetWorkbook.Row> rows;
        try (InputStream in = file.getInputStream()) {
            rows = CodeSetWorkbook.read(in, file.getOriginalFilename());
        } catch (IOException e) {
            throw new BusinessException("Could not read the uploaded file.");
        }
        if (rows.isEmpty()) {
            throw new BusinessException("The file has no data rows. Fill in the 'Code Sets' sheet and try again.");
        }

        CodeSetImportResult result = CodeSetImportResult.builder().dryRun(dryRun).rowsRead(rows.size()).build();

        // Existing sets, looked up by code and by name
        List<CodeSet> existing = codeSetRepository.findByTenantIdAndDeletedAtIsNull(tenantId);
        Map<String, CodeSet> byCode = existing.stream().collect(Collectors.toMap(CodeSet::getCode, s -> s, (a, b) -> a));
        Map<String, CodeSet> byName = existing.stream()
                .collect(Collectors.toMap(s -> norm(s.getName()), s -> s, (a, b) -> a));

        Map<String, SetState> states = new LinkedHashMap<>();
        // Rows of the same set may omit the code: remember name → resolved code within the file
        Map<String, String> fileNameToCode = new HashMap<>();

        for (CodeSetWorkbook.Row row : rows) {
            // ---- resolve the code set for this row
            String explicitCode = row.setCode().isEmpty() ? null : row.setCode().trim().toUpperCase(Locale.ROOT);
            if (explicitCode != null && !CodeGenerator.isValid(explicitCode)) {
                error(result, row, "Invalid code set code '" + row.setCode() + "' (use UPPER_SNAKE_CASE, starting with a letter).");
                continue;
            }
            if (explicitCode == null && row.setName().isEmpty()) {
                error(result, row, "Code Set Name is required.");
                continue;
            }

            String setCode = explicitCode;
            if (setCode == null) {
                setCode = fileNameToCode.get(norm(row.setName()));
            }
            if (setCode == null) {
                CodeSet named = byName.get(norm(row.setName()));
                setCode = named != null ? named.getCode() : CodeGenerator.fromLabel(row.setName());
            }
            if (setCode.isEmpty()) {
                error(result, row, "Cannot generate a code from '" + row.setName() + "'. Enter a Code Set Code.");
                continue;
            }
            if (!row.setName().isEmpty()) fileNameToCode.putIfAbsent(norm(row.setName()), setCode);

            SetState st = states.get(setCode);
            if (st == null) {
                st = resolveSet(tenantId, user, setCode, row, byCode, result);
                states.put(setCode, st);
            }
            if (st.set == null) {
                // The set itself failed (e.g. bad category); report each of its rows once
                error(result, row, st.summary.getMessage());
                continue;
            }

            // ---- the value
            String label = row.valueLabel();
            if (label.isEmpty() && row.valueCode().isEmpty()) {
                addRow(result, row, st, null, null, RowAction.SET_ONLY,
                        st.created ? "Code set created without values" : "Code set already exists");
                continue;
            }
            if (label.isEmpty()) {
                error(result, row, "Value Label is required when a Value Code is given.");
                continue;
            }
            if (st.blockedReason != null) {
                skip(result, row, st, label, st.blockedReason);
                continue;
            }
            if (st.labels.contains(norm(label))) {
                skip(result, row, st, label, "Already exists");
                continue;
            }

            String code;
            if (!row.valueCode().isEmpty()) {
                code = row.valueCode().trim().toUpperCase(Locale.ROOT);
                if (!CodeGenerator.isValid(code)) {
                    error(result, row, "Invalid value code '" + row.valueCode() + "' (use UPPER_SNAKE_CASE, starting with a letter).");
                    continue;
                }
                if (st.codes.contains(code)) {
                    skip(result, row, st, label, "Code " + code + " already exists (codes are never reused)");
                    continue;
                }
            } else {
                String base = CodeGenerator.fromLabel(label);
                if (base.isEmpty()) {
                    error(result, row, "Cannot generate a code from '" + label + "'. Enter a Value Code.");
                    continue;
                }
                code = CodeGenerator.unique(base, st.codes);
            }

            Integer sort = null;
            if (!row.sortOrder().isEmpty()) {
                try {
                    sort = (int) Double.parseDouble(row.sortOrder());
                } catch (NumberFormatException e) {
                    error(result, row, "Sort Order must be a number.");
                    continue;
                }
            }
            String parent = row.parentCode().isEmpty() ? null : row.parentCode().trim().toUpperCase(Locale.ROOT);
            if (parent != null && !CodeGenerator.isValid(parent)) {
                error(result, row, "Invalid parent code '" + row.parentCode() + "'.");
                continue;
            }

            codeValueRepository.save(CodeValue.builder()
                    .codeSetId(st.set.getId())
                    .tenantId(tenantId)
                    .scope(CodeValueScope.TENANT)
                    .code(code)
                    .label(label)
                    .description(row.valueDescription().isEmpty() ? null : row.valueDescription())
                    .sortOrder(sort != null ? sort : ++st.nextSort)
                    .parentCode(parent)
                    .attributes(CodeSetWorkbook.parseAttributes(row.attributes()))
                    .active(true)
                    .createdBy(user)
                    .build());
            st.codes.add(code);
            st.labels.add(norm(label));
            if (sort != null) st.nextSort = Math.max(st.nextSort, sort);
            st.summary.setValuesAdded(st.summary.getValuesAdded() + 1);
            result.setValuesCreated(result.getValuesCreated() + 1);
            addRow(result, row, st, label, code, RowAction.VALUE_CREATED, null);
        }

        // ---- finalize sets: publish new ones, bump revision where values changed
        for (SetState st : states.values()) {
            if (st.set == null) {
                result.getSets().add(st.summary);
                continue;
            }
            boolean changed = st.summary.getValuesAdded() > 0;
            if (st.created && publishNew && !st.labels.isEmpty()) {
                st.set.setStatus(CodeSetStatus.PUBLISHED);
                st.set.setPublishedAt(LocalDateTime.now());
                changed = true;
            }
            if (changed && !st.created) {
                st.set.bumpRevision(user);
            }
            codeSetRepository.save(st.set);
            st.summary.setStatus(st.set.getStatus().name());
            result.getSets().add(st.summary);
        }

        result.setErrorCount((int) result.getRows().stream().filter(r -> r.getAction() == RowAction.ERROR).count());

        if (dryRun) {
            // Preview: identical logic, nothing persisted
            TransactionAspectSupport.currentTransactionStatus().setRollbackOnly();
        } else {
            log.info("Tenant {} imported code sets: {} created, {} seeded, {} values added, {} skipped, {} errors",
                    tenantId, result.getSetsCreated(), result.getSetsSeeded(), result.getValuesCreated(),
                    result.getValuesSkipped(), result.getErrorCount());
        }
        return result;
    }

    private SetState resolveSet(UUID tenantId, String user, String code, CodeSetWorkbook.Row row,
                                Map<String, CodeSet> byCode, CodeSetImportResult result) {
        SetState st = new SetState();
        SetSummary summary = SetSummary.builder().code(code).name(row.setName().isEmpty() ? code : row.setName()).build();
        st.summary = summary;

        CodeSet set = byCode.get(code);
        if (set != null) {
            summary.setAction(SetAction.EXISTING);
            summary.setName(set.getName());
            result.setSetsExisting(result.getSetsExisting() + 1);
        } else if (DefaultCodeSets.MODULE_BACKED_CODES.contains(code)) {
            summary.setAction(SetAction.ERROR);
            summary.setMessage(code + " is managed by its own module (e.g. Sports Houses, Subjects), not by code set import.");
            return st;
        } else if (DefaultCodeSets.findTemplate(code).isPresent()) {
            set = codeSetService.createFromTemplate(tenantId, DefaultCodeSets.findTemplate(code).get());
            st.created = false; // a platform set, treated like an existing one from here on
            summary.setAction(SetAction.SEEDED);
            summary.setName(set.getName());
            summary.setMessage("Created from the platform default, then your values were merged in");
            result.setSetsSeeded(result.getSetsSeeded() + 1);
        } else {
            Optional<CodeSetCategory> category = CodeSetWorkbook.parseCategory(row.category());
            Optional<CodeSetPolicy> policy = CodeSetWorkbook.parsePolicy(row.policy());
            if (category.isEmpty()) {
                summary.setAction(SetAction.ERROR);
                summary.setMessage("Unknown category '" + row.category() + "' for " + summary.getName() + ".");
                return st;
            }
            if (policy.isEmpty()) {
                summary.setAction(SetAction.ERROR);
                summary.setMessage("Unknown policy '" + row.policy() + "' (use Enforced or Schools may add).");
                return st;
            }
            if (row.setName().isEmpty()) {
                summary.setAction(SetAction.ERROR);
                summary.setMessage("Code Set Name is required to create " + code + ".");
                return st;
            }
            set = codeSetRepository.save(CodeSet.builder()
                    .tenantId(tenantId)
                    .code(code)
                    .name(truncate(row.setName(), 120))
                    .description(row.setDescription().isEmpty() ? null : truncate(row.setDescription(), 500))
                    .category(category.get())
                    .kind(CodeSetKind.CUSTOM)
                    .policy(policy.get())
                    .status(CodeSetStatus.DRAFT)
                    .revision(1L)
                    .createdBy(user)
                    .build());
            byCode.put(code, set);
            st.created = true;
            summary.setAction(SetAction.CREATED);
            result.setSetsCreated(result.getSetsCreated() + 1);
        }

        st.set = set;
        if (set.isArchived()) st.blockedReason = "Code set is archived — restore it first";
        else if (set.isSystem()) st.blockedReason = "System code set — values can't be added";

        for (CodeValue v : codeValueRepository.findByCodeSetIdAndTenantIdOrderBySortOrderAscLabelAsc(set.getId(), tenantId)) {
            st.codes.add(v.getCode());
            // Tenant-wide labels (active or retired) count as existing
            if (v.getScope() == CodeValueScope.TENANT) st.labels.add(norm(v.getLabel()));
            st.nextSort = Math.max(st.nextSort, v.getSortOrder());
        }
        return st;
    }

    // =========================================================================
    // Export / template
    // =========================================================================

    @Transactional(readOnly = true)
    public byte[] export(boolean includeArchived) {
        UUID tenantId = requireTenant();
        List<CodeSet> sets = codeSetRepository.findByTenantIdAndDeletedAtIsNullOrderByNameAsc(tenantId).stream()
                .filter(s -> includeArchived || !s.isArchived())
                .toList();
        Map<UUID, List<CodeValue>> values = codeValueRepository
                .findByCodeSetIdInAndTenantIdOrderBySortOrderAscLabelAsc(sets.stream().map(CodeSet::getId).toList(), tenantId)
                .stream()
                .collect(Collectors.groupingBy(CodeValue::getCodeSetId));
        return CodeSetWorkbook.write(sets, values);
    }

    public byte[] template() {
        return CodeSetWorkbook.template();
    }

    // =========================================================================
    // Helpers
    // =========================================================================

    private static void validateFile(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new BusinessException("Choose an Excel (.xlsx) or CSV file to upload.");
        }
        String name = Objects.toString(file.getOriginalFilename(), "").toLowerCase(Locale.ROOT);
        if (!name.endsWith(".xlsx") && !name.endsWith(".xls") && !name.endsWith(".csv")) {
            throw new BusinessException("Upload an Excel (.xlsx) or CSV (.csv) file. Download the template to get started.");
        }
    }

    private static void error(CodeSetImportResult result, CodeSetWorkbook.Row row, String message) {
        result.getRows().add(RowResult.builder()
                .row(row.rowNumber())
                .codeSet(row.setName().isEmpty() ? row.setCode() : row.setName())
                .value(row.valueLabel())
                .action(RowAction.ERROR)
                .message(message)
                .build());
    }

    private static void skip(CodeSetImportResult result, CodeSetWorkbook.Row row, SetState st, String label, String reason) {
        st.summary.setValuesSkipped(st.summary.getValuesSkipped() + 1);
        result.setValuesSkipped(result.getValuesSkipped() + 1);
        addRow(result, row, st, label, null, RowAction.SKIPPED, reason);
    }

    private static void addRow(CodeSetImportResult result, CodeSetWorkbook.Row row, SetState st, String label,
                               String code, RowAction action, String message) {
        result.getRows().add(RowResult.builder()
                .row(row.rowNumber())
                .codeSet(st.summary.getName())
                .value(label)
                .valueCode(code)
                .action(action)
                .message(message)
                .build());
    }

    private static String norm(String s) {
        return s == null ? "" : s.trim().replaceAll("\\s+", " ").toLowerCase(Locale.ROOT);
    }

    private static String truncate(String s, int max) {
        return s.length() <= max ? s : s.substring(0, max);
    }

    private UUID requireTenant() {
        return tenantContext.getCurrentTenantId()
                .orElseThrow(() -> new AccessDeniedException("Your session is not linked to a tenant."));
    }
}
