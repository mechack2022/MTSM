package com.school.attendance.attendance.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

/** The daily register of one class arm: who took it and when. The marks are {@link StudentMark}s. */
@Entity
@Table(name = "student_attendance_registers",
        uniqueConstraints = @UniqueConstraint(name = "uk_student_register_arm_date", columnNames = {"class_arm_id", "date"}),
        indexes = @Index(name = "idx_student_register_school_date", columnList = "school_id, date"))
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class StudentRegister {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(name = "school_id", nullable = false)
    private UUID schoolId;

    @Column(name = "class_arm_id", nullable = false)
    private UUID classArmId;

    @Column(name = "date", nullable = false)
    private LocalDate date;

    @Column(name = "taken_by")
    private UUID takenBy;

    @Column(name = "taken_by_name", length = 200)
    private String takenByName;

    @Column(name = "taken_at", nullable = false)
    private LocalDateTime takenAt;

    @Column(name = "updated_by")
    private UUID updatedBy;

    @Column(name = "updated_by_name", length = 200)
    private String updatedByName;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @Version
    @Column(name = "row_version")
    private Long rowVersion;
}
