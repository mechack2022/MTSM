package com.school.attendance.admission.entity;

import com.school.attendance.user.entity.SchoolSection;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/**
 * An admission round of one school, e.g. "2027/2028 First Intake". It belongs to a session of the
 * school's academic calendar ({@code sessionId}) and says which term applicants start in
 * ({@code termId}). A legacy intake holds records from before the system: no dates, seats or tests.
 */
@Entity
@Table(name = "admission_intakes", indexes = @Index(name = "idx_admission_intake_school", columnList = "school_id"))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AdmissionIntake {

    public enum Status { DRAFT, OPEN, CLOSED }

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(name = "school_id", nullable = false)
    private UUID schoolId;

    /**
     * Built from the session and joining term, e.g. "2027/2028 First Term Intake", plus the label
     * if there is one ("2027/2028 First Term Intake – Second batch"). Never typed by hand, so it
     * always matches what the intake is for.
     */
    @Column(name = "name", nullable = false, length = 150)
    private String name;

    /** Optional words that tell two intakes of the same term apart, e.g. "Second batch". */
    @Column(name = "label", length = 60)
    private String label;

    /** The session's name, e.g. "2027/2028" (kept with the intake for display and applicant refs). */
    @Column(name = "session_label", nullable = false, length = 20)
    private String session;

    /** The calendar session applicants join. Null only on intakes made before the link existed. */
    @Column(name = "session_id")
    private UUID sessionId;

    /** The term of that session applicants start in. */
    @Column(name = "term_id")
    private UUID termId;

    /** Records from before the system (migration): always closed, no dates, seats or tests. */
    @Column(name = "legacy")
    private Boolean legacy;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "sections", columnDefinition = "jsonb", nullable = false)
    @Builder.Default
    private List<SchoolSection> sections = new ArrayList<>();

    /**
     * Seats on offer per class (level, e.g. "JSS 1"). A class missing from the map has no limit.
     * Accepted and enrolled applicants, and offers still waiting for an answer, take a seat.
     */
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "seats", columnDefinition = "jsonb")
    @Builder.Default
    private java.util.Map<String, Integer> seats = new java.util.HashMap<>();

    /** Offer a freed seat (declined, lapsed, withdrawn) to the top of the waiting list automatically. Null means off. */
    @Column(name = "auto_offer")
    private Boolean autoOffer;

    /** Null only on a legacy intake. */
    @Column(name = "opens_on")
    private LocalDate opensOn;

    @Column(name = "closes_on")
    private LocalDate closesOn;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private Status status;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    /** Seats for a class, or null when there is no limit. */
    public Integer seatsFor(String level) {
        if (seats == null || level == null) return null;
        return seats.entrySet().stream().filter(e -> e.getKey().equalsIgnoreCase(level)).map(java.util.Map.Entry::getValue).findFirst().orElse(null);
    }

    public boolean isLegacy() {
        return Boolean.TRUE.equals(legacy);
    }

    public boolean isAutoOffer() {
        return Boolean.TRUE.equals(autoOffer);
    }

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }
}
