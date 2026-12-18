package com.school.attendance.admission.entity;

import com.school.attendance.user.entity.SchoolSection;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

/**
 * An applicant moving through a school's admission pipeline. Not a student: there is
 * no class seat and no guardian account until the School Admin confirms enrolment,
 * which creates the student through the normal enrolment form and links it here.
 */
@Entity
@Table(name = "admission_applications",
        uniqueConstraints = @UniqueConstraint(name = "uk_admission_application_ref", columnNames = {"school_id", "ref"}),
        indexes = {
                @Index(name = "idx_admission_application_school", columnList = "school_id, status"),
                @Index(name = "idx_admission_application_intake", columnList = "intake_id")
        })
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AdmissionApplication {

    public enum Status { IN_PROGRESS, NOT_ADMITTED, OFFERED, ACCEPTED, DECLINED, WITHDRAWN, ENROLLED }

    public enum PaymentStatus { PAID, NOT_PAID }

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(name = "school_id", nullable = false)
    private UUID schoolId;

    @Column(name = "intake_id", nullable = false)
    private UUID intakeId;

    /** Human reference, e.g. ADM-2027-0012. Unique per school. */
    @Column(name = "ref", nullable = false, length = 30)
    private String ref;

    @Enumerated(EnumType.STRING)
    @Column(name = "section", nullable = false, length = 30)
    private SchoolSection section;

    @Column(name = "level", nullable = false, length = 40)
    private String level;

    @Column(name = "first_name", nullable = false, length = 100)
    private String firstName;

    @Column(name = "last_name", nullable = false, length = 100)
    private String lastName;

    @Column(name = "date_of_birth", nullable = false)
    private LocalDate dateOfBirth;

    /** GENDER code set code. */
    @Column(name = "gender", nullable = false, length = 40)
    private String gender;

    @Column(name = "prior_school", length = 200)
    private String priorSchool;

    /** ADMISSION_TYPE code set code. */
    @Column(name = "admission_type", nullable = false, length = 40)
    private String admissionType;

    @Column(name = "guardian_first_name", nullable = false, length = 100)
    private String guardianFirstName;

    @Column(name = "guardian_last_name", nullable = false, length = 100)
    private String guardianLastName;

    /** RELATIONSHIP code set code. */
    @Column(name = "guardian_relationship", nullable = false, length = 40)
    private String guardianRelationship;

    @Column(name = "guardian_phone", nullable = false, length = 20)
    private String guardianPhone;

    @Column(name = "guardian_email", nullable = false, length = 200)
    private String guardianEmail;

    /** The pipeline version this application follows. */
    @Column(name = "pipeline_id", nullable = false)
    private UUID pipelineId;

    @Column(name = "stage_id", nullable = false, length = 60)
    private String stageId;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false, length = 20)
    private Status status;

    @Column(name = "doc_birth_certificate", nullable = false)
    private boolean docBirthCertificate;

    @Column(name = "doc_report_card", nullable = false)
    private boolean docReportCard;

    @Column(name = "doc_passport_photo", nullable = false)
    private boolean docPassportPhoto;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_status", nullable = false, length = 10)
    private PaymentStatus paymentStatus;

    @Column(name = "payment_by", length = 200)
    private String paymentBy;

    @Column(name = "payment_at")
    private LocalDateTime paymentAt;

    @Column(name = "payment_note", length = 300)
    private String paymentNote;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "result", columnDefinition = "jsonb")
    private TestResult result;

    @Column(name = "student_id")
    private UUID studentId;

    // ---- Offer: the guardian answers through a private link in the offer email

    /** SHA-256 of the private link's token; the token itself is only ever in the email. */
    @Column(name = "offer_token_hash", length = 64)
    private String offerTokenHash;

    @Column(name = "offer_issued_at")
    private LocalDateTime offerIssuedAt;

    /** Last day the guardian can answer through the link. */
    @Column(name = "offer_respond_by")
    private LocalDate offerRespondBy;

    /** Wrong date-of-birth checks on the link; it locks at {@code OfferPortalService.MAX_FAILED_CHECKS}. */
    @Column(name = "offer_failed_checks")
    private Integer offerFailedChecks;

    @Column(name = "offer_answered_at")
    private LocalDateTime offerAnsweredAt;

    @Enumerated(EnumType.STRING)
    @Column(name = "offer_answered_via", length = 20)
    private OfferChannel offerAnsweredVia;

    /** The guardian's name (link) or the staff member who recorded the answer. */
    @Column(name = "offer_answered_by", length = 200)
    private String offerAnsweredBy;

    /** Staff: how the guardian answered. Guardian: their reason for declining, if given. */
    @Column(name = "offer_answer_note", length = 500)
    private String offerAnswerNote;

    /** When the "please answer by" reminder was emailed (once per link). */
    @Column(name = "offer_reminder_sent_at")
    private LocalDateTime offerReminderSentAt;

    /** When the respond-by date passed without an answer. The seat is free again; a new link extends the offer. */
    @Column(name = "offer_lapsed_at")
    private LocalDateTime offerLapsedAt;

    // ---- Entrance test exemption (School Admin, with a reason): transfers, siblings, staff children

    /** {@link TestExemption} code; null when the applicant sits the test. */
    @Column(name = "test_exempt_kind", length = 30)
    private String testExemptKind;

    @Column(name = "test_exempt_reason", length = 500)
    private String testExemptReason;

    @Column(name = "test_exempt_by", length = 200)
    private String testExemptBy;

    @Column(name = "test_exempt_at")
    private LocalDateTime testExemptAt;

    @Column(name = "closed_reason", length = 500)
    private String closedReason;

    @Column(name = "created_by")
    private UUID createdBy;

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

    /** How the guardian's answer to the offer reached the school. */
    public enum OfferChannel { GUARDIAN_LINK, STAFF }

    public int failedOfferChecks() {
        return offerFailedChecks == null ? 0 : offerFailedChecks;
    }

    public boolean isClosed() {
        return status == Status.NOT_ADMITTED || status == Status.WITHDRAWN || status == Status.DECLINED || status == Status.ENROLLED;
    }

    public boolean isTestExempt() {
        return testExemptAt != null;
    }

    /** An offer whose respond-by date has passed without an answer no longer holds a seat. */
    public boolean offerLapsed(java.time.LocalDate today) {
        return status == Status.OFFERED && offerRespondBy != null && today.isAfter(offerRespondBy);
    }

    public boolean documentsComplete() {
        return docBirthCertificate && docReportCard && docPassportPhoto;
    }
}
