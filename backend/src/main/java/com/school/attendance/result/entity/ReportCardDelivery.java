package com.school.attendance.result.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.util.UUID;

/** One report card emailed (or tried) to a guardian. */
@Entity
@Table(name = "report_card_deliveries", indexes = @Index(name = "idx_report_deliveries_arm", columnList = "term_id, class_arm_id"))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ReportCardDelivery {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(name = "school_id", nullable = false)
    private UUID schoolId;

    @Column(name = "term_id", nullable = false)
    private UUID termId;

    @Column(name = "class_arm_id", nullable = false)
    private UUID classArmId;

    @Column(name = "student_id", nullable = false)
    private UUID studentId;

    @Column(name = "email", nullable = false, length = 150)
    private String email;

    /** SENT or FAILED. */
    @Column(name = "status", nullable = false, length = 10)
    private String status;

    @Column(name = "error", length = 300)
    private String error;

    @Column(name = "sent_at", nullable = false)
    private LocalDateTime sentAt;

    @Column(name = "sent_by", length = 150)
    private String sentBy;
}
