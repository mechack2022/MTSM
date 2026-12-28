package com.school.attendance.timetable.dto;

import com.school.attendance.teaching.dto.TeachingDtos.TermRef;

import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;

public final class TimetableDtos {
    private TimetableDtos() {}

    // ---- School day (bell schedule)

    /** kind: LESSON or BREAK. */
    public record Period(UUID id, int sequence, String label, LocalTime start, LocalTime end, String kind) {}

    /** A weekday with periods of its own, e.g. a short Friday. */
    public record DayPeriods(int day, List<Period> periods) {}

    /** periods: the usual day. ownDays: school days that differ from it. lessonsPerWeek: lesson periods over all school days. */
    public record SectionDay(String section, String label, List<Period> periods, List<DayPeriods> ownDays, int lessonsPerWeek) {}

    /** days: ISO days (Monday = 1). */
    public record SchoolDay(List<Integer> days, List<SectionDay> sections) {}

    public record PeriodInput(String label, LocalTime start, LocalTime end, String kind) {}

    public record SaveSectionDay(List<PeriodInput> periods) {}

    public record SaveDays(List<Integer> days) {}

    // ---- Timetable

    public record Lesson(UUID id, UUID armId, int day, UUID periodId, UUID subjectId, String subject, String code,
                         UUID staffId, String teacher, boolean locked) {}

    /** needed: the periods a week its subjects need; slots: lesson periods in its week. */
    public record Arm(UUID armId, String name, String section, String sectionLabel, int needed, int slots, int placed) {}

    /** limit: their most periods a week (teaching assignments). */
    public record Teacher(UUID staffId, String name, int lessons, int assigned) {}

    /**
     * kind: UNPLACED (lessons missing), TOO_MANY, NO_TEACHER, CLASH (a teacher in two lessons at once),
     * NOT_TAKEN (a lesson for a subject the class no longer takes), WEEK_FULL (needs more periods than the week has).
     */
    public record Problem(String kind, String message, UUID armId, UUID subjectId, UUID staffId) {}

    public record Overview(TermRef term, List<TermRef> terms, boolean editable, String readOnlyReason,
                           LocalDateTime generatedAt, String generatedBy, LocalDateTime publishedAt, String publishedBy,
                           SchoolDay schoolDay, List<Arm> arms, List<Teacher> teachers, List<Lesson> lessons,
                           List<Problem> problems) {}

    public record GenerateResult(int placed, int unplaced, Overview overview) {}

    public record MoveRequest(int day, UUID periodId) {}

    public record LockRequest(boolean locked) {}

    // ---- A teacher's own week

    public record MyLesson(int day, UUID periodId, String section, LocalTime start, LocalTime end, String periodLabel,
                           UUID armId, String arm, String subject, String code) {}

    /** published false: the school hasn't published this term's timetable yet (lessons empty). */
    public record MyTimetable(boolean linked, boolean published, TermRef term, SchoolDay schoolDay, List<MyLesson> lessons) {}
}
