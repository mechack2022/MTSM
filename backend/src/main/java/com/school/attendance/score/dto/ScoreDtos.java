package com.school.attendance.score.dto;

import com.school.attendance.assessment.entity.AssessmentScheme.Band;
import com.school.attendance.assessment.entity.AssessmentScheme.Component;
import com.school.attendance.assessment.entity.AssessmentScheme.RatingLevel;
import com.school.attendance.teaching.dto.TeachingDtos.TermRef;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public final class ScoreDtos {

    private ScoreDtos() {}

    /** fixed: copied for this term when the first score was saved; else the set-up as it is now. */
    public record Rules(String mode, int passMark, List<Component> components, List<Band> bands,
                        List<RatingLevel> ratingLevels, boolean fixed) {}

    /** inClass false: has scores here but has left the class. total/grade null until something is entered. */
    public record LearnerRow(UUID studentId, String name, String admissionNumber, String gender, boolean inClass,
                             Map<String, BigDecimal> scores, List<String> absent, boolean exempt, String rating,
                             String comment, BigDecimal total, String grade, String remark, Boolean passed, boolean complete) {}

    public record Sheet(TermRef term, UUID armId, String armName, String section, String sectionLabel, UUID subjectId,
                        String subjectName, String subjectCode, String teacherName, String status, String statusLabel,
                        LocalDateTime submittedAt, String submittedBy, LocalDateTime returnedAt, String returnedBy,
                        String returnNote, boolean canEdit, boolean canSubmit, boolean canReturn, String readOnlyReason,
                        boolean supervisor, Rules rules, List<LearnerRow> rows, int learners, int complete,
                        LocalDateTime updatedAt, String updatedBy) {}

    public record RowRequest(UUID studentId, Map<String, BigDecimal> scores, List<String> absent, Boolean exempt,
                             String rating, String comment) {}

    public record SaveRequest(List<RowRequest> rows) {}

    public record ReturnRequest(String note) {}

    /** status: NOT_STARTED, DRAFT, SUBMITTED or RETURNED. */
    public record SheetSummary(UUID armId, String armName, String levelLabel, String section, UUID subjectId,
                               String subjectName, String subjectCode, UUID teacherId, String teacherName, String status,
                               String statusLabel, int learners, int complete, LocalDateTime updatedAt) {}

    public record MySheets(boolean linked, TermRef term, List<SheetSummary> sheets) {}

    public record Totals(int sheets, int notStarted, int inProgress, int submitted, int returned) {}

    public record Progress(TermRef term, List<TermRef> terms, List<SheetSummary> sheets, Totals totals) {}
}
