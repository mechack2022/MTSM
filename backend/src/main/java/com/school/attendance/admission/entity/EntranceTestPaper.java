package com.school.attendance.admission.entity;

import com.school.attendance.user.entity.SchoolSection;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/**
 * An entrance test for one intake and class level. Life cycle:
 * DRAFT (being built) → PUBLISHED (scheduled; candidates can be added) →
 * IN_PROGRESS (CBT sitting open) → CLOSED (marking) → RESULTS_PUBLISHED (final).
 */
@Entity
@Table(name = "entrance_test_papers", indexes = @Index(name = "idx_entrance_paper_school", columnList = "school_id, intake_id"))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class EntranceTestPaper {

    public enum Mode { CBT, PAPER }

    /** Where CBT candidates sit: supervised at the school (centre PIN needed) or from home. */
    public enum Venue { SCHOOL, REMOTE }

    public enum Status { DRAFT, PUBLISHED, IN_PROGRESS, CLOSED, RESULTS_PUBLISHED }

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(name = "school_id", nullable = false)
    private UUID schoolId;

    @Column(name = "intake_id", nullable = false)
    private UUID intakeId;

    /** Built from the class and intake (+ label), e.g. "JSS 1 Entrance Test – 2026/2027 First Term – Resit". */
    @Column(name = "name", nullable = false, length = 150)
    private String name;

    /** Optional words that tell two papers of one class and intake apart. */
    @Column(name = "label", length = 60)
    private String label;

    @Enumerated(EnumType.STRING)
    @Column(name = "section", nullable = false, length = 30)
    private SchoolSection section;

    @Column(name = "level", nullable = false, length = 40)
    private String level;

    @Enumerated(EnumType.STRING)
    @Column(name = "mode", nullable = false, length = 10)
    private Mode mode;

    @Enumerated(EnumType.STRING)
    @Column(name = "venue", nullable = false, length = 10)
    private Venue venue;

    @Column(name = "test_date", nullable = false)
    private LocalDate testDate;

    @Column(name = "start_time", nullable = false)
    private LocalTime startTime;

    @Column(name = "duration_minutes", nullable = false)
    private int durationMinutes;

    @Column(name = "instructions", length = 2000)
    private String instructions;

    /** Percentage of the total needed to pass. Only the total counts. */
    @Column(name = "pass_mark", nullable = false)
    private int passMark;

    @Column(name = "shuffle", nullable = false)
    private boolean shuffle;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private Status status;

    @Column(name = "invigilator_pin", nullable = false, length = 6)
    private String invigilatorPin;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "sections", columnDefinition = "jsonb", nullable = false)
    @Builder.Default
    private List<TestSection> sections = new ArrayList<>();

    @Column(name = "results_published_at")
    private LocalDateTime resultsPublishedAt;

    @Column(name = "results_published_by", length = 200)
    private String resultsPublishedBy;

    @Version
    @Column(name = "row_version")
    private Long rowVersion;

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
