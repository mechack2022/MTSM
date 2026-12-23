package com.school.attendance.result.entity;

import io.hypersistence.utils.hibernate.type.json.JsonBinaryType;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.Type;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * A learner's result for one term that was not made in this app: from the school they
 * transferred from, or brought over from the school's previous system. Each subject is kept as
 * written and as a mark out of 100, graded later with this school's own grades.
 */
@Entity
@Table(name = "outside_term_results", uniqueConstraints = {
        @UniqueConstraint(name = "uk_outside_result_term", columnNames = {"student_id", "session_name", "term_number"})
}, indexes = @Index(name = "idx_outside_results_school", columnList = "school_id"))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class OutsideResult {

    public enum Source {
        PREVIOUS_SCHOOL("From previous school"), PREVIOUS_SYSTEM("Imported from previous system");

        private final String label;

        Source(String label) { this.label = label; }

        public String label() { return label; }
    }

    /**
     * One subject. score/outOf as written (outOf null = 100); gradeText the old grade as written;
     * grade the matching grade of this school when only a grade was given. mark is out of 100
     * (null when it can't be worked out; that subject is then kept but not counted);
     * estimated = worked out from a grade, at the middle of that grade.
     */
    public record Line(UUID subjectId, String subjectName, BigDecimal score, BigDecimal outOf, String gradeText,
                       String grade, BigDecimal mark, boolean estimated) {}

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(name = "school_id", nullable = false)
    private UUID schoolId;

    @Column(name = "student_id", nullable = false)
    private UUID studentId;

    @Enumerated(EnumType.STRING)
    @Column(name = "source", nullable = false, length = 20)
    private Source source;

    /** e.g. 2025/2026: any past session, even one before this app. */
    @Column(name = "session_name", nullable = false, length = 20)
    private String sessionName;

    /** 1, 2 or 3. */
    @Column(name = "term_number", nullable = false)
    private Integer termNumber;

    /** The matching term of this school's calendar, when it has one. */
    @Column(name = "term_id")
    private UUID termId;

    @Column(name = "school_name", length = 200)
    private String schoolName;

    @Column(name = "class_name", length = 60)
    private String className;

    @Type(JsonBinaryType.class)
    @Column(name = "lines", columnDefinition = "jsonb", nullable = false)
    private List<Line> lines;

    @Column(name = "remarks", length = 600)
    private String remarks;

    /** Stored photo or scan of the old report card. */
    @Column(name = "attachment_key", length = 300)
    private String attachmentKey;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "created_by", length = 150)
    private String createdBy;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @Column(name = "updated_by", length = 150)
    private String updatedBy;

    @Version
    private Long version;
}
