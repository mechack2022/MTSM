package com.school.attendance.admission.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * One applicant's seat for one entrance test paper. The questions are drawn when the
 * applicant is scheduled, so every candidate keeps the same paper. Answers are stored
 * here and marked on the server; correct answers never reach the candidate's browser.
 */
@Entity
@Table(name = "candidate_sittings",
        uniqueConstraints = {
                @UniqueConstraint(name = "uk_candidate_sitting_application", columnNames = {"application_id"}),
                @UniqueConstraint(name = "uk_candidate_sitting_access_code", columnNames = {"access_code"})
        },
        indexes = {
                @Index(name = "idx_candidate_sitting_paper", columnList = "paper_id"),
                @Index(name = "idx_candidate_sitting_candidate_no", columnList = "candidate_no")
        })
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CandidateSitting {

    public enum Status { SCHEDULED, IN_PROGRESS, SUBMITTED, ABSENT }

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(name = "school_id", nullable = false)
    private UUID schoolId;

    @Column(name = "paper_id", nullable = false)
    private UUID paperId;

    @Column(name = "application_id", nullable = false)
    private UUID applicationId;

    @Column(name = "candidate_no", nullable = false, length = 30)
    private String candidateNo;

    /** One-time code on the exam slip. Unique across the platform, so it identifies the sitting. */
    @Column(name = "access_code", nullable = false, length = 12)
    private String accessCode;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private Status status;

    /** Question ids per test-section id, fixed at scheduling. */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "questions", columnDefinition = "jsonb", nullable = false)
    @Builder.Default
    private Map<String, List<UUID>> questions = new HashMap<>();

    /** Chosen option ids per question id. */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "answers", columnDefinition = "jsonb", nullable = false)
    @Builder.Default
    private Map<String, List<String>> answers = new HashMap<>();

    /** Paper tests: the score a teacher entered per test-section id. */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "paper_scores", columnDefinition = "jsonb", nullable = false)
    @Builder.Default
    private Map<String, Integer> paperScores = new HashMap<>();

    /**
     * Earlier attempts, newest last, kept when the candidate was moved to another paper or allowed a
     * resit. Nothing is deleted: the old paper, status, answers and scores stay here with the reason.
     */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "previous_attempts", columnDefinition = "jsonb")
    @Builder.Default
    private List<PreviousAttempt> previousAttempts = new java.util.ArrayList<>();

    @Column(name = "started_at")
    private LocalDateTime startedAt;

    /** started_at + duration. Answers after this are refused and the test is submitted. */
    @Column(name = "deadline_at")
    private LocalDateTime deadlineAt;

    @Column(name = "submitted_at")
    private LocalDateTime submittedAt;

    @Column(name = "auto_submitted", nullable = false)
    private boolean autoSubmitted;

    @Column(name = "tab_switches", nullable = false)
    private int tabSwitches;

    /** Wrong centre PINs entered for this sitting; it locks after too many. */
    @Column(name = "failed_logins", nullable = false)
    private int failedLogins;

    /** SHA-256 of the exam-session token handed to the candidate's browser at login. */
    @Column(name = "session_token_hash", length = 64)
    private String sessionTokenHash;

    @Version
    @Column(name = "row_version")
    private Long rowVersion;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
    }

    public List<PreviousAttempt> attempts() {
        return previousAttempts == null ? List.of() : previousAttempts;
    }

    /**
     * One earlier attempt. {@code kind}: RESCHEDULE (had not written the test: absent or a new date)
     * or RESIT (wrote it, e.g. a power failure, and is allowed to write again).
     */
    public record PreviousAttempt(String kind, UUID paperId, String paperName, String candidateNo, Status status,
                                  LocalDateTime startedAt, LocalDateTime submittedAt, boolean autoSubmitted, int tabSwitches,
                                  Map<String, List<String>> answers, Map<String, Integer> paperScores,
                                  String reason, String by, LocalDateTime at) {}
}
