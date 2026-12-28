package com.school.attendance.attendance.dto;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.school.attendance.attendance.dto.AttendanceDtos.Counts;
import com.school.attendance.attendance.dto.AttendanceDtos.DayInfo;
import com.school.attendance.attendance.dto.AttendanceDtos.TrendPoint;
import com.school.attendance.attendance.entity.AttendanceStatus;
import com.school.attendance.attendance.entity.StaffCorrectionRequest;
import com.school.attendance.attendance.entity.StaffEntrySource;
import com.school.attendance.user.entity.SchoolSection;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;

/** Staff attendance: the daily staff register (supervisors) and each staff member's own sign-in. */
public final class StaffAttendanceDtos {

    private StaffAttendanceDtos() {}

    /** The rule for late: due at {@code startTime}, late after {@code lateAfter}. */
    /**
     * The rule for late: due at {@code startTime}, late after {@code lateAfter}. {@code editDays}: how far
     * back Head Teachers and Principals may mark staff, and staff may ask for a correction.
     */
    public record Rules(@JsonFormat(pattern = "HH:mm") LocalTime startTime, int graceMinutes,
                        @JsonFormat(pattern = "HH:mm") LocalTime lateAfter, boolean selfSignIn, int editDays,
                        @JsonFormat(pattern = "HH:mm") LocalTime closeTime, boolean autoClose) {}

    // ---- The staff register (School Admin, Head Teacher, Principal) ----------------------

    public record StaffRow(UUID staffId, String name, String staffNumber, String role, SchoolSection section,
                           AttendanceStatus status,
                           @JsonFormat(pattern = "HH:mm") LocalTime signInAt,
                           @JsonFormat(pattern = "HH:mm") LocalTime signOutAt,
                           String reason, boolean selfSignedIn, String markedBy, String updatedBy, Integer termRate,
                           StaffEntrySource entry, String entryNote, boolean enteredLater,
                           LocalDateTime markedAt, LocalDateTime updatedAt,
                           boolean onLeave, boolean closedBySystem, boolean noSignOut, int notMarkedDays) {}

    /** The day was closed: those not marked became absent (on leave: excused). closedBy null = by itself. */
    public record Closure(LocalDateTime closedAt, String closedBy, boolean automatic, int absent, int excused) {}

    public record StaffFlag(UUID staffId, String name, String role, long absent, long late, Integer rate) {}

    public record StaffDay(DayInfo day, boolean canEdit, String readOnlyReason, Rules rules,
                           int staff, int notMarked, Counts counts, List<StaffRow> rows,
                           List<TrendPoint> trend, String term, Counts termToDate, List<StaffFlag> mostAbsent,
                           long pendingRequests,
                           Closure closure, boolean canClose, int noSignOut, int onLeave) {}

    /** What closing the day did. */
    public record CloseResult(int absent, int excused, StaffDay day) {}

    public record StaffEntry(@NotNull(message = "Pick a staff member") UUID staffId,
                             @NotNull(message = "Pick a mark") AttendanceStatus status,
                             @JsonFormat(pattern = "HH:mm") LocalTime signInAt,
                             @JsonFormat(pattern = "HH:mm") LocalTime signOutAt,
                             @Size(max = 300) String reason,
                             @Size(max = 300) String note) {}

    public record SaveStaffRegister(@NotNull @Size(min = 1, message = "Mark at least one staff member") List<@Valid StaffEntry> entries) {}

    // ---- My attendance (every staff member) -----------------------------------------------

    public record DayMark(LocalDate date, AttendanceStatus status,
                          @JsonFormat(pattern = "HH:mm") LocalTime signInAt,
                          @JsonFormat(pattern = "HH:mm") LocalTime signOutAt, String reason,
                          StaffEntrySource entry, boolean enteredLater, boolean closedBySystem) {}

    // ---- Correction requests ---------------------------------------------------------------

    public record CorrectionRequest(UUID id, UUID staffId, String staffName, String role, LocalDate date,
                                    @JsonFormat(pattern = "HH:mm") LocalTime signInAt,
                                    @JsonFormat(pattern = "HH:mm") LocalTime signOutAt,
                                    String reason, StaffCorrectionRequest.Status status, LocalDateTime requestedAt,
                                    String decidedBy, LocalDateTime decidedAt, String decisionNote,
                                    /** What is on record for the day now; null when nothing is. */
                                    DayMark current) {}

    public record NewCorrectionRequest(@NotNull(message = "Pick the day") LocalDate date,
                                       @NotNull(message = "Give the time you arrived") @JsonFormat(pattern = "HH:mm") LocalTime signInAt,
                                       @JsonFormat(pattern = "HH:mm") LocalTime signOutAt,
                                       @NotBlank(message = "Say what happened") @Size(max = 300) String reason) {}

    public record Decision(@Size(max = 300) String note) {}

    /** {@code staffId} is null when the login has no staff record at this school. */
    public record Me(UUID staffId, String name, String role, DayInfo day, Rules rules, DayMark today, String markedBy,
                     boolean canSignIn, boolean canSignOut, String cannotReason,
                     String term, Counts termToDate, List<DayMark> marks, List<CorrectionRequest> requests) {}

    /** notMarkedDays: school days this term (since they started) with no mark at all. */
    public record StaffRecord(UUID staffId, String name, String role, String term, Counts termToDate, List<DayMark> marks,
                              int notMarkedDays) {}

    // ---- Settings ---------------------------------------------------------------------------

    public record StaffSettings(@JsonFormat(pattern = "HH:mm") LocalTime startTime, int graceMinutes, boolean selfSignIn,
                                int editDays, String updatedBy, LocalDateTime updatedAt,
                                @JsonFormat(pattern = "HH:mm") LocalTime closeTime, boolean autoClose) {}

    /** closeTime / autoClose null: keep what is set. */
    public record SaveStaffSettings(@NotNull(message = "Give the start time") @JsonFormat(pattern = "HH:mm") LocalTime startTime,
                                    @Min(0) @Max(120) int graceMinutes, boolean selfSignIn,
                                    @Min(0) @Max(60) int editDays,
                                    @JsonFormat(pattern = "HH:mm") LocalTime closeTime, Boolean autoClose) {
        public SaveStaffSettings(LocalTime startTime, int graceMinutes, boolean selfSignIn, int editDays) {
            this(startTime, graceMinutes, selfSignIn, editDays, null, null);
        }
    }
}
