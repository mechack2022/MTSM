package com.school.attendance.timetable.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.util.UUID;

/** One lesson in the week of a class arm, for a term: day, period, subject and its teacher. */
@Entity
@Table(name = "timetable_lessons", uniqueConstraints = @UniqueConstraint(name = "uk_timetable_lesson_slot",
        columnNames = {"term_id", "class_arm_id", "day_of_week", "period_id"}),
        indexes = {@Index(name = "idx_timetable_lessons_term", columnList = "school_id, term_id"),
                @Index(name = "idx_timetable_lessons_staff", columnList = "term_id, staff_id")})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TimetableLesson {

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

    /** ISO day: Monday = 1. */
    @Column(name = "day_of_week", nullable = false)
    private Integer dayOfWeek;

    @Column(name = "period_id", nullable = false)
    private UUID periodId;

    @Column(name = "subject_id", nullable = false)
    private UUID subjectId;

    /** The subject's teacher in this arm (from teaching assignments); null = none yet. */
    @Column(name = "staff_id")
    private UUID staffId;

    /** Kept where it is when the timetable is generated again. */
    @Column(name = "locked", nullable = false)
    private Boolean locked;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @Column(name = "updated_by", length = 64)
    private String updatedBy;

    @PrePersist
    @PreUpdate
    protected void touch() {
        updatedAt = LocalDateTime.now();
        if (locked == null) locked = false;
    }
}
