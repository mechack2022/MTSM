package com.school.attendance.result.dto;

import com.school.attendance.assessment.entity.AssessmentScheme.Band;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

public final class OutsideDtos {

    private OutsideDtos() {}

    /** grade/remark/passed: this school's grading of the mark. counted = has a mark. */
    public record LineView(UUID subjectId, String subjectName, boolean matched, BigDecimal score, BigDecimal outOf,
                           String gradeText, BigDecimal mark, boolean estimated, String grade, String remark,
                           Boolean passed, boolean counted) {}

    public record OutsideView(UUID id, String source, String sourceLabel, String sessionName, int termNumber,
                              String termLabel, boolean inCalendar, String schoolName, String className,
                              List<LineView> lines, BigDecimal average, int counted, int estimated, String remarks,
                              String attachmentKey, LocalDateTime createdAt, String createdBy,
                              LocalDateTime updatedAt, String updatedBy) {}

    /** What the form needs: this school's subjects and grades for the learner's section. */
    public record SubjectOption(UUID id, String name, String code) {}

    public record LearnerOutside(UUID studentId, String name, String admissionNumber, String section, String sectionLabel,
                                 List<OutsideView> results, List<SubjectOption> subjects, List<Band> bands, int passMark,
                                 boolean canEdit) {}

    /** subjectId null = a subject this school doesn't offer: kept as written, not counted per subject. */
    public record LineRequest(UUID subjectId, String subjectName, BigDecimal score, BigDecimal outOf, String gradeText,
                              String grade) {}

    public record OutsideRequest(String source, String sessionName, Integer termNumber, String schoolName, String className,
                                 List<LineRequest> lines, String remarks, String attachmentKey) {}

    // ------------------------------------------------------------------ import

    public record ImportRequest(String csv, boolean apply, String source) {}

    public record ImportProblem(int row, String message) {}

    /** One learner-term the file holds. replaces = a record for that term exists and is replaced. */
    public record ImportRecord(String admissionNumber, String learnerName, String sessionName, int termNumber,
                               int subjects, int counted, int estimated, int unmatchedSubjects, boolean replaces) {}

    public record ImportResult(boolean applied, int rows, int learners, List<ImportRecord> records,
                               List<ImportProblem> errors, List<ImportProblem> warnings) {}

    public record Settings(int minTermsForSuggestion, int defaultMinTerms, LocalDateTime updatedAt, String updatedBy,
                           boolean canEdit) {}

    public record SettingsRequest(Integer minTermsForSuggestion) {}
}
