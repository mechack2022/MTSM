package com.school.attendance.admission.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.util.UUID;

/** Append-only timeline entry of an application. */
@Entity
@Table(name = "admission_events", indexes = @Index(name = "idx_admission_event_app", columnList = "application_id, created_at"))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AdmissionEvent {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "school_id", nullable = false)
    private UUID schoolId;

    @Column(name = "application_id", nullable = false)
    private UUID applicationId;

    /** Material Symbols icon name for the timeline. */
    @Column(name = "icon", nullable = false, length = 40)
    private String icon;

    @Column(name = "text", nullable = false, length = 500)
    private String text;

    @Column(name = "actor_id")
    private UUID actorId;

    @Column(name = "actor_name", length = 200)
    private String actorName;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        if (createdAt == null) createdAt = LocalDateTime.now();
    }
}
