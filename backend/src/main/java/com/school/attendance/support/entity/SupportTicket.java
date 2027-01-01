package com.school.attendance.support.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.util.UUID;

/** A problem or question a school or tenant admin sent to the platform admin. The id is the ticket number. */
@Entity
@Table(name = "support_tickets", indexes = {
        @Index(name = "idx_support_ticket_opener", columnList = "opened_by, last_message_at"),
        @Index(name = "idx_support_ticket_status", columnList = "status, last_message_at")
})
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SupportTicket {

    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "support_ticket_number")
    @SequenceGenerator(name = "support_ticket_number", sequenceName = "support_ticket_number", initialValue = 1001, allocationSize = 1)
    private Long id;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    /** Null when a tenant admin wrote it */
    @Column(name = "school_id")
    private UUID schoolId;

    /** Keycloak id */
    @Column(name = "opened_by", nullable = false, length = 64)
    private String openedBy;

    @Column(name = "opened_by_name", nullable = false, length = 200)
    private String openedByName;

    @Column(name = "opened_by_email", length = 200)
    private String openedByEmail;

    @Column(name = "opened_by_role", nullable = false, length = 40)
    private String openedByRole;

    /** SupportRules.Category, as text so a new one needs no schema fix */
    @Column(nullable = false, length = 20)
    private String category;

    @Column(nullable = false, length = 150)
    private String subject;

    /** SupportRules.Priority */
    @Column(nullable = false, length = 10)
    private String priority;

    /** SupportRules.Status, without CLOSED: a solved ticket counts as closed after a week */
    @Column(nullable = false, length = 15)
    private String status;

    /** The page they were on, and their browser */
    @Column(length = 200)
    private String page;

    @Column(length = 300)
    private String device;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "last_message_at", nullable = false)
    private Instant lastMessageAt;

    /** Who wrote last: false = the person who opened it, so the platform admin's turn */
    @Column(name = "support_wrote_last", nullable = false)
    private boolean supportWroteLast;

    @Column(name = "first_reply_at")
    private Instant firstReplyAt;

    @Column(name = "solved_at")
    private Instant solvedAt;

    /** When the person who opened it last looked at it */
    @Column(name = "opener_seen_at", nullable = false)
    private Instant openerSeenAt;

    @Version
    @Column(name = "lock_version")
    private Long lockVersion;
}
