package com.school.attendance.familyrequest.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.UUID;

/** Something a guardian asked their child's school for. The id is the number both sides quote. */
@Entity
@Table(name = "family_requests", indexes = {
        @Index(name = "idx_family_request_school", columnList = "school_id, last_activity_at"),
        @Index(name = "idx_family_request_guardian", columnList = "guardian_user_id, last_activity_at")
})
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class FamilyRequest {

    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "family_request_number")
    @SequenceGenerator(name = "family_request_number", sequenceName = "family_request_number", initialValue = 1001, allocationSize = 1)
    private Long id;

    /** The child's tenant and school, never the guardian's token's */
    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(name = "school_id", nullable = false)
    private UUID schoolId;

    @Column(name = "student_id", nullable = false)
    private UUID studentId;

    /** users.id */
    @Column(name = "guardian_user_id", nullable = false)
    private UUID guardianUserId;

    /** RequestRules.Type, as text so a new one needs no schema fix */
    @Column(nullable = false, length = 20)
    private String type;

    @Column(nullable = false, length = 150)
    private String title;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String details;

    /** The days away, or the day of the pick-up (both the same) */
    @Column(name = "from_date")
    private LocalDate fromDate;

    @Column(name = "to_date")
    private LocalDate toDate;

    @Column(name = "pickup_time")
    private LocalTime pickupTime;

    /** A photo of a letter, in file storage */
    @Column(name = "image_key", length = 300)
    private String imageKey;

    /** RequestRules.Status */
    @Column(nullable = false, length = 15)
    private String status;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    /** The last thing either side did; the school's private notes don't count */
    @Column(name = "last_activity_at", nullable = false)
    private Instant lastActivityAt;

    /** false = the parent acted last, so the school's turn */
    @Column(name = "school_acted_last", nullable = false)
    private boolean schoolActedLast;

    @Column(name = "guardian_seen_at", nullable = false)
    private Instant guardianSeenAt;

    @Version
    @Column(name = "lock_version")
    private Long lockVersion;
}
