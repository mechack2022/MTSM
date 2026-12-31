package com.school.attendance.score.service;

import com.school.attendance.assessment.dto.AssessmentDtos.Scheme;
import com.school.attendance.assessment.entity.AssessmentMode;
import com.school.attendance.assessment.entity.AssessmentScheme.Band;
import com.school.attendance.assessment.entity.AssessmentScheme.Component;
import com.school.attendance.assessment.entity.AssessmentScheme.RatingLevel;
import com.school.attendance.assessment.service.AssessmentSchemeService;
import com.school.attendance.attendance.repository.StudentMarkRepository;
import com.school.attendance.attendance.service.StudentAttendanceService.Viewer;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.common.exception.ResourceNotFoundException;
import com.school.attendance.score.dto.ScoreDtos.*;
import com.school.attendance.score.entity.LearnerScore;
import com.school.attendance.score.entity.ScoreSheet;
import com.school.attendance.score.entity.SheetStatus;
import com.school.attendance.score.entity.TermRules;
import com.school.attendance.score.repository.LearnerScoreRepository;
import com.school.attendance.score.repository.ScoreSheetRepository;
import com.school.attendance.score.repository.TermRulesRepository;
import com.school.attendance.student.entity.Student;
import com.school.attendance.student.repository.StudentRepository;
import com.school.attendance.teaching.dto.TeachingDtos.TermRef;
import com.school.attendance.teaching.service.TeachingAssignmentService;
import com.school.attendance.teaching.service.TeachingAssignmentService.SlotRef;
import com.school.attendance.user.entity.Staff;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Score entry. A subject teacher fills in the score sheet of each subject and class they are assigned
 * for the term, then submits it; the School Admin, Principal or Head Teacher can see every sheet,
 * correct it, or send it back with a note. A term's rules are fixed when its first score is saved.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ScoreService {

    private final TeachingAssignmentService teaching;
    private final AssessmentSchemeService schemes;
    private final ScoreSheetRepository sheets;
    private final LearnerScoreRepository scores;
    private final TermRulesRepository termRules;
    private final StudentMarkRepository marks;
    private final StudentRepository students;
    private final com.school.attendance.student.service.LearnerPlacements placements;
    private final com.school.attendance.result.repository.ClassTermResultRepository publishedResults;

    // ------------------------------------------------------------------ read

    @Transactional
    public Sheet sheet(Viewer v, UUID termId, UUID armId, UUID subjectId) {
        SlotRef ref = teaching.slot(termId, armId, subjectId);
        requireAccess(v, ref);
        return view(v, ref, sheets.findByTermIdAndClassArmIdAndSubjectId(ref.term().id(), armId, subjectId).orElse(null));
    }

    /** The signed-in teacher's sheets for the term (default: the term in progress, else next, else last). */
    @Transactional
    public MySheets mine(Viewer v, UUID termId) {
        Optional<Staff> me = teaching.staffOf(v.userId());
        if (me.isEmpty()) return new MySheets(false, null, List.of());
        List<SlotRef> all = teaching.slots(termId);
        TermRef term = all.isEmpty() ? defaultTerm() : all.get(0).term();
        List<SlotRef> mine = all.stream().filter(r -> me.get().getId().equals(r.slot().staffId())).toList();
        return new MySheets(true, term, summaries(v.schoolId(), term, mine));
    }

    /** Every sheet of the term, for leaders. */
    @Transactional
    public Progress progress(Viewer v, UUID termId) {
        requireSupervisor(v);
        List<SlotRef> all = teaching.slots(termId);
        TermRef term = all.isEmpty() ? (termId == null ? defaultTerm() : teaching.terms().stream()
                .filter(t -> t.id().equals(termId)).findFirst().orElseThrow()) : all.get(0).term();
        List<SheetSummary> list = summaries(v.schoolId(), term, all);
        int notStarted = (int) list.stream().filter(s -> s.status().equals("NOT_STARTED")).count();
        int draft = (int) list.stream().filter(s -> s.status().equals(SheetStatus.DRAFT.name())).count();
        int submitted = (int) list.stream().filter(s -> s.status().equals(SheetStatus.SUBMITTED.name())).count();
        int returned = (int) list.stream().filter(s -> s.status().equals(SheetStatus.RETURNED.name())).count();
        return new Progress(term, teaching.terms(), list, new Totals(list.size(), notStarted, draft, submitted, returned));
    }

    // ------------------------------------------------------------------ write

    /** Saves the rows sent (others stay as they are). Creates the sheet, and fixes the term's rules, on the first save. */
    @Transactional
    public Sheet save(Viewer v, UUID termId, UUID armId, UUID subjectId, SaveRequest req) {
        SlotRef ref = teaching.slot(termId, armId, subjectId);
        requireAccess(v, ref);
        ScoreSheet sheet = sheets.findByTermIdAndClassArmIdAndSubjectId(ref.term().id(), armId, subjectId).orElse(null);
        String why = readOnlyReason(v, ref, sheet);
        if (why != null) throw new BusinessException(why);
        List<RowRequest> rows = req.rows() == null ? List.of() : req.rows();
        if (rows.isEmpty()) throw new BusinessException("There is nothing to save.");

        TermRules rules = fixRules(v, ref);
        Set<UUID> allowed = new HashSet<>(learnerIds(ref.term(), armId));
        if (sheet == null) {
            sheet = sheets.save(ScoreSheet.builder().tenantId(v.tenantId()).schoolId(v.schoolId()).termId(ref.term().id())
                    .classArmId(armId).subjectId(subjectId).section(ref.arm().section()).status(SheetStatus.DRAFT.name())
                    .updatedBy(v.name()).build());
        }
        Map<UUID, LearnerScore> existing = scores.findBySheetId(sheet.getId()).stream()
                .collect(Collectors.toMap(LearnerScore::getStudentId, Function.identity()));
        Map<UUID, String> names = names(allowed);
        for (RowRequest r : rows) {
            if (r.studentId() == null || (!allowed.contains(r.studentId()) && !existing.containsKey(r.studentId()))) {
                throw new BusinessException("One of the learners is not in " + ref.arm().name() + ". Reload the page.");
            }
            String who = names.getOrDefault(r.studentId(), "A learner");
            LearnerScore row = existing.getOrDefault(r.studentId(), LearnerScore.builder().sheetId(sheet.getId())
                    .studentId(r.studentId()).scores(new LinkedHashMap<>()).absent(new ArrayList<>()).exempt(false).build());
            apply(row, r, rules, who);
            row.setUpdatedBy(v.name());
            scores.save(row);
        }
        sheet.setUpdatedBy(v.name());
        sheets.save(sheet);
        return view(v, ref, sheet);
    }

    /** The teacher (or a leader) submits a complete sheet. */
    @Transactional
    public Sheet submit(Viewer v, UUID termId, UUID armId, UUID subjectId) {
        SlotRef ref = teaching.slot(termId, armId, subjectId);
        requireAccess(v, ref);
        ScoreSheet sheet = sheets.findByTermIdAndClassArmIdAndSubjectId(ref.term().id(), armId, subjectId)
                .orElseThrow(() -> new BusinessException("Enter the scores first."));
        if (SheetStatus.SUBMITTED.name().equals(sheet.getStatus())) throw new BusinessException("This sheet has already been submitted.");
        String why = readOnlyReason(v, ref, sheet);
        if (why != null) throw new BusinessException(why);
        Sheet now = view(v, ref, sheet);
        List<String> missing = now.rows().stream().filter(r -> r.inClass() && !r.complete()).map(LearnerRow::name).toList();
        if (!missing.isEmpty()) {
            String list = String.join(", ", missing.subList(0, Math.min(3, missing.size()))) + (missing.size() > 3 ? " and " + (missing.size() - 3) + " more" : "");
            throw new BusinessException(missing.size() + " learner" + (missing.size() == 1 ? " still needs" : "s still need")
                    + (rulesOf(ref).isRatings() ? " a rating: " : " every score: ") + list + ". Mark them absent, or as not taking the subject, if that is why.");
        }
        sheet.setStatus(SheetStatus.SUBMITTED.name());
        sheet.setSubmittedAt(LocalDateTime.now());
        sheet.setSubmittedBy(v.name());
        sheet.setUpdatedBy(v.name());
        sheets.save(sheet);
        log.info("{} submitted {} {} ({})", v.name(), ref.arm().name(), ref.slot().name(), ref.term().name());
        return view(v, ref, sheet);
    }

    /** A leader sends a submitted sheet back to the teacher, saying why. */
    @Transactional
    public Sheet sendBack(Viewer v, UUID termId, UUID armId, UUID subjectId, String note) {
        requireSupervisor(v);
        SlotRef ref = teaching.slot(termId, armId, subjectId);
        ScoreSheet sheet = sheets.findByTermIdAndClassArmIdAndSubjectId(ref.term().id(), armId, subjectId)
                .orElseThrow(() -> new ResourceNotFoundException("No scores yet"));
        if (!SheetStatus.SUBMITTED.name().equals(sheet.getStatus())) throw new BusinessException("Only a submitted sheet can be sent back.");
        String locked = readOnlyReason(v, ref, sheet);
        if (locked != null) throw new BusinessException(locked);
        String text = note == null ? "" : note.trim();
        if (text.length() < 3) throw new BusinessException("Say what needs changing, so the teacher knows.");
        if (text.length() > 500) throw new BusinessException("The note is too long (500 characters at most).");
        sheet.setStatus(SheetStatus.RETURNED.name());
        sheet.setReturnedAt(LocalDateTime.now());
        sheet.setReturnedBy(v.name());
        sheet.setReturnNote(text);
        sheet.setUpdatedBy(v.name());
        sheets.save(sheet);
        return view(v, ref, sheet);
    }

    // ------------------------------------------------------------------ rules of a row

    static void apply(LearnerScore row, RowRequest r, TermRules rules, String who) {
        boolean ratings = AssessmentMode.RATINGS.name().equals(rules.getMode());
        row.setExempt(Boolean.TRUE.equals(r.exempt()));
        String comment = r.comment() == null ? null : r.comment().trim();
        if (comment != null && comment.isEmpty()) comment = null;
        if (comment != null && comment.length() > 300) throw new BusinessException(who + ": the comment is too long (300 characters at most).");
        row.setComment(comment);
        if (row.getExempt()) {
            row.setScores(new LinkedHashMap<>());
            row.setAbsent(new ArrayList<>());
            row.setRating(null);
            return;
        }
        if (ratings) {
            String rating = r.rating() == null || r.rating().isBlank() ? null : r.rating().trim();
            if (rating != null && rules.getRatingLevels().stream().noneMatch(l -> l.code().equals(rating))) {
                throw new BusinessException(who + ": unknown rating.");
            }
            row.setRating(rating);
            return;
        }
        Map<String, Component> byCode = rules.getComponents().stream().collect(Collectors.toMap(Component::code, c -> c));
        Map<String, BigDecimal> out = new LinkedHashMap<>();
        for (Map.Entry<String, BigDecimal> e : (r.scores() == null ? Map.<String, BigDecimal>of() : r.scores()).entrySet()) {
            Component c = byCode.get(e.getKey());
            if (c == null) throw new BusinessException("Unknown assessment: " + e.getKey() + ". Reload the page.");
            if (e.getValue() == null) continue;
            BigDecimal value = e.getValue().stripTrailingZeros();
            if (value.signum() < 0 || value.compareTo(BigDecimal.valueOf(c.maxScore())) > 0) {
                throw new BusinessException(who + ": " + c.name() + " is out of " + c.maxScore() + ", so " + value.toPlainString() + " can't be right.");
            }
            if (value.scale() > 1) throw new BusinessException(who + ": use at most one decimal place (e.g. 12.5).");
            out.put(c.code(), value.scale() < 0 ? value.setScale(0) : value);
        }
        List<String> absent = new ArrayList<>();
        for (String code : r.absent() == null ? List.<String>of() : r.absent()) {
            Component c = byCode.get(code);
            if (c == null) throw new BusinessException("Unknown assessment: " + code + ". Reload the page.");
            if (out.containsKey(code)) throw new BusinessException(who + ": " + c.name() + " has a score and is marked absent. Choose one.");
            if (!absent.contains(code)) absent.add(code);
        }
        row.setScores(out);
        row.setAbsent(absent);
        row.setRating(null);
    }

    // ------------------------------------------------------------------ views

    private Sheet view(Viewer v, SlotRef ref, ScoreSheet sheet) {
        RuleSet rules = rulesOf(ref);
        List<Student> inClass = learners(ref.term(), ref.arm().armId());
        Map<UUID, LearnerScore> saved = sheet == null ? Map.of() : scores.findBySheetId(sheet.getId()).stream()
                .collect(Collectors.toMap(LearnerScore::getStudentId, Function.identity()));
        List<LearnerRow> rows = new ArrayList<>();
        Set<UUID> seen = new HashSet<>();
        for (Student s : inClass) {
            seen.add(s.getId());
            rows.add(row(s, true, saved.get(s.getId()), rules));
        }
        List<UUID> left = saved.keySet().stream().filter(id -> !seen.contains(id)).toList();
        for (Student s : students.findAllById(left)) rows.add(row(s, false, saved.get(s.getId()), rules));

        String status = sheet == null ? "NOT_STARTED" : sheet.getStatus();
        String why = readOnlyReason(v, ref, sheet);
        int complete = (int) rows.stream().filter(r -> r.inClass() && r.complete()).count();
        boolean submitted = SheetStatus.SUBMITTED.name().equals(status);
        return new Sheet(ref.term(), ref.arm().armId(), ref.arm().name(), ref.arm().section(), ref.arm().sectionLabel(),
                ref.slot().subjectId(), ref.slot().name(), ref.slot().code(), ref.slot().staffName(), status, statusLabel(status),
                sheet == null ? null : sheet.getSubmittedAt(), sheet == null ? null : sheet.getSubmittedBy(),
                sheet == null ? null : sheet.getReturnedAt(), sheet == null ? null : sheet.getReturnedBy(),
                sheet == null ? null : sheet.getReturnNote(), why == null, why == null && sheet != null && !submitted,
                v.supervisor() && submitted && why == null, why, v.supervisor(), rules.dto(), rows, inClass.size(), complete,
                sheet == null ? null : sheet.getUpdatedAt(), sheet == null ? null : sheet.getUpdatedBy());
    }

    private static LearnerRow row(Student s, boolean inClass, LearnerScore saved, RuleSet rules) {
        String name = ((s.getLastName() == null ? "" : s.getLastName()) + " " + (s.getFirstName() == null ? "" : s.getFirstName())).trim();
        if (saved == null) {
            return new LearnerRow(s.getId(), name, s.getAdmissionNumber(), s.getGender(), inClass, Map.of(), List.of(), false,
                    null, null, null, null, null, null, false);
        }
        Result res = rules.result(saved);
        return new LearnerRow(s.getId(), name, s.getAdmissionNumber(), s.getGender(), inClass, saved.getScores(), saved.getAbsent(),
                saved.getExempt(), saved.getRating(), saved.getComment(), res.total, res.grade, res.remark, res.passed, res.complete);
    }

    private List<SheetSummary> summaries(UUID school, TermRef term, List<SlotRef> refs) {
        Map<String, ScoreSheet> byKey = sheets.findBySchoolIdAndTermId(school, term.id()).stream()
                .collect(Collectors.toMap(s -> s.getClassArmId() + "|" + s.getSubjectId(), s -> s));
        Map<UUID, List<LearnerScore>> rowsBySheet = scores.findBySheetIdIn(byKey.values().stream().map(ScoreSheet::getId).toList())
                .stream().collect(Collectors.groupingBy(LearnerScore::getSheetId));
        Map<UUID, Set<UUID>> learnersByArm = new HashMap<>();
        Map<String, RuleSet> rulesBySection = new HashMap<>();
        List<SheetSummary> out = new ArrayList<>();
        for (SlotRef r : refs) {
            Set<UUID> learners = learnersByArm.computeIfAbsent(r.arm().armId(), a -> new HashSet<>(learnerIds(term, a)));
            RuleSet rules = rulesBySection.computeIfAbsent(r.arm().section(), s -> rulesOf(r));
            ScoreSheet sheet = byKey.get(r.arm().armId() + "|" + r.slot().subjectId());
            int complete = sheet == null ? 0 : (int) rowsBySheet.getOrDefault(sheet.getId(), List.of()).stream()
                    .filter(x -> learners.contains(x.getStudentId()) && rules.result(x).complete).count();
            String status = sheet == null ? "NOT_STARTED" : sheet.getStatus();
            out.add(new SheetSummary(r.arm().armId(), r.arm().name(), r.arm().levelLabel(), r.arm().section(), r.slot().subjectId(),
                    r.slot().name(), r.slot().code(), r.slot().staffId(), r.slot().staffName(), status, statusLabel(status),
                    learners.size(), complete, sheet == null ? null : sheet.getUpdatedAt()));
        }
        return out;
    }

    // ------------------------------------------------------------------ access and rules

    private void requireAccess(Viewer v, SlotRef ref) {
        if (v.supervisor()) return;
        Optional<Staff> me = teaching.staffOf(v.userId());
        if (me.isEmpty()) throw new BusinessException("Your login is not linked to a staff record at this school.");
        if (!me.get().getId().equals(ref.slot().staffId())) {
            throw new BusinessException("You can enter scores only for the subjects and classes you are assigned to teach.");
        }
    }

    private static void requireSupervisor(Viewer v) {
        if (!v.supervisor()) throw new BusinessException("Only the School Admin, Principal or Head Teacher can do that.");
    }

    /** Null when the viewer can change the sheet now. */
    private String readOnlyReason(Viewer v, SlotRef ref, ScoreSheet sheet) {
        if ("UPCOMING".equals(ref.term().status())) return ref.term().name() + " hasn't started yet. Scores open when it starts.";
        if (publishedResults.findByTermIdAndClassArmId(ref.term().id(), ref.arm().armId()).map(r -> r.getPublished()).orElse(false)) {
            return ref.arm().name() + "'s " + ref.term().name() + " results are published, so the scores are locked. A leader can unpublish them to make a correction.";
        }
        if (sheet != null && SheetStatus.SUBMITTED.name().equals(sheet.getStatus()) && !v.supervisor()) {
            return "You submitted this sheet. Ask the Head Teacher or Principal to send it back if something needs changing.";
        }
        return null;
    }

    private TermRules fixRules(Viewer v, SlotRef ref) {
        return termRules.findBySchoolIdAndTermIdAndSection(v.schoolId(), ref.term().id(), ref.arm().section()).orElseGet(() -> {
            Scheme s = schemes.effective(ref.arm().section());
            log.info("Assessment rules for {} fixed for {}", s.sectionLabel(), ref.term().name());
            return termRules.save(TermRules.builder().tenantId(v.tenantId()).schoolId(v.schoolId()).termId(ref.term().id())
                    .section(s.section()).mode(s.mode()).passMark(s.passMark()).components(new ArrayList<>(s.components()))
                    .bands(new ArrayList<>(s.bands())).ratingLevels(new ArrayList<>(s.ratingLevels())).build());
        });
    }

    /** The rules a sheet uses: the term's fixed copy, else the set-up as it is now. */
    public RuleSet rulesOf(SlotRef ref) {
        Optional<RuleSet> fixed = fixedRules(schemesSchool(), ref.term().id(), ref.arm().section());
        if (fixed.isPresent()) return fixed.get();
        Scheme s = schemes.effective(ref.arm().section());
        return new RuleSet(s.mode(), s.passMark(), s.components(), s.bands(), s.ratingLevels(), false);
    }

    /** The rules fixed for a term when its first score was saved, for any school. */
    public Optional<RuleSet> fixedRules(UUID schoolId, UUID termId, String section) {
        return termRules.findBySchoolIdAndTermIdAndSection(schoolId, termId, section)
                .map(t -> new RuleSet(t.getMode(), t.getPassMark(), t.getComponents(), t.getBands(), t.getRatingLevels(), true));
    }

    private UUID schemesSchool() {
        return teaching.schoolOfCaller();
    }

    /** The class list for a term: who was in the arm at the end of the term (or today, while it runs). */
    private List<Student> learners(TermRef term, UUID armId) {
        return placements.learnersOn(teaching.schoolOfCaller(), armId,
                com.school.attendance.student.service.LearnerPlacements.listDate(term.start(), term.end()));
    }

    private List<UUID> learnerIds(TermRef term, UUID armId) {
        return learners(term, armId).stream().map(Student::getId).toList();
    }

    private Map<UUID, String> names(Collection<UUID> ids) {
        return students.findAllById(ids).stream().collect(Collectors.toMap(Student::getId,
                s -> ((s.getFirstName() == null ? "" : s.getFirstName()) + " " + (s.getLastName() == null ? "" : s.getLastName())).trim()));
    }

    private TermRef defaultTerm() {
        List<TermRef> terms = teaching.terms();
        return terms.stream().filter(t -> "ACTIVE".equals(t.status())).findFirst()
                .or(() -> terms.stream().filter(t -> "UPCOMING".equals(t.status())).findFirst())
                .orElse(terms.get(terms.size() - 1));
    }

    private static String statusLabel(String status) {
        return "NOT_STARTED".equals(status) ? "Not started" : SheetStatus.valueOf(status).label();
    }

    public record Result(BigDecimal total, String grade, String remark, Boolean passed, boolean complete) {}

    /** A term's rules, and what they make of one learner's line. */
    public record RuleSet(String mode, int passMark, List<Component> components, List<Band> bands, List<RatingLevel> levels, boolean fixed) {

        public boolean isRatings() {
            return AssessmentMode.RATINGS.name().equals(mode);
        }

        public Rules dto() {
            return new Rules(mode, passMark, components, bands, levels, fixed);
        }

        public Result result(LearnerScore s) {
            if (Boolean.TRUE.equals(s.getExempt())) return new Result(null, null, null, null, true);
            if (isRatings()) {
                RatingLevel l = s.getRating() == null ? null : levels.stream().filter(x -> x.code().equals(s.getRating())).findFirst().orElse(null);
                return new Result(null, l == null ? null : l.label(), null, null, l != null);
            }
            boolean any = !s.getScores().isEmpty() || !s.getAbsent().isEmpty();
            if (!any) return new Result(null, null, null, null, false);
            BigDecimal total = s.getScores().values().stream().reduce(BigDecimal.ZERO, BigDecimal::add);
            boolean complete = components.stream().allMatch(c -> s.getScores().containsKey(c.code()) || s.getAbsent().contains(c.code()));
            if (!complete) return new Result(total, null, null, null, false);
            int whole = total.setScale(0, RoundingMode.HALF_UP).intValue();
            Band b = bands.stream().filter(x -> whole >= x.min() && whole <= x.max()).findFirst().orElse(null);
            return new Result(total, b == null ? null : b.grade(), b == null ? null : b.remark(), whole >= passMark, true);
        }
    }
}
