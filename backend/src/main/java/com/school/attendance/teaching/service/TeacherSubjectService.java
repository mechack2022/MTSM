package com.school.attendance.teaching.service;

import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.common.exception.ResourceNotFoundException;
import com.school.attendance.school.repository.SchoolRepository;
import com.school.attendance.school.service.SchoolTiers;
import com.school.attendance.security.TenantContext;
import com.school.attendance.subject.entity.SchoolSubjectSetting;
import com.school.attendance.subject.entity.Subject;
import com.school.attendance.subject.repository.SchoolSubjectSettingRepository;
import com.school.attendance.subject.repository.SubjectRepository;
import com.school.attendance.teaching.dto.TeacherSubjectDtos.*;
import com.school.attendance.teaching.entity.TeacherSubject;
import com.school.attendance.teaching.repository.TeacherSubjectRepository;
import com.school.attendance.user.entity.SchoolSection;
import com.school.attendance.user.entity.Staff;
import com.school.attendance.user.entity.StaffRole;
import com.school.attendance.user.repository.StaffRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * "Subjects I can teach": each teacher's list at their school. School Admin, Principal and Head
 * Teacher keep it; a teacher proposes a subject and a leader approves or declines. New staff
 * start with the subjects their job title suggests. Teaching assignments read the list to sort
 * the teacher picker and to flag (or, in a Strict school, refuse) a subject outside it.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class TeacherSubjectService {

    public static final String GUIDE = "GUIDE";
    public static final String STRICT = "STRICT";

    private final TeacherSubjectRepository rows;
    private final StaffRepository staffRepository;
    private final SubjectRepository subjects;
    private final SchoolSubjectSettingRepository settings;
    private final SchoolRepository schools;
    private final SchoolTiers schoolTiers;
    private final TenantContext tenantContext;

    // ------------------------------------------------------------------ reads

    /** A leader opens a staff member's profile. */
    @Transactional(readOnly = true)
    public Profile profile(UUID staffId) {
        Staff staff = staffHere(staffId);
        return profileOf(staff, true, false);
    }

    /** The signed-in teacher's own list. */
    @Transactional(readOnly = true)
    public Profile mine() {
        return profileOf(me(), false, true);
    }

    /** Proposals waiting for a leader at the caller's school, oldest first. */
    @Transactional(readOnly = true)
    public List<Proposal> pending() {
        UUID school = schoolId();
        Map<UUID, SubjectRef> offered = offeredMap(tenantId(), school);
        List<TeacherSubject> list = rows.findBySchoolIdAndStatusAndDeletedAtIsNull(school, TeacherSubject.PROPOSED);
        Map<UUID, Staff> staff = staffRepository.findAllById(list.stream().map(TeacherSubject::getStaffId).collect(Collectors.toSet()))
                .stream().collect(Collectors.toMap(Staff::getId, Function.identity()));
        return list.stream().sorted(Comparator.comparing(TeacherSubject::getCreatedAt))
                .filter(r -> staff.containsKey(r.getStaffId()) && staff.get(r.getStaffId()).getDeletedAt() == null)
                .map(r -> proposal(r, staff.get(r.getStaffId()), offered)).toList();
    }

    /** "GUIDE" or "STRICT" for a school. */
    @Transactional(readOnly = true)
    public String policy(UUID schoolId) {
        return schools.findById(schoolId).map(s -> STRICT.equals(s.getTeachingSubjectPolicy()) ? STRICT : GUIDE).orElse(GUIDE);
    }

    /** Approved subjects per staff member at a school: what teaching assignments check against. */
    @Transactional(readOnly = true)
    public Map<UUID, Set<UUID>> approvedBySchool(UUID schoolId) {
        Map<UUID, Set<UUID>> out = new HashMap<>();
        for (TeacherSubject r : rows.findBySchoolIdAndStatusAndDeletedAtIsNull(schoolId, TeacherSubject.APPROVED)) {
            out.computeIfAbsent(r.getStaffId(), k -> new HashSet<>()).add(r.getSubjectId());
        }
        return out;
    }

    /** Proposals waiting at a school. */
    @Transactional(readOnly = true)
    public long pendingCount(UUID schoolId) {
        return rows.findBySchoolIdAndStatusAndDeletedAtIsNull(schoolId, TeacherSubject.PROPOSED).size();
    }

    // ------------------------------------------------------------------ leaders

    /** Replaces the list with these subjects (proposals for them are approved). */
    @Transactional
    public Profile setList(UUID staffId, List<UUID> subjectIds) {
        Staff staff = staffHere(staffId);
        replace(staff, subjectIds == null ? List.of() : subjectIds, "LEADER", user());
        return profileOf(staff, true, false);
    }

    @Transactional
    public Profile approve(UUID proposalId) {
        TeacherSubject r = proposalHere(proposalId);
        Staff staff = staffHere(r.getStaffId());
        boolean already = rows.findByStaffIdAndDeletedAtIsNull(staff.getId()).stream()
                .anyMatch(x -> TeacherSubject.APPROVED.equals(x.getStatus()) && x.getSubjectId().equals(r.getSubjectId()));
        if (already) {
            r.setDeletedAt(LocalDateTime.now());
        } else {
            r.setStatus(TeacherSubject.APPROVED);
            r.setSource("TEACHER");
        }
        r.setDecidedBy(user());
        r.setDecidedAt(LocalDateTime.now());
        rows.save(r);
        return profileOf(staff, true, false);
    }

    @Transactional
    public Profile decline(UUID proposalId, String note) {
        if (note == null || note.isBlank()) throw new BusinessException("Say why, so the teacher knows (e.g. 'Needs a qualification in Chemistry first').");
        TeacherSubject r = proposalHere(proposalId);
        Staff staff = staffHere(r.getStaffId());
        r.setStatus(TeacherSubject.DECLINED);
        r.setDecisionNote(trim(note, 300));
        r.setDecidedBy(user());
        r.setDecidedAt(LocalDateTime.now());
        rows.save(r);
        return profileOf(staff, true, false);
    }

    /** School Admin: GUIDE (allowed with a reason, flagged) or STRICT (only teachers with the subject on their list). */
    @Transactional
    public String setPolicy(String policy) {
        if (!tenantContext.isSchoolAdmin()) throw new BusinessException("Only the School Admin sets how strictly subjects follow teachers' lists.");
        String p = policy == null ? "" : policy.trim().toUpperCase(Locale.ROOT);
        if (!p.equals(GUIDE) && !p.equals(STRICT)) throw new BusinessException("The policy is GUIDE or STRICT.");
        var school = schools.findById(schoolId()).orElseThrow(() -> new ResourceNotFoundException("School not found"));
        school.setTeachingSubjectPolicy(p);
        schools.save(school);
        log.info("School {} teaching subject policy {}", school.getId(), p);
        return p;
    }

    // ------------------------------------------------------------------ teachers

    @Transactional
    public Profile propose(UUID subjectId, String note) {
        Staff staff = me();
        if (subjectId == null) throw new BusinessException("Choose a subject.");
        SubjectRef subject = offeredMap(staff.getTenantId(), staff.getSchoolId()).get(subjectId);
        if (subject == null) throw new BusinessException("Your school doesn't offer that subject.");
        List<TeacherSubject> mineNow = rows.findByStaffIdAndDeletedAtIsNull(staff.getId());
        for (TeacherSubject r : mineNow) {
            if (!r.getSubjectId().equals(subjectId)) continue;
            if (TeacherSubject.APPROVED.equals(r.getStatus())) throw new BusinessException(subject.name() + " is already on your list.");
            if (TeacherSubject.PROPOSED.equals(r.getStatus())) throw new BusinessException("You've already asked for " + subject.name() + ". A leader will look at it.");
        }
        rows.save(TeacherSubject.builder().tenantId(staff.getTenantId()).schoolId(staff.getSchoolId()).staffId(staff.getId())
                .subjectId(subjectId).status(TeacherSubject.PROPOSED).source("TEACHER").note(trim(note, 300))
                .createdBy(user()).build());
        return profileOf(staff, false, true);
    }

    @Transactional
    public Profile withdraw(UUID proposalId) {
        Staff staff = me();
        TeacherSubject r = rows.findByIdAndDeletedAtIsNull(proposalId)
                .filter(x -> x.getStaffId().equals(staff.getId()) && !TeacherSubject.APPROVED.equals(x.getStatus()))
                .orElseThrow(() -> new ResourceNotFoundException("Request not found"));
        r.setDeletedAt(LocalDateTime.now());
        rows.save(r);
        return profileOf(staff, false, true);
    }

    // ------------------------------------------------------------------ used by staff creation, import, assignments

    /** A new staff member starts with the subjects their job title suggests. */
    @Transactional
    public void prefill(Staff staff, String by) {
        List<SubjectRef> offered = offered(staff.getTenantId(), staff.getSchoolId());
        List<UUID> ids = suggestions(staff, offered).stream().map(SubjectRef::subjectId).toList();
        if (!ids.isEmpty()) replace(staff, ids, "JOB_TITLE", by);
    }

    /** The import's "Subjects" column replaces the suggested list. */
    @Transactional
    public void setFromImport(UUID staffId, List<UUID> subjectIds, String by) {
        staffRepository.findByIdAndDeletedAtIsNull(staffId).ifPresent(s -> replace(s, subjectIds, "IMPORT", by));
    }

    /** A leader chose "qualified, list not updated" when assigning: the subject goes on the list. */
    @Transactional
    public void addByLeader(Staff staff, UUID subjectId, String by) {
        boolean on = rows.findByStaffIdAndDeletedAtIsNull(staff.getId()).stream()
                .anyMatch(r -> TeacherSubject.APPROVED.equals(r.getStatus()) && r.getSubjectId().equals(subjectId));
        if (on) return;
        rows.save(TeacherSubject.builder().tenantId(staff.getTenantId()).schoolId(staff.getSchoolId()).staffId(staff.getId())
                .subjectId(subjectId).status(TeacherSubject.APPROVED).source("LEADER").decidedBy(by).decidedAt(LocalDateTime.now())
                .createdBy(by).build());
    }

    /** Adds subjects (start-up fill): skips any already listed. */
    @Transactional
    public int addAll(Staff staff, Collection<UUID> subjectIds, String source) {
        Set<UUID> have = rows.findByStaffIdAndDeletedAtIsNull(staff.getId()).stream()
                .filter(r -> TeacherSubject.APPROVED.equals(r.getStatus())).map(TeacherSubject::getSubjectId).collect(Collectors.toSet());
        int n = 0;
        for (UUID id : new LinkedHashSet<>(subjectIds)) {
            if (!have.add(id)) continue;
            rows.save(TeacherSubject.builder().tenantId(staff.getTenantId()).schoolId(staff.getSchoolId()).staffId(staff.getId())
                    .subjectId(id).status(TeacherSubject.APPROVED).source(source).createdBy("system").build());
            n++;
        }
        return n;
    }

    /** The subjects a school offers (tenant list as the school set it, plus its own), in sections it runs. */
    @Transactional(readOnly = true)
    public List<SubjectRef> offered(UUID tenantId, UUID schoolId) {
        Set<String> sections = schoolTiers.offered(schoolId).stream().map(Enum::name).collect(Collectors.toSet());
        Map<UUID, SchoolSubjectSetting> mine = settings.findBySchoolId(schoolId).stream()
                .collect(Collectors.toMap(SchoolSubjectSetting::getSubjectId, Function.identity(), (a, b) -> a));
        List<SubjectRef> out = new ArrayList<>();
        for (Subject s : subjects.findTenantSubjects(tenantId)) {
            if (!Boolean.TRUE.equals(s.getActive())) continue;
            SchoolSubjectSetting set = Boolean.TRUE.equals(s.getLocked()) ? null : mine.get(s.getId());
            if (set != null && !Boolean.TRUE.equals(set.getOffered())) continue;
            if (sections.contains(s.getSection())) out.add(ref(s));
        }
        for (Subject s : subjects.findByTenantIdAndSchoolIdOrderBySortOrderAscNameAsc(tenantId, schoolId)) {
            if (Boolean.TRUE.equals(s.getActive()) && sections.contains(s.getSection())) out.add(ref(s));
        }
        // The same subject can be seeded twice: keep one per id
        Map<UUID, SubjectRef> unique = new LinkedHashMap<>();
        out.forEach(r -> unique.putIfAbsent(r.subjectId(), r));
        return new ArrayList<>(unique.values());
    }

    // ------------------------------------------------------------------ job title suggestions

    /** Subject codes (the part after the section prefix, e.g. MATH in JSS_MATH) each job title usually teaches. */
    static final Map<StaffRole, List<String>> BY_JOB = new EnumMap<>(StaffRole.class);
    static {
        BY_JOB.put(StaffRole.MATHEMATICS_TEACHER, List.of("MATH", "FMATH"));
        BY_JOB.put(StaffRole.PHYSICS_TEACHER, List.of("PHY"));
        BY_JOB.put(StaffRole.CHEMISTRY_TEACHER, List.of("CHM"));
        BY_JOB.put(StaffRole.BIOLOGY_TEACHER, List.of("BIO"));
        BY_JOB.put(StaffRole.ENGLISH_TEACHER, List.of("ENG"));
        BY_JOB.put(StaffRole.LITERATURE_TEACHER, List.of("LIT"));
        BY_JOB.put(StaffRole.ECONOMICS_TEACHER, List.of("ECO"));
        BY_JOB.put(StaffRole.COMMERCE_TEACHER, List.of("COM", "OFP", "MKT"));
        BY_JOB.put(StaffRole.ACCOUNTING_TEACHER, List.of("ACC"));
        BY_JOB.put(StaffRole.GOVERNMENT_TEACHER, List.of("GOV", "CIV"));
        BY_JOB.put(StaffRole.GEOGRAPHY_TEACHER, List.of("GEO"));
        BY_JOB.put(StaffRole.HISTORY_TEACHER, List.of("HIS"));
        BY_JOB.put(StaffRole.CRS_TEACHER, List.of("CRS"));
        BY_JOB.put(StaffRole.IRS_TEACHER, List.of("IRS"));
        BY_JOB.put(StaffRole.COMPUTER_SCIENCE_TEACHER, List.of("CMP", "DPR"));
        BY_JOB.put(StaffRole.TECHNICAL_DRAWING_TEACHER, List.of("TD", "BTECH"));
        BY_JOB.put(StaffRole.FRENCH_TEACHER, List.of("FRN"));
        BY_JOB.put(StaffRole.BUSINESS_STUDIES_TEACHER, List.of("BST"));
        BY_JOB.put(StaffRole.AGRICULTURAL_SCIENCE_TEACHER, List.of("AGR"));
        BY_JOB.put(StaffRole.BASIC_SCIENCE_TEACHER, List.of("BSC"));
        BY_JOB.put(StaffRole.CREATIVE_ARTS_INSTRUCTOR, List.of("CCA", "VA"));
        BY_JOB.put(StaffRole.PRE_VOCATIONAL_TECH_LEAD, List.of("BTECH", "HEC"));
        BY_JOB.put(StaffRole.JUNIOR_SECONDARY_EDUCATOR, List.of("ENG", "CIV", "LANG"));
        BY_JOB.put(StaffRole.PRIMARY_EDUCATOR, List.of("MATH", "ENG", "BST", "SOS", "CIV"));
        BY_JOB.put(StaffRole.UBE_CERTIFIED_TEACHER, List.of("MATH", "ENG", "BST", "SOS", "CIV"));
        BY_JOB.put(StaffRole.PRIMARY_CORE_SPECIALIST, List.of("MATH", "ENG", "BST"));
        BY_JOB.put(StaffRole.PRIMARY_STEM_INSTRUCTOR, List.of("MATH", "BST", "CMP"));
        BY_JOB.put(StaffRole.PRIMARY_LITERACY_SPECIALIST, List.of("ENG", "LANG"));
        BY_JOB.put(StaffRole.SPORTS_COORDINATOR, List.of("PHE", "MOTOR"));
        BY_JOB.put(StaffRole.ICT_COORDINATOR, List.of("CMP", "DPR", "ICT"));
    }
    /** Early Years teachers usually take every Early Years subject. */
    static final Set<StaffRole> ALL_EARLY_YEARS = EnumSet.of(StaffRole.NURSERY_TEACHER, StaffRole.EARLY_CHILDHOOD_EDUCATOR,
            StaffRole.MONTESSORI_LEAD, StaffRole.EARLY_YEARS_CAREGIVER);

    /** What the job title suggests, among the subjects offered in the teacher's section. */
    public static List<SubjectRef> suggestions(Staff staff, List<SubjectRef> offered) {
        StaffRole job = staff.getPrimaryRole();
        SchoolSection section = staff.getSchoolSection();
        if (job == null || section == null) return List.of();
        List<SubjectRef> inSection = offered.stream().filter(s -> section.name().equals(s.section())).toList();
        if (ALL_EARLY_YEARS.contains(job)) return section == SchoolSection.EARLY_YEARS ? inSection : List.of();
        List<String> keys = BY_JOB.getOrDefault(job, List.of());
        return inSection.stream().filter(s -> keys.contains(suffix(s.code()))).toList();
    }

    static String suffix(String code) {
        if (code == null) return "";
        int i = code.indexOf('_');
        return (i < 0 ? code : code.substring(i + 1)).toUpperCase(Locale.ROOT);
    }

    // ------------------------------------------------------------------ helpers

    private void replace(Staff staff, List<UUID> subjectIds, String source, String by) {
        Map<UUID, SubjectRef> offered = offeredMap(staff.getTenantId(), staff.getSchoolId());
        Set<UUID> want = new LinkedHashSet<>();
        for (UUID id : subjectIds) {
            if (!offered.containsKey(id)) throw new BusinessException("The school doesn't offer one of those subjects. Refresh and try again.");
            want.add(id);
        }
        LocalDateTime now = LocalDateTime.now();
        for (TeacherSubject r : rows.findByStaffIdAndDeletedAtIsNull(staff.getId())) {
            boolean wanted = want.contains(r.getSubjectId());
            if (TeacherSubject.APPROVED.equals(r.getStatus())) {
                if (wanted) want.remove(r.getSubjectId());
                else { r.setDeletedAt(now); rows.save(r); }
            } else if (TeacherSubject.PROPOSED.equals(r.getStatus()) && wanted) {
                // Putting a proposed subject on the list approves the proposal
                r.setStatus(TeacherSubject.APPROVED);
                r.setDecidedBy(by);
                r.setDecidedAt(now);
                rows.save(r);
                want.remove(r.getSubjectId());
            }
        }
        for (UUID id : want) {
            rows.save(TeacherSubject.builder().tenantId(staff.getTenantId()).schoolId(staff.getSchoolId()).staffId(staff.getId())
                    .subjectId(id).status(TeacherSubject.APPROVED).source(source).decidedBy(by).decidedAt(now).createdBy(by).build());
        }
    }

    private Profile profileOf(Staff staff, boolean canEdit, boolean canPropose) {
        List<SubjectRef> offered = offered(staff.getTenantId(), staff.getSchoolId());
        Map<UUID, SubjectRef> byId = offered.stream().collect(Collectors.toMap(SubjectRef::subjectId, Function.identity(), (a, b) -> a));
        List<TeacherSubject> mine = rows.findByStaffIdAndDeletedAtIsNull(staff.getId());
        List<ListedSubject> listed = mine.stream().filter(r -> TeacherSubject.APPROVED.equals(r.getStatus()) && byId.containsKey(r.getSubjectId()))
                .map(r -> new ListedSubject(r.getId(), byId.get(r.getSubjectId()), r.getSource(), r.getCreatedAt()))
                .sorted(Comparator.comparing((ListedSubject l) -> sectionOrder(l.subject().section())).thenComparing(l -> l.subject().name()))
                .toList();
        Set<UUID> on = listed.stream().map(l -> l.subject().subjectId()).collect(Collectors.toSet());
        List<Proposal> proposals = mine.stream().filter(r -> !TeacherSubject.APPROVED.equals(r.getStatus()) && byId.containsKey(r.getSubjectId()))
                .sorted(Comparator.comparing(TeacherSubject::getCreatedAt).reversed())
                .limit(10).map(r -> proposal(r, staff, byId)).toList();
        List<SubjectRef> suggestions = suggestions(staff, offered).stream().filter(s -> !on.contains(s.subjectId())).toList();
        offered.sort(Comparator.comparing((SubjectRef s) -> sectionOrder(s.section())).thenComparing(SubjectRef::name));
        SchoolSection sec = staff.getSchoolSection();
        return new Profile(staff.getId(), name(staff), staff.getPrimaryRole() == null ? null : staff.getPrimaryRole().getDisplayName(),
                sec == null ? null : sec.name(), sec == null ? null : sec.getDisplayName(),
                listed, proposals, suggestions, offered, canEdit, canPropose, policy(staff.getSchoolId()));
    }

    private Proposal proposal(TeacherSubject r, Staff staff, Map<UUID, SubjectRef> offered) {
        return new Proposal(r.getId(), r.getStaffId(), staff == null ? "" : name(staff), offered.get(r.getSubjectId()), r.getStatus(),
                r.getNote(), r.getCreatedAt(), r.getDecisionNote(), r.getDecidedAt());
    }

    private Map<UUID, SubjectRef> offeredMap(UUID tenantId, UUID schoolId) {
        return offered(tenantId, schoolId).stream().collect(Collectors.toMap(SubjectRef::subjectId, Function.identity(), (a, b) -> a));
    }

    private Staff staffHere(UUID staffId) {
        UUID school = schoolId();
        return staffRepository.findByIdAndDeletedAtIsNull(staffId).filter(s -> school.equals(s.getSchoolId()))
                .orElseThrow(() -> new ResourceNotFoundException("Staff member not found"));
    }

    private TeacherSubject proposalHere(UUID id) {
        UUID school = schoolId();
        return rows.findByIdAndDeletedAtIsNull(id)
                .filter(r -> school.equals(r.getSchoolId()) && TeacherSubject.PROPOSED.equals(r.getStatus()))
                .orElseThrow(() -> new ResourceNotFoundException("That request was already answered or withdrawn."));
    }

    private Staff me() {
        UUID user = tenantContext.getCurrentUserId().map(UUID::fromString)
                .orElseThrow(() -> new BusinessException("Sign in again."));
        UUID school = schoolId();
        return staffRepository.findByUserIdAndDeletedAtIsNull(user).filter(s -> school.equals(s.getSchoolId()))
                .orElseThrow(() -> new BusinessException("Your login has no staff record at this school."));
    }

    private static SubjectRef ref(Subject s) {
        String label;
        try { label = SchoolSection.valueOf(s.getSection()).getDisplayName(); } catch (Exception e) { label = s.getSection(); }
        return new SubjectRef(s.getId(), s.getCode(), s.getName(), s.getIcon(), s.getSection(), label);
    }

    private static int sectionOrder(String section) {
        try { return SchoolSection.valueOf(section).ordinal(); } catch (Exception e) { return 9; }
    }

    private UUID tenantId() {
        return tenantContext.getCurrentTenantId().orElseThrow(() -> new BusinessException("Your login is not linked to a tenant."));
    }

    private UUID schoolId() {
        return tenantContext.getCurrentSchoolId().orElseThrow(() -> new BusinessException("Your login is not linked to a school."));
    }

    private String user() {
        return tenantContext.getCurrentUserId().orElse(null);
    }

    private static String name(Staff p) {
        return ((p.getFirstName() == null ? "" : p.getFirstName()) + " " + (p.getLastName() == null ? "" : p.getLastName())).trim();
    }

    private static String trim(String s, int max) {
        if (s == null || s.isBlank()) return null;
        String t = s.trim();
        return t.length() > max ? t.substring(0, max) : t;
    }
}
