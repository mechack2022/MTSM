package com.school.attendance.attendance.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

/**
 * One student's mark in a register. School, arm and date are copied from the register so a
 * student's record and the school's figures are read without joins.
 */
@Entity
@Table(name = "student_attendance_marks",
        uniqueConstraints = @UniqueConstraint(name = "uk_student_mark_register_student", columnNames = {"register_id", "student_id"}),
        indexes = {
                @Index(name = "idx_student_mark_student_date", columnList = "student_id, date"),
                @Index(name = "idx_student_mark_school_date", columnList = "school_id, date")
        })
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class StudentMark {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "register_id", nullable = false)
    private UUID registerId;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(name = "school_id", nullable = false)
    private UUID schoolId;

    @Column(name = "class_arm_id", nullable = false)
    private UUID classArmId;

    @Column(name = "student_id", nullable = false)
    private UUID studentId;

    @Column(name = "date", nullable = false)
    private LocalDate date;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 10)
    private AttendanceStatus status;

    /** Why absent, late or excused (required for excused). */
    @Column(name = "reason", length = 300)
    private String reason;

    /** When the guardian was emailed about this absence (once per day). */
    @Column(name = "guardian_notified_at")
    private LocalDateTime guardianNotifiedAt;
}
