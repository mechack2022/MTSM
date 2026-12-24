package com.school.attendance.subject.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * A subject a class level takes in one session at one school: e.g. JSS 2 takes Basic Science (compulsory).
 * Senior Secondary has a row per stream (Science, Arts, Commercial); other sections use stream ALL.
 */
@Entity
@Table(name = "class_subjects", uniqueConstraints = {
        @UniqueConstraint(name = "uk_class_subjects", columnNames = {"school_id", "session_id", "class_name", "subject_id", "stream"})
}, indexes = {
        @Index(name = "idx_class_subjects_school_session", columnList = "school_id, session_id"),
        @Index(name = "idx_class_subjects_subject", columnList = "subject_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ClassSubject {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(name = "school_id", nullable = false)
    private UUID schoolId;

    @Column(name = "session_id", nullable = false)
    private UUID sessionId;

    /** {@link com.school.attendance.classmanagement.entity.ClassName} name, e.g. JSS_2. */
    @Column(name = "class_name", nullable = false, length = 30)
    private String className;

    @Column(name = "subject_id", nullable = false)
    private UUID subjectId;

    /** {@link ClassStream} name. */
    @Column(name = "stream", nullable = false, length = 20)
    private String stream;

    @Column(name = "compulsory", nullable = false)
    private Boolean compulsory;

    /** This class level's own periods a week for the subject (e.g. JSS 3 Maths 6). Null: the school's subject periods. */
    @Column(name = "periods_per_week")
    private Integer periodsPerWeek;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @Column(name = "updated_by", length = 64)
    private String updatedBy;

    @PrePersist
    @PreUpdate
    protected void touch() {
        updatedAt = LocalDateTime.now();
    }
}
