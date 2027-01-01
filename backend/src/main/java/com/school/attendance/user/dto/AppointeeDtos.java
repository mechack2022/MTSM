package com.school.attendance.user.dto;

import com.school.attendance.common.validation.NigerianPhone;
import com.school.attendance.user.entity.StaffRole;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/** The tenant admin's Staff & Appointees page. */
public final class AppointeeDtos {

    private AppointeeDtos() {}

    /**
     * @param kind      STAFF, or SCHOOL_ADMIN for the person the tenant named as the school's head
     * @param appointee a leadership post the tenant admin manages; false: the school's own staff, shown only
     * @param status    ACTIVE, PENDING (never signed in), ON_LEAVE, SUSPENDED, INACTIVE or TERMINATED
     */
    public record Person(UUID id, String kind, boolean appointee, String name, String email, String phone,
                         String job, String jobLabel, String accessLabel, UUID schoolId, String school,
                         String staffNumber, String status, LocalDateTime invitedAt) {}

    /** @param led someone working there is its Principal or Head Teacher */
    public record Campus(UUID id, String name, boolean led, List<String> jobs) {}

    /** @param accessLabel what the login can do */
    public record Job(String code, String label, String accessLabel) {}

    public record Overview(List<Person> people, List<Campus> campuses, List<Job> jobs) {}

    public record Appoint(@NotBlank(message = "Enter the full name") @Size(max = 200) String fullName,
                          @NotBlank(message = "Enter the email") @Email(message = "Invalid email format") @Size(max = 100) String email,
                          @NotBlank(message = "Enter the phone number") @NigerianPhone String phone,
                          @NotNull(message = "Choose the campus") UUID schoolId,
                          @NotNull(message = "Choose the office") StaffRole job) {}

    /** Someone already on a school's staff takes an office, at their own campus or another. */
    public record AppointExisting(@NotNull(message = "Choose the campus") UUID schoolId,
                                  @NotNull(message = "Choose the office") StaffRole job) {}

    public record Edit(@NotBlank(message = "Enter the full name") @Size(max = 200) String fullName,
                       @NotBlank(message = "Enter the email") @Email(message = "Invalid email format") @Size(max = 100) String email,
                       @NigerianPhone String phone,
                       @NotNull(message = "Choose the office") StaffRole job) {}

    public record Reassign(@NotNull(message = "Choose the campus") UUID schoolId,
                           @NotNull(message = "Choose the office") StaffRole job,
                           @Size(max = 1000, message = "The note is too long") String note,
                           boolean emailThem) {}

    /** @param emailSent whether the login email went out; null when none was due */
    public record Result(Person person, Boolean emailSent) {}
}
