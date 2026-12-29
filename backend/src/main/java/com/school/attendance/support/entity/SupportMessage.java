package com.school.attendance.support.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.util.UUID;

/** One message on a ticket. A note is only for the platform admin and is never sent to the school. */
@Entity
@Table(name = "support_messages", indexes = @Index(name = "idx_support_message_ticket", columnList = "ticket_id, sent_at"))
@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SupportMessage {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "ticket_id", nullable = false)
    private Long ticketId;

    @Column(name = "sent_at", nullable = false)
    private Instant sentAt;

    @Column(name = "from_support", nullable = false)
    private boolean fromSupport;

    @Column(name = "is_note", nullable = false)
    private boolean note;

    @Column(name = "author_name", nullable = false, length = 200)
    private String authorName;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String body;

    /** A screenshot in file storage */
    @Column(name = "image_key", length = 300)
    private String imageKey;
}
