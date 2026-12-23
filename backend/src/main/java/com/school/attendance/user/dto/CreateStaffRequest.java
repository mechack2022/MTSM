package com.school.attendance.user.dto;

import com.school.attendance.common.validation.NigerianPhone;
import com.school.attendance.common.validation.AgeRange;
import com.school.attendance.user.entity.NextOfKin;
import com.school.attendance.user.entity.SchoolSection;
import com.school.attendance.user.entity.StaffRole;
import jakarta.validation.constraints.*;
import lombok.*;

import java.time.LocalDate;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CreateStaffRequest {

    @NotBlank(message = "Email is required")
    @Email(message = "Invalid email format")
    private String email;

    @NotBlank(message = "First name is required")
    private String firstName;

    @NotBlank(message = "Last name is required")
    private String lastName;

    @NigerianPhone
    private String phone;

    @NotNull(message = "School section is required")
    private SchoolSection schoolSection;

    @NotNull(message = "Primary role is required")
    private StaffRole primaryRole;

    /** What the login can do. Empty: suggested from the job title (never School Admin). */
    private com.school.attendance.user.entity.AccessRole accessRole;

    /** STAFF_DEPARTMENT code set code. */
    @Pattern(regexp = "^[A-Z][A-Z0-9_]{0,39}$", message = "Department must be a code set code (UPPER_SNAKE_CASE)")
    private String department;

    /** QUALIFICATION code set code. */
    @Pattern(regexp = "^[A-Z][A-Z0-9_]{0,39}$", message = "Qualification must be a code set code (UPPER_SNAKE_CASE)")
    private String highestQualification;

    private String trcnLicenseNumber;

    @Past(message = "Date of birth must be in the past")
    @AgeRange(min = 18, max = 70, message = "Staff member must be between 18 and 70 years old")
    private LocalDate dateOfBirth;

    /** GENDER code set code. */
    @Pattern(regexp = "^[A-Z][A-Z0-9_]{0,39}$", message = "Gender must be a code set code (UPPER_SNAKE_CASE)")
    private String gender;

    @jakarta.validation.Valid
    private NextOfKin nextOfKin;

    @NotBlank(message = "Employment type is required")
    /** EMPLOYMENT_TYPE code set code. */
    @Pattern(regexp = "^[A-Z][A-Z0-9_]{0,39}$", message = "Employment type must be a code set code (UPPER_SNAKE_CASE)")
    private String employmentType;

    @NotBlank(message = "Employment status is required")
    @Pattern(regexp = "^(ACTIVE|INACTIVE|SUSPENDED|TERMINATED|ON_LEAVE)$",
             message = "Invalid employment status")
    private String employmentStatus;

    private Boolean sendInvitationEmail;

    /** The day they started at the school (staff attendance counts from then). Empty: the day they are added. */
    private LocalDate dateOfEmployment;
}
