package com.school.attendance.student.dto;

import com.school.attendance.common.validation.NigerianPhone;
import jakarta.validation.constraints.*;
import lombok.Data;

import java.time.LocalDate;
import java.util.List;

/**
 * Edit-profile form. Sends the full set of editable fields (null clears an optional one).
 *
 * <p>Never editable here: admission number, school, tier, admission session/term and
 * admission type. Class arm, guardians and status have their own endpoints.</p>
 *
 * <p>Identity fields (names, date of birth, gender, and changing/removing an existing NIN)
 * may only be changed by a School Admin and need a {@link #reason}. Adding a NIN that was
 * empty is allowed for anyone who can edit.</p>
 */
@Data
public class UpdateStudentRequest {

    // ---- Identity (restricted)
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

    @Pattern(regexp = "^$|^\\d{11}$", message = "NIN must be 11 digits")
    private String nin;

    /** Required when any identity field changes. */
    @Size(max = 500)
    private String reason;

    // ---- Freely editable
    @Size(max = 300)
    private String photoKey;
    private String stateOfOriginId;
    private String lgaId;
    private String bloodGroup;
    private String genotype;
    private String religion;
    private String nationality;

    private String residencyStatus;
    private String transportMode;
    private String sssDepartment;
    private String mealPlan;
    private String napSchedule;
    private String attendanceSchedule;

    @NigerianPhone
    private String emergencyContactPhone;
    private String emergencyContactRelationship;
    @Size(max = 500)
    private String residentialAddress;

    private List<String> medicalConditions;
    private List<String> allergies;
    private List<String> immunizations;
    @Size(max = 1000)
    private String medicalNotes;
}
