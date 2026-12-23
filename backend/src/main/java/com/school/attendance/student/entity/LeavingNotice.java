package com.school.attendance.student.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * A parent's report, from the family portal, that their child has left the school (for example
 * moved to another school, maybe in another organisation, which is never named here). The school
 * archives the learner, which closes the notice, or dismisses it with a note.
 */
@Entity
@Table(name = "learner_leaving_notices", indexes = {
        @Index(name = "idx_leaving_notice_school", columnList = "school_id, status"),
        @Index(name = "idx_leaving_notice_student", columnList = "student_id")
})
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LeavingNotice {

    public static final String OPEN = "OPEN";
    /** The school archived the learner. */
    public static final String ARCHIVED = "ARCHIVED";
    /** The school says the learner has not left (e.g. a mistake), with a note. */
    public static final String DISMISSED = "DISMISSED";

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(name = "school_id", nullable = false)
    private UUID schoolId;

    @Column(name = "student_id", nullable = false)
    private UUID studentId;

    @Column(name = "guardian_user_id", nullable = false)
    private UUID guardianUserId;

    @Column(name = "note", length = 500)
    private String note;

    @Column(name = "reported_at", nullable = false)
    private LocalDateTime reportedAt;

    @Column(name = "status", nullable = false, length = 20)
    private String status;

    @Column(name = "closed_at")
    private LocalDateTime closedAt;

    @Column(name = "closed_by")
    private UUID closedBy;

    @Column(name = "close_note", length = 500)
    private String closeNote;
}
