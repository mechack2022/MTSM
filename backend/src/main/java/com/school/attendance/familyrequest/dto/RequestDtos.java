package com.school.attendance.familyrequest.dto;

import com.school.attendance.familyrequest.service.RequestRules.Status;
import com.school.attendance.familyrequest.service.RequestRules.Type;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;

public final class RequestDtos {

    private RequestDtos() {}

    public record NewRequest(@NotNull(message = "Choose a child") UUID childId,
                             @NotNull(message = "Choose what you need") Type type,
                             @NotBlank(message = "Tell the school what you need") @Size(max = 3000, message = "Keep it under 3,000 letters") String details,
                             LocalDate from, LocalDate to, LocalTime time, @Size(max = 300) String imageKey) {}

    public record Message(@NotBlank(message = "Write a message") @Size(max = 3000, message = "Keep it under 3,000 letters") String body) {}

    /** The school's answer: a new status, a message, or both. note: only the school sees it, and it changes no status. */
    public record Answer(Status status, @Size(max = 3000, message = "Keep it under 3,000 letters") String body, boolean note) {}

    public record Entry(UUID id, Instant at, boolean fromSchool, boolean note, Status status, String authorName, String authorTitle, String body) {}

    /** What the parent sees. unread: the school answered since they last opened it. */
    public record MyRequest(Long id, Type type, UUID childId, String title, String details, LocalDate from, LocalDate to, LocalTime time,
                            String imageUrl, Status status, boolean open, Instant createdAt, Instant lastActivityAt, boolean unread, List<Entry> entries) {}

    /** ourTurn: the parent acted last and it isn't finished, so the school has to answer. */
    public record SchoolRequest(Long id, Type type, String title, Status status, boolean open, boolean ourTurn, LocalDate from, LocalDate to,
                                Instant createdAt, Instant lastActivityAt, UUID learnerId, String learner, String section, String classArm, String parent) {}

    /** next: the statuses it can move to. */
    public record SchoolRequestDetail(SchoolRequest request, String details, LocalTime time, String imageUrl, String admissionNumber,
                                      boolean stillLinked, String parentPhone, String parentEmail, List<Status> next, List<Entry> entries) {}
}
