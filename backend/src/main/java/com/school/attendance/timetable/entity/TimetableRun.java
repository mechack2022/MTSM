package com.school.attendance.timetable.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.util.UUID;

/** A school's timetable for one term: when it was generated and whether it is published to teachers. */
@Entity
@Table(name = "timetable_runs", uniqueConstraints = @UniqueConstraint(name = "uk_timetable_run", columnNames = {"school_id", "term_id"}))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TimetableRun {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(name = "school_id", nullable = false)
    private UUID schoolId;

    @Column(name = "term_id", nullable = false)
    private UUID termId;

    @Column(name = "generated_at")
    private LocalDateTime generatedAt;

    @Column(name = "generated_by", length = 150)
    private String generatedBy;

    /** Lessons the last generation couldn't place. */
    @Column(name = "unplaced")
    private Integer unplaced;

    @Column(name = "published_at")
    private LocalDateTime publishedAt;

    @Column(name = "published_by", length = 150)
    private String publishedBy;
}
