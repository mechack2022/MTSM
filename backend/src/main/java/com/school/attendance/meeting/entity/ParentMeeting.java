package com.school.attendance.meeting.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.UUID;

/** A meeting a parent asked for with a teacher or the school's leaders, about one child. */
@Entity
@Table(name = "parent_meetings", indexes = {
        @Index(name = "idx_parent_meeting_school", columnList = "school_id, meeting_date"),
        @Index(name = "idx_parent_meeting_guardian", columnList = "guardian_user_id, meeting_date")
})
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ParentMeeting {

    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "parent_meeting_number")
    @SequenceGenerator(name = "parent_meeting_number", sequenceName = "parent_meeting_number", initialValue = 1001, allocationSize = 1)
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

    /** Who they meet (staff.id); null = the school's leaders, whichever of them takes it */
    @Column(name = "staff_id")
    private UUID staffId;

    @Column(name = "meeting_date", nullable = false)
    private LocalDate date;

    @Column(name = "start_time", nullable = false)
    private LocalTime time;

    /** MeetingRules.Mode, as text so a new one needs no schema fix */
    @Column(nullable = false, length = 15)
    private String mode;

    @Column(nullable = false, length = 500)
    private String topic;

    /** MeetingRules.Status, only the ones that are saved */
    @Column(nullable = false, length = 15)
    private String status;

    /** The room, or the video link */
    @Column(length = 300)
    private String place;

    /** The school's last word on it: why another time, why not */
    @Column(name = "school_message", length = 1000)
    private String schoolMessage;

    /** What was agreed, shared with the parent afterwards */
    @Column(length = 2000)
    private String notes;

    /** Who answered for the school last */
    @Column(name = "answered_by", length = 200)
    private String answeredBy;

    /** Declined or cancelled by the school, not by the parent */
    @Column(name = "ended_by_school", nullable = false)
    private boolean endedBySchool;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @Version
    @Column(name = "lock_version")
    private Long lockVersion;
}
