package com.school.attendance.family.service;

import com.school.attendance.assessment.entity.AssessmentScheme.RatingLevel;
import com.school.attendance.family.dto.FamilyDtos.Attendance;
import com.school.attendance.family.dto.FamilyDtos.ChildResults;
import com.school.attendance.family.dto.FamilyDtos.ScorePart;
import com.school.attendance.family.dto.FamilyDtos.SubjectLine;
import com.school.attendance.family.dto.FamilyDtos.TermResult;
import com.school.attendance.family.dto.FamilyDtos.TraitLine;
import com.school.attendance.result.dto.ResultDtos.ClassResult;
import com.school.attendance.result.dto.ResultDtos.LearnerResult;
import com.school.attendance.result.dto.ResultDtos.SubjectColumn;
import com.school.attendance.result.dto.ResultDtos.SubjectResult;
import com.school.attendance.result.service.PublishedResults;
import com.school.attendance.result.service.ReportCardService;
import com.school.attendance.result.service.ReportCardService.Pdf;
import com.school.attendance.student.entity.Student;
import com.school.attendance.subject.entity.Subject;
import com.school.attendance.subject.repository.SubjectRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Results & Report Cards for parents: only published terms, only the child's own line, and never a
 * position or another learner's name. The class average is the only thing about the class.
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class FamilyResultService {

    private final FamilyService family;
    private final PublishedResults published;
    private final ReportCardService reportCards;
    private final SubjectRepository subjects;

    public ChildResults results(UUID studentId) {
        Student s = family.myChild(studentId);
        return new ChildResults(s.getId(), published.of(s).stream().map(r -> term(s, r)).toList());
    }

    public Pdf reportCard(UUID studentId, UUID termId) {
        return reportCards.publishedPdf(family.myChild(studentId), termId);
    }

    private TermResult term(Student s, ClassResult r) {
        LearnerResult l = r.learners().stream().filter(x -> x.studentId().equals(s.getId())).findFirst().orElseThrow();
        Map<UUID, String> icons = new HashMap<>();
        for (Subject x : subjects.findAllById(r.subjects().stream().map(SubjectColumn::subjectId).toList())) icons.put(x.getId(), x.getIcon());

        List<SubjectLine> lines = new ArrayList<>();
        for (SubjectColumn c : r.subjects()) {
            SubjectResult x = l.subjects().get(c.subjectId());
            if (x == null) continue;
            BigDecimal total = x.complete() ? x.total() : null;
            lines.add(new SubjectLine(c.name(), icons.get(c.subjectId()), x.scores(), x.absent(), x.exempt(), total, x.grade(), x.remark(),
                    x.passed(), c.average(), x.rating() == null ? null : ratingLabel(r, x.rating()), x.comment(), c.teacherName()));
        }
        List<TraitLine> traits = r.traits().stream().filter(t -> l.traits().get(t.code()) != null)
                .map(t -> new TraitLine(t.label(), t.group(), l.traits().get(t.code()))).toList();
        var a = l.attendance();
        boolean secondary = r.section().endsWith("SECONDARY");
        return new TermResult(r.term().id(), r.term().name(), r.term().session(), r.armName(), r.publishedAt(), r.mode(),
                r.components().stream().map(c -> new ScorePart(c.code(), c.name(), c.maxScore())).toList(), lines,
                l.total(), l.average(), r.classAverage(), l.passed(), l.taken(), r.passMark(),
                new Attendance(a.present(), a.late(), a.absent(), a.excused(), a.marked(), a.rate()), traits,
                r.classTeacher(), l.classTeacherRemark(), secondary ? "Principal" : "Head Teacher", l.headRemark(),
                reportCards.nextTermStarts(s.getTenantId(), s.getSchoolId(), r.term().end()),
                r.ratingLevels().stream().map(RatingLevel::label).toList());
    }

    /** ResultService already gives the label; a code is turned into one just in case. */
    private static String ratingLabel(ClassResult r, String rating) {
        return r.ratingLevels().stream().filter(x -> rating.equals(x.code())).map(RatingLevel::label).findFirst().orElse(rating);
    }
}
