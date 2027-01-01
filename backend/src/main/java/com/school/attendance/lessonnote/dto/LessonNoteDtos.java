package com.school.attendance.lessonnote.dto;

import com.school.attendance.lessonnote.entity.LessonNoteSettings.Section;
import com.school.attendance.teaching.dto.TeachingDtos.TermRef;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public final class LessonNoteDtos {

    private LessonNoteDtos() {}

    // ------------------------------------------------------------------ settings

    public record Settings(List<Section> sections, String dueRule, String dueRuleLabel, List<Section> defaults,
                           LocalDateTime updatedAt, String updatedBy, boolean canEdit) {}

    public record SettingsRequest(List<Section> sections, String dueRule) {}

    // ------------------------------------------------------------------ weeks

    /** schoolDays 0 = no school that week (e.g. mid-term break): no note expected. due null = no due date. */
    public record Week(int number, LocalDate start, LocalDate end, int schoolDays, String closedReason, LocalDate due,
                       boolean current, boolean past) {}

    // ------------------------------------------------------------------ scheme of work

    /** A class level + subject taught this term. confirmed/drafts/weeks: how much of its scheme is written. */
    public record SchemeSubject(String className, String levelLabel, String section, UUID subjectId, String subjectName,
                                String subjectCode, int weeks, int confirmed, int drafts, boolean canEdit, boolean mine, String icon) {}

    /** notice: why a teacher has no subjects this term; suggest: a term to look at instead. */
    public record SchemeOverview(TermRef term, List<TermRef> terms, List<SchemeSubject> subjects, boolean supervisor,
                                 String notice, TermRef suggest) {}

    /** Another term with a scheme for the same subject and class level. */
    public record SchemeSource(TermRef term, int weeks) {}

    public record SchemeRow(int week, LocalDate weekStart, int schoolDays, String closedReason, String topic, String details,
                            String status, String updatedBy, LocalDateTime updatedAt) {}

    public record Scheme(TermRef term, String className, String levelLabel, UUID subjectId, String subjectName,
                         List<SchemeRow> weeks, boolean canEdit, boolean canConfirm, boolean supervisor, boolean mine,
                         List<SchemeSource> otherTerms, String readOnlyReason, String icon) {}

    /** topic blank = clear the week. */
    public record SchemeRowRequest(int week, String topic, String details) {}

    public record SchemeRequest(List<SchemeRowRequest> weeks) {}

    public record ConfirmRequest(List<Integer> weeks) {}

    // ------------------------------------------------------------------ notes

    /** One week of one subject a teacher teaches. status null = not started. */
    /** comment: the reviewer's comment when the note was returned. */
    public record NoteCell(int week, UUID noteId, String status, String statusLabel, boolean late, String topic, String comment) {}

    /** assigned false = notes kept from a subject the teacher no longer teaches that term (read-only). */
    public record NoteLine(String className, String levelLabel, UUID subjectId, String subjectName, List<String> arms,
                           List<NoteCell> cells, boolean assigned, String icon, String subjectCode) {}

    public record MyNotes(TermRef term, List<TermRef> terms, List<Week> weeks, List<NoteLine> lines, String dueRuleLabel,
                          String notice, TermRef suggest) {}

    public record Note(UUID id, TermRef term, int week, LocalDate weekStart, LocalDate weekEnd, LocalDate due, String className,
                       String levelLabel, UUID subjectId, String subjectName, List<String> arms, UUID staffId, String teacherName,
                       String topic, String subTopic, String schemeTopic, String schemeDetails, List<Section> sections,
                       Map<String, String> content, String status, String statusLabel, boolean late,
                       LocalDateTime submittedAt, LocalDateTime reviewedAt, String reviewedBy, String reviewComment,
                       LocalDateTime updatedAt, boolean canEdit, boolean canSubmit, boolean canWithdraw, boolean canReview,
                       String readOnlyReason, String subjectIcon, int weeksInTerm, String previousTopic, String nextTopic) {}

    public record NoteRequest(String topic, String subTopic, Map<String, String> content) {}

    public record ReviewRequest(String comment) {}

    /** A teacher's earlier note to start from. */
    public record EarlierNote(UUID id, String termName, String session, int week, String levelLabel, String topic, String status) {}

    // ------------------------------------------------------------------ review (leaders)

    /** status MISSING = not submitted (none, or still a draft). */
    public record ReviewRow(UUID noteId, UUID staffId, String teacherName, String className, String levelLabel, UUID subjectId,
                            String subjectName, String topic, String status, String statusLabel, boolean late,
                            LocalDateTime submittedAt) {}

    public record ReviewTotals(int expected, int waiting, int approved, int returned, int missing, int late) {}

    /** expected 0 = no school that week. in = submitted, approved or returned. */
    public record WeekCount(int week, int expected, int in, int approved, boolean noSchool) {}

    public record TeacherCount(UUID staffId, String name, int expected, int in, int approved, int returned, int late) {}

    /** One teacher's term so far: the notes expected up to this week, and how many of them came in. */
    public record TeacherTerm(String term, String session, int expected, int in) {}

    public record ReviewWeek(TermRef term, List<TermRef> terms, List<Week> weeks, Week week, List<ReviewRow> rows,
                             ReviewTotals totals, List<WeekCount> byWeek, List<TeacherCount> teachers) {}
}
