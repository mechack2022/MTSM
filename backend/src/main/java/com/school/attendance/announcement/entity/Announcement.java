package com.school.attendance.announcement.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.DynamicUpdate;

import java.time.Instant;
import java.util.UUID;

/**
 * A notice from a school to its parents and guardians. Withdrawn, never deleted. DynamicUpdate:
 * the email count is written in the background, and an edit made meanwhile must not undo it.
 */
@Entity
@Table(name = "announcements", indexes = @Index(name = "idx_announcement_school", columnList = "school_id, published_at"))
@DynamicUpdate
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Announcement {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(name = "school_id", nullable = false)
    private UUID schoolId;

    /** AnnouncementRules.Kind, as text so a new one needs no schema fix */
    @Column(nullable = false, length = 20)
    private String kind;

    @Column(nullable = false, length = 150)
    private String title;

    @Column(nullable = false, columnDefinition = "text")
    private String body;

    /** AnnouncementRules.Audience */
    @Column(nullable = false, length = 20)
    private String audience;

    /** Sections or class arm ids, comma separated; null for the whole school */
    @Column(columnDefinition = "text")
    private String targets;

    @Column(nullable = false)
    private boolean pinned;

    /** Whether it was also to be emailed, and how many emails went (null until they have) */
    @Column(name = "email_too", nullable = false)
    private boolean emailToo;

    @Column(name = "emails_sent")
    private Integer emailsSent;

    @Column(name = "published_at", nullable = false, updatable = false)
    private Instant publishedAt;

    /** Keycloak id */
    @Column(name = "author_id", nullable = false, length = 64)
    private String authorId;

    @Column(name = "author_name", nullable = false, length = 200)
    private String authorName;

    /** e.g. Principal */
    @Column(name = "author_title", nullable = false, length = 40)
    private String authorTitle;

    @Column(name = "edited_at")
    private Instant editedAt;

    @Column(name = "withdrawn_at")
    private Instant withdrawnAt;
}
