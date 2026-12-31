package com.school.attendance.result.service;

import com.school.attendance.academiccalendar.entity.AcademicSession;
import com.school.attendance.academiccalendar.entity.AcademicTerm;
import com.school.attendance.academiccalendar.repository.AcademicSessionRepository;
import com.school.attendance.academiccalendar.repository.AcademicTermRepository;
import com.school.attendance.attendance.service.SchoolDays;
import com.school.attendance.attendance.service.StudentAttendanceService.Viewer;
import com.school.attendance.classmanagement.entity.ClassArm;
import com.school.attendance.classmanagement.repository.ClassArmRepository;
import com.school.attendance.result.dto.ResultDtos.ClassResult;
import com.school.attendance.result.entity.ClassTermResult;
import com.school.attendance.result.repository.ClassTermResultRepository;
import com.school.attendance.score.entity.ScoreSheet;
import com.school.attendance.score.entity.SheetStatus;
import com.school.attendance.score.repository.ScoreSheetRepository;
import com.school.attendance.score.service.ScoreService;
import com.school.attendance.score.service.ScoreService.RuleSet;
import com.school.attendance.student.entity.LearnerPlacement;
import com.school.attendance.student.entity.Student;
import com.school.attendance.student.repository.LearnerPlacementRepository;
import com.school.attendance.subject.entity.ClassStream;
import com.school.attendance.subject.entity.ClassSubject;
import com.school.attendance.subject.entity.Subject;
import com.school.attendance.subject.repository.ClassSubjectRepository;
import com.school.attendance.subject.repository.SubjectRepository;
import com.school.attendance.teaching.dto.TeachingDtos.ArmPlan;
import com.school.attendance.teaching.dto.TeachingDtos.Slot;
import com.school.attendance.teaching.dto.TeachingDtos.TermRef;
import com.school.attendance.teaching.entity.TeachingAssignment;
import com.school.attendance.teaching.repository.TeachingAssignmentRepository;
import com.school.attendance.user.entity.SchoolSection;
import com.school.attendance.user.entity.Staff;
import com.school.attendance.user.repository.StaffRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * A learner's published term results, in any session, for people outside the school (their parents).
 * The school comes from the learner and never from the signed-in person's token, and the subjects come
 * from the submitted score sheets, so an old term reads as it was. The figures are worked out by
 * ResultService, the same as the school's own page. Callers check who may see the learner.
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class PublishedResults {

    private final ResultService results;
    private final ScoreService scoreService;
    private final ClassTermResultRepository published;
    private final LearnerPlacementRepository placements;
    private final ClassArmRepository arms;
    private final AcademicTermRepository terms;
    private final AcademicSessionRepository sessions;
    private final ScoreSheetRepository sheets;
    private final ClassSubjectRepository classSubjects;
    private final SubjectRepository subjects;
    private final TeachingAssignmentRepository assignments;
    private final StaffRepository staff;

    /** Whole-class results holding this learner, newest term first. Show only the learner's own line. */
    public List<ClassResult> of(Student s) {
        return find(s, null);
    }

    public Optional<ClassResult> of(Student s, UUID termId) {
        return find(s, termId).stream().findFirst();
    }

    private List<ClassResult> find(Student s, UUID onlyTerm) {
        Set<UUID> armIds = placements.findBySchoolIdAndStudentId(s.getSchoolId(), s.getId()).stream()
                .map(LearnerPlacement::getClassArmId).filter(Objects::nonNull).collect(Collectors.toSet());
        if (armIds.isEmpty()) return List.of();
        List<ClassResult> out = new ArrayList<>();
        for (ClassTermResult p : published.findBySchoolIdAndClassArmIdInAndPublishedTrue(s.getSchoolId(), armIds)) {
            if (onlyTerm != null && !onlyTerm.equals(p.getTermId())) continue;
            AcademicTerm term = terms.findById(p.getTermId()).orElse(null);
            ClassArm arm = arms.findById(p.getClassArmId()).orElse(null);
            if (term == null || arm == null || term.getStartDate() == null || term.getEndDate() == null) continue;
            ClassResult r = build(s, term, arm);
            // They may have been in this class in another term only
            if (r != null && r.learners().stream().anyMatch(l -> l.studentId().equals(s.getId()))) out.add(r);
        }
        out.sort(Comparator.comparing((ClassResult r) -> r.term().start()).reversed());
        return out;
    }

    private ClassResult build(Student s, AcademicTerm term, ClassArm arm) {
        UUID school = s.getSchoolId();
        RuleSet rules = scoreService.fixedRules(school, term.getId(), arm.getSchoolSection().name()).orElse(null);
        if (rules == null) return null;
        String session = sessions.findById(term.getSessionId()).map(AcademicSession::getName).orElse("");
        LocalDate today = SchoolDays.today();
        String status = today.isBefore(term.getStartDate()) ? "UPCOMING" : today.isAfter(term.getEndDate()) ? "COMPLETED" : "ACTIVE";
        TermRef ref = new TermRef(term.getId(), term.getName(), session, term.getStartDate(), term.getEndDate(), status);
        Viewer reader = new Viewer(s.getTenantId(), school, null, null, null, true);
        return results.build(reader, ref, plan(school, term, arm), arm, rules);
    }

    private ArmPlan plan(UUID school, AcademicTerm term, ClassArm arm) {
        Set<UUID> ids = sheets.findBySchoolIdAndTermId(school, term.getId()).stream()
                .filter(x -> x.getClassArmId().equals(arm.getId()) && SheetStatus.SUBMITTED.name().equals(x.getStatus()))
                .map(ScoreSheet::getSubjectId).collect(Collectors.toCollection(HashSet::new));
        // The class's subject list that session leaves out a sheet kept from a subject the class dropped
        String stream = arm.getSchoolSection() == SchoolSection.SENIOR_SECONDARY ? arm.getStream() : ClassStream.ALL.name();
        Map<UUID, Boolean> compulsory = classSubjects.findBySchoolIdAndSessionIdAndClassName(school, term.getSessionId(), arm.getClassName().name())
                .stream().filter(c -> c.getStream().equals(stream))
                .collect(Collectors.toMap(ClassSubject::getSubjectId, ClassSubject::getCompulsory, (a, b) -> a));
        if (ids.stream().anyMatch(compulsory::containsKey)) ids.retainAll(compulsory.keySet());

        Map<UUID, UUID> teacherOf = new HashMap<>();
        for (TeachingAssignment t : assignments.findBySchoolIdAndTermId(school, term.getId())) {
            if (t.getClassArmId().equals(arm.getId())) teacherOf.put(t.getSubjectId(), t.getStaffId());
        }
        Set<UUID> people = new HashSet<>(teacherOf.values());
        people.add(arm.getLeadCaregiverId());
        people.remove(null);
        Map<UUID, Staff> byId = staff.findAllById(people).stream().collect(Collectors.toMap(Staff::getId, Function.identity()));

        List<Slot> slots = new ArrayList<>();
        for (Subject x : subjects.findAllById(ids)) {
            UUID teacher = teacherOf.get(x.getId());
            slots.add(new Slot(x.getId(), x.getCode(), x.getName(), x.getIcon(), compulsory.getOrDefault(x.getId(), true), 0,
                    teacher, name(byId.get(teacher)), null, false, null, null));
        }
        slots.sort(Comparator.comparing((Slot x) -> !x.compulsory()).thenComparing(Slot::name));
        return new ArmPlan(arm.getId(), arm.getFullName(), arm.getClassName().name(), arm.getClassName().getDisplayName(),
                arm.getSchoolSection().name(), arm.getSchoolSection().getDisplayName(), arm.getStream(), null, false,
                name(byId.get(arm.getLeadCaregiverId())), slots, 0);
    }

    private static String name(Staff p) {
        if (p == null) return null;
        String n = (Objects.toString(p.getFirstName(), "") + " " + Objects.toString(p.getLastName(), "")).trim();
        return n.isEmpty() ? null : n;
    }
}
