package com.school.attendance.student.dto;

import com.school.attendance.user.entity.SchoolSection;
import lombok.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class StudentResponse {
    private UUID id;
    private UUID tenantId;
    private UUID schoolId;
    private String admissionNumber;

    private SchoolSection schoolSection;
    private UUID classArmId;
    private String classArmName;
    private UUID academicSessionId;
    private UUID academicTermId;
    private String residencyStatus;
    private String transportMode;
    private String sssDepartment;
    private String mealPlan;
    private String napSchedule;
    private String attendanceSchedule;

    private String firstName;
    private String lastName;
    private String fullName;
    private String gender;
    private LocalDate dateOfBirth;
    private String nin;
    private String photoKey;
    /** Short-lived presigned URL for the photo (null if none). */
    private String photoUrl;
    private String stateOfOriginId;
    private String lgaId;
    private String bloodGroup;
    private String genotype;
    private String religion;
    private String nationality;
    private String admissionType;
    private String joiningRoute;
    private String joiningRouteLabel;
    private String joiningNote;

    /** First day in their class here: registers and figures count from it (single-learner responses only). */
    private java.time.LocalDate inClassSince;

    /**
     * Set when the school may still move an existing learner's start (they joined this term and
     * haven't changed class): the earliest and latest dates allowed. Null otherwise.
     */
    private java.time.LocalDate inClassSinceEarliest;
    private java.time.LocalDate inClassSinceLatest;

    private GuardianSummary guardian;
    private String emergencyContactPhone;
    private String emergencyContactRelationship;
    private String residentialAddress;

    private List<String> medicalConditions;
    private List<String> allergies;
    private List<String> immunizations;
    private String medicalNotes;

    /** All current guardians, primary first. {@link #guardian} is the primary one. */
    private List<GuardianSummary> guardians;

    private String status;
    private String archiveReason;
    private String archiveNote;
    private LocalDateTime archivedAt;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class GuardianSummary {
        /** student_guardians.id: identifies this learner-guardian link in guardian endpoints. */
        private UUID linkId;
        private UUID userId;
        private Boolean primary;
        private LocalDateTime linkedAt;
        /** Set on removed links (guardian history). */
        private LocalDateTime unlinkedAt;
        private String unlinkReason;
        private String fullName;
        private String email;
        private String phone;
        private String relationship;
        private Boolean emailVerified;
        /** true when this enrollment created the guardian's account (verification email sent). */
        private Boolean accountCreated;

        /** Their login was made but not emailed yet (learner import); "Send guardian logins" sends it. */
        private Boolean loginPending;
        /** The guardian has signed in, so only they can change their name, phone and email. */
        private Boolean managesOwnDetails;
    }
}
