package com.school.attendance.family.dto;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/**
 * What the parent and guardian pages read. Values are ready to show: code-set codes are
 * turned into the school's labels, state and LGA ids into names. Fields the school has
 * not filled in are null (lists are empty).
 */
public final class FamilyDtos {

    private FamilyDtos() {}

    /** One of the signed-in guardian's children: enough for the child switcher and banners. */
    public record ChildSummary(
            UUID id,
            String firstName,
            String lastName,
            String fullName,
            String gender,
            LocalDate dateOfBirth,
            String photoUrl,
            String admissionNumber,
            UUID schoolId,
            String schoolName,
            /** Early Years, Primary, Junior Secondary, Senior Secondary */
            String section,
            UUID classArmId,
            /** e.g. "JSS 2 Gold" */
            String classArm,
            /** How the signed-in guardian is related to this child, e.g. Mother */
            String relationship,
            /** True when the signed-in guardian is this child's main contact */
            boolean primaryContact,
            /** When the guardian told this school the child has left (still open), else null */
            java.time.LocalDateTime leavingReportedAt,
            /**
             * Other children of this guardian, at another school, with the same name and date of
             * birth: maybe the same child enrolled twice after a move. Only the parent sees this.
             */
            List<UUID> possiblySameAs) {}

    /** What the parent takes to a new school: the child's details from this school, at the parent's request. */
    public record TransferPack(
            ChildSummary child,
            About about,
            SchoolDetails school,
            Health health,
            TermGlance term,
            /** Report cards this school emailed to the family (the parent attaches them) */
            List<ReportCardSent> reportCards,
            java.time.LocalDateTime generatedAt) {}

    public record ReportCardSent(String term, String session, String classArm, java.time.LocalDateTime sentAt, String sentTo) {}

    public record LeavingRequest(@jakarta.validation.constraints.Size(max = 500) String note) {}

    /** Everything the Child Profile page shows, for one child. */
    public record ChildProfile(
            ChildSummary child,
            About about,
            SchoolDetails school,
            Health health,
            Family family,
            TermGlance term) {}

    public record About(
            String fullName,
            LocalDate dateOfBirth,
            String gender,
            String nationality,
            String stateOfOrigin,
            String lga,
            String religion,
            String homeAddress) {}

    public record SchoolDetails(
            String schoolName,
            String section,
            String classArm,
            String admissionNumber,
            String admissionType,
            ClassTeacher classTeacher,
            /** First day at this school: the start of the learner's first class placement */
            LocalDate enrolledOn,
            String residency,
            String transport,
            String mealPlan,
            /** Early Years only */
            String napSchedule,
            String attendanceSchedule,
            /** Senior Secondary only, e.g. Science */
            String sssDepartment) {}

    /** The class teacher of the child's class; null when none is assigned. */
    public record ClassTeacher(String name, String phone, String email) {}

    public record Health(
            String bloodGroup,
            String genotype,
            List<String> allergies,
            List<String> conditions,
            List<String> immunizations,
            String medicalNotes) {}

    public record Family(List<Guardian> guardians, EmergencyContact emergencyContact) {}

    /** A guardian on file for the child. {@code you} marks the signed-in guardian. */
    public record Guardian(String name, String relationship, String phone, String email, boolean primary, boolean you) {}

    public record EmergencyContact(String phone, String relationship) {}

    /** The current (or last) term's attendance so far; rate is null when no register has been marked. */
    public record TermGlance(String term, String session, Attendance attendance) {}

    public record Attendance(long present, long late, long absent, long excused, long marked, Integer rate) {}

    /** The signed-in guardian's own details (one account for all their schools). */
    public record MyAccount(String firstName, String lastName, String fullName, String email, String phone, boolean emailVerified) {}

    public record UpdateMyAccount(
            @jakarta.validation.constraints.NotBlank(message = "First name is required") String firstName,
            @jakarta.validation.constraints.NotBlank(message = "Surname is required") String lastName,
            @jakarta.validation.constraints.NotBlank(message = "Email is required") @jakarta.validation.constraints.Email(message = "Enter a valid email") String email,
            @jakarta.validation.constraints.NotBlank(message = "Phone number is required") String phone) {}
}
