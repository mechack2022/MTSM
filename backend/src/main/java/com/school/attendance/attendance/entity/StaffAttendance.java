package com.school.attendance.attendance.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.UUID;

/**
 * One staff member on one school day: the mark, and the sign-in / sign-out times (school time).
 * Made when the staff member signs in, or when a supervisor marks them on the staff register.
 */
@Entity
@Table(name = "staff_attendance",
        uniqueConstraints = @UniqueConstraint(name = "uk_staff_attendance_staff_date", columnNames = {"staff_id", "date"}),
        indexes = @Index(name = "idx_staff_attendance_school_date", columnList = "school_id, date"))
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class StaffAttendance {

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

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 10)
    private AttendanceStatus status;

    @Column(name = "sign_in_at")
    private LocalTime signInAt;

    @Column(name = "sign_out_at")
    private LocalTime signOutAt;

    @Column(name = "reason", length = 300)
    private String reason;

    /** True when the staff member signed themselves in. */
    @Column(name = "self_signed_in", nullable = false)
    private boolean selfSignedIn;

    /** Made when the day was closed: the staff member hadn't signed in and nobody had marked them. */
    @Column(name = "auto_closed")
    private Boolean autoClosed;

    public boolean closedBySystem() {
        return Boolean.TRUE.equals(autoClosed);
    }

    /** How the record was made (null on rows from before this column: see {@link #entry()}). */
    @Enumerated(EnumType.STRING)
    @Column(name = "entry", length = 10)
    private StaffEntrySource entry;

    /** Why it was entered or changed by hand, or the staff member's request reason. */
    @Column(name = "entry_note", length = 300)
    private String entryNote;

    @Column(name = "marked_by_name", length = 200)
    private String markedByName;

    @Column(name = "marked_at", nullable = false)
    private LocalDateTime markedAt;

    @Column(name = "updated_by_name", length = 200)
    private String updatedByName;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    public StaffEntrySource entry() {
        return entry != null ? entry : selfSignedIn ? StaffEntrySource.SELF : StaffEntrySource.OFFICE;
    }

    @Version
    @Column(name = "row_version")
    private Long rowVersion;
}
