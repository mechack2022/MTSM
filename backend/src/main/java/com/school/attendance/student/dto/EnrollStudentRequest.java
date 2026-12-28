package com.school.attendance.student.dto;

import com.school.attendance.common.validation.NigerianPhone;
import com.school.attendance.user.entity.SchoolSection;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import lombok.Data;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/**
 * Enroll-new-student form. Code-set-backed fields carry the code value's {@code code}
 * (e.g. gender = "MALE") and are validated against the tenant's published code sets.
 */
@Data
public class EnrollStudentRequest {

    // ---- Section I: academic placement
    @NotNull(message = "Academic tier is required")
    private SchoolSection schoolSection;

    /** Set when enrolling an admitted applicant ("Confirm enrol"); the application is linked in the same transaction. */
    private UUID admissionApplicationId;

    @NotNull(message = "Classroom arm is required")
    private UUID classArmId;

    @NotNull(message = "Academic session is required")
    private UUID academicSessionId;

    @NotNull(message = "Academic term is required")
    private UUID academicTermId;

    private String residencyStatus;
    private String transportMode;
    private String sssDepartment;
    private String mealPlan;
    private String napSchedule;
    private String attendanceSchedule;

    // ---- Section II: bio-data
    @NotBlank(message = "First name is required")
    @Size(max = 100)
    private String firstName;

    @NotBlank(message = "Surname is required")
    @Size(max = 100)
    private String lastName;

    @NotBlank(message = "Gender is required")
    private String gender;

    @NotNull(message = "Date of birth is required")
    @Past(message = "Date of birth must be in the past")
    private LocalDate dateOfBirth;

    /** Key returned by POST /api/v1/files/images?category=STUDENT_PHOTO. */
    @Size(max = 300)
    private String photoKey;

    @Pattern(regexp = "^$|^\\d{11}$", message = "NIN must be 11 digits")
    private String nin;

    private String stateOfOriginId;
    private String lgaId;
    private String bloodGroup;
    private String genotype;
    private String religion;
    @NotBlank(message = "Nationality is required")
    private String nationality;

    @NotBlank(message = "Admission type is required")
    private String admissionType;

    /**
     * Direct enrolment only (no admission application): how the learner is joining. Required
     * then; through admissions it is set to ADMISSIONS automatically.
     */
    private com.school.attendance.student.entity.JoiningRoute joiningRoute;

    /** Previous school, placement letter, or the reason for a special placement (required for that one). */
    @jakarta.validation.constraints.Size(max = 300, message = "Keep the note under 300 characters")
    private String joiningNote;

    /**
     * The number the school already gave the learner: required for an existing learner,
     * optional for a returning one. Ignored for other routes (a new number is generated).
     */
    @jakarta.validation.constraints.Size(max = 40, message = "Keep the admission number under 40 characters")
    private String existingAdmissionNumber;

    /**
     * Existing learner only: the day they started in this class, when earlier than today (a school
     * joining the system mid-term). Between the first day of the term they join and today. Empty:
     * the enrolment day. Their registers and figures count from this day.
     */
    private LocalDate classStartDate;

    /** The school confirmed this is a different child from a learner with the same name and date of birth. */
    private boolean confirmNotDuplicate;

    // ---- Section III: guardian & contacts
    @NotNull(message = "Primary guardian details are required")
    @Valid
    private GuardianDetails guardian;

    @NigerianPhone
    private String emergencyContactPhone;
    private String emergencyContactRelationship;

    @NotBlank(message = "Residential address is required")
    @Size(max = 500)
    private String residentialAddress;

    private List<String> medicalConditions;
    private List<String> allergies;
    private List<String> immunizations;

    @Size(max = 1000)
    private String medicalNotes;

    @Data
    public static class GuardianDetails {
        // Name and phone may be blank when the email already has a parent account: they come
        // from that account (GuardianAccountService.complete). Otherwise they are required.
        @Size(max = 100)
        private String firstName;

        @Size(max = 100)
        private String lastName;

        @NotBlank(message = "Guardian email is required")
        @Email(message = "Guardian email is invalid")
        private String email;

        @NigerianPhone
        private String phone;

        @NotBlank(message = "Guardian relationship is required")
        private String relationship;
    }
}
