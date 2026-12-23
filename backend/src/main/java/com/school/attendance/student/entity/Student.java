package com.school.attendance.student.entity;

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
 * An enrolled learner. Code-set-backed fields (gender, blood group, …) store the
 * code value's {@code code}, validated against the tenant's published code sets.
 */
@Entity
@Table(name = "students", indexes = {
        @Index(name = "idx_student_school_id", columnList = "school_id"),
        @Index(name = "idx_student_tenant_id", columnList = "tenant_id"),
        @Index(name = "idx_student_class_arm_id", columnList = "class_arm_id"),
        @Index(name = "idx_student_guardian_user_id", columnList = "guardian_user_id"),
        @Index(name = "idx_student_deleted_at", columnList = "deleted_at")
}, uniqueConstraints = {
        @UniqueConstraint(name = "uk_student_admission_number", columnNames = {"school_id", "admission_number"})
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Student {

    public static final String STATUS_ACTIVE = "ACTIVE";
    public static final String STATUS_ARCHIVED = "ARCHIVED";

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(name = "school_id", nullable = false)
    private UUID schoolId;

    @Column(name = "admission_number", nullable = false, length = 40)
    private String admissionNumber;

    // ---- Academic placement
    @Enumerated(EnumType.STRING)
    @Column(name = "school_section", nullable = false, length = 50)
    private SchoolSection schoolSection;

    @Column(name = "class_arm_id", nullable = false)
    private UUID classArmId;

    @Column(name = "academic_session_id", nullable = false)
    private UUID academicSessionId;

    @Column(name = "academic_term_id", nullable = false)
    private UUID academicTermId;

    @Column(name = "residency_status", length = 40)
    private String residencyStatus;

    @Column(name = "transport_mode", length = 40)
    private String transportMode;

    @Column(name = "sss_department", length = 40)
    private String sssDepartment;

    @Column(name = "meal_plan", length = 40)
    private String mealPlan;

    @Column(name = "nap_schedule", length = 40)
    private String napSchedule;

    @Column(name = "attendance_schedule", length = 40)
    private String attendanceSchedule;

    // ---- Bio-data
    @Column(name = "first_name", nullable = false, length = 100)
    private String firstName;

    @Column(name = "last_name", nullable = false, length = 100)
    private String lastName;

    @Column(name = "gender", length = 40)
    private String gender;

    @Column(name = "date_of_birth", nullable = false)
    private LocalDate dateOfBirth;

    /** Object-storage key of the passport photo (bucket is private; serve via presigned URL). */
    @Column(name = "photo_key", length = 300)
    private String photoKey;

    @Column(name = "nin", length = 11)
    private String nin;

    @Column(name = "state_of_origin_id", length = 40)
    private String stateOfOriginId;

    @Column(name = "lga_id", length = 40)
    private String lgaId;

    @Column(name = "blood_group", length = 40)
    private String bloodGroup;

    @Column(name = "genotype", length = 40)
    private String genotype;

    @Column(name = "religion", length = 40)
    private String religion;

    @Column(name = "nationality", length = 40)
    private String nationality;

    @Column(name = "admission_type", length = 40)
    private String admissionType;

    // ---- Guardian & contacts
    /**
     * users.id of the PRIMARY guardian. Kept in step with the primary row in
     * student_guardians (which holds all guardians and their history) for fast lists.
     */
    @Column(name = "guardian_user_id", nullable = false)
    private UUID guardianUserId;

    @Column(name = "guardian_relationship", length = 40)
    private String guardianRelationship;

    @Column(name = "emergency_contact_phone", length = 20)
    private String emergencyContactPhone;

    @Column(name = "emergency_contact_relationship", length = 40)
    private String emergencyContactRelationship;

    @Column(name = "residential_address", length = 500)
    private String residentialAddress;

    // ---- Medical
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "medical_conditions", columnDefinition = "jsonb")
    @Builder.Default
    private List<String> medicalConditions = new ArrayList<>();

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "allergies", columnDefinition = "jsonb")
    @Builder.Default
    private List<String> allergies = new ArrayList<>();

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "immunizations", columnDefinition = "jsonb")
    @Builder.Default
    private List<String> immunizations = new ArrayList<>();

    @Column(name = "medical_notes", length = 1000)
    private String medicalNotes;

    /** How the learner joined (admissions, transfer, migration, ...). Null on learners enrolled before this was recorded. */
    @Enumerated(EnumType.STRING)
    @Column(name = "joining_route", length = 30)
    private JoiningRoute joiningRoute;

    /** Why, for a direct enrolment: the previous school, the placement letter, the reason for a special placement. */
    @Column(name = "joining_note", length = 300)
    private String joiningNote;

    @Column(name = "status", nullable = false, length = 20)
    @Builder.Default
    private String status = "ACTIVE";

    /** EXIT_REASON code set code (GRADUATED, TRANSFERRED, ...) when archived. */
    @Column(name = "archive_reason", length = 40)
    private String archiveReason;

    @Column(name = "archive_note", length = 500)
    private String archiveNote;

    @Column(name = "archived_at")
    private LocalDateTime archivedAt;

    @Column(name = "archived_by")
    private UUID archivedBy;

    @Column(name = "deleted_by")
    private UUID deletedBy;

    @Column(name = "delete_reason", length = 500)
    private String deleteReason;

    // ---- Audit
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @Column(name = "deleted_at")
    private LocalDateTime deletedAt;

    @Column(name = "created_by")
    private UUID createdBy;

    @Column(name = "updated_by")
    private UUID updatedBy;

    @PrePersist
    protected void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = LocalDateTime.now();
    }

    public String getFullName() {
        return firstName + " " + lastName;
    }
}
