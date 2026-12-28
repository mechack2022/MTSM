package com.school.attendance.attendance.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

/**
 * A staff day that was closed: everyone on the register who hadn't signed in or been marked was
 * marked absent (staff on leave: excused). Closed by itself at the school's close time, or by a
 * supervisor. Marks can still be corrected afterwards.
 */
@Entity
@Table(name = "staff_day_closures", uniqueConstraints = @UniqueConstraint(name = "uk_staff_day_closure", columnNames = {"school_id", "date"}))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class StaffDayClosure {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(name = "school_id", nullable = false)
    private UUID schoolId;

    @Column(nullable = false)
    private LocalDate date;

    @Column(name = "closed_at", nullable = false)
    private LocalDateTime closedAt;

    /** A supervisor's name, or null when the day closed by itself. */
    @Column(name = "closed_by_name", length = 200)
    private String closedByName;

    @Column(nullable = false)
    private boolean automatic;

    /** How many were marked absent and excused (on leave) when it closed. */
    private int absent;

    private int excused;
}
