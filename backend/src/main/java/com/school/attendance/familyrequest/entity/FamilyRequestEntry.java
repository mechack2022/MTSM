package com.school.attendance.familyrequest.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.util.UUID;

/** One thing that happened on a request: a message, a new status, or both. A note stays inside the school. */
@Entity
@Table(name = "family_request_entries", indexes = @Index(name = "idx_family_request_entry", columnList = "request_id, happened_at"))
@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class FamilyRequestEntry {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "request_id", nullable = false)
    private Long requestId;

    @Column(name = "happened_at", nullable = false)
    private Instant happenedAt;

    @Column(name = "from_school", nullable = false)
    private boolean fromSchool;

    @Column(name = "is_note", nullable = false)
    private boolean note;

    /** The status it moved to; null for a message only */
    @Column(length = 15)
    private String status;

    @Column(name = "author_name", nullable = false, length = 200)
    private String authorName;

    /** Principal, Head Teacher or School Admin; null for the parent */
    @Column(name = "author_title", length = 40)
    private String authorTitle;

    @Column(columnDefinition = "TEXT")
    private String body;
}
