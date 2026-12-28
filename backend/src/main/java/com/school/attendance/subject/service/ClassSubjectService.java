package com.school.attendance.subject.service;

import com.school.attendance.academiccalendar.service.CalendarScope;
import com.school.attendance.academiccalendar.entity.AcademicSession;
import com.school.attendance.academiccalendar.entity.SessionStatus;
import com.school.attendance.academiccalendar.repository.AcademicSessionRepository;
import com.school.attendance.classmanagement.entity.ClassArm;
import com.school.attendance.classmanagement.entity.ClassName;
import com.school.attendance.classmanagement.repository.ClassArmRepository;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.common.exception.ResourceNotFoundException;
import com.school.attendance.security.TenantContext;
import com.school.attendance.subject.dto.ClassSubjectDtos.*;
import com.school.attendance.subject.dto.SubjectDtos.SchoolSubject;
import com.school.attendance.subject.entity.ClassStream;
import com.school.attendance.subject.entity.ClassSubject;
import com.school.attendance.subject.entity.SubjectTrack;
import com.school.attendance.subject.entity.SubjectType;
import com.school.attendance.subject.repository.ClassSubjectRepository;
import com.school.attendance.user.entity.SchoolSection;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

/**
 * Which subjects each class level takes in the current session, compulsory or elective.
 * Senior Secondary keeps one list per stream (Science, Arts, Commercial), and each SSS arm has a stream.
 * A level with no list yet starts from last session's list, else from the core subjects.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ClassSubjectService {

    /** A week has room for about this many periods; more is flagged. */
    public static final int MAX_PERIODS = 45;

    private final ClassSubjectRepository rows;
    private final ClassArmRepository arms;
    private final AcademicSessionRepository sessions;
    private final CalendarScope calendarScope;
    private final SubjectService subjectService;
    private final TenantContext tenantContext;

    private UUID tenantId() {
        return tenantContext.getCurrentTenantId().orElseThrow(() -> new BusinessException("Your login is not linked to a tenant."));
    }

    private UUID schoolId() {
        return tenantContext.getCurrentSchoolId().orElseThrow(() -> new BusinessException("Your login is not linked to a school."));
    }

    /** The school's current session, else the tenant's. */
    AcademicSession currentSession(UUID tenant, UUID school) {
        return calendarScope.requireCurrent(tenant, school);
    }

    // ------------------------------------------------------------------ read

    @Transactional
    public Overview overview() {
        UUID tenant = tenantId();
        UUID school = schoolId();
        AcademicSession session = currentSession(tenant, school);
        Map<UUID, SchoolSubject> offered = offeredById();
        Map<ClassName, List<ClassArm>> byLevel = activeArms(school);
        List<LevelSummary> levels = new ArrayList<>();
        for (Map.Entry<ClassName, List<ClassArm>> e : byLevel.entrySet()) {
            ClassName level = e.getKey();
            List<ClassSubject> list = ensureLevel(tenant, school, session, level, offered);
            List<ClassStream> streams = streamsFor(level);
            List<StreamLoad> loads = new ArrayList<>();
            for (ClassStream st : streams) {
                List<ClassSubject> inStream = list.stream()
                        .filter(r -> r.getStream().equals(st.name()) && offered.containsKey(r.getSubjectId())).toList();
                int periods = inStream.stream().filter(ClassSubject::getCompulsory)
                        .mapToInt(r -> periodsOf(r, offered.get(r.getSubjectId()))).sum();
                int armCount = st == ClassStream.ALL ? e.getValue().size()
                        : (int) e.getValue().stream().filter(a -> st.name().equals(a.getStream())).count();
                loads.add(new StreamLoad(st.name(), st.label(),
                        (int) inStream.stream().filter(ClassSubject::getCompulsory).count(),
                        (int) inStream.stream().filter(r -> !r.getCompulsory()).count(), periods, armCount));
            }
            int noStream = isSenior(level) ? (int) e.getValue().stream().filter(a -> a.getStream() == null).count() : 0;
            levels.add(new LevelSummary(level.name(), level.getDisplayName(), sectionOf(level).name(),
                    sectionOf(level).getDisplayName(), e.getValue().stream().map(ClassSubjectService::arm).toList(),
                    loads, noStream));
        }
        return new Overview(new SessionRef(session.getId(), session.getName()), levels, MAX_PERIODS);
    }

    @Transactional
    public Level level(String className) {
        UUID tenant = tenantId();
        UUID school = schoolId();
        ClassName level = parseLevel(className);
        AcademicSession session = currentSession(tenant, school);
        Map<UUID, SchoolSubject> offered = offeredById();
        List<ClassSubject> list = ensureLevel(tenant, school, session, level, offered);
        return levelView(session, level, list, offered, activeArms(school).getOrDefault(level, List.of()));
    }

    private Level levelView(AcademicSession session, ClassName level, List<ClassSubject> list,
                            Map<UUID, SchoolSubject> offered, List<ClassArm> levelArms) {
        String section = sectionOf(level).name();
        Map<UUID, Map<String, String>> cells = new LinkedHashMap<>();
        Map<UUID, Integer> own = new HashMap<>();
        for (ClassSubject r : list) {
            cells.computeIfAbsent(r.getSubjectId(), k -> new LinkedHashMap<>())
                    .put(r.getStream(), r.getCompulsory() ? "COMPULSORY" : "ELECTIVE");
            if (r.getPeriodsPerWeek() != null) own.putIfAbsent(r.getSubjectId(), r.getPeriodsPerWeek());
        }
        List<SubjectLine> lines = new ArrayList<>();
        for (SchoolSubject s : offered.values()) {
            if (!s.section().equals(section)) continue;
            lines.add(line(s, true, cells.getOrDefault(s.id(), Map.of()), own.get(s.id())));
        }
        // Still on the list but no longer offered: shown so the admin sees what saving will drop
        Map<UUID, SchoolSubject> everything = subjectService.schoolSubjects().stream()
                .collect(Collectors.toMap(SchoolSubject::id, s -> s, (a, b) -> a));
        List<UUID> missing = new ArrayList<>();
        for (UUID id : cells.keySet()) {
            if (offered.containsKey(id)) continue;
            SchoolSubject s = everything.get(id);
            if (s != null) lines.add(line(s, false, cells.get(id), own.get(id)));
            else missing.add(id);
        }
        // Retired by the tenant: no longer on the school's list at all, but still named here
        for (SchoolSubject s : subjectService.retiredTenantSubjects(missing)) lines.add(line(s, false, cells.get(s.id()), own.get(s.id())));
        return new Level(new SessionRef(session.getId(), session.getName()), level.name(), level.getDisplayName(),
                section, sectionOf(level).getDisplayName(),
                streamsFor(level).stream().map(st -> new Option(st.name(), st.label())).toList(),
                levelArms.stream().map(ClassSubjectService::arm).toList(), lines, MAX_PERIODS);
    }

    /** One session's class lists, for pages built on them (teaching assignments). */
    public record SessionLists(AcademicSession session, Map<UUID, SchoolSubject> offered,
                               Map<ClassName, List<ClassArm>> arms, Map<ClassName, List<ClassSubject>> lists) {

        /** What one arm takes: its level's rows for the arm's stream (none for an SSS arm with no stream). */
        public int periods(ClassSubject r) {
            return periodsOf(r, offered.get(r.getSubjectId()));
        }

        public List<ClassSubject> forArm(ClassArm arm) {
            String stream = isSenior(arm.getClassName()) ? arm.getStream() : ClassStream.ALL.name();
            if (stream == null) return List.of();
            return lists.getOrDefault(arm.getClassName(), List.of()).stream()
                    .filter(r -> r.getStream().equals(stream) && offered.containsKey(r.getSubjectId())).toList();
        }
    }

    /** The current session's lists for every level with active arms, starting any that have none. */
    @Transactional
    public SessionLists currentLists() {
        UUID tenant = tenantId();
        UUID school = schoolId();
        AcademicSession session = currentSession(tenant, school);
        Map<UUID, SchoolSubject> offered = offeredById();
        Map<ClassName, List<ClassArm>> byLevel = activeArms(school);
        Map<ClassName, List<ClassSubject>> lists = new TreeMap<>();
        for (ClassName level : byLevel.keySet()) lists.put(level, ensureLevel(tenant, school, session, level, offered));
        return new SessionLists(session, offered, byLevel, lists);
    }

    // ------------------------------------------------------------------ write

    /** Replaces the level's list for the current session. */
    @Transactional
    public Level save(String className, SaveRequest req) {
        UUID tenant = tenantId();
        UUID school = schoolId();
        ClassName level = parseLevel(className);
        AcademicSession session = currentSession(tenant, school);
        Map<UUID, SchoolSubject> offered = offeredById();
        Set<String> allowed = streamsFor(level).stream().map(Enum::name).collect(Collectors.toSet());
        String section = sectionOf(level).name();

        Map<String, ClassSubject> keep = new LinkedHashMap<>();
        for (Entry e : req.entries() == null ? List.<Entry>of() : req.entries()) {
            SchoolSubject s = e.subjectId() == null ? null : offered.get(e.subjectId());
            if (s == null) throw new BusinessException("One of the subjects is not offered at this school any more. Reload the page.");
            if (!s.section().equals(section)) {
                throw new BusinessException(s.name() + " is a " + s.sectionLabel() + " subject, not for " + level.getDisplayName() + ".");
            }
            String stream = e.stream() == null ? "" : e.stream();
            if (!allowed.contains(stream)) throw new BusinessException("Unknown stream for " + level.getDisplayName() + ": " + e.stream());
            Integer own = e.periodsPerWeek();
            if (own != null && (own < 1 || own > 20)) throw new BusinessException(s.name() + ": periods a week must be between 1 and 20.");
            if (own != null && own == s.periodsPerWeek()) own = null; // the same as the school's: follow it
            keep.put(s.id() + "|" + stream, ClassSubject.builder().tenantId(tenant).schoolId(school)
                    .sessionId(session.getId()).className(level.name()).subjectId(s.id()).stream(stream)
                    .compulsory(e.compulsory()).periodsPerWeek(own).updatedBy(user()).build());
        }
        if (keep.isEmpty()) throw new BusinessException(level.getDisplayName() + " must take at least one subject.");
        rows.deleteLevel(school, session.getId(), level.name());
        rows.saveAll(keep.values());
        log.info("Saved {} subjects for {} ({})", keep.size(), level, session.getName());
        return levelView(session, level, new ArrayList<>(keep.values()), offered, activeArms(school).getOrDefault(level, List.of()));
    }

    /** Puts an SSS arm in a stream (or none). */
    @Transactional
    public Arm setArmStream(UUID armId, String stream) {
        ClassArm a = arms.findByIdAndDeletedAtIsNull(armId).orElseThrow(() -> new ResourceNotFoundException("Class not found"));
        if (!a.getSchoolId().equals(schoolId())) throw new ResourceNotFoundException("Class not found");
        if (a.getSchoolSection() != SchoolSection.SENIOR_SECONDARY) {
            throw new BusinessException("Only Senior Secondary classes have a stream.");
        }
        String value = stream == null || stream.isBlank() ? null : stream.trim();
        if (value != null && ClassStream.SSS.stream().noneMatch(s -> s.name().equals(value))) {
            throw new BusinessException("The stream must be Science, Arts or Commercial.");
        }
        a.setStream(value);
        arms.save(a);
        return arm(a);
    }

    // ------------------------------------------------------------------ helpers

    /** The level's rows; a level with none starts from last session's list, else from the core subjects. */
    private List<ClassSubject> ensureLevel(UUID tenant, UUID school, AcademicSession session, ClassName level,
                                           Map<UUID, SchoolSubject> offered) {
        List<ClassSubject> list = rows.findBySchoolIdAndSessionIdAndClassName(school, session.getId(), level.name());
        if (!list.isEmpty()) return list;

        List<ClassSubject> start = new ArrayList<>();
        Optional<AcademicSession> previous = sessions.findAllById(rows.otherSessionsWith(school, level.name(), session.getId()))
                .stream().filter(s -> s.getStartDate() != null).max(Comparator.comparing(AcademicSession::getStartDate));
        if (previous.isPresent()) {
            for (ClassSubject r : rows.findBySchoolIdAndSessionIdAndClassName(school, previous.get().getId(), level.name())) {
                if (!offered.containsKey(r.getSubjectId())) continue;
                start.add(copy(r, session));
            }
        } else {
            String section = sectionOf(level).name();
            for (SchoolSubject s : offered.values()) {
                if (!s.section().equals(section)) continue;
                for (Map.Entry<ClassStream, Boolean> d : defaultsFor(s, level).entrySet()) {
                    start.add(ClassSubject.builder().tenantId(tenant).schoolId(school).sessionId(session.getId())
                            .className(level.name()).subjectId(s.id()).stream(d.getKey().name())
                            .compulsory(d.getValue()).updatedBy("system").build());
                }
            }
        }
        return start.isEmpty() ? start : rows.saveAll(start);
    }

    /** Stream → compulsory for a subject in a level's starting list; empty = not on it. */
    static Map<ClassStream, Boolean> defaultsFor(SchoolSubject s, ClassName level) {
        Map<ClassStream, Boolean> out = new LinkedHashMap<>();
        SubjectType type = SubjectType.valueOf(s.type());
        if (!isSenior(level)) {
            if (type == SubjectType.CORE) out.put(ClassStream.ALL, true);
            else if (type == SubjectType.ELECTIVE_MANDATORY) out.put(ClassStream.ALL, false);
            return out;
        }
        if (type == SubjectType.TRADE) {
            ClassStream.SSS.forEach(st -> out.put(st, false));
        } else if (type == SubjectType.CORE) {
            switch (SubjectTrack.valueOf(s.track())) {
                case STEM -> out.put(ClassStream.SCIENCE, true);
                case ARTS -> out.put(ClassStream.ARTS, true);
                case COMMERCIAL -> out.put(ClassStream.COMMERCIAL, true);
                default -> ClassStream.SSS.forEach(st -> out.put(st, true)); // English, Mathematics, Civic
            }
        }
        return out;
    }

    private ClassSubject copy(ClassSubject r, AcademicSession session) {
        return ClassSubject.builder().tenantId(r.getTenantId()).schoolId(r.getSchoolId()).sessionId(session.getId())
                .className(r.getClassName()).subjectId(r.getSubjectId()).stream(r.getStream())
                .compulsory(r.getCompulsory()).periodsPerWeek(r.getPeriodsPerWeek()).updatedBy("system").build();
    }

    private Map<UUID, SchoolSubject> offeredById() {
        Map<UUID, SchoolSubject> m = new LinkedHashMap<>();
        for (SchoolSubject s : subjectService.schoolSubjects()) if (s.offered() && s.active()) m.put(s.id(), s);
        return m;
    }

    private Map<ClassName, List<ClassArm>> activeArms(UUID school) {
        Map<ClassName, List<ClassArm>> m = new TreeMap<>();
        for (ClassArm a : arms.findBySchoolIdAndIsActiveAndDeletedAtIsNull(school, true)) {
            m.computeIfAbsent(a.getClassName(), k -> new ArrayList<>()).add(a);
        }
        m.values().forEach(l -> l.sort(Comparator.comparing(ClassArm::getFullName)));
        return m;
    }

    private static Arm arm(ClassArm a) {
        String label = a.getStream() == null ? null : ClassStream.valueOf(a.getStream()).label();
        return new Arm(a.getId(), a.getFullName(), a.getStream(), label);
    }

    private static SubjectLine line(SchoolSubject s, boolean offered, Map<String, String> cells, Integer levelPeriods) {
        return new SubjectLine(s.id(), s.code(), s.name(), s.icon(), s.type(), s.typeLabel(), s.track(), s.trackLabel(),
                levelPeriods != null ? levelPeriods : s.periodsPerWeek(), offered, !s.active(), cells, levelPeriods,
                s.periodsPerWeek());
    }

    /** A class level's periods a week for a subject: its own, else the school's subject periods. */
    public static int periodsOf(ClassSubject r, SchoolSubject s) {
        return r.getPeriodsPerWeek() != null ? r.getPeriodsPerWeek() : s.periodsPerWeek();
    }

    static boolean isSenior(ClassName level) {
        return sectionOf(level) == SchoolSection.SENIOR_SECONDARY;
    }

    static List<ClassStream> streamsFor(ClassName level) {
        return isSenior(level) ? ClassStream.SSS : List.of(ClassStream.ALL);
    }

    static SchoolSection sectionOf(ClassName level) {
        for (SchoolSection s : SchoolSection.values()) {
            if (ClassName.getClassNamesForSection(s).contains(level)) return s;
        }
        throw new IllegalStateException("No section for " + level);
    }

    private static ClassName parseLevel(String className) {
        try {
            return ClassName.valueOf(className);
        } catch (IllegalArgumentException | NullPointerException e) {
            throw new ResourceNotFoundException("Unknown class level: " + className);
        }
    }

    private String user() {
        return tenantContext.getCurrentUserId().orElse(null);
    }
}
