package com.school.attendance.result.dto;

import com.school.attendance.assessment.entity.AssessmentScheme.Band;
import com.school.attendance.assessment.entity.AssessmentScheme.Component;
import com.school.attendance.assessment.entity.AssessmentScheme.RatingLevel;
import com.school.attendance.result.service.ReportTraits.Level;
import com.school.attendance.result.service.ReportTraits.Trait;
import com.school.attendance.teaching.dto.TeachingDtos.TermRef;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public final class ResultDtos {

    private ResultDtos() {}

    /** One subject of a class: who teaches it, where its sheet is, and how the class did (no ranking). */
    public record SubjectColumn(UUID subjectId, String name, String code, String teacherName, boolean compulsory,
                                String sheetStatus, BigDecimal average, BigDecimal highest, BigDecimal lowest,
                                int scored, int passed) {}

    public record SubjectResult(UUID subjectId, Map<String, BigDecimal> scores, List<String> absent, boolean exempt,
                                BigDecimal total, String grade, String remark, Boolean passed, String rating,
                                String comment, boolean complete) {}

    /** rate: (present + late) ÷ days marked, as a whole percentage; null when no day was marked. */
    public record Attendance(long present, long late, long absent, long excused, long marked, Integer rate) {}

    /** total and average over the subjects with a full score (not the ones the learner doesn't take). */
    public record LearnerResult(UUID studentId, String name, String admissionNumber, String gender,
                                Map<UUID, SubjectResult> subjects, BigDecimal total, BigDecimal average, int taken,
                                int passed, Attendance attendance, String classTeacherRemark, String headRemark,
                                Map<String, Integer> traits) {}

    /** problems: what stops the class being published, in words. */
    public record Readiness(int subjects, int submitted, int learners, int classTeacherRemarks, int headRemarks,
                            List<String> problems) {}

    public record ClassResult(TermRef term, UUID armId, String armName, String levelLabel, String section,
                              String sectionLabel, String classTeacher, String mode, int passMark,
                              List<Component> components, List<Band> bands, List<RatingLevel> ratingLevels,
                              List<SubjectColumn> subjects, List<LearnerResult> learners, BigDecimal classAverage,
                              boolean published, LocalDateTime publishedAt, String publishedBy,
                              LocalDateTime unpublishedAt, String unpublishedBy, String unpublishReason,
                              Readiness readiness, boolean canClassRemark, boolean canHeadRemark, boolean canPublish,
                              boolean canUnpublish, boolean classTeacherView, boolean supervisor,
                              List<Trait> traits, List<Level> scale) {}

    /** A field left null is not changed; "" clears it. traits: code → 1–5, or null to clear one. */
    public record RemarkRow(UUID studentId, String classTeacherRemark, String headRemark, Map<String, Integer> traits) {}

    public record RemarksRequest(List<RemarkRow> rows) {}

    public record ReasonRequest(String reason) {}

    public record ClassSummary(UUID armId, String armName, String levelLabel, String section, String classTeacher,
                               int learners, int subjects, int submitted, int classTeacherRemarks, int headRemarks,
                               boolean published, LocalDateTime publishedAt, boolean ready, BigDecimal classAverage) {}

    public record ResultsOverview(TermRef term, List<TermRef> terms, List<ClassSummary> classes, boolean supervisor) {}
}
