package com.school.attendance.startup;

import com.school.attendance.codeset.entity.CodeSet;
import com.school.attendance.codeset.entity.CodeSetStatus;
import com.school.attendance.codeset.entity.CodeValue;
import com.school.attendance.codeset.entity.CodeValueScope;
import com.school.attendance.codeset.repository.CodeSetRepository;
import com.school.attendance.codeset.repository.CodeValueRepository;
import com.school.attendance.codeset.service.CodeSetService;
import com.school.attendance.codeset.service.DefaultCodeSets;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * General code sets (gender, blood group, qualification, …) exist once for every tenant, with no
 * tenant id. On every start this, idempotently:
 *
 * <ol>
 *   <li>lets {@code tenant_id} be null on code_sets and code_values (ddl-auto update never drops a
 *       NOT NULL) and makes general codes unique among themselves;</li>
 *   <li>creates each general list that is missing, published;</li>
 *   <li>adds template values a general list doesn't have yet (labels the platform admin changed
 *       are left alone);</li>
 *   <li>archives tenants' own copies of general lists, and of lists now kept by their own module
 *       ({@link DefaultCodeSets#RETIRED_CODES}). Nothing is deleted. Records keep their codes,
 *       which the general list has too, so they still read the same.</li>
 * </ol>
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class GeneralCodeSetSeeder {

    private final JdbcTemplate jdbcTemplate;
    private final CodeSetRepository codeSetRepository;
    private final CodeValueRepository codeValueRepository;
    private final CodeSetService codeSetService;

    @EventListener(ApplicationReadyEvent.class)
    @Order(1)
    @Transactional
    public void seed() {
        allowGeneralRows();
        int created = 0, valuesAdded = 0;
        for (DefaultCodeSets.Template t : DefaultCodeSets.GENERAL_LISTS) {
            var existing = codeSetRepository.findByTenantIdIsNullAndCodeAndDeletedAtIsNull(t.code());
            if (existing.isEmpty()) {
                codeSetService.createFromTemplate(null, t);
                created++;
            } else {
                valuesAdded += addMissingValues(existing.get(), t);
            }
        }
        int archived = archiveTenantCopies();
        if (created + valuesAdded + archived > 0) {
            log.info("General code sets: {} created, {} values added, {} tenant copies archived", created, valuesAdded, archived);
        }
    }

    private void allowGeneralRows() {
        jdbcTemplate.execute("ALTER TABLE code_sets ALTER COLUMN tenant_id DROP NOT NULL");
        jdbcTemplate.execute("ALTER TABLE code_values ALTER COLUMN tenant_id DROP NOT NULL");
        // (tenant_id, code) is unique per tenant; nulls never clash in Postgres, so general codes need their own
        jdbcTemplate.execute("CREATE UNIQUE INDEX IF NOT EXISTS uk_code_sets_general_code ON code_sets (code) "
                + "WHERE tenant_id IS NULL AND deleted_at IS NULL");
    }

    private int addMissingValues(CodeSet set, DefaultCodeSets.Template t) {
        List<CodeValue> values = codeValueRepository.findByCodeSetIdOrderBySortOrderAscLabelAsc(set.getId());
        Set<String> codes = values.stream().map(CodeValue::getCode).collect(Collectors.toCollection(HashSet::new));
        int order = values.stream().mapToInt(CodeValue::getSortOrder).max().orElse(0);
        int added = 0;
        for (DefaultCodeSets.ValueTemplate vt : t.values()) {
            if (codes.contains(vt.code())) continue;
            codeValueRepository.save(CodeValue.builder()
                    .codeSetId(set.getId())
                    .scope(CodeValueScope.TENANT)
                    .code(vt.code())
                    .label(vt.label())
                    .sortOrder(++order)
                    .attributes(vt.attributes() == null ? null : new HashMap<>(vt.attributes()))
                    .active(true)
                    .build());
            added++;
        }
        if (added > 0) {
            set.bumpRevision(null);
            codeSetRepository.save(set);
        }
        return added;
    }

    private int archiveTenantCopies() {
        Set<String> codes = Stream.concat(DefaultCodeSets.GENERAL_CODES.stream(), DefaultCodeSets.RETIRED_CODES.stream())
                .collect(Collectors.toSet());
        List<CodeSet> copies = codeSetRepository
                .findByTenantIdIsNotNullAndCodeInAndStatusNotAndDeletedAtIsNull(codes, CodeSetStatus.ARCHIVED);
        for (CodeSet copy : copies) {
            if (DefaultCodeSets.GENERAL_CODES.contains(copy.getCode())) warnAboutOwnValues(copy);
            copy.setStatus(CodeSetStatus.ARCHIVED);
            copy.setArchivedAt(LocalDateTime.now());
            copy.bumpRevision(null);
        }
        codeSetRepository.saveAll(copies);
        return copies.size();
    }

    /** A tenant value the general list lacks would show as its bare code on old records: say so. */
    private void warnAboutOwnValues(CodeSet copy) {
        Set<String> general = codeSetRepository.findByTenantIdIsNullAndCodeAndDeletedAtIsNull(copy.getCode())
                .map(g -> codeValueRepository.findByCodeSetIdOrderBySortOrderAscLabelAsc(g.getId()).stream()
                        .map(CodeValue::getCode).collect(Collectors.toSet()))
                .orElse(Set.of());
        List<String> own = codeValueRepository.findByCodeSetIdOrderBySortOrderAscLabelAsc(copy.getId()).stream()
                .map(CodeValue::getCode).filter(c -> !general.contains(c)).toList();
        if (!own.isEmpty()) {
            log.warn("Tenant {} had values in {} that the general list lacks: {}. Add them to the general list "
                    + "if records use them.", copy.getTenantId(), copy.getCode(), own);
        }
    }
}
