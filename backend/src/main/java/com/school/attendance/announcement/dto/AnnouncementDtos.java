package com.school.attendance.announcement.dto;

import com.school.attendance.announcement.service.AnnouncementRules.Audience;
import com.school.attendance.announcement.service.AnnouncementRules.Kind;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class AnnouncementDtos {

    private AnnouncementDtos() {}

    /** targets: section names for SECTIONS, class arm ids for CLASSES, empty for the whole school. */
    public record NewAnnouncement(
            @NotNull(message = "Choose what it is about") Kind kind,
            @NotBlank(message = "Write a title") @Size(max = 150, message = "Keep the title under 150 characters") String title,
            @NotBlank(message = "Write the announcement") @Size(max = 5000, message = "Keep it under 5,000 characters") String body,
            @NotNull(message = "Choose who it is for") Audience audience,
            List<String> targets,
            boolean pinned,
            boolean emailToo) {}

    /** Who it went to can't change once parents have it. */
    public record EditAnnouncement(
            @NotNull(message = "Choose what it is about") Kind kind,
            @NotBlank(message = "Write a title") @Size(max = 150, message = "Keep the title under 150 characters") String title,
            @NotBlank(message = "Write the announcement") @Size(max = 5000, message = "Keep it under 5,000 characters") String body,
            boolean pinned) {}

    /** The school's view. reach: parents it is for now; read: how many of them opened it. */
    public record SchoolAnnouncement(
            UUID id, Kind kind, String title, String body, Audience audience, List<String> audienceLabels, boolean pinned,
            boolean emailToo, Integer emailsSent, Instant publishedAt, Instant editedAt, String authorName, String authorTitle,
            int reach, int read) {}

    /** Before sending. byEmail is for an ordinary notice; an Important one also goes to those who turned emails off. */
    public record Reach(int learners, int parents, int byEmail, int emailsOff, int noLoginYet) {}

    /** A parent's view. children: which of theirs it is about, empty when it is for the whole school. */
    public record FamilyAnnouncement(
            UUID id, Kind kind, String title, String body, boolean pinned, Instant publishedAt, Instant editedAt,
            String authorName, String authorTitle, String schoolName, List<String> children, boolean read) {}

    public record MarkRead(@NotEmpty @Size(max = 500) List<UUID> ids) {}
}
