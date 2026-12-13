package com.school.attendance.admission.entity;

import com.school.attendance.user.entity.SchoolSection;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/**
 * A question in the tenant-shared entrance-test bank. Objective only (single choice,
 * multiple choice, true/false), so every answer is marked automatically.
 * Schools submit questions as PENDING; the tenant approves, returns or retires them.
 */
@Entity
@Table(name = "admission_questions", indexes = {
        @Index(name = "idx_admission_question_bank", columnList = "tenant_id, section, subject, status"),
        @Index(name = "idx_admission_question_school", columnList = "author_school_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AdmissionQuestion {

    public enum Type { SINGLE, MULTIPLE, TRUE_FALSE }

    public enum Difficulty { EASY, MEDIUM, HARD }

    public enum Status { DRAFT, PENDING, APPROVED, RETIRED }

    public record Option(String id, String text) {}

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(name = "subject", nullable = false, length = 10)
    private String subject;

    @Enumerated(EnumType.STRING)
    @Column(name = "section", nullable = false, length = 30)
    private SchoolSection section;

    /** The class the question is for (the class the child applies to), e.g. "JSS 2". Older questions may have none. */
    @Column(name = "class_level", length = 40)
    private String level;

    @Enumerated(EnumType.STRING)
    @Column(name = "type", nullable = false, length = 20)
    private Type type;

    @Column(name = "text", nullable = false, length = 2000)
    private String text;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "options", columnDefinition = "jsonb", nullable = false)
    @Builder.Default
    private List<Option> options = new ArrayList<>();

    /** Ids of the correct option(s). Never sent to a candidate. */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "correct", columnDefinition = "jsonb", nullable = false)
    @Builder.Default
    private List<String> correct = new ArrayList<>();

    @Column(name = "marks", nullable = false)
    private int marks;

    @Enumerated(EnumType.STRING)
    @Column(name = "difficulty", nullable = false, length = 10)
    private Difficulty difficulty;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private Status status;

    /** Set when a school submitted the question; null when the tenant wrote it. */
    @Column(name = "author_school_id")
    private UUID authorSchoolId;

    @Column(name = "author_school_name", length = 200)
    private String authorSchoolName;

    @Column(name = "author_id")
    private UUID authorId;

    @Column(name = "author_name", length = 200)
    private String authorName;

    @Column(name = "review_note", length = 500)
    private String reviewNote;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }
}
