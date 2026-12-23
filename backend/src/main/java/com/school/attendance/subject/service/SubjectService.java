package com.school.attendance.subject.service;

import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.common.exception.ResourceNotFoundException;
import com.school.attendance.security.TenantContext;
import com.school.attendance.subject.dto.SubjectDtos.*;
import com.school.attendance.subject.entity.SchoolSubjectSetting;
import com.school.attendance.subject.entity.Subject;
import com.school.attendance.subject.entity.SubjectTrack;
import com.school.attendance.subject.entity.SubjectType;
import com.school.attendance.subject.repository.SchoolSubjectSettingRepository;
import com.school.attendance.subject.repository.SubjectRepository;
import com.school.attendance.user.entity.SchoolSection;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * The subject catalogue: the Tenant Admin keeps the tenant's list; each school inherits it,
 * may stop offering or re-time subjects that are not locked, and may add its own.
 * Tenant and school always come from the caller's token.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class SubjectService {

    static final int MAX_PERIODS = 20;

    private final SubjectRepository subjects;
    private final SchoolSubjectSettingRepository settings;
    private final TenantContext tenantContext;

    // ------------------------------------------------------------------ context

    private UUID tenantId() {
        return tenantContext.getCurrentTenantId()
                .orElseThrow(() -> new BusinessException("Your login is not linked to a tenant."));
    }

    private UUID schoolId() {
        return tenantContext.getCurrentSchoolId()
                .orElseThrow(() -> new BusinessException("Your login is not linked to a school."));
    }

    private String user() {
        return tenantContext.getCurrentUserId().orElse(null);
    }

    public Options options() {
        return new Options(
                Arrays.stream(SchoolSection.values()).map(s -> new Option(s.name(), s.getDisplayName())).toList(),
                Arrays.stream(SubjectType.values()).map(t -> new Option(t.name(), t.label())).toList(),
                Arrays.stream(SubjectTrack.values()).map(t -> new Option(t.name(), t.label())).toList());
    }

    /**
     * A new tenant starts from the standard list. Standard subjects added to the list later are added
     * to tenants that never had them; codes are never reused, so a retired one is not brought back.
     */
    @Transactional
    public void ensureSeeded(UUID tenantId) {
        List<Subject> existing = subjects.findTenantSubjects(tenantId);
        Set<String> have = existing.stream().map(Subject::getCode).collect(Collectors.toSet());
        if (have.size() >= DefaultSubjects.ALL.size()
                && DefaultSubjects.ALL.stream().allMatch(d -> have.contains(d.code()))) return;
        int order = existing.size();
        int added = 0;
        for (DefaultSubjects.Default d : DefaultSubjects.ALL) {
            if (have.contains(d.code()) || subjects.existsByTenantIdAndCode(tenantId, d.code())) continue;
            subjects.save(Subject.builder()
                    .tenantId(tenantId).code(d.code()).name(d.name()).description(d.description()).icon(d.icon())
                    .section(d.section()).subjectType(d.type()).track(d.track()).periodsPerWeek(d.periods())
                    .practical(d.practical()).locked(SubjectType.CORE.name().equals(d.type()))
                    .active(true).sortOrder(order++).createdBy("system").build());
            added++;
        }
        if (added > 0) log.info("Added {} standard subjects for tenant {}", added, tenantId);
    }

    // ------------------------------------------------------------------ tenant

    @Transactional
    public List<TenantSubject> tenantCatalogue() {
        UUID tenant = tenantId();
        ensureSeeded(tenant);
        Map<UUID, long[]> usage = new HashMap<>();
        for (Object[] r : settings.usageByTenant(tenant)) {
            usage.put((UUID) r[0], new long[]{((Number) r[1]).longValue(), ((Number) r[2]).longValue()});
        }
        return subjects.findTenantSubjects(tenant).stream().map(s -> {
            long[] u = usage.getOrDefault(s.getId(), new long[]{0, 0});
            return new TenantSubject(s.getId(), s.getCode(), s.getName(), s.getDescription(), s.getIcon(),
                    s.getSection(), sectionLabel(s.getSection()), s.getSubjectType(), typeLabel(s.getSubjectType()),
                    s.getTrack(), trackLabel(s.getTrack()), s.getPeriodsPerWeek(), s.getPractical(),
                    s.getLocked(), s.getActive(), u[0], u[1]);
        }).toList();
    }

    @Transactional
    public TenantSubject createTenantSubject(SubjectRequest req) {
        UUID tenant = tenantId();
        ensureSeeded(tenant);
        Subject s = new Subject();
        s.setTenantId(tenant);
        apply(s, req, true);
        s.setCode(newCode(tenant, req.code(), s.getSection(), s.getName()));
        s.setLocked(Boolean.TRUE.equals(req.locked()));
        s.setSortOrder(subjects.findTenantSubjects(tenant).size());
        s.setActive(true);
        s.setCreatedBy(user());
        ensureNameFree(tenant, null, s);
        subjects.save(s);
        return find(tenantCatalogue(), s.getId());
    }

    @Transactional
    public TenantSubject updateTenantSubject(UUID id, SubjectRequest req) {
        Subject s = tenantSubject(id);
        apply(s, req, false);
        if (req.locked() != null) s.setLocked(req.locked());
        s.setUpdatedBy(user());
        ensureNameFree(s.getTenantId(), null, s);
        subjects.save(s);
        return find(tenantCatalogue(), id);
    }

    @Transactional
    public TenantSubject setTenantSubjectActive(UUID id, boolean active) {
        Subject s = tenantSubject(id);
        if (active) ensureNameFree(s.getTenantId(), null, withActive(s));
        s.setActive(active);
        s.setUpdatedBy(user());
        subjects.save(s);
        return find(tenantCatalogue(), id);
    }

    private Subject tenantSubject(UUID id) {
        Subject s = subjects.findByIdAndTenantId(id, tenantId())
                .orElseThrow(() -> new ResourceNotFoundException("Subject not found"));
        if (!s.isTenantSubject()) throw new BusinessException("That subject belongs to one school; the school manages it.");
        return s;
    }

    // ------------------------------------------------------------------ school

    @Transactional
    public List<SchoolSubject> schoolSubjects() {
        UUID tenant = tenantId();
        UUID school = schoolId();
        ensureSeeded(tenant);
        Map<UUID, SchoolSubjectSetting> mine = settings.findBySchoolId(school).stream()
                .collect(Collectors.toMap(SchoolSubjectSetting::getSubjectId, Function.identity()));
        List<SchoolSubject> rows = new ArrayList<>();
        for (Subject s : subjects.findTenantSubjects(tenant)) {
            if (!s.getActive()) continue; // retired by the tenant: gone for new use everywhere
            SchoolSubjectSetting set = s.getLocked() ? null : mine.get(s.getId());
            boolean offered = set == null || set.getOffered();
            int periods = set != null && set.getPeriodsPerWeek() != null ? set.getPeriodsPerWeek() : s.getPeriodsPerWeek();
            String source = s.getLocked() ? "LOCKED" : set == null ? "INHERITED" : "CHANGED";
            rows.add(schoolRow(s, source, offered, periods, s.getPeriodsPerWeek(), true));
        }
        for (Subject s : subjects.findByTenantIdAndSchoolIdOrderBySortOrderAscNameAsc(tenant, school)) {
            rows.add(schoolRow(s, "SCHOOL", s.getActive(), s.getPeriodsPerWeek(), null, s.getActive()));
        }
        return rows;
    }

    /**
     * Subjects of this tenant the school's list leaves out because the tenant retired them,
     * so pages that still refer to one can name it. Not offered, not active.
     */
    @Transactional(readOnly = true)
    public List<SchoolSubject> retiredTenantSubjects(Collection<UUID> ids) {
        if (ids.isEmpty()) return List.of();
        UUID tenant = tenantId();
        return subjects.findAllById(ids).stream()
                .filter(s -> tenant.equals(s.getTenantId()) && s.isTenantSubject() && !s.getActive())
                .map(s -> schoolRow(s, "RETIRED", false, s.getPeriodsPerWeek(), s.getPeriodsPerWeek(), false))
                .toList();
    }

    /** Offer or stop offering a tenant subject, or give it this school's periods. */
    @Transactional
    public SchoolSubject setSchoolSetting(UUID subjectId, SchoolSettingRequest req) {
        UUID school = schoolId();
        Subject s = tenantSubject(subjectId);
        if (!s.getActive()) throw new BusinessException("This subject has been retired by the tenant.");
        if (s.getLocked()) {
            throw new BusinessException(s.getName() + " is locked by the tenant: every school offers it as set.");
        }
        boolean offered = req.offered() == null || req.offered();
        Integer periods = req.periodsPerWeek();
        if (periods != null) checkPeriods(periods);
        if (periods != null && periods.equals(s.getPeriodsPerWeek())) periods = null; // same as the tenant's
        Optional<SchoolSubjectSetting> existing = settings.findBySchoolIdAndSubjectId(school, subjectId);
        if (offered && periods == null) {
            existing.ifPresent(settings::delete); // back to inherited
        } else {
            SchoolSubjectSetting set = existing.orElseGet(() -> SchoolSubjectSetting.builder()
                    .tenantId(s.getTenantId()).schoolId(school).subjectId(subjectId).build());
            set.setOffered(offered);
            set.setPeriodsPerWeek(offered ? periods : null);
            set.setUpdatedBy(user());
            settings.save(set);
        }
        return findRow(schoolSubjects(), subjectId);
    }

    @Transactional
    public SchoolSubject createSchoolSubject(SubjectRequest req) {
        UUID tenant = tenantId();
        UUID school = schoolId();
        ensureSeeded(tenant);
        Subject s = new Subject();
        s.setTenantId(tenant);
        s.setSchoolId(school);
        apply(s, req, true);
        s.setCode(newCode(tenant, req.code(), s.getSection(), s.getName()));
        s.setLocked(false);
        s.setActive(true);
        s.setSortOrder(1000);
        s.setCreatedBy(user());
        ensureNameFree(tenant, school, s);
        subjects.save(s);
        return findRow(schoolSubjects(), s.getId());
    }

    @Transactional
    public SchoolSubject updateSchoolSubject(UUID id, SubjectRequest req) {
        Subject s = ownSchoolSubject(id);
        apply(s, req, false);
        s.setUpdatedBy(user());
        ensureNameFree(s.getTenantId(), s.getSchoolId(), s);
        subjects.save(s);
        return findRow(schoolSubjects(), id);
    }

    @Transactional
    public SchoolSubject setSchoolSubjectActive(UUID id, boolean active) {
        Subject s = ownSchoolSubject(id);
        if (active) ensureNameFree(s.getTenantId(), s.getSchoolId(), withActive(s));
        s.setActive(active);
        s.setUpdatedBy(user());
        subjects.save(s);
        return findRow(schoolSubjects(), id);
    }

    private Subject ownSchoolSubject(UUID id) {
        Subject s = subjects.findByIdAndTenantId(id, tenantId())
                .orElseThrow(() -> new ResourceNotFoundException("Subject not found"));
        if (s.isTenantSubject()) throw new BusinessException("That subject is the tenant's; only the Tenant Admin edits it.");
        if (!s.getSchoolId().equals(schoolId())) throw new ResourceNotFoundException("Subject not found");
        return s;
    }

    // ------------------------------------------------------------------ rules

    private void apply(Subject s, SubjectRequest req, boolean creating) {
        String name = trim(req.name());
        if (creating || name != null) {
            if (name == null || name.length() < 2) throw new BusinessException("Enter the subject name.");
            if (name.length() > 120) throw new BusinessException("The subject name is too long (120 characters at most).");
            s.setName(name);
        }
        if (creating || req.section() != null) s.setSection(parse(SchoolSection.class, req.section(), "section").name());
        if (creating || req.type() != null) s.setSubjectType(parse(SubjectType.class, req.type(), "subject type").name());
        if (creating || req.track() != null) s.setTrack(parse(SubjectTrack.class, req.track(), "track").name());
        if (creating || req.periodsPerWeek() != null) {
            if (req.periodsPerWeek() == null) throw new BusinessException("Enter the periods per week.");
            checkPeriods(req.periodsPerWeek());
            s.setPeriodsPerWeek(req.periodsPerWeek());
        }
        if (req.description() != null || creating) {
            String d = trim(req.description());
            if (d != null && d.length() > 300) throw new BusinessException("The description is too long (300 characters at most).");
            s.setDescription(d);
        }
        if (req.icon() != null || creating) {
            String icon = trim(req.icon());
            s.setIcon(icon != null && icon.matches("[a-z0-9_]{1,40}") ? icon : "menu_book");
        }
        if (req.practical() != null || creating) s.setPractical(Boolean.TRUE.equals(req.practical()));
    }

    private static void checkPeriods(int periods) {
        if (periods < 1 || periods > MAX_PERIODS) {
            throw new BusinessException("Periods per week must be between 1 and " + MAX_PERIODS + ".");
        }
    }

    /** No two active subjects with the same name in a section that one school sees. */
    private void ensureNameFree(UUID tenant, UUID school, Subject s) {
        if (!s.getActive()) return;
        List<Subject> seen = new ArrayList<>(subjects.findTenantSubjects(tenant));
        if (school != null) {
            seen.addAll(subjects.findByTenantIdAndSchoolIdOrderBySortOrderAscNameAsc(tenant, school));
        }
        boolean clash = seen.stream().anyMatch(o -> !o.getId().equals(s.getId()) && o.getActive()
                && o.getSection().equals(s.getSection()) && o.getName().equalsIgnoreCase(s.getName()));
        if (clash) {
            throw new BusinessException(sectionLabel(s.getSection()) + " already has a subject called " + s.getName() + ".");
        }
    }

    private static Subject withActive(Subject s) {
        Subject copy = new Subject();
        copy.setId(s.getId());
        copy.setName(s.getName());
        copy.setSection(s.getSection());
        copy.setActive(true);
        return copy;
    }

    /** The code asked for, checked; or one made from the section and name. Codes are never reused. */
    String newCode(UUID tenant, String requested, String section, String name) {
        String code = trim(requested);
        if (code != null) {
            code = code.toUpperCase(Locale.ROOT);
            if (!code.matches("[A-Z][A-Z0-9_]{1,39}")) {
                throw new BusinessException("The code must be capital letters, digits and _ (for example JSS_MATH).");
            }
            if (subjects.existsByTenantIdAndCode(tenant, code)) throw new BusinessException("The code " + code + " is already used.");
            return code;
        }
        String base = codeBase(section, name);
        String candidate = base;
        for (int n = 2; subjects.existsByTenantIdAndCode(tenant, candidate); n++) candidate = base + "_" + n;
        return candidate;
    }

    static String codeBase(String section, String name) {
        String prefix = switch (SchoolSection.valueOf(section)) {
            case EARLY_YEARS -> "EY";
            case PRIMARY -> "PRI";
            case JUNIOR_SECONDARY -> "JSS";
            case SENIOR_SECONDARY -> "SSS";
        };
        String words = name.toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9 ]", " ").trim();
        String[] parts = words.isEmpty() ? new String[]{"SUBJECT"} : words.split("\\s+");
        String body = parts.length == 1
                ? parts[0].substring(0, Math.min(8, parts[0].length()))
                : Arrays.stream(parts).filter(p -> !p.equals("AND") && !p.equals("OF") && !p.equals("THE"))
                        .limit(4).map(p -> p.substring(0, Math.min(3, p.length()))).collect(Collectors.joining("_"));
        return prefix + "_" + body;
    }

    private static <E extends Enum<E>> E parse(Class<E> type, String value, String what) {
        if (value == null || value.isBlank()) throw new BusinessException("Choose the " + what + ".");
        try {
            return Enum.valueOf(type, value.trim());
        } catch (IllegalArgumentException e) {
            throw new BusinessException("Unknown " + what + ": " + value);
        }
    }

    private static String trim(String v) {
        if (v == null) return null;
        String t = v.trim();
        return t.isEmpty() ? null : t;
    }

    private static String sectionLabel(String section) {
        try { return SchoolSection.valueOf(section).getDisplayName(); } catch (Exception e) { return section; }
    }

    private static String typeLabel(String type) {
        try { return SubjectType.valueOf(type).label(); } catch (Exception e) { return type; }
    }

    private static String trackLabel(String track) {
        try { return SubjectTrack.valueOf(track).label(); } catch (Exception e) { return track; }
    }

    private static SchoolSubject schoolRow(Subject s, String source, boolean offered, int periods, Integer tenantPeriods, boolean active) {
        return new SchoolSubject(s.getId(), s.getCode(), s.getName(), s.getDescription(), s.getIcon(),
                s.getSection(), sectionLabel(s.getSection()), s.getSubjectType(), typeLabel(s.getSubjectType()),
                s.getTrack(), trackLabel(s.getTrack()), s.getPractical(), source, offered, periods, tenantPeriods, active);
    }

    private static TenantSubject find(List<TenantSubject> rows, UUID id) {
        return rows.stream().filter(r -> r.id().equals(id)).findFirst().orElseThrow();
    }

    private static SchoolSubject findRow(List<SchoolSubject> rows, UUID id) {
        return rows.stream().filter(r -> r.id().equals(id)).findFirst().orElseThrow();
    }
}
