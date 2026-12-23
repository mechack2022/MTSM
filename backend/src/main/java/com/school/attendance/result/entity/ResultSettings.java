package com.school.attendance.result.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.util.UUID;

/** A school's result settings. No row = the defaults. */
@Entity
@Table(name = "result_settings", uniqueConstraints = @UniqueConstraint(name = "uk_result_settings_school", columnNames = "school_id"))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ResultSettings {

    public static final int DEFAULT_MIN_TERMS = 2;

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(name = "school_id", nullable = false)
    private UUID schoolId;

    /**
     * Terms of results a learner needs in a session (this school's or entered from outside)
     * before promotion is suggested; with fewer, the Head Teacher or Principal decides.
     */
    @Column(name = "min_terms_for_suggestion", nullable = false)
    private Integer minTermsForSuggestion;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @Column(name = "updated_by", length = 150)
    private String updatedBy;
}
