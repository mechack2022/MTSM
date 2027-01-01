package com.school.attendance.lessonnote.service;

import com.school.attendance.attendance.service.SchoolDays;
import com.school.attendance.attendance.service.StudentAttendanceService.Viewer;
import com.school.attendance.classmanagement.entity.ClassName;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.common.exception.ResourceNotFoundException;
import com.school.attendance.lessonnote.dto.LessonNoteDtos.*;
import com.school.attendance.lessonnote.entity.LessonNote;
import com.school.attendance.lessonnote.entity.LessonNote.Status;
import com.school.attendance.lessonnote.entity.LessonNoteSettings;
import com.school.attendance.lessonnote.entity.LessonNoteSettings.DueRule;
import com.school.attendance.lessonnote.entity.LessonNoteSettings.Section;
import com.school.attendance.lessonnote.entity.SchemeWeek;
import com.school.attendance.lessonnote.repository.LessonNoteRepository;
import com.school.attendance.lessonnote.repository.LessonNoteSettingsRepository;
import com.school.attendance.lessonnote.repository.SchemeWeekRepository;
import com.school.attendance.teaching.dto.TeachingDtos.ArmPlan;
import com.school.attendance.teaching.dto.TeachingDtos.Slot;
import com.school.attendance.teaching.dto.TeachingDtos.TermRef;
import com.school.attendance.teaching.service.TeachingAssignmentService;
import com.school.attendance.teaching.service.TeachingAssignmentService.ArmRef;
import com.school.attendance.subject.entity.Subject;
import com.school.attendance.subject.repository.SubjectRepository;
import com.school.attendance.user.entity.Staff;
import com.school.attendance.user.repository.StaffRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.TemporalAdjusters;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Lesson notes. The school keeps the standard (a template of sections and a due rule) and the
 * scheme of work (a topic per subject, class level and week of a term). Each teacher prepares a
 * note per week for every subject and class level they teach, from the template with the week's
 * topic filled in; the Head Teacher or Principal approves it or returns it with a comment.
 * A late note is still accepted, and marked late.
 */
@Service
@RequiredArgsConstructor
public class LessonNoteService {

    static final int MAX_SECTIONS = 15;
    static final int SECTION_MAX = 4000;

    private final TeachingAssignmentService teaching;
    private final SchoolDays schoolDays;
    private final LessonNoteSettingsRepository settingsRepo;
    private final SchemeWeekRepository schemes;
    private final LessonNoteRepository notes;
    private final StaffRepository staffRepository;
    private final SubjectRepository subjectRepository;

    public static final List<Section> DEFAULT_SECTIONS = List.of(
            new Section("DURATION", "Duration", "e.g. 40 minutes (1 period)", false),
            new Section("OBJECTIVES", "Learning objectives", "By the end of the lesson, learners should be able to ...", true),
            new Section("MATERIALS", "Instructional materials", "Charts, objects, textbooks ...", false),
            new Section("PREVIOUS_KNOWLEDGE", "Previous knowledge", "What learners already know that this lesson builds on", false),
            new Section("INTRODUCTION", "Introduction", "How the lesson starts", true),
            new Section("PRESENTATION", "Presentation", "Step 1 ... Step 2 ... Step 3 ...", true),
            new Section("EVALUATION", "Evaluation", "Questions to check learners understood", true),
            new Section("SUMMARY", "Summary / conclusion", null, false),
            new Section("ASSIGNMENT", "Assignment", "Homework for the learners", false));

    // ------------------------------------------------------------------ settings

    @Transactional(readOnly = true)
    public Settings settings(Viewer v) {
        LessonNoteSettings s = settingsRepo.findBySchoolId(v.schoolId()).orElse(null);
        DueRule rule = s == null ? DueRule.FRIDAY_BEFORE : s.getDueRule();
        return new Settings(s == null ? DEFAULT_SECTIONS : s.getSections(), rule.name(), rule.label(), DEFAULT_SECTIONS,
                s == null ? null : s.getUpdatedAt(), s == null ? null : s.getUpdatedBy(), v.supervisor());
    }

    @Transactional
    public Settings updateSettings(Viewer v, SettingsRequest req) {
        requireSupervisor(v);
        List<Section> in = req.sections() == null ? List.of() : req.sections();
        if (in.isEmpty()) throw new BusinessException("Keep at least one section.");
        if (in.size() > MAX_SECTIONS) throw new BusinessException("At most " + MAX_SECTIONS + " sections.");
        List<Section> clean = new ArrayList<>();
        Set<String> codes = new HashSet<>();
        Set<String> labels = new HashSet<>();
        for (Section s : in) {
            String label = s.label() == null ? "" : s.label().trim();
            if (label.isEmpty()) throw new BusinessException("Every section needs a name.");
            if (label.length() > 60) throw new BusinessException("\"" + label + "\" is too long (60 characters at most).");
            if (!labels.add(label.toLowerCase(Locale.ROOT))) throw new BusinessException("Two sections are called \"" + label + "\".");
            String code = s.code() == null || s.code().isBlank() ? codeOf(label) : s.code().trim();
            while (!codes.add(code)) code = code + "_2";
            String hint = s.hint() == null || s.hint().isBlank() ? null : s.hint().trim();
            if (hint != null && hint.length() > 200) throw new BusinessException("The hint for \"" + label + "\" is too long (200 characters at most).");
            clean.add(new Section(code, label, hint, s.required()));
        }
        DueRule rule;
        try {
            rule = DueRule.valueOf(req.dueRule() == null ? "FRIDAY_BEFORE" : req.dueRule());
        } catch (IllegalArgumentException e) {
            throw new BusinessException("Unknown due date rule.");
        }
        LessonNoteSettings s = settingsRepo.findBySchoolId(v.schoolId()).orElseGet(() -> LessonNoteSettings.builder()
                .tenantId(v.tenantId()).schoolId(v.schoolId()).build());
        s.setSections(clean);
        s.setDueRule(rule);
        s.setUpdatedAt(LocalDateTime.now());
        s.setUpdatedBy(v.name());
        settingsRepo.save(s);
        return settings(v);
    }

    // ------------------------------------------------------------------ scheme of work

    /**
     * Every subject and class level taught in a term, and how much of its scheme is written. Any staff member
     * may read every scheme (it is a school document); {@code mine} marks the ones the caller teaches that term.
     * For a term of an earlier session, the list is what was written then.
     */
    @Transactional
    public SchemeOverview schemeOverview(Viewer v, UUID termId) {
        TermRef term = term(termId);
        List<ArmRef> arms = arms(term);
        UUID me = teaching.staffOf(v.userId()).map(Staff::getId).orElse(null);
        Set<String> mine = me == null ? Set.of() : pairs(arms, me).keySet();
        List<SchemeWeek> written = schemes.findBySchoolIdAndTermId(v.schoolId(), term.id());
        Map<String, Pair> pairs = withWritten(pairs(arms, null), written);
        Map<String, List<SchemeWeek>> filled = written.stream().collect(Collectors.groupingBy(w -> w.getClassName() + "|" + w.getSubjectId()));
        Set<String> planned = pairs(arms, null).keySet();
        int weeks = weeks(v, term).size();
        boolean open = !"COMPLETED".equals(term.status());
        List<SchemeSubject> out = new ArrayList<>();
        for (Pair p : pairs.values()) {
            List<SchemeWeek> f = filled.getOrDefault(p.key(), List.of());
            out.add(new SchemeSubject(p.className, p.levelLabel, p.section, p.subjectId, p.subjectName, p.subjectCode, weeks,
                    (int) f.stream().filter(w -> SchemeWeek.CONFIRMED.equals(w.getStatus())).count(),
                    (int) f.stream().filter(w -> SchemeWeek.DRAFT.equals(w.getStatus())).count(),
                    open && planned.contains(p.key()) && (v.supervisor() || mine.contains(p.key())), mine.contains(p.key()), p.icon));
        }
        out.sort(Comparator.comparing((SchemeSubject x) -> order(x.className())).thenComparing(SchemeSubject::subjectName));
        String notice = null;
        TermRef suggest = null;
        if (!v.supervisor() && mine.isEmpty()) {
            notice = emptyNotice(term, arms.isEmpty());
            suggest = lastTaught(me, term);
        }
        return new SchemeOverview(term, teaching.allTerms(), out, v.supervisor(), notice, suggest);
    }

    /** One subject's scheme for a term. Anyone may read; only a leader or the subject's teacher, in an open term, may change it. */
    @Transactional
    public Scheme scheme(Viewer v, UUID termId, String className, UUID subjectId) {
        TermRef term = term(termId);
        List<ArmRef> arms = arms(term);
        Pair p = pairs(arms, null).get(className + "|" + subjectId);
        List<SchemeWeek> written = schemes.findByTermIdAndClassNameAndSubjectIdOrderByWeekAsc(term.id(), className, subjectId);
        if (p == null) {
            p = withWritten(new LinkedHashMap<>(), written).get(className + "|" + subjectId);
            if (p == null) throw new ResourceNotFoundException(term.name() + " " + term.session() + " has no scheme of work for that subject and class.");
        }
        UUID me = teaching.staffOf(v.userId()).map(Staff::getId).orElse(null);
        boolean mine = me != null && pairs(arms, me).containsKey(className + "|" + subjectId);
        boolean open = !"COMPLETED".equals(term.status()) && !arms.isEmpty() && pairs(arms, null).containsKey(className + "|" + subjectId);
        boolean canEdit = open && (v.supervisor() || mine);

        Map<Integer, SchemeWeek> have = written.stream().collect(Collectors.toMap(SchemeWeek::getWeek, Function.identity()));
        List<SchemeRow> rows = new ArrayList<>();
        for (Week w : weeks(v, term)) {
            SchemeWeek x = have.get(w.number());
            rows.add(new SchemeRow(w.number(), w.start(), w.schoolDays(), w.closedReason(), x == null ? null : x.getTopic(),
                    x == null ? null : x.getDetails(), x == null ? null : x.getStatus(), x == null ? null : x.getUpdatedBy(),
                    x == null ? null : x.getUpdatedAt()));
        }
        // Other terms with a scheme for this subject and class level, newest first
        Map<UUID, TermRef> terms = teaching.allTerms().stream().collect(Collectors.toMap(TermRef::id, Function.identity()));
        Map<UUID, Long> counts = schemes.findBySchoolIdAndClassNameAndSubjectId(v.schoolId(), className, subjectId).stream()
                .filter(x -> !x.getTermId().equals(term.id()))
                .collect(Collectors.groupingBy(SchemeWeek::getTermId, Collectors.counting()));
        List<SchemeSource> others = counts.entrySet().stream().filter(e -> terms.containsKey(e.getKey()))
                .map(e -> new SchemeSource(terms.get(e.getKey()), e.getValue().intValue()))
                .sorted(Comparator.comparing((SchemeSource x) -> x.term().start()).reversed()).toList();
        String why = canEdit ? null : "COMPLETED".equals(term.status()) ? term.name() + " " + term.session() + " has ended; its scheme of work is read-only."
                : !open ? "This subject is not on " + p.levelLabel + "'s list for " + term.name() + ", so its scheme can't be changed."
                : "You can read this scheme. Only " + p.subjectName + "'s teacher or the Head Teacher, Principal or School Admin can change it.";
        return new Scheme(term, className, p.levelLabel, subjectId, p.subjectName, rows, canEdit, canEdit && v.supervisor(),
                v.supervisor(), mine, others, why, p.icon);
    }

    /** A leader's weeks are confirmed; a teacher's are drafts, and a teacher can't change a confirmed week. */
    @Transactional
    public Scheme saveScheme(Viewer v, UUID termId, String className, UUID subjectId, SchemeRequest req) {
        Ctx c = schemeAccess(v, termId, className, subjectId);
        requireOpen(c.term);
        int last = weeks(v, c.term).size();
        Map<Integer, SchemeWeek> have = schemes.findByTermIdAndClassNameAndSubjectIdOrderByWeekAsc(c.term.id(), className, subjectId).stream()
                .collect(Collectors.toMap(SchemeWeek::getWeek, Function.identity()));
        for (SchemeRowRequest r : req.weeks() == null ? List.<SchemeRowRequest>of() : req.weeks()) {
            if (r.week() < 1 || r.week() > last) throw new BusinessException(c.term.name() + " has " + last + " weeks; there is no week " + r.week() + ".");
            String topic = r.topic() == null ? "" : r.topic().trim();
            String details = r.details() == null || r.details().isBlank() ? null : r.details().trim();
            if (topic.length() > 300) throw new BusinessException("Week " + r.week() + ": the topic is too long (300 characters at most).");
            if (details != null && details.length() > 1000) throw new BusinessException("Week " + r.week() + ": the details are too long (1000 characters at most).");
            SchemeWeek w = have.get(r.week());
            if (!v.supervisor() && w != null && SchemeWeek.CONFIRMED.equals(w.getStatus())
                    && (!Objects.equals(w.getTopic(), topic) || !Objects.equals(w.getDetails(), details))) {
                throw new BusinessException("Week " + r.week() + " has been confirmed by a leader. Ask the Head Teacher or Principal to change it.");
            }
            if (topic.isEmpty()) {
                if (w != null) schemes.delete(w);
                continue;
            }
            if (w != null && Objects.equals(w.getTopic(), topic) && Objects.equals(w.getDetails(), details)) continue;
            if (w == null) {
                w = SchemeWeek.builder().tenantId(v.tenantId()).schoolId(v.schoolId()).termId(c.term.id()).className(className)
                        .subjectId(subjectId).week(r.week()).build();
            }
            w.setTopic(topic);
            w.setDetails(details);
            w.setStatus(v.supervisor() ? SchemeWeek.CONFIRMED : SchemeWeek.DRAFT);
            w.setUpdatedAt(LocalDateTime.now());
            w.setUpdatedBy(v.name());
            schemes.save(w);
        }
        return scheme(v, termId, className, subjectId);
    }

    @Transactional
    public Scheme confirmScheme(Viewer v, UUID termId, String className, UUID subjectId, ConfirmRequest req) {
        requireSupervisor(v);
        Ctx c = schemeAccess(v, termId, className, subjectId);
        requireOpen(c.term);
        Set<Integer> only = req == null || req.weeks() == null || req.weeks().isEmpty() ? null : new HashSet<>(req.weeks());
        for (SchemeWeek w : schemes.findByTermIdAndClassNameAndSubjectIdOrderByWeekAsc(c.term.id(), className, subjectId)) {
            if (!SchemeWeek.DRAFT.equals(w.getStatus()) || (only != null && !only.contains(w.getWeek()))) continue;
            w.setStatus(SchemeWeek.CONFIRMED);
            w.setUpdatedAt(LocalDateTime.now());
            w.setUpdatedBy(v.name());
            schemes.save(w);
        }
        return scheme(v, termId, className, subjectId);
    }

    /** Fills empty weeks from another term (by default the same term of the previous session); drafts when a teacher copies. */
    @Transactional
    public Scheme copyScheme(Viewer v, UUID termId, String className, UUID subjectId, UUID fromTermId) {
        Ctx c = schemeAccess(v, termId, className, subjectId);
        requireOpen(c.term);
        TermRef from = fromTermId != null ? term(fromTermId) : copySource(v, c.term);
        if (from == null) throw new BusinessException("There is no earlier " + c.term.name() + " to copy from.");
        if (from.id().equals(c.term.id())) throw new BusinessException("Pick an earlier term to copy from.");
        List<SchemeWeek> old = schemes.findByTermIdAndClassNameAndSubjectIdOrderByWeekAsc(from.id(), className, subjectId);
        if (old.isEmpty()) throw new BusinessException(from.name() + " " + from.session() + " has no scheme of work for " + c.pair.subjectName + " in " + c.pair.levelLabel + ".");
        Set<Integer> taken = schemes.findByTermIdAndClassNameAndSubjectIdOrderByWeekAsc(c.term.id(), className, subjectId).stream()
                .map(SchemeWeek::getWeek).collect(Collectors.toSet());
        int last = weeks(v, c.term).size();
        for (SchemeWeek o : old) {
            if (taken.contains(o.getWeek()) || o.getWeek() > last) continue;
            schemes.save(SchemeWeek.builder().tenantId(v.tenantId()).schoolId(v.schoolId()).termId(c.term.id()).className(className)
                    .subjectId(subjectId).week(o.getWeek()).topic(o.getTopic()).details(o.getDetails())
                    .status(v.supervisor() ? SchemeWeek.CONFIRMED : SchemeWeek.DRAFT).updatedAt(LocalDateTime.now()).updatedBy(v.name()).build());
        }
        return scheme(v, termId, className, subjectId);
    }

    // ------------------------------------------------------------------ a teacher's notes

    @Transactional
    public MyNotes mine(Viewer v, UUID termId) {
        Staff me = myStaff(v);
        TermRef term = term(termId);
        List<ArmRef> arms = arms(term);
        List<Week> weeks = weeks(v, term);
        List<LessonNote> myNotes = notes.findByTermIdAndStaffId(term.id(), me.getId());
        Map<String, LessonNote> mine = myNotes.stream()
                .collect(Collectors.toMap(n -> n.getClassName() + "|" + n.getSubjectId() + "|" + n.getWeek(), Function.identity()));
        Map<String, SchemeWeek> scheme = schemes.findBySchoolIdAndTermId(v.schoolId(), term.id()).stream()
                .collect(Collectors.toMap(w -> w.getClassName() + "|" + w.getSubjectId() + "|" + w.getWeek(), Function.identity()));
        Map<String, Pair> assigned = pairs(arms, me.getId());
        // Notes written for subjects the teacher no longer teaches (or in an earlier session) still show
        Map<String, Pair> all = new LinkedHashMap<>(assigned);
        Map<UUID, Subject> subjects = subjects(myNotes.stream().map(LessonNote::getSubjectId).collect(Collectors.toSet()));
        for (LessonNote n : myNotes) {
            all.computeIfAbsent(n.getClassName() + "|" + n.getSubjectId(), k -> historic(n.getClassName(), n.getSubjectId(), subjects));
        }
        List<NoteLine> lines = new ArrayList<>();
        for (Pair p : sorted(all)) {
            List<NoteCell> cells = new ArrayList<>();
            for (Week w : weeks) {
                LessonNote n = mine.get(p.key() + "|" + w.number());
                SchemeWeek s = scheme.get(p.key() + "|" + w.number());
                cells.add(new NoteCell(w.number(), n == null ? null : n.getId(), n == null ? null : n.getStatus().name(),
                        n == null ? null : n.getStatus().label(), n != null && Boolean.TRUE.equals(n.getLate()),
                        n != null && n.getTopic() != null ? n.getTopic() : s == null ? null : s.getTopic(),
                        n != null && n.getStatus() == Status.RETURNED ? n.getReviewComment() : null));
            }
            lines.add(new NoteLine(p.className, p.levelLabel, p.subjectId, p.subjectName, p.arms, cells, assigned.containsKey(p.key()), p.icon, p.subjectCode));
        }
        boolean none = assigned.isEmpty();
        return new MyNotes(term, teaching.allTerms(), weeks, lines, rule(v).label(),
                none ? emptyNotice(term, arms.isEmpty()) : null, none ? lastTaught(me.getId(), term) : null);
    }

    /** The caller's note for a week, or a blank one ready to fill (not saved until the teacher saves). */
    @Transactional
    public Note myNote(Viewer v, UUID termId, String className, UUID subjectId, int week) {
        Staff me = myStaff(v);
        Ctx c = noteContext(v, termId, className, subjectId, me.getId());
        Week w = week(v, c.term, week);
        LessonNote n = notes.findByTermIdAndClassNameAndSubjectIdAndWeekAndStaffId(c.term.id(), className, subjectId, week, me.getId()).orElse(null);
        return view(v, c, w, n, me);
    }

    @Transactional
    public Note saveNote(Viewer v, UUID termId, String className, UUID subjectId, int week, NoteRequest req) {
        Staff me = myStaff(v);
        Ctx c = noteContext(v, termId, className, subjectId, me.getId());
        requireOpen(c.term);
        Week w = week(v, c.term, week);
        LessonNote n = notes.findByTermIdAndClassNameAndSubjectIdAndWeekAndStaffId(c.term.id(), className, subjectId, week, me.getId())
                .orElseGet(() -> LessonNote.builder().tenantId(v.tenantId()).schoolId(v.schoolId()).termId(c.term.id()).className(className)
                        .subjectId(subjectId).staffId(me.getId()).week(week).weekStart(w.start()).template(settings(v).sections())
                        .content(new LinkedHashMap<>()).status(Status.DRAFT).late(false).createdAt(LocalDateTime.now()).build());
        if (n.getStatus() == Status.SUBMITTED) throw new BusinessException("This note is waiting for review. Take it back first to change it.");
        if (n.getStatus() == Status.APPROVED) throw new BusinessException("This note has been approved, so it can't be changed.");
        apply(n, req);
        n.setUpdatedAt(LocalDateTime.now());
        notes.save(n);
        return view(v, c, w, n, me);
    }

    @Transactional
    public Note submit(Viewer v, UUID termId, String className, UUID subjectId, int week, NoteRequest req) {
        Note saved = saveNote(v, termId, className, subjectId, week, req);
        LessonNote n = notes.findById(saved.id()).orElseThrow();
        List<String> missing = new ArrayList<>();
        if (n.getTopic() == null) missing.add("Topic");
        for (Section s : n.getTemplate()) {
            if (s.required() && (n.getContent().get(s.code()) == null || n.getContent().get(s.code()).isBlank())) missing.add(s.label());
        }
        if (!missing.isEmpty()) throw new BusinessException("Fill in " + String.join(", ", missing) + " before submitting.");
        n.setStatus(Status.SUBMITTED);
        n.setSubmittedAt(LocalDateTime.now());
        Week w = week(v, teaching.arms(termId).get(0).term(), week);
        n.setDueDate(w.due());
        n.setLate(w.due() != null && SchoolDays.today().isAfter(w.due()));
        notes.save(n);
        return myNote(v, termId, className, subjectId, week);
    }

    /** Takes a submitted note back to draft, before it is reviewed. */
    @Transactional
    public Note withdraw(Viewer v, UUID termId, String className, UUID subjectId, int week) {
        Staff me = myStaff(v);
        LessonNote n = notes.findByTermIdAndClassNameAndSubjectIdAndWeekAndStaffId(termId, className, subjectId, week, me.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Lesson note not found"));
        if (n.getStatus() != Status.SUBMITTED) throw new BusinessException("Only a note waiting for review can be taken back.");
        n.setStatus(Status.DRAFT);
        n.setSubmittedAt(null);
        n.setLate(false);
        notes.save(n);
        return myNote(v, termId, className, subjectId, week);
    }

    /** The caller's earlier notes for a subject, newest first, to start a new one from. */
    @Transactional(readOnly = true)
    public List<EarlierNote> earlier(Viewer v, UUID subjectId) {
        Staff me = myStaff(v);
        Map<UUID, TermRef> terms = teaching.allTerms().stream().collect(Collectors.toMap(TermRef::id, Function.identity()));
        return notes.findByStaffIdAndSubjectIdOrderByWeekStartDesc(me.getId(), subjectId, PageRequest.of(0, 40)).stream()
                .map(n -> {
                    TermRef t = terms.get(n.getTermId());
                    return new EarlierNote(n.getId(), t == null ? "Earlier term" : t.name(), t == null ? "" : t.session(), n.getWeek(),
                            label(n.getClassName()), n.getTopic(), n.getStatus().name());
                }).toList();
    }

    /** One note by id: its teacher, or a leader. */
    @Transactional
    public Note byId(Viewer v, UUID id) {
        LessonNote n = notes.findByIdAndSchoolId(id, v.schoolId()).orElseThrow(() -> new ResourceNotFoundException("Lesson note not found"));
        Staff me = v.supervisor() ? null : myStaff(v);
        if (me != null && !me.getId().equals(n.getStaffId())) throw new BusinessException("You can open only your own lesson notes.");
        TermRef term = term(n.getTermId());
        List<ArmRef> arms = arms(term);
        Pair p = pairs(arms, n.getStaffId()).get(n.getClassName() + "|" + n.getSubjectId());
        if (p == null) p = historic(n.getClassName(), n.getSubjectId(), subjects(Set.of(n.getSubjectId())));
        Staff owner = staffRepository.findById(n.getStaffId()).orElse(null);
        return view(v, new Ctx(term, p), week(v, term, n.getWeek()), n, owner);
    }

    // ------------------------------------------------------------------ review (Head Teacher / Principal)

    @Transactional
    public ReviewWeek review(Viewer v, UUID termId, Integer weekNo) {
        requireSupervisor(v);
        TermRef term = term(termId);
        List<ArmRef> arms = arms(term);
        List<Week> weeks = weeks(v, term);
        if (weeks.isEmpty()) throw new BusinessException(term.name() + " has no weeks.");
        Week w = weekNo == null ? weeks.stream().filter(Week::current).findFirst()
                .orElse(weeks.stream().filter(x -> !x.past()).findFirst().orElse(weeks.get(weeks.size() - 1)))
                : week(v, term, weekNo);
        List<LessonNote> termNotes = notes.findBySchoolIdAndTermId(v.schoolId(), term.id());
        Map<String, LessonNote> byKey = termNotes.stream()
                .filter(n -> n.getWeek() == w.number())
                .collect(Collectors.toMap(n -> n.getStaffId() + "|" + n.getClassName() + "|" + n.getSubjectId(), Function.identity()));
        Map<String, String> topics = schemes.findBySchoolIdAndTermId(v.schoolId(), term.id()).stream().filter(s -> s.getWeek() == w.number())
                .collect(Collectors.toMap(s -> s.getClassName() + "|" + s.getSubjectId(), SchemeWeek::getTopic));
        // Who is expected to write what: every teacher of every subject and class level
        Map<String, ReviewRow> rows = new LinkedHashMap<>();
        for (ArmRef a : arms) {
            for (Slot s : a.arm().slots()) {
                if (s.staffId() == null) continue;
                String key = s.staffId() + "|" + a.arm().className() + "|" + s.subjectId();
                if (rows.containsKey(key)) continue;
                LessonNote n = byKey.get(key);
                boolean in = n != null && n.getStatus() != Status.DRAFT;
                rows.put(key, new ReviewRow(n == null ? null : n.getId(), s.staffId(), s.staffName(), a.arm().className(), a.arm().levelLabel(),
                        s.subjectId(), s.name(), n != null && n.getTopic() != null ? n.getTopic() : topics.get(a.arm().className() + "|" + s.subjectId()),
                        in ? n.getStatus().name() : "MISSING", in ? n.getStatus().label() : n == null ? "Not started" : "Still a draft",
                        n != null && Boolean.TRUE.equals(n.getLate()), n == null ? null : n.getSubmittedAt()));
            }
        }
        int planned = rows.size();
        // Notes from teachers no longer assigned (or a term of an earlier session) still show
        Map<UUID, Subject> subjects = subjects(byKey.values().stream().map(LessonNote::getSubjectId).collect(Collectors.toSet()));
        for (Map.Entry<String, LessonNote> e : byKey.entrySet()) {
            LessonNote n = e.getValue();
            if (rows.containsKey(e.getKey()) || n.getStatus() == Status.DRAFT) continue;
            Pair p = historic(n.getClassName(), n.getSubjectId(), subjects);
            String who = staffRepository.findById(n.getStaffId()).map(LessonNoteService::name).orElse("Former teacher");
            rows.put(e.getKey(), new ReviewRow(n.getId(), n.getStaffId(), who, n.getClassName(), p.levelLabel, n.getSubjectId(), p.subjectName,
                    n.getTopic(), n.getStatus().name(), n.getStatus().label(), Boolean.TRUE.equals(n.getLate()), n.getSubmittedAt()));
        }
        List<ReviewRow> list = new ArrayList<>(rows.values());
        list.sort(Comparator.comparing((ReviewRow r) -> statusOrder(r.status())).thenComparing(ReviewRow::teacherName, Comparator.nullsLast(String::compareTo))
                .thenComparing(r -> order(r.className())).thenComparing(ReviewRow::subjectName));
        int expected = w.schoolDays() == 0 ? 0 : list.size();
        ReviewTotals t = new ReviewTotals(expected, count(list, "SUBMITTED"), count(list, "APPROVED"), count(list, "RETURNED"),
                w.schoolDays() == 0 ? 0 : count(list, "MISSING"), (int) list.stream().filter(ReviewRow::late).count());
        // Every week of the term: how many notes came in
        Map<Integer, List<LessonNote>> perWeek = termNotes.stream().filter(n -> n.getStatus() != Status.DRAFT)
                .collect(Collectors.groupingBy(LessonNote::getWeek));
        List<WeekCount> byWeek = weeks.stream().map(x -> {
            List<LessonNote> in = perWeek.getOrDefault(x.number(), List.of());
            return new WeekCount(x.number(), x.schoolDays() == 0 ? 0 : Math.max(planned, in.size()), in.size(),
                    (int) in.stream().filter(n -> n.getStatus() == Status.APPROVED).count(), x.schoolDays() == 0);
        }).toList();
        // This week, per teacher
        Map<UUID, List<ReviewRow>> byTeacher = list.stream().collect(Collectors.groupingBy(ReviewRow::staffId, LinkedHashMap::new, Collectors.toList()));
        List<TeacherCount> teachers = byTeacher.values().stream().map(rs -> new TeacherCount(rs.get(0).staffId(), rs.get(0).teacherName(), rs.size(),
                        (int) rs.stream().filter(r -> !"MISSING".equals(r.status())).count(), count(rs, "APPROVED"), count(rs, "RETURNED"),
                        (int) rs.stream().filter(ReviewRow::late).count()))
                .sorted(Comparator.comparing((TeacherCount x) -> x.in() - x.expected()).thenComparing(TeacherCount::name, Comparator.nullsLast(String::compareTo)))
                .toList();
        return new ReviewWeek(term, teaching.allTerms(), weeks, w, list, t, byWeek, teachers);
    }

    /** For a staff profile: the notes this teacher owes for the weeks that have started, and how many were submitted. */
    @Transactional(readOnly = true)
    public TeacherTerm teacherTerm(Viewer v, UUID staffId) {
        requireSupervisor(v);
        staffRepository.findByIdAndDeletedAtIsNull(staffId).filter(s -> s.getSchoolId().equals(v.schoolId()))
                .orElseThrow(() -> new ResourceNotFoundException("Staff not found"));
        TermRef term = term(null);
        Set<String> taught = pairs(arms(term), staffId).keySet();
        Set<Integer> due = weeks(v, term).stream().filter(w -> w.schoolDays() > 0 && (w.current() || w.past()))
                .map(Week::number).collect(Collectors.toSet());
        int in = (int) notes.findByTermIdAndStaffId(term.id(), staffId).stream()
                .filter(n -> n.getStatus() != Status.DRAFT && due.contains(n.getWeek()) && taught.contains(n.getClassName() + "|" + n.getSubjectId()))
                .count();
        return new TeacherTerm(term.name(), term.session(), taught.size() * due.size(), in);
    }

    @Transactional
    public Note approve(Viewer v, UUID id, ReviewRequest req) {
        requireSupervisor(v);
        LessonNote n = notes.findByIdAndSchoolId(id, v.schoolId()).orElseThrow(() -> new ResourceNotFoundException("Lesson note not found"));
        if (n.getStatus() != Status.SUBMITTED) throw new BusinessException("Only a note waiting for review can be approved.");
        String comment = req == null || req.comment() == null || req.comment().isBlank() ? null : req.comment().trim();
        if (comment != null && comment.length() > 500) throw new BusinessException("The comment is too long (500 characters at most).");
        n.setStatus(Status.APPROVED);
        n.setReviewedAt(LocalDateTime.now());
        n.setReviewedBy(v.name());
        n.setReviewComment(comment);
        notes.save(n);
        return byId(v, id);
    }

    @Transactional
    public Note returnNote(Viewer v, UUID id, ReviewRequest req) {
        requireSupervisor(v);
        LessonNote n = notes.findByIdAndSchoolId(id, v.schoolId()).orElseThrow(() -> new ResourceNotFoundException("Lesson note not found"));
        if (n.getStatus() != Status.SUBMITTED && n.getStatus() != Status.APPROVED) throw new BusinessException("Only a submitted or approved note can be returned.");
        String comment = req == null || req.comment() == null ? "" : req.comment().trim();
        if (comment.length() < 3) throw new BusinessException("Say what the teacher should change.");
        if (comment.length() > 500) throw new BusinessException("The comment is too long (500 characters at most).");
        n.setStatus(Status.RETURNED);
        n.setReviewedAt(LocalDateTime.now());
        n.setReviewedBy(v.name());
        n.setReviewComment(comment);
        notes.save(n);
        return byId(v, id);
    }

    // ------------------------------------------------------------------ weeks of a term

    /** Monday-to-Friday weeks from the week the term starts in to the week it ends in. */
    List<Week> weeks(Viewer v, TermRef term) {
        SchoolDays.Calendar cal = schoolDays.calendar(v.tenantId(), v.schoolId());
        DueRule rule = rule(v);
        LocalDate today = SchoolDays.today();
        List<Week> out = new ArrayList<>();
        int n = 1;
        for (LocalDate mon = term.start().with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY)); !mon.isAfter(term.end()); mon = mon.plusWeeks(1), n++) {
            LocalDate fri = mon.plusDays(4);
            LocalDate from = mon.isBefore(term.start()) ? term.start() : mon;
            LocalDate to = fri.isAfter(term.end()) ? term.end() : fri;
            int days = from.isAfter(to) ? 0 : cal.schoolDays(from, to).size();
            String closed = days > 0 ? null : cal.day(from).closedReason();
            LocalDate due = switch (rule) {
                case FRIDAY_BEFORE -> mon.minusDays(3);
                case MONDAY_OF_WEEK -> mon;
                case NONE -> null;
            };
            out.add(new Week(n, mon, fri, days, closed, due, !today.isBefore(mon) && !today.isAfter(mon.plusDays(6)), today.isAfter(mon.plusDays(6))));
        }
        return out;
    }

    private Week week(Viewer v, TermRef term, int n) {
        List<Week> all = weeks(v, term);
        if (n < 1 || n > all.size()) throw new BusinessException(term.name() + " has " + all.size() + " weeks; there is no week " + n + ".");
        return all.get(n - 1);
    }

    private DueRule rule(Viewer v) {
        return settingsRepo.findBySchoolId(v.schoolId()).map(LessonNoteSettings::getDueRule).orElse(DueRule.FRIDAY_BEFORE);
    }

    // ------------------------------------------------------------------ helpers

    record Pair(String className, String levelLabel, String section, UUID subjectId, String subjectName, String subjectCode,
                String icon, List<String> arms) {
        Pair(String className, String levelLabel, String section, UUID subjectId, String subjectName, String subjectCode, String icon) {
            this(className, levelLabel, section, subjectId, subjectName, subjectCode, icon, new ArrayList<>());
        }

        String key() {
            return className + "|" + subjectId;
        }
    }

    record Ctx(TermRef term, Pair pair) {}

    /** The (class level, subject) pairs taught in a term: all of them, or one teacher's (staffId). */
    private static Map<String, Pair> pairs(List<ArmRef> arms, UUID staffId) {
        Map<String, Pair> out = new LinkedHashMap<>();
        for (ArmRef a : arms) {
            ArmPlan arm = a.arm();
            for (Slot s : arm.slots()) {
                if (staffId != null && !staffId.equals(s.staffId())) continue;
                Pair p = out.computeIfAbsent(arm.className() + "|" + s.subjectId(),
                        k -> new Pair(arm.className(), arm.levelLabel(), arm.section(), s.subjectId(), s.name(), s.code(), s.icon()));
                if (!p.arms.contains(arm.name())) p.arms.add(arm.name());
            }
        }
        return out;
    }

    private static List<Pair> sorted(Map<String, Pair> pairs) {
        List<Pair> l = new ArrayList<>(pairs.values());
        l.sort(Comparator.comparing((Pair p) -> order(p.className)).thenComparing(Pair::subjectName));
        return l;
    }

    private Ctx schemeAccess(Viewer v, UUID termId, String className, UUID subjectId) {
        List<ArmRef> arms = teaching.arms(termId);
        if (arms.isEmpty()) throw new ResourceNotFoundException("No classes this term");
        TermRef term = arms.get(0).term();
        Pair p = pairs(arms, null).get(className + "|" + subjectId);
        if (p == null) throw new ResourceNotFoundException("No class at that level takes that subject this term");
        if (!v.supervisor() && !pairs(arms, myStaff(v).getId()).containsKey(className + "|" + subjectId)) {
            throw new BusinessException("You can write the scheme of work only for subjects you teach.");
        }
        return new Ctx(term, p);
    }

    private Ctx noteContext(Viewer v, UUID termId, String className, UUID subjectId, UUID staffId) {
        List<ArmRef> arms = teaching.arms(termId);
        if (arms.isEmpty()) throw new ResourceNotFoundException("No classes this term");
        Pair p = pairs(arms, staffId).get(className + "|" + subjectId);
        if (p == null) throw new BusinessException("You write lesson notes only for the subjects and classes you are assigned to teach.");
        return new Ctx(arms.get(0).term(), p);
    }

    private Note view(Viewer v, Ctx c, Week w, LessonNote n, Staff owner) {
        Map<Integer, SchemeWeek> plan = schemes.findByTermIdAndClassNameAndSubjectIdOrderByWeekAsc(c.term.id(), c.pair.className, c.pair.subjectId)
                .stream().collect(Collectors.toMap(SchemeWeek::getWeek, Function.identity()));
        SchemeWeek s = plan.get(w.number());
        SchemeWeek before = plan.get(w.number() - 1);
        SchemeWeek after = plan.get(w.number() + 1);
        boolean mine = owner != null && teaching.staffOf(v.userId()).map(m -> m.getId().equals(owner.getId())).orElse(false);
        boolean open = !"COMPLETED".equals(c.term.status());
        Status st = n == null ? null : n.getStatus();
        boolean editable = mine && open && (st == null || st == Status.DRAFT || st == Status.RETURNED);
        String why = !open ? c.term.name() + " has ended; its notes are read-only."
                : st == Status.SUBMITTED && mine ? "Waiting for the Head Teacher or Principal. Take it back to change it."
                : st == Status.APPROVED ? "Approved, so it can't be changed." : null;
        List<Section> sections = n == null ? settings(v).sections() : n.getTemplate();
        return new Note(n == null ? null : n.getId(), c.term, w.number(), w.start(), w.end(), w.due(), c.pair.className, c.pair.levelLabel,
                c.pair.subjectId, c.pair.subjectName, c.pair.arms, owner == null ? null : owner.getId(), owner == null ? null : name(owner),
                n == null ? (s == null ? null : s.getTopic()) : n.getTopic(), n == null ? null : n.getSubTopic(),
                s == null ? null : s.getTopic(), s == null ? null : s.getDetails(), sections, n == null ? Map.of() : n.getContent(),
                st == null ? null : st.name(), st == null ? "Not started" : st.label(), n != null && Boolean.TRUE.equals(n.getLate()),
                n == null ? null : n.getSubmittedAt(), n == null ? null : n.getReviewedAt(), n == null ? null : n.getReviewedBy(),
                n == null ? null : n.getReviewComment(), n == null ? null : n.getUpdatedAt(), editable, editable,
                mine && open && st == Status.SUBMITTED, v.supervisor() && st == Status.SUBMITTED,
                editable ? null : why, c.pair.icon, weeks(v, c.term).size(), before == null ? null : before.getTopic(),
                after == null ? null : after.getTopic());
    }

    private static void apply(LessonNote n, NoteRequest req) {
        String topic = req.topic() == null || req.topic().isBlank() ? null : req.topic().trim();
        String sub = req.subTopic() == null || req.subTopic().isBlank() ? null : req.subTopic().trim();
        if (topic != null && topic.length() > 300) throw new BusinessException("The topic is too long (300 characters at most).");
        if (sub != null && sub.length() > 300) throw new BusinessException("The sub-topic is too long (300 characters at most).");
        Map<String, String> content = new LinkedHashMap<>();
        Set<String> codes = n.getTemplate().stream().map(Section::code).collect(Collectors.toSet());
        if (req.content() != null) {
            for (Map.Entry<String, String> e : req.content().entrySet()) {
                if (!codes.contains(e.getKey()) || e.getValue() == null || e.getValue().isBlank()) continue;
                String text = e.getValue().trim();
                if (text.length() > SECTION_MAX) throw new BusinessException("A section is too long (" + SECTION_MAX + " characters at most).");
                content.put(e.getKey(), text);
            }
        }
        n.setTopic(topic);
        n.setSubTopic(sub);
        n.setContent(content);
    }

    /** The same term (by order) of the previous session, when the calendar has it. */
    private TermRef copySource(Viewer v, TermRef term) {
        return teaching.sameTermLastSession(term).orElse(null);
    }

    /** The term asked for (any term the school has had), else this session's term in progress, else the next one. */
    private TermRef term(UUID termId) {
        if (termId != null) {
            return teaching.allTerms().stream().filter(t -> t.id().equals(termId)).findFirst()
                    .orElseThrow(() -> new ResourceNotFoundException("Term not found"));
        }
        List<TermRef> now = teaching.terms();
        return now.stream().filter(t -> "ACTIVE".equals(t.status())).findFirst()
                .or(() -> now.stream().filter(t -> "UPCOMING".equals(t.status())).findFirst())
                .orElse(now.get(now.size() - 1));
    }

    /** A term's classes, subjects and teachers. Only this session's terms have them; earlier sessions' have none. */
    private List<ArmRef> arms(TermRef term) {
        return teaching.terms().stream().anyMatch(t -> t.id().equals(term.id())) ? teaching.arms(term.id()) : List.of();
    }

    /** Why a teacher sees nothing in a term. */
    private static String emptyNotice(TermRef term, boolean otherSession) {
        if (otherSession) return "No subjects were recorded for you in " + term.name() + " " + term.session() + ".";
        if ("UPCOMING".equals(term.status())) {
            return term.name() + " starts on " + term.start() + ". You haven't been given subjects for it yet: the School Admin, "
                    + "Head Teacher or Principal does that in Teaching Assignments (they can copy last term's).";
        }
        return "You are not assigned to teach any subject in " + term.name() + ".";
    }

    /** The latest earlier term in which the teacher had subjects or notes, to offer a way back to it. */
    private TermRef lastTaught(UUID staffId, TermRef term) {
        List<TermRef> before = teaching.allTerms().stream().filter(t -> t.start().isBefore(term.start()))
                .sorted(Comparator.comparing(TermRef::start).reversed()).toList();
        for (TermRef t : before) {
            if (staffId != null && !notes.findByTermIdAndStaffId(t.id(), staffId).isEmpty()) return t;
            List<ArmRef> a = arms(t);
            if (staffId != null && !pairs(a, staffId).isEmpty()) return t;
        }
        return before.isEmpty() ? null : before.get(0);
    }

    /** Adds the subjects that have a scheme written but aren't on this term's lists (earlier sessions, dropped subjects). */
    private Map<String, Pair> withWritten(Map<String, Pair> pairs, List<SchemeWeek> written) {
        Map<UUID, Subject> subjects = subjects(written.stream().map(SchemeWeek::getSubjectId).collect(Collectors.toSet()));
        Map<String, Pair> out = new LinkedHashMap<>(pairs);
        for (SchemeWeek w : written) out.computeIfAbsent(w.getClassName() + "|" + w.getSubjectId(), k -> historic(w.getClassName(), w.getSubjectId(), subjects));
        return out;
    }

    private Map<UUID, Subject> subjects(Set<UUID> ids) {
        return ids.isEmpty() ? Map.of() : subjectRepository.findAllById(ids).stream().collect(Collectors.toMap(Subject::getId, Function.identity()));
    }

    private static Pair historic(String className, UUID subjectId, Map<UUID, Subject> subjects) {
        Subject x = subjects.get(subjectId);
        return new Pair(className, label(className), null, subjectId, x == null ? "Subject" : x.getName(), x == null ? null : x.getCode(), x == null ? null : x.getIcon());
    }

    private static int order(String className) {
        try {
            return ClassName.valueOf(className).ordinal();
        } catch (IllegalArgumentException e) {
            return Integer.MAX_VALUE;
        }
    }

    private Staff myStaff(Viewer v) {
        return teaching.staffOf(v.userId()).orElseThrow(() -> new BusinessException("Your login is not linked to a staff record at this school."));
    }

    private static void requireSupervisor(Viewer v) {
        if (!v.supervisor()) throw new BusinessException("Only the Head Teacher, Principal or School Admin can do that.");
    }

    private static void requireOpen(TermRef term) {
        if ("COMPLETED".equals(term.status())) throw new BusinessException(term.name() + " has ended; its lesson notes and scheme of work are read-only.");
    }

    private static int statusOrder(String status) {
        return switch (status) { case "SUBMITTED" -> 0; case "MISSING" -> 1; case "RETURNED" -> 2; default -> 3; };
    }

    private static int count(List<ReviewRow> rows, String status) {
        return (int) rows.stream().filter(r -> r.status().equals(status)).count();
    }

    private static String label(String className) {
        try {
            return ClassName.valueOf(className).getDisplayName();
        } catch (IllegalArgumentException e) {
            return className;
        }
    }

    static String codeOf(String label) {
        String c = label.toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9]+", "_").replaceAll("^_|_$", "");
        return c.isEmpty() ? "SECTION" : c.length() > 40 ? c.substring(0, 40) : c;
    }

    private static String name(Staff p) {
        return ((p.getFirstName() == null ? "" : p.getFirstName()) + " " + (p.getLastName() == null ? "" : p.getLastName())).trim();
    }
}
