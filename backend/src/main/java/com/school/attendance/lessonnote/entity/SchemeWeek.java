package com.school.attendance.lessonnote.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.util.UUID;

/** The scheme of work for one week: the topic a subject covers in a class level that week of a term. */
@Entity
@Table(name = "scheme_of_work_weeks", uniqueConstraints = {
        @UniqueConstraint(name = "uk_scheme_week", columnNames = {"term_id", "class_name", "subject_id", "week"})
}, indexes = @Index(name = "idx_scheme_weeks_school_term", columnList = "school_id, term_id"))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SchemeWeek {

    /** CONFIRMED: set or confirmed by a leader. DRAFT: written by a teacher, waiting for a leader. */
    public static final String CONFIRMED = "CONFIRMED";
    public static final String DRAFT = "DRAFT";

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(name = "school_id", nullable = false)
    private UUID schoolId;

    @Column(name = "term_id", nullable = false)
    private UUID termId;

    /** The class level, e.g. JSS_2 (a ClassName). */
    @Column(name = "class_name", nullable = false, length = 30)
    private String className;

    @Column(name = "subject_id", nullable = false)
    private UUID subjectId;

    @Column(name = "week", nullable = false)
    private Integer week;

    @Column(name = "topic", nullable = false, length = 300)
    private String topic;

    @Column(name = "details", length = 1000)
    private String details;

    @Column(name = "status", nullable = false, length = 10)
    private String status;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @Column(name = "updated_by", length = 150)
    private String updatedBy;
}
