package com.school.attendance.attendance.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.UUID;

/**
 * A staff member asks for their attendance on a day to be corrected (e.g. forgot to sign in).
 * A supervisor approves it (the record is set from it) or rejects it.
 */
@Entity
@Table(name = "staff_attendance_requests",
        indexes = {@Index(name = "idx_staff_request_school_status", columnList = "school_id, status"),
                @Index(name = "idx_staff_request_staff_date", columnList = "staff_id, date")})
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class StaffCorrectionRequest {

    public enum Status { PENDING, APPROVED, REJECTED, WITHDRAWN }

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(name = "school_id", nullable = false)
    private UUID schoolId;

    @Column(name = "staff_id", nullable = false)
    private UUID staffId;

    @Column(name = "date", nullable = false)
    private LocalDate date;

    @Column(name = "sign_in_at", nullable = false)
    private LocalTime signInAt;

    @Column(name = "sign_out_at")
    private LocalTime signOutAt;

    @Column(name = "reason", nullable = false, length = 300)
    private String reason;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 10)
    private Status status;

    @Column(name = "requested_at", nullable = false)
    private LocalDateTime requestedAt;

    @Column(name = "decided_by_name", length = 200)
    private String decidedByName;

    @Column(name = "decided_at")
    private LocalDateTime decidedAt;

    @Column(name = "decision_note", length = 300)
    private String decisionNote;

    @Version
    @Column(name = "row_version")
    private Long rowVersion;
}
