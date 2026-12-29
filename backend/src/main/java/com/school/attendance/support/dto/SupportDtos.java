package com.school.attendance.support.dto;

import com.school.attendance.activity.dto.ActivityDtos.Row;
import com.school.attendance.support.service.SupportRules.Category;
import com.school.attendance.support.service.SupportRules.Priority;
import com.school.attendance.support.service.SupportRules.Status;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class SupportDtos {

    private SupportDtos() {}

    /** cannotWork: "I can't do my work until this is fixed", which makes it urgent. */
    public record NewTicket(@NotNull(message = "Choose what it is about") Category category,
                            @NotBlank(message = "Write a short title") @Size(max = 150, message = "Keep the title under 150 letters") String subject,
                            @NotBlank(message = "Tell us what happened") @Size(max = 5000, message = "Keep the message under 5,000 letters") String body,
                            boolean cannotWork, @Size(max = 200) String page, @Size(max = 300) String imageKey) {}

    public record Reply(@NotBlank(message = "Write a message") @Size(max = 5000, message = "Keep the message under 5,000 letters") String body,
                        @Size(max = 300) String imageKey) {}

    /** The platform admin's answer. note: only for themselves; waiting: the school has to answer. */
    public record SupportReply(@NotBlank(message = "Write a message") @Size(max = 5000, message = "Keep the message under 5,000 letters") String body,
                               boolean note, boolean waiting) {}

    /** Null leaves it as it is. */
    public record Change(Status status, Priority priority) {}

    public record Message(UUID id, Instant sentAt, boolean fromSupport, boolean note, String authorName, String body, String imageUrl) {}

    /** What the person who opened it sees in their list. */
    public record MyTicket(Long id, Category category, String subject, Status status, Instant createdAt, Instant lastMessageAt, boolean unread) {}

    public record MyTicketDetail(MyTicket ticket, List<Message> messages) {}

    public record Unread(long count) {}

    /** ourTurn: the platform admin is the one to answer. */
    public record DeskTicket(Long id, Category category, String subject, Status status, Priority priority, String openedByName, String openedByRole,
                             UUID tenantId, String tenant, UUID schoolId, String school, Instant createdAt, Instant lastMessageAt, boolean ourTurn) {}

    public record DeskPage(List<DeskTicket> rows, long total, int page, int size) {}

    public record DeskDetail(DeskTicket ticket, String email, String openedFromPage, String device, Instant firstReplyAt, Instant solvedAt,
                             List<Message> messages, List<Row> recentActivity) {}

    /** firstReplyMinutes: average over the last 30 days, null when none was answered. */
    public record DeskSummary(long open, long ourTurn, long urgent, long solvedThisWeek, Long firstReplyMinutes) {}
}
