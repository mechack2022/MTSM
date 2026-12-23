package com.school.attendance.assessment.service;

import com.school.attendance.assessment.dto.AssessmentDtos.*;
import com.school.attendance.assessment.entity.AssessmentMode;
import com.school.attendance.assessment.entity.AssessmentScheme;
import com.school.attendance.assessment.entity.AssessmentScheme.Band;
import com.school.attendance.assessment.entity.AssessmentScheme.Component;
import com.school.attendance.assessment.entity.AssessmentScheme.RatingLevel;
import com.school.attendance.assessment.repository.AssessmentSchemeRepository;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.security.TenantContext;
import com.school.attendance.user.entity.SchoolSection;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

/**
 * Assessment set-up per section. The Tenant Admin keeps the group's version of each section
 * (seeded from the standard Nigerian practice) and may lock it. A school uses the group's, or,
 * when it is not locked, its own version; going back to the group's archives the school's version.
 */
@Service
@RequiredArgsConstructor
public class AssessmentSchemeService {

    static final int MAX_COMPONENTS = 6;

    private final AssessmentSchemeRepository schemes;
    private final TenantContext tenantContext;
    private final com.school.attendance.school.service.SchoolTiers schoolTiers;

    private UUID tenantId() {
        return tenantContext.getCurrentTenantId().orElseThrow(() -> new BusinessException("Your login is not linked to a tenant."));
    }

    private UUID schoolId() {
        return tenantContext.getCurrentSchoolId().orElseThrow(() -> new BusinessException("Your login is not linked to a school."));
    }

    private String user() {
        return tenantContext.getCurrentUserId().orElse(null);
    }

    // ------------------------------------------------------------------ tenant

    @Transactional
    public List<TenantScheme> tenantSchemes() {
        UUID tenant = tenantId();
        Map<String, AssessmentScheme> mine = ensureSeeded(tenant);
        Map<String, Long> custom = new HashMap<>();
        for (Object[] r : schemes.customCountsBySection(tenant)) custom.put((String) r[0], ((Number) r[1]).longValue());
        return Arrays.stream(SchoolSection.values())
                .map(s -> new TenantScheme(view(mine.get(s.name())), mine.get(s.name()).getLocked(), custom.getOrDefault(s.name(), 0L)))
                .toList();
    }

    @Transactional
    public TenantScheme updateTenantScheme(String section, SchemeRequest req) {
        UUID tenant = tenantId();
        SchoolSection sec = section(section);
        AssessmentScheme s = ensureSeeded(tenant).get(sec.name());
        apply(s, sec, req);
        if (req.locked() != null) s.setLocked(req.locked());
        s.setUpdatedBy(user());
        schemes.save(s);
        return tenantSchemes().stream().filter(t -> t.scheme().section().equals(sec.name())).findFirst().orElseThrow();
    }

    // ------------------------------------------------------------------ school

    /** The school's schemes, one per tier the school offers (a junior + senior school sees only those two). */
    @Transactional
    public List<SchoolScheme> schoolSchemes() {
        List<String> offered = schoolTiers.offered(schoolId()).stream().map(SchoolSection::name).toList();
        return allSchoolSchemes().stream().filter(s -> offered.contains(s.scheme().section())).toList();
    }

    /** Every tier, offered or not: score entry and results still read a tier's rules by name. */
    private List<SchoolScheme> allSchoolSchemes() {
        UUID tenant = tenantId();
        UUID school = schoolId();
        Map<String, AssessmentScheme> group = ensureSeeded(tenant);
        Map<String, AssessmentScheme> own = schemes.findByTenantIdAndSchoolId(tenant, school).stream()
                .collect(Collectors.toMap(AssessmentScheme::getSection, s -> s));
        List<SchoolScheme> out = new ArrayList<>();
        for (SchoolSection sec : SchoolSection.values()) {
            AssessmentScheme g = group.get(sec.name());
            AssessmentScheme o = own.get(sec.name());
            boolean custom = !g.getLocked() && o != null && o.getActive();
            String source = g.getLocked() ? "LOCKED" : custom ? "CUSTOM" : "INHERITED";
            out.add(new SchoolScheme(view(custom ? o : g), source, view(g), o != null && !o.getActive()));
        }
        return out;
    }

    /** The rules the caller's school uses for a section (for score entry and results). */
    @Transactional
    public Scheme effective(String section) {
        SchoolSection sec = section(section);
        return allSchoolSchemes().stream().filter(s -> s.scheme().section().equals(sec.name())).findFirst().orElseThrow().scheme();
    }

    /** The school's own version of a section; starts from its archived one if it had one, else the group's. */
    @Transactional
    public SchoolScheme updateSchoolScheme(String section, SchemeRequest req) {
        UUID tenant = tenantId();
        UUID school = schoolId();
        SchoolSection sec = section(section);
        schoolTiers.require(school, sec);
        AssessmentScheme g = ensureSeeded(tenant).get(sec.name());
        if (g.getLocked()) {
            throw new BusinessException("Your group has locked the " + sec.getDisplayName() + " assessment: every school uses it as set.");
        }
        AssessmentScheme s = schemes.findByTenantIdAndSchoolIdAndSection(tenant, school, sec.name())
                .orElseGet(() -> copyOf(g, school));
        apply(s, sec, req);
        s.setActive(true);
        s.setLocked(false);
        s.setUpdatedBy(user());
        schemes.save(s);
        return find(sec);
    }

    /** Back to the group's version; the school's own is kept, archived. */
    @Transactional
    public SchoolScheme useGroupScheme(String section) {
        UUID tenant = tenantId();
        UUID school = schoolId();
        SchoolSection sec = section(section);
        schemes.findByTenantIdAndSchoolIdAndSection(tenant, school, sec.name()).ifPresent(s -> {
            s.setActive(false);
            s.setUpdatedBy(user());
            schemes.save(s);
        });
        return find(sec);
    }

    private SchoolScheme find(SchoolSection sec) {
        return allSchoolSchemes().stream().filter(s -> s.scheme().section().equals(sec.name())).findFirst().orElseThrow();
    }

    // ------------------------------------------------------------------ seeding

    /** Each section starts from the standard practice the first time it is read. */
    @Transactional
    public Map<String, AssessmentScheme> ensureSeeded(UUID tenant) {
        Map<String, AssessmentScheme> have = schemes.findTenantSchemes(tenant).stream()
                .collect(Collectors.toMap(AssessmentScheme::getSection, s -> s, (a, b) -> a, HashMap::new));
        for (SchoolSection sec : SchoolSection.values()) {
            if (have.containsKey(sec.name())) continue;
            AssessmentScheme s = DefaultSchemes.forSection(sec);
            s.setTenantId(tenant);
            s.setUpdatedBy("system");
            have.put(sec.name(), schemes.save(s));
        }
        return have;
    }

    private static AssessmentScheme copyOf(AssessmentScheme g, UUID school) {
        return AssessmentScheme.builder().tenantId(g.getTenantId()).schoolId(school).section(g.getSection())
                .mode(g.getMode()).passMark(g.getPassMark()).components(new ArrayList<>(g.getComponents()))
                .bands(new ArrayList<>(g.getBands())).ratingLevels(new ArrayList<>(g.getRatingLevels()))
                .locked(false).active(true).build();
    }

    // ------------------------------------------------------------------ rules

    /** Applies a request; anything left out stays as it is. Every check runs before anything changes. */
    void apply(AssessmentScheme s, SchoolSection sec, SchemeRequest req) {
        String mode = s.getMode();
        if (req.mode() != null) {
            AssessmentMode m;
            try {
                m = AssessmentMode.valueOf(req.mode());
            } catch (IllegalArgumentException e) {
                throw new BusinessException("Unknown assessment mode: " + req.mode());
            }
            if (m == AssessmentMode.RATINGS && sec != SchoolSection.EARLY_YEARS) {
                throw new BusinessException("Only Early Years can use descriptive ratings. " + sec.getDisplayName() + " uses scores and grades.");
            }
            mode = m.name();
        }
        int passMark = req.passMark() != null ? req.passMark() : s.getPassMark();
        List<Component> components = req.components() != null ? cleanComponents(req.components()) : s.getComponents();
        List<Band> bands = req.bands() != null ? cleanBands(req.bands()) : s.getBands();
        List<RatingLevel> levels = req.ratingLevels() != null ? cleanLevels(req.ratingLevels()) : s.getRatingLevels();
        checkPassMark(passMark, bands);
        s.setMode(mode);
        s.setPassMark(passMark);
        s.setComponents(new ArrayList<>(components));
        s.setBands(new ArrayList<>(bands));
        s.setRatingLevels(new ArrayList<>(levels));
    }

    static List<Component> cleanComponents(List<Component> in) {
        if (in.isEmpty()) throw new BusinessException("Add at least one assessment (for example CA 1 and the exam).");
        if (in.size() > MAX_COMPONENTS) throw new BusinessException("Up to " + MAX_COMPONENTS + " assessments a term.");
        List<Component> out = new ArrayList<>();
        Set<String> names = new HashSet<>();
        Set<String> codes = new HashSet<>();
        for (Component c : in) {
            String name = trim(c.name());
            if (name == null) throw new BusinessException("Give every assessment a name.");
            if (name.length() > 40) throw new BusinessException("“" + name + "” is too long (40 characters at most).");
            if (!names.add(name.toLowerCase(Locale.ROOT))) throw new BusinessException("Two assessments are called “" + name + "”.");
            if (c.maxScore() < 1 || c.maxScore() > 100) throw new BusinessException(name + " must be marked out of 1 to 100.");
            String code = trim(c.code());
            if (code == null) code = codeFor(name, codes);
            else code = code.toUpperCase(Locale.ROOT);
            if (!codes.add(code)) code = codeFor(name, codes);
            out.add(new Component(code, name, c.maxScore()));
        }
        int total = out.stream().mapToInt(Component::maxScore).sum();
        if (total != 100) {
            throw new BusinessException("The assessments must add up to 100 marks. They add up to " + total + " now.");
        }
        return out;
    }

    static List<Band> cleanBands(List<Band> in) {
        if (in.size() < 2) throw new BusinessException("Add at least two grades.");
        List<Band> out = new ArrayList<>();
        Set<String> grades = new HashSet<>();
        for (Band b : in) {
            String grade = trim(b.grade());
            if (grade == null) throw new BusinessException("Give every grade a name, for example A or B2.");
            if (grade.length() > 5) throw new BusinessException("Grade “" + grade + "” is too long (5 characters at most).");
            if (!grades.add(grade.toUpperCase(Locale.ROOT))) throw new BusinessException("Two grades are called " + grade + ".");
            String remark = trim(b.remark());
            if (remark == null) throw new BusinessException("Give grade " + grade + " a remark, for example Excellent.");
            if (b.min() < 0 || b.max() > 100 || b.min() > b.max()) {
                throw new BusinessException("Grade " + grade + " must run from a lower to a higher mark between 0 and 100.");
            }
            out.add(new Band(grade, b.min(), b.max(), remark));
        }
        out.sort(Comparator.comparingInt(Band::min).reversed());
        // Highest first: 100 down to 0 with no gaps or overlaps
        int expectTop = 100;
        for (Band b : out) {
            if (b.max() != expectTop) {
                throw new BusinessException(b.max() < expectTop
                        ? "No grade covers " + range(b.max() + 1, expectTop) + ". The grades must cover every mark from 0 to 100."
                        : "Two grades cover " + range(expectTop + 1, b.max()) + ". Each mark must have one grade.");
            }
            expectTop = b.min() - 1;
        }
        if (expectTop != -1) throw new BusinessException("No grade covers " + range(0, expectTop) + ". The grades must cover every mark from 0 to 100.");
        return out;
    }

    private static String range(int from, int to) {
        return from == to ? "the mark " + from : "marks " + from + " to " + to;
    }

    static List<RatingLevel> cleanLevels(List<RatingLevel> in) {
        if (in.size() < 2 || in.size() > 6) throw new BusinessException("Use 2 to 6 rating levels.");
        List<RatingLevel> out = new ArrayList<>();
        Set<String> labels = new HashSet<>();
        Set<String> codes = new HashSet<>();
        for (RatingLevel l : in) {
            String label = trim(l.label());
            if (label == null) throw new BusinessException("Give every rating level a name, for example Developing.");
            if (label.length() > 30) throw new BusinessException("“" + label + "” is too long (30 characters at most).");
            if (!labels.add(label.toLowerCase(Locale.ROOT))) throw new BusinessException("Two rating levels are called “" + label + "”.");
            String desc = trim(l.description());
            if (desc != null && desc.length() > 120) throw new BusinessException("The description of " + label + " is too long (120 characters at most).");
            String code = trim(l.code());
            code = code == null ? codeFor(label, codes) : code.toUpperCase(Locale.ROOT);
            if (!codes.add(code)) code = codeFor(label, codes);
            out.add(new RatingLevel(code, label, desc));
        }
        return out;
    }

    static void checkPassMark(int passMark, List<Band> bands) {
        if (passMark < 1 || passMark > 100) throw new BusinessException("The pass mark must be between 1 and 100.");
        Band passing = bands.stream().filter(b -> passMark >= b.min() && passMark <= b.max()).findFirst().orElse(null);
        if (passing != null && passing.min() != passMark) {
            throw new BusinessException("The pass mark (" + passMark + ") falls inside grade " + passing.grade() + " ("
                    + passing.min() + "–" + passing.max() + "). Make it where a grade starts, for example " + passing.min() + ".");
        }
    }

    private static String codeFor(String name, Set<String> taken) {
        String base = name.toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9]+", "_").replaceAll("^_|_$", "");
        if (base.isEmpty()) base = "ITEM";
        if (base.length() > 20) base = base.substring(0, 20);
        String c = base;
        for (int n = 2; taken.contains(c); n++) c = base + "_" + n;
        return c;
    }

    private static SchoolSection section(String s) {
        try {
            return SchoolSection.valueOf(s);
        } catch (IllegalArgumentException | NullPointerException e) {
            throw new BusinessException("Unknown section: " + s);
        }
    }

    private static String trim(String v) {
        if (v == null) return null;
        String t = v.trim();
        return t.isEmpty() ? null : t;
    }

    static Scheme view(AssessmentScheme s) {
        SchoolSection sec = SchoolSection.valueOf(s.getSection());
        AssessmentMode m = AssessmentMode.valueOf(s.getMode());
        return new Scheme(sec.name(), sec.getDisplayName(), m.name(), m.label(), sec == SchoolSection.EARLY_YEARS,
                s.getPassMark(), s.getComponents(), s.getBands(), s.getRatingLevels(), s.getUpdatedAt());
    }
}
