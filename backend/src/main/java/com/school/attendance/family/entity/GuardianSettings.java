package com.school.attendance.family.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.util.UUID;

/** Which emails a guardian wants, from all their schools. No row means all of them. */
@Entity
@Table(name = "guardian_settings")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class GuardianSettings {

    /** users.id */
    @Id
    @Column(name = "user_id")
    private UUID userId;

    @Column(name = "absence_emails", nullable = false)
    private boolean absenceEmails;

    @Column(name = "result_emails", nullable = false)
    private boolean resultEmails;

    /** Important announcements are emailed whatever this says */
    @Column(name = "announcement_emails", nullable = false)
    private boolean announcementEmails;

    /** Answers to their requests. Null (a row from before this existed) means yes */
    @Column(name = "request_emails")
    private Boolean requestEmails;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public boolean wantsRequestEmails() {
        return !Boolean.FALSE.equals(requestEmails);
    }
}
