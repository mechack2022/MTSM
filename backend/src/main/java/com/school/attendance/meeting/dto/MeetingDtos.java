package com.school.attendance.meeting.dto;

import com.school.attendance.meeting.service.MeetingRules.Action;
import com.school.attendance.meeting.service.MeetingRules.Mode;
import com.school.attendance.meeting.service.MeetingRules.Status;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;

public final class MeetingDtos {

    private MeetingDtos() {}

    /** Someone the parent can meet. staffId null: the school's leaders. */
    public record Person(UUID staffId, String name, String role) {}

    /** A school day and the times still free on it. */
    public record FreeDay(LocalDate date, List<LocalTime> times) {}

    /** staffId null: the school's leaders. */
    public record NewMeeting(@NotNull(message = "Choose a child") UUID childId, UUID staffId,
                             @NotNull(message = "Choose a day") LocalDate date, @NotNull(message = "Choose a time") LocalTime time,
                             @NotNull(message = "Choose how to meet") Mode mode,
                             @NotBlank(message = "Say what you would like to talk about") @Size(max = 500, message = "Keep it under 500 letters") String topic) {}

    public record NewTime(@NotNull(message = "Choose a day") LocalDate date, @NotNull(message = "Choose a time") LocalTime time) {}

    /** What the parent sees. */
    public record MyMeeting(Long id, UUID childId, UUID staffId, String with, String role, LocalDate date, LocalTime time, int minutes, Mode mode, String topic,
                            Status status, boolean open, boolean endedBySchool, String place, String schoolMessage, String notes, String schoolName) {}

    /** date and time for SUGGEST, place for CONFIRM and SUGGEST, message for the rest (the notes, for NOTES). */
    public record Answer(@NotNull(message = "Choose what to do") Action action, LocalDate date, LocalTime time,
                         @Size(max = 300, message = "Keep it under 300 letters") String place,
                         @Size(max = 2000, message = "Keep it under 2,000 letters") String message) {}

    /** mine: the reader is the one they meet (every leader, for the school's leaders). parentPhone: only while the parent is linked to the child. */
    public record SchoolMeeting(Long id, String with, boolean mine, LocalDate date, LocalTime time, int minutes, Mode mode, String topic,
                                Status status, boolean open, String place, String schoolMessage, String notes, String answeredBy, Instant createdAt,
                                UUID learnerId, String learner, String section, String classArm, String parent, String parentPhone,
                                boolean stillLinked, List<Action> actions) {}
}
