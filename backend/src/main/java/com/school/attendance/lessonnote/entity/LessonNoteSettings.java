package com.school.attendance.lessonnote.entity;

import io.hypersistence.utils.hibernate.type.json.JsonBinaryType;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.Type;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/** A school's lesson-note template and due rule. No row = the defaults. */
@Entity
@Table(name = "lesson_note_settings", uniqueConstraints = @UniqueConstraint(name = "uk_lesson_note_settings_school", columnNames = "school_id"))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class LessonNoteSettings {

    /** One part of the note the teacher fills in. */
    public record Section(String code, String label, String hint, boolean required) {}

    public enum DueRule {
        FRIDAY_BEFORE("By the Friday before the week"), MONDAY_OF_WEEK("By the Monday of the week"), NONE("No due date");

        private final String label;

        DueRule(String label) { this.label = label; }

        public String label() { return label; }
    }

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(name = "school_id", nullable = false)
    private UUID schoolId;

    @Type(JsonBinaryType.class)
    @Column(name = "sections", columnDefinition = "jsonb", nullable = false)
    private List<Section> sections;

    @Enumerated(EnumType.STRING)
    @Column(name = "due_rule", nullable = false, length = 20)
    private DueRule dueRule;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @Column(name = "updated_by", length = 150)
    private String updatedBy;

    @Version
    private Long version;
}
