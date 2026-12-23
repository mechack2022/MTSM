package com.school.attendance.admission.dto;

import com.school.attendance.admission.entity.AdmissionIntake;
import com.school.attendance.admission.entity.AdmissionQuestion;
import com.school.attendance.admission.entity.EntranceTestPaper;
import com.school.attendance.admission.entity.PipelineStage;
import com.school.attendance.admission.entity.TestSection;
import com.school.attendance.common.validation.NigerianPhone;
import com.school.attendance.user.entity.SchoolSection;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;

/** Request bodies for the admissions and entrance-test API. */
public final class AdmissionRequests {

    private AdmissionRequests() {}

    // ---- Pipeline -------------------------------------------------------------

    public record PublishPipeline(
            @NotEmpty(message = "Add at least one stage") List<PipelineStage> stages,
            @Size(max = 500) String note) {}

    // ---- Intakes --------------------------------------------------------------

    public record SaveIntake(
            /**
             * Optional words added to the name, e.g. "Second batch". The name itself is built from
             * the session and joining term.
             */
            @Size(max = 60, message = "Keep the label under 60 characters") String label,
            /** A session of the school's academic calendar. */
            @NotNull(message = "Pick the session applicants join") UUID sessionId,
            /** The term applicants start in; defaults to the session's first term. */
            UUID termId,
            @NotEmpty(message = "Pick at least one tier") List<SchoolSection> sections,
            /** Required unless legacy. */
            LocalDate opensOn,
            LocalDate closesOn,
            @NotNull(message = "Status is required") AdmissionIntake.Status status,
            /** Seats per class, e.g. {"JSS 1": 120}. A class left out has no limit. */
            java.util.Map<String, @Min(value = 0, message = "Seats cannot be negative") @Max(value = 5000, message = "Seats cannot be more than 5000") Integer> seats,
            /** Offer freed seats to the top of the waiting list automatically. */
            Boolean autoOffer,
            /** Records from before the system: any session, no dates, seats or tests. */
            Boolean legacy) {}

    // ---- Question bank --------------------------------------------------------

    public record SaveQuestion(
            @NotBlank(message = "Subject is required") @Size(max = 10) String subject,
            @NotNull(message = "Tier is required") SchoolSection section,
            @NotBlank(message = "Class is required") @Size(max = 40) String level,
            @NotNull(message = "Question type is required") AdmissionQuestion.Type type,
            @NotBlank(message = "Question text is required") @Size(max = 2000) String text,
            @NotNull List<@Valid Option> options,
            @NotEmpty(message = "Pick the correct option") List<String> correct,
            @Min(value = 1, message = "Marks must be at least 1") @Max(value = 20, message = "Marks cannot be more than 20") int marks,
            @NotNull(message = "Difficulty is required") AdmissionQuestion.Difficulty difficulty,
            /** Save without sending for approval (schools) or without making it live (tenant). */
            boolean draft) {}

    public record Option(@NotBlank(message = "Option id is required") @Size(max = 60) String id,
                         @NotBlank(message = "Fill in every option") @Size(max = 500) String text) {}

    /** APPROVED, DRAFT (returned to the author with a note) or RETIRED. */
    public record ReviewQuestion(@NotNull AdmissionQuestion.Status status, @Size(max = 500) String note) {}

    /** Approve every question awaiting approval; {@code section} null means every tier. */
    public record ApproveAll(SchoolSection section) {}

    // ---- Applications ---------------------------------------------------------

    public record RegisterApplicant(
            @NotNull(message = "Intake is required") UUID intakeId,
            @NotNull(message = "Tier is required") SchoolSection section,
            @NotBlank(message = "Class is required") @Size(max = 40) String level,
            @NotBlank(message = "First name is required") @Size(max = 100) String firstName,
            @NotBlank(message = "Last name is required") @Size(max = 100) String lastName,
            @NotNull(message = "Date of birth is required") @Past(message = "Date of birth must be in the past") LocalDate dateOfBirth,
            @NotBlank(message = "Gender is required") String gender,
            @Size(max = 200) String priorSchool,
            @NotBlank(message = "Admission type is required") String admissionType,
            @NotNull @Valid Guardian guardian,
            @NotNull Documents documents) {}

    /** Correct an applicant's details after registering. The intake and the documents are not changed here. */
    public record UpdateApplicant(
            @NotNull(message = "Tier is required") SchoolSection section,
            @NotBlank(message = "Class is required") @Size(max = 40) String level,
            @NotBlank(message = "First name is required") @Size(max = 100) String firstName,
            @NotBlank(message = "Last name is required") @Size(max = 100) String lastName,
            @NotNull(message = "Date of birth is required") @Past(message = "Date of birth must be in the past") LocalDate dateOfBirth,
            @NotBlank(message = "Gender is required") String gender,
            @Size(max = 200) String priorSchool,
            @NotBlank(message = "Admission type is required") String admissionType,
            @NotNull @Valid Guardian guardian) {}

    /**
     * Name and phone may be left blank when the email already has a parent account: they come
     * from that account (see GuardianLookupService). Otherwise they are required.
     */
    public record Guardian(
            @Size(max = 100) String firstName,
            @Size(max = 100) String lastName,
            @NotBlank(message = "Relationship is required") String relationship,
            @NigerianPhone String phone,
            @NotBlank(message = "Guardian email is required") @Email(message = "Enter a valid email") @Size(max = 200) String email) {}

    public record Documents(boolean birthCertificate, boolean reportCard, boolean passportPhoto) {}

    /**
     * Staff fallback when the guardian cannot use the link (no email, answered in person).
     * The note says how the guardian answered.
     */
    public record OfferAnswer(boolean accepted,
                              @NotBlank(message = "Say how the guardian gave their answer") @Size(max = 500) String note) {}

    /** Issue or re-send the offer. {@code respondBy} defaults to 14 days from today. */
    public record IssueOffer(LocalDate respondBy) {}

    /** The guardian's answer through the private link. */
    public record OfferResponse(@NotNull(message = "Enter the child's date of birth") LocalDate dateOfBirth,
                                boolean accept,
                                @Size(max = 500) String reason) {}

    public record Payment(boolean paid, @Size(max = 300) String note) {}

    /** School Admin: skip the entrance test. {@code kind}: TRANSFER, SIBLING, STAFF_CHILD or OTHER. */
    public record Exempt(@NotBlank(message = "Pick why the applicant is exempt") String kind,
                         @NotBlank(message = "Give the reason for the exemption") @Size(max = 500) String reason) {}

    /** Move a candidate to another scheduled paper (new date, or a resit). */
    public record Reschedule(@NotNull(message = "Pick the new test paper") UUID paperId,
                             @NotBlank(message = "Give the reason for the new test date") @Size(max = 500) String reason) {}

    public record Reason(@NotBlank(message = "Give a reason") @Size(max = 500) String reason) {}

    public record Message(
            @NotBlank(message = "Subject is required") @Size(max = 200) String subject,
            @NotBlank(message = "Message is required") @Size(max = 4000) String body) {}

    // ---- Test papers ----------------------------------------------------------

    public record SavePaper(
            @NotNull(message = "Intake is required") UUID intakeId,
            /**
             * Optional words added to the name, e.g. "Resit" or "Saturday sitting". The name itself is
             * built from the class and the intake ("JSS 1 Entrance Test – 2026/2027 First Term").
             */
            @Size(max = 60, message = "Keep the label under 60 characters") String label,
            @NotNull(message = "Tier is required") SchoolSection section,
            @NotBlank(message = "Class is required") @Size(max = 40) String level,
            @NotNull(message = "Mode is required") EntranceTestPaper.Mode mode,
            @NotNull(message = "Venue is required") EntranceTestPaper.Venue venue,
            @NotNull(message = "Test date is required") LocalDate testDate,
            @NotNull(message = "Start time is required") LocalTime startTime,
            @Min(value = 10, message = "The test must be at least 10 minutes") @Max(value = 300, message = "The test cannot be longer than 5 hours") int durationMinutes,
            @Size(max = 2000) String instructions,
            @Min(value = 1, message = "Pass mark must be between 1 and 100") @Max(value = 100, message = "Pass mark must be between 1 and 100") int passMark,
            boolean shuffle,
            @NotNull List<TestSection> sections) {}

    public record PaperStatus(@NotNull EntranceTestPaper.Status status) {}

    public record Schedule(@NotEmpty(message = "Pick at least one applicant") List<UUID> applicationIds) {}

    /** Paper tests: one subject's score for one candidate. {@code score} null clears it. */
    public record PaperScore(@NotBlank String sectionId, @Min(0) Integer score) {}

    /** Publishing is final, so the client must send the word PUBLISH. */
    public record PublishResults(@NotBlank String confirm) {}

    // ---- Exam portal (candidates) ---------------------------------------------

    public record ExamLogin(
            @NotBlank(message = "Enter the candidate number") @Size(max = 30) String candidateNo,
            @NotBlank(message = "Enter the access code") @Size(max = 12) String accessCode,
            @Size(max = 6) String pin) {}

    public record ExamAnswer(@NotNull UUID questionId, @NotNull @Size(max = 10) List<@Size(max = 60) String> optionIds) {}
}
