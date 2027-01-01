package com.school.attendance.result.service;

import com.school.attendance.attendance.entity.AttendanceStatus;
import com.school.attendance.attendance.repository.StudentMarkRepository;
import com.school.attendance.attendance.service.AttendanceEvents;
import com.school.attendance.attendance.service.SchoolDays;
import com.school.attendance.attendance.service.StudentAttendanceService.Viewer;
import com.school.attendance.audit.enums.AuditLogCategory;
import com.school.attendance.classmanagement.entity.ClassArm;
import com.school.attendance.classmanagement.repository.ClassArmRepository;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.common.exception.ResourceNotFoundException;
import com.school.attendance.result.dto.ResultDtos.*;
import com.school.attendance.result.entity.ClassTermResult;
import com.school.attendance.result.entity.LearnerTermReport;
import com.school.attendance.result.repository.ClassTermResultRepository;
import com.school.attendance.result.repository.LearnerTermReportRepository;
import com.school.attendance.score.entity.LearnerScore;
import com.school.attendance.score.entity.ScoreSheet;
import com.school.attendance.score.entity.SheetStatus;
import com.school.attendance.score.repository.LearnerScoreRepository;
import com.school.attendance.score.repository.ScoreSheetRepository;
import com.school.attendance.score.service.ScoreService;
import com.school.attendance.score.service.ScoreService.Result;
import com.school.attendance.score.service.ScoreService.RuleSet;
import com.school.attendance.student.entity.Student;
import com.school.attendance.teaching.dto.TeachingDtos.ArmPlan;
import com.school.attendance.teaching.dto.TeachingDtos.Slot;
import com.school.attendance.teaching.dto.TeachingDtos.TermRef;
import com.school.attendance.teaching.service.TeachingAssignmentService;
import com.school.attendance.teaching.service.TeachingAssignmentService.ArmRef;
import com.school.attendance.teaching.service.TeachingAssignmentService.SlotRef;
import com.school.attendance.user.entity.Staff;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * A class's term results, built from the score sheets: each learner's subjects, total, average and
 * subjects passed, with each subject's class average, highest and lowest. Learners are never ranked.
 * The class teacher adds a remark and the trait ratings; the Head Teacher or Principal (or the School
 * Admin) adds the head's remark and publishes, which locks the class.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ResultService {

    static final int REMARK_MAX = 400;

    private final TeachingAssignmentService teaching;
    private final ScoreService scoreService;
    private final ScoreSheetRepository sheets;
    private final LearnerScoreRepository scores;
    private final LearnerTermReportRepository reports;
    private final ClassTermResultRepository published;
    private final StudentMarkRepository marks;
    private final ClassArmRepository armRepository;
    private final AttendanceEvents events;
    private final com.school.attendance.student.service.LearnerPlacements placements;

    // ------------------------------------------------------------------ read

    /** The classes the viewer can see results for: every class for leaders, their own for a class teacher. */
    @Transactional
    public ResultsOverview overview(Viewer v, UUID termId) {
        List<ArmRef> all = teaching.arms(termId);
        TermRef term = all.isEmpty() ? null : all.get(0).term();
        UUID me = v.supervisor() ? null : teaching.staffOf(v.userId()).map(Staff::getId)
                .orElseThrow(() -> new BusinessException("Your login is not linked to a staff record at this school."));
        List<ClassSummary> out = new ArrayList<>();
        for (ArmRef a : all) {
            ClassArm arm = arm(a.arm().armId());
            if (me != null && !me.equals(arm.getLeadCaregiverId())) continue;
            ClassResult r = build(v, a.term(), a.arm(), arm);
            out.add(new ClassSummary(r.armId(), r.armName(), r.levelLabel(), r.section(), r.classTeacher(),
                    r.readiness().learners(), r.readiness().subjects(), r.readiness().submitted(),
                    r.readiness().classTeacherRemarks(), r.readiness().headRemarks(), r.published(), r.publishedAt(),
                    r.readiness().problems().isEmpty(), r.classAverage()));
        }
        if (me != null && out.isEmpty()) throw new BusinessException("You are not the class teacher of any class.");
        return new ResultsOverview(term, teaching.terms(), out, v.supervisor());
    }

    @Transactional
    public ClassResult classResult(Viewer v, UUID termId, UUID armId) {
        ArmRef a = armRef(termId, armId);
        ClassArm arm = arm(armId);
        requireAccess(v, arm);
        return build(v, a.term(), a.arm(), arm);
    }

    // ------------------------------------------------------------------ write

    @Transactional
    public ClassResult saveRemarks(Viewer v, UUID termId, UUID armId, RemarksRequest req) {
        ArmRef a = armRef(termId, armId);
        ClassArm arm = arm(armId);
        requireAccess(v, arm);
        if ("UPCOMING".equals(a.term().status())) throw new BusinessException(a.term().name() + " hasn't started yet.");
        if (isPublished(a.term().id(), armId)) {
            throw new BusinessException(a.arm().name() + "'s results are published. Unpublish them first to change anything.");
        }
        Set<UUID> inClass = learners(v, a.term(), armId).stream().map(Student::getId).collect(Collectors.toSet());
        Map<UUID, LearnerTermReport> have = reports.findByTermIdAndClassArmId(a.term().id(), armId).stream()
                .collect(Collectors.toMap(LearnerTermReport::getStudentId, Function.identity()));
        Set<String> traitCodes = ReportTraits.ALL.stream().map(ReportTraits.Trait::code).collect(Collectors.toSet());
        for (RemarkRow r : req.rows() == null ? List.<RemarkRow>of() : req.rows()) {
            if (r.studentId() == null || !inClass.contains(r.studentId())) {
                throw new BusinessException("One of the learners is not in " + a.arm().name() + ". Reload the page.");
            }
            LearnerTermReport rep = have.computeIfAbsent(r.studentId(), id -> LearnerTermReport.builder()
                    .tenantId(v.tenantId()).schoolId(v.schoolId()).termId(a.term().id()).classArmId(armId).studentId(id)
                    .traits(new LinkedHashMap<>()).build());
            if (r.classTeacherRemark() != null) rep.setClassTeacherRemark(clean(r.classTeacherRemark(), "The class teacher's remark"));
            if (r.headRemark() != null) {
                if (!v.supervisor()) throw new BusinessException("Only the Head Teacher, Principal or School Admin writes the head's remark.");
                rep.setHeadRemark(clean(r.headRemark(), "The head's remark"));
            }
            if (r.traits() != null) {
                Map<String, Integer> t = new LinkedHashMap<>(rep.getTraits());
                for (Map.Entry<String, Integer> e : r.traits().entrySet()) {
                    if (!traitCodes.contains(e.getKey())) throw new BusinessException("Unknown rating: " + e.getKey() + ". Reload the page.");
                    if (e.getValue() == null) t.remove(e.getKey());
                    else if (e.getValue() < 1 || e.getValue() > 5) throw new BusinessException("Ratings go from 1 (poor) to 5 (excellent).");
                    else t.put(e.getKey(), e.getValue());
                }
                rep.setTraits(t);
            }
            rep.setUpdatedBy(v.name());
            reports.save(rep);
        }
        return build(v, a.term(), a.arm(), arm);
    }

    @Transactional
    public ClassResult publish(Viewer v, UUID termId, UUID armId) {
        requireSupervisor(v);
        ArmRef a = armRef(termId, armId);
        ClassArm arm = arm(armId);
        ClassResult now = build(v, a.term(), a.arm(), arm);
        if (now.published()) throw new BusinessException(a.arm().name() + "'s results are already published.");
        if (!now.readiness().problems().isEmpty()) {
            throw new BusinessException("Not ready to publish: " + String.join(" ", now.readiness().problems()));
        }
        ClassTermResult row = published.findByTermIdAndClassArmId(a.term().id(), armId).orElseGet(() -> ClassTermResult.builder()
                .tenantId(v.tenantId()).schoolId(v.schoolId()).termId(a.term().id()).classArmId(armId).build());
        row.setPublished(true);
        row.setPublishedAt(LocalDateTime.now());
        row.setPublishedBy(v.name());
        published.save(row);
        events.audit(v.tenantId(), v.schoolId(), armId, a.arm().name() + " · " + a.term().name(), "Term results",
                "Results published", a.arm().name() + " " + a.term().name() + " (" + a.term().session() + ") results published.",
                v.userId(), v.name(), v.role(), AuditLogCategory.AUDIT_TRAIL);
        return build(v, a.term(), a.arm(), arm);
    }

    @Transactional
    public ClassResult unpublish(Viewer v, UUID termId, UUID armId, String reason) {
        requireSupervisor(v);
        ArmRef a = armRef(termId, armId);
        ClassArm arm = arm(armId);
        ClassTermResult row = published.findByTermIdAndClassArmId(a.term().id(), armId)
                .filter(ClassTermResult::getPublished)
                .orElseThrow(() -> new BusinessException(a.arm().name() + "'s results are not published."));
        String why = reason == null ? "" : reason.trim();
        if (why.length() < 5) throw new BusinessException("Say why the results are being unpublished; it is kept in the audit log.");
        if (why.length() > 500) throw new BusinessException("The reason is too long (500 characters at most).");
        row.setPublished(false);
        row.setUnpublishedAt(LocalDateTime.now());
        row.setUnpublishedBy(v.name());
        row.setUnpublishReason(why);
        published.save(row);
        events.audit(v.tenantId(), v.schoolId(), armId, a.arm().name() + " · " + a.term().name(), "Term results",
                "Results unpublished", a.arm().name() + " " + a.term().name() + " results unpublished. Reason: " + why,
                v.userId(), v.name(), v.role(), AuditLogCategory.AUDIT_TRAIL);
        return build(v, a.term(), a.arm(), arm);
    }

    // ------------------------------------------------------------------ building a class's result

    private ClassResult build(Viewer v, TermRef term, ArmPlan plan, ClassArm arm) {
        return build(v, term, plan, arm, plan.slots().isEmpty() ? null : scoreService.rulesOf(new SlotRef(term, plan, plan.slots().get(0))));
    }

    /** With the rules given, for a supervisor viewer, nothing is read from the token: PublishedResults uses it for any school. */
    public ClassResult build(Viewer v, TermRef term, ArmPlan plan, ClassArm arm, RuleSet rules) {
        List<Student> learners = learners(v, term, arm.getId());
        List<UUID> ids = learners.stream().map(Student::getId).toList();

        Map<UUID, ScoreSheet> sheetBySubject = sheets.findBySchoolIdAndTermId(v.schoolId(), term.id()).stream()
                .filter(s -> s.getClassArmId().equals(arm.getId()))
                .collect(Collectors.toMap(ScoreSheet::getSubjectId, Function.identity()));
        Map<UUID, Map<UUID, LearnerScore>> rowsBySheet = scores.findBySheetIdIn(sheetBySubject.values().stream().map(ScoreSheet::getId).toList())
                .stream().collect(Collectors.groupingBy(LearnerScore::getSheetId, Collectors.toMap(LearnerScore::getStudentId, Function.identity())));

        boolean ratings = rules != null && rules.isRatings();

        // Each learner's subjects
        Map<UUID, Map<UUID, SubjectResult>> bySubjectByLearner = new HashMap<>();
        List<SubjectColumn> columns = new ArrayList<>();
        int submitted = 0;
        List<String> problems = new ArrayList<>();
        for (Slot slot : plan.slots()) {
            ScoreSheet sheet = sheetBySubject.get(slot.subjectId());
            Map<UUID, LearnerScore> rows = sheet == null ? Map.of() : rowsBySheet.getOrDefault(sheet.getId(), Map.of());
            String status = sheet == null ? "NOT_STARTED" : sheet.getStatus();
            if (SheetStatus.SUBMITTED.name().equals(status)) submitted++;
            else if (!ids.isEmpty()) problems.add(slot.name() + " is not submitted yet (" + statusWords(status) + ").");
            List<BigDecimal> totals = new ArrayList<>();
            int passedCount = 0;
            for (UUID id : ids) {
                LearnerScore s = rows.get(id);
                SubjectResult res = subjectResult(slot.subjectId(), s, rules);
                bySubjectByLearner.computeIfAbsent(id, k -> new LinkedHashMap<>()).put(slot.subjectId(), res);
                if (res.complete() && !res.exempt() && res.total() != null) {
                    totals.add(res.total());
                    if (Boolean.TRUE.equals(res.passed())) passedCount++;
                }
            }
            columns.add(new SubjectColumn(slot.subjectId(), slot.name(), slot.code(), slot.staffName(), slot.compulsory(), status,
                    average(totals), totals.stream().max(Comparator.naturalOrder()).orElse(null),
                    totals.stream().min(Comparator.naturalOrder()).orElse(null), totals.size(), passedCount));
        }

        // Attendance this term, up to today
        LocalDate to = SchoolDays.today().isBefore(term.end()) ? SchoolDays.today() : term.end();
        Map<UUID, long[]> counts = new HashMap<>();
        if (!ids.isEmpty() && !to.isBefore(term.start())) {
            for (Object[] r : marks.countByStudent(v.schoolId(), ids, term.start(), to)) {
                counts.computeIfAbsent((UUID) r[0], k -> new long[4])[((AttendanceStatus) r[1]).ordinal()] += (Long) r[2];
            }
        }
        Map<UUID, LearnerTermReport> reps = reports.findByTermIdAndClassArmId(term.id(), arm.getId()).stream()
                .collect(Collectors.toMap(LearnerTermReport::getStudentId, Function.identity()));

        List<LearnerResult> out = new ArrayList<>();
        List<BigDecimal> averages = new ArrayList<>();
        int ctRemarks = 0;
        int headRemarks = 0;
        for (Student s : learners) {
            Map<UUID, SubjectResult> subs = bySubjectByLearner.getOrDefault(s.getId(), new LinkedHashMap<>());
            List<BigDecimal> totals = subs.values().stream().filter(r -> r.complete() && !r.exempt() && r.total() != null)
                    .map(SubjectResult::total).toList();
            int passed = (int) subs.values().stream().filter(r -> Boolean.TRUE.equals(r.passed())).count();
            BigDecimal total = ratings || totals.isEmpty() ? null : totals.stream().reduce(BigDecimal.ZERO, BigDecimal::add);
            BigDecimal avg = ratings ? null : average(totals);
            if (avg != null) averages.add(avg);
            long[] n = counts.getOrDefault(s.getId(), new long[4]);
            long markedDays = n[0] + n[1] + n[2] + n[3];
            Attendance att = new Attendance(n[0], n[1], n[2], n[3], markedDays,
                    markedDays == 0 ? null : (int) Math.round((n[0] + n[1]) * 100.0 / markedDays));
            LearnerTermReport rep = reps.get(s.getId());
            String ct = rep == null ? null : rep.getClassTeacherRemark();
            String head = rep == null ? null : rep.getHeadRemark();
            if (ct != null) ctRemarks++;
            if (head != null) headRemarks++;
            int taken = (int) subs.values().stream().filter(r -> !r.exempt()).count();
            out.add(new LearnerResult(s.getId(), name(s), s.getAdmissionNumber(), s.getGender(), subs, total, avg, taken, passed,
                    att, ct, head, rep == null ? Map.of() : rep.getTraits()));
        }

        if (ids.isEmpty()) problems.add("There are no learners in this class.");
        if (plan.slots().isEmpty()) problems.add("This class takes no subjects (see Subjects per Class).");
        if (!ids.isEmpty() && ctRemarks < ids.size()) {
            int missing = ids.size() - ctRemarks;
            problems.add(missing + " learner" + (missing == 1 ? " has" : "s have") + " no class teacher's remark.");
        }
        if (!ids.isEmpty() && headRemarks < ids.size()) {
            int missing = ids.size() - headRemarks;
            problems.add(missing + " learner" + (missing == 1 ? " has" : "s have") + " no head's remark.");
        }

        Optional<ClassTermResult> pub = published.findByTermIdAndClassArmId(term.id(), arm.getId());
        boolean isPub = pub.map(ClassTermResult::getPublished).orElse(false);
        boolean classTeacher = !v.supervisor() && teaching.staffOf(v.userId()).map(p -> p.getId().equals(arm.getLeadCaregiverId())).orElse(false);
        boolean open = !isPub && !"UPCOMING".equals(term.status());
        return new ClassResult(term, arm.getId(), plan.name(), plan.levelLabel(), plan.section(), plan.sectionLabel(), plan.classTeacher(),
                rules == null ? "SCORES" : rules.mode(), rules == null ? 0 : rules.passMark(),
                rules == null ? List.of() : rules.components(), rules == null ? List.of() : rules.bands(),
                rules == null ? List.of() : rules.levels(), columns, out, ratings ? null : average(averages),
                isPub, pub.map(ClassTermResult::getPublishedAt).orElse(null), pub.map(ClassTermResult::getPublishedBy).orElse(null),
                pub.map(ClassTermResult::getUnpublishedAt).orElse(null), pub.map(ClassTermResult::getUnpublishedBy).orElse(null),
                pub.map(ClassTermResult::getUnpublishReason).orElse(null),
                new Readiness(plan.slots().size(), submitted, ids.size(), ctRemarks, headRemarks, problems),
                open && (v.supervisor() || classTeacher), open && v.supervisor(), open && v.supervisor() && problems.isEmpty(),
                isPub && v.supervisor(), classTeacher, v.supervisor(), ReportTraits.ALL, ReportTraits.SCALE);
    }

    private static SubjectResult subjectResult(UUID subjectId, LearnerScore s, RuleSet rules) {
        if (s == null || rules == null) return new SubjectResult(subjectId, Map.of(), List.of(), false, null, null, null, null, null, null, false);
        Result r = rules.result(s);
        String rating = rules.isRatings() ? r.grade() : null;
        return new SubjectResult(subjectId, s.getScores(), s.getAbsent(), Boolean.TRUE.equals(s.getExempt()), r.total(),
                rules.isRatings() ? null : r.grade(), r.remark(), r.passed(), rating, s.getComment(), r.complete());
    }

    // ------------------------------------------------------------------ helpers

    private List<Student> learners(Viewer v, TermRef term, UUID armId) {
        return placements.learnersOn(v.schoolId(), armId,
                com.school.attendance.student.service.LearnerPlacements.listDate(term.start(), term.end()));
    }

    private ArmRef armRef(UUID termId, UUID armId) {
        return teaching.arms(termId).stream().filter(a -> a.arm().armId().equals(armId)).findFirst()
                .orElseThrow(() -> new ResourceNotFoundException("Class not found"));
    }

    private ClassArm arm(UUID armId) {
        return armRepository.findByIdAndDeletedAtIsNull(armId).orElseThrow(() -> new ResourceNotFoundException("Class not found"));
    }

    private void requireAccess(Viewer v, ClassArm arm) {
        if (v.supervisor()) return;
        Staff me = teaching.staffOf(v.userId())
                .orElseThrow(() -> new BusinessException("Your login is not linked to a staff record at this school."));
        if (!me.getId().equals(arm.getLeadCaregiverId())) {
            throw new BusinessException("Only the class teacher of " + arm.getFullName() + " and the school's leaders can see its results.");
        }
    }

    private static void requireSupervisor(Viewer v) {
        if (!v.supervisor()) throw new BusinessException("Only the Head Teacher, Principal or School Admin can do that.");
    }

    private boolean isPublished(UUID termId, UUID armId) {
        return published.findByTermIdAndClassArmId(termId, armId).map(ClassTermResult::getPublished).orElse(false);
    }

    private static String clean(String text, String what) {
        String t = text.trim();
        if (t.isEmpty()) return null;
        if (t.length() > REMARK_MAX) throw new BusinessException(what + " is too long (" + REMARK_MAX + " characters at most).");
        return t;
    }

    static BigDecimal average(List<BigDecimal> values) {
        if (values.isEmpty()) return null;
        return values.stream().reduce(BigDecimal.ZERO, BigDecimal::add).divide(BigDecimal.valueOf(values.size()), 1, RoundingMode.HALF_UP);
    }

    private static String statusWords(String status) {
        return switch (status) {
            case "NOT_STARTED" -> "no scores yet";
            case "RETURNED" -> "sent back to the teacher";
            default -> "in progress";
        };
    }

    private static String name(Student s) {
        return ((s.getLastName() == null ? "" : s.getLastName()) + " " + (s.getFirstName() == null ? "" : s.getFirstName())).trim();
    }
}
