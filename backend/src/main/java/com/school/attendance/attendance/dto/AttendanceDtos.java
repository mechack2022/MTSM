package com.school.attendance.attendance.dto;

import com.school.attendance.attendance.entity.AttendanceStatus;
import com.school.attendance.user.entity.SchoolSection;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/** Requests and responses of student attendance. */
public final class AttendanceDtos {
    private AttendanceDtos() {}

    // ---- Shared ---------------------------------------------------------------------

    /** {@code closedReason}: why the school is closed, when it is. */
    public record DayInfo(LocalDate date, boolean schoolDay, String closedReason, String term, String session,
                          boolean today, boolean future, LocalDate previousSchoolDay, LocalDate nextSchoolDay) {}

    /** Counts of marks. {@code rate}: attended (present + late) out of marked, 0–100, null when nothing is marked. */
    public record Counts(long present, long late, long absent, long excused, long marked, Integer rate) {
        public static Counts of(long present, long late, long absent, long excused) {
            long marked = present + late + absent + excused;
            Integer rate = marked == 0 ? null : (int) Math.round((present + late) * 100.0 / marked);
            return new Counts(present, late, absent, excused, marked, rate);
        }

        public static final Counts NONE = of(0, 0, 0, 0);
    }

    // ---- Hub --------------------------------------------------------------------------

    public record ArmCard(UUID armId, String name, SchoolSection section, String classTeacher, int students,
                          boolean taken, String takenBy, LocalDateTime takenAt, Counts day, Integer termRate) {}

    public record TrendPoint(LocalDate date, Integer rate, long marked) {}

    public record StudentFlag(UUID studentId, String name, String admissionNumber, String arm, long absent, Integer rate) {}

    public record Overview(DayInfo day, boolean seesAllArms, int students, int armsTaken, Counts today,
                           List<ArmCard> arms, List<TrendPoint> trend, String term, Counts termToDate,
                           List<StudentFlag> mostAbsent) {}

    // ---- Register ---------------------------------------------------------------------

    /** approvedAway: the school approved the parent's request for this day off; null otherwise. */
    public record RegisterRow(UUID studentId, String firstName, String lastName, String admissionNumber, String gender,
                              AttendanceStatus status, String reason, Integer termRate, boolean guardianNotified, ApprovedAway approvedAway) {}

    /** Only that it is approved: why the child is away can be about health, and stays with the school's leaders. */
    public record ApprovedAway(Long requestNumber, LocalDate from, LocalDate to) {}

    public record Register(DayInfo day, UUID armId, String arm, SchoolSection section, String classTeacher,
                           boolean canEdit, String readOnlyReason, boolean taken,
                           String takenBy, LocalDateTime takenAt, String updatedBy, LocalDateTime updatedAt,
                           boolean notifiesGuardians, List<RegisterRow> rows) {}

    public record Entry(@NotNull(message = "Pick a learner") UUID studentId,
                        @NotNull(message = "Pick present, late, absent or excused") AttendanceStatus status,
                        @Size(max = 300, message = "Keep the reason under 300 characters") String reason) {}

    public record SaveRegister(@NotNull @Size(min = 1, message = "Mark at least one learner") List<@Valid Entry> entries) {}

    // ---- One student ------------------------------------------------------------------

    /** One day of the date picker: closed days carry the reason; {@code taken} when a register you can see was taken. */
    public record CalendarDay(LocalDate date, boolean schoolDay, String closedReason, boolean taken) {}

    public record DayMark(LocalDate date, AttendanceStatus status, String reason) {}

    /** {@code notRecordedDays}: school days this term, while in a class here, with no mark (the register wasn't taken). */
    public record StudentRecord(UUID studentId, String name, String admissionNumber, String arm, String term,
                                Counts termToDate, List<DayMark> marks, int notRecordedDays) {}

    /** A school day a class had learners but nobody took its register. {@code canFill}: the viewer can still take it. */
    public record MissedRegister(UUID armId, String arm, SchoolSection section, String classTeacher, LocalDate date,
                                 int learners, boolean canFill) {}

    /** Missed registers this term up to yesterday, newest first (at most {@code shown} listed). */
    public record MissedRegisters(String term, LocalDate from, LocalDate to, int total, int classes, List<MissedRegister> missed) {}

    // ---- Settings ---------------------------------------------------------------------

    public record Settings(boolean notifyGuardianOnAbsence, int teacherEditDays, String updatedBy, LocalDateTime updatedAt) {}

    public record SaveSettings(boolean notifyGuardianOnAbsence,
                               @Min(value = 0, message = "Use 0 or more days") @Max(value = 60, message = "Use at most 60 days") int teacherEditDays) {}
}
