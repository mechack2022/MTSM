package com.school.attendance.lessonnote.entity;

import com.school.attendance.lessonnote.entity.LessonNoteSettings.Section;
import io.hypersistence.utils.hibernate.type.json.JsonBinaryType;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.Type;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * A teacher's lesson note for one subject, class level and week of a term. The template's
 * sections are copied in when the note is started, so later template changes never break it.
 */
@Entity
@Table(name = "lesson_notes", uniqueConstraints = {
        @UniqueConstraint(name = "uk_lesson_note", columnNames = {"term_id", "class_name", "subject_id", "week", "staff_id"})
}, indexes = {
        @Index(name = "idx_lesson_notes_school_term", columnList = "school_id, term_id"),
        @Index(name = "idx_lesson_notes_staff", columnList = "staff_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class LessonNote {

    public enum Status {
        DRAFT("Draft"), SUBMITTED("Waiting for review"), APPROVED("Approved"), RETURNED("Returned");

        private final String label;

        Status(String label) { this.label = label; }

        public String label() { return label; }
    }

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(name = "school_id", nullable = false)
    private UUID schoolId;

    @Column(name = "term_id", nullable = false)
    private UUID termId;

    @Column(name = "class_name", nullable = false, length = 30)
    private String className;

    @Column(name = "subject_id", nullable = false)
    private UUID subjectId;

    @Column(name = "staff_id", nullable = false)
    private UUID staffId;

    @Column(name = "week", nullable = false)
    private Integer week;

    /** Monday of the week. */
    @Column(name = "week_start", nullable = false)
    private LocalDate weekStart;

    @Column(name = "topic", length = 300)
    private String topic;

    @Column(name = "sub_topic", length = 300)
    private String subTopic;

    @Type(JsonBinaryType.class)
    @Column(name = "template", columnDefinition = "jsonb", nullable = false)
    private List<Section> template;

    /** Section code → what the teacher wrote. */
    @Type(JsonBinaryType.class)
    @Column(name = "content", columnDefinition = "jsonb", nullable = false)
    private Map<String, String> content;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 12)
    private Status status;

    @Column(name = "submitted_at")
    private LocalDateTime submittedAt;

    /** Submitted after the due date (still accepted). */
    @Column(name = "late", nullable = false)
    private Boolean late;

    @Column(name = "due_date")
    private LocalDate dueDate;

    @Column(name = "reviewed_at")
    private LocalDateTime reviewedAt;

    @Column(name = "reviewed_by", length = 150)
    private String reviewedBy;

    @Column(name = "review_comment", length = 500)
    private String reviewComment;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @Version
    private Long version;
}
