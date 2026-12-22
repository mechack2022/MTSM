package com.school.attendance.admission.dto;

import com.school.attendance.admission.entity.*;
import com.school.attendance.admission.service.TestScoring;
import com.school.attendance.user.entity.SchoolSection;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Response bodies for the admissions and entrance-test API. */
public final class AdmissionResponses {

    private AdmissionResponses() {}

    public record Pipeline(UUID id, int version, List<PipelineStage> stages, String note,
                           LocalDateTime publishedAt, String publishedByName) {
        public static Pipeline of(AdmissionPipeline p) {
            return new Pipeline(p.getId(), p.getVersion(), p.getStages(), p.getNote(), p.getPublishedAt(), p.getPublishedByName());
        }
    }

    /**
     * {@code sessionId} null means the intake was made before intakes were linked to the calendar:
     * it still works, and must be given a session when next edited.
     */
    public record Intake(UUID id, String name, String label, String session, UUID sessionId, String sessionStatus,
                         UUID termId, String termName, LocalDate termStart, LocalDate termEnd,
                         List<SchoolSection> sections, LocalDate opensOn, LocalDate closesOn, AdmissionIntake.Status status,
                         Map<String, Integer> seats, boolean autoOffer, boolean legacy) {
        public static Intake of(AdmissionIntake i, com.school.attendance.academiccalendar.entity.AcademicSession s,
                                com.school.attendance.academiccalendar.entity.AcademicTerm t) {
            return new Intake(i.getId(), i.getName(), i.getLabel(), i.getSession(), i.getSessionId(), s == null ? null : s.getStatus().name(),
                    i.getTermId(), t == null ? null : t.getName(), t == null ? null : t.getStartDate(), t == null ? null : t.getEndDate(),
                    i.getSections(), i.getOpensOn(), i.getClosesOn(), i.getStatus(),
                    i.getSeats() == null ? Map.of() : Map.copyOf(i.getSeats()), i.isAutoOffer(), i.isLegacy());
        }
    }

    /** Seats and waiting list of every class in one intake. */
    public record IntakeSeats(UUID intakeId, List<com.school.attendance.admission.service.AdmissionSeats.ClassSeats> classes) {}

    /** Staff view of a bank question, correct answer included. */
    /** {@code skippedNoClass}: pending questions left alone because they have no class yet. */
    public record ApproveAllResult(int approved, int skippedNoClass) {}

    public record Question(UUID id, String subject, SchoolSection section, String level, AdmissionQuestion.Type type, String text,
                           List<AdmissionQuestion.Option> options, List<String> correct, int marks,
                           AdmissionQuestion.Difficulty difficulty, AdmissionQuestion.Status status,
                           String author, UUID authorSchoolId, String authorSchool, String reviewNote, LocalDateTime createdAt) {
        public static Question of(AdmissionQuestion q) {
            return new Question(q.getId(), q.getSubject(), q.getSection(), q.getLevel(), q.getType(), q.getText(), q.getOptions(), q.getCorrect(),
                    q.getMarks(), q.getDifficulty(), q.getStatus(), q.getAuthorName(), q.getAuthorSchoolId(), q.getAuthorSchoolName(),
                    q.getReviewNote(), q.getCreatedAt());
        }
    }

    public record Paper(UUID id, UUID intakeId, String name, String label, SchoolSection section, String level,
                        EntranceTestPaper.Mode mode, EntranceTestPaper.Venue venue, LocalDate testDate, LocalTime startTime,
                        int durationMinutes, String instructions, int passMark, boolean shuffle,
                        EntranceTestPaper.Status status, String invigilatorPin, List<TestSection> sections,
                        int maxMarks, long candidates, List<String> problems,
                        LocalDateTime resultsPublishedAt, String resultsPublishedBy) {}

    public record Payment(AdmissionApplication.PaymentStatus status, String by, LocalDateTime at, String note) {}

    public record Guardian(String firstName, String lastName, String relationship, String phone, String email) {}

    public record Documents(boolean birthCertificate, boolean reportCard, boolean passportPhoto) {}

    /**
     * A candidate's seat as staff see it. {@code accessCode} is only filled for
     * admissions managers; {@code score} is provisional until results are published.
     */
    public record Sitting(UUID id, UUID paperId, String candidateNo, String accessCode, CandidateSitting.Status status,
                          LocalDateTime startedAt, LocalDateTime submittedAt, boolean autoSubmitted, int tabSwitches,
                          Map<String, Integer> paperScores, Score score, List<Attempt> previousAttempts) {}

    /** An earlier attempt kept when the candidate was moved or allowed a resit (answers stay on the server). */
    public record Attempt(String kind, UUID paperId, String paperName, String candidateNo, CandidateSitting.Status status,
                          LocalDateTime submittedAt, String reason, String by, LocalDateTime at) {}

    public record Score(int total, int max, int pct, boolean pending, List<SubjectScore> bySection) {
        public static Score of(TestScoring.Score s) {
            return new Score(s.total(), s.max(), s.pct(), s.pending(), s.bySection().stream()
                    .map(b -> new SubjectScore(b.sectionId(), b.subject(), b.score(), b.max(), b.pending())).toList());
        }
    }

    public record SubjectScore(String sectionId, String subject, int score, int max, boolean pending) {}

    public record Application(UUID id, String ref, UUID intakeId, SchoolSection section, String level,
                              String firstName, String lastName, LocalDate dateOfBirth, String gender, String priorSchool,
                              String admissionType, Guardian guardian, UUID pipelineId, String stageId, String stageName,
                              PipelineStage.Type stageType, AdmissionApplication.Status status, Documents documents,
                              Payment payment, TestResult result, Sitting sitting, UUID studentId, String closedReason,
                              LocalDateTime createdAt, Offer offer, Exemption exemption, Integer waitlistPosition) {}

    /** Set when the School Admin exempted the applicant from the entrance test. */
    public record Exemption(String kind, String label, String reason, String by, LocalDateTime at) {}

    /**
     * The offer and the guardian's answer; null before an offer is issued. {@code linkState} is the
     * guardian link's state (OPEN, EXPIRED, LOCKED, ...); {@code answeredVia} GUARDIAN_LINK or STAFF.
     */
    public record Offer(LocalDateTime issuedAt, LocalDate respondBy, String linkState, int failedChecks,
                        LocalDateTime answeredAt, AdmissionApplication.OfferChannel answeredVia, String answeredBy, String note,
                        LocalDateTime reminderSentAt, LocalDateTime lapsedAt) {}

    public record Event(LocalDateTime at, String by, String icon, String text) {}

    public record Message(UUID id, LocalDateTime at, String by, AdmissionMessage.Channel channel, String to,
                          String subject, String body, AdmissionMessage.Status status) {}

    /** Everything the applicant page needs. {@code blocker} explains why "Move on" is disabled. */
    public record ApplicationDetail(Application application, List<PipelineStage> stages, String blocker,
                                    List<Event> events, List<Message> messages,
                                    com.school.attendance.admission.service.AdmissionSeats.ClassSeats seats,
                                    /* Why the guardian could not get a portal account at enrolment (e.g. phone used by another account); null when fine */
                                    String guardianAccountProblem) {}

    /** One candidate row on a paper's Candidates / Marking / Results tabs. */
    public record Candidate(UUID applicationId, String ref, String firstName, String lastName,
                            AdmissionApplication.Status applicationStatus, Sitting sitting, TestResult result) {}

    // ---- Exam portal ------------------------------------------------------------

    public record ExamLogin(String token) {}

    // ---- Offer portal (the guardian's private link) ---------------------------------

    /**
     * What the guardian's link shows. {@code state}: OPEN, ACCEPTED, DECLINED, EXPIRED, LOCKED or CLOSED;
     * {@code notice} explains any state other than OPEN.
     */
    public record OfferView(String schoolName, String childFirstName, String childLastName, String level, String intake,
                            String guardianFirstName, LocalDate respondBy, String state, String notice, LocalDateTime answeredAt) {}

    /** What the candidate's browser receives: no correct answers, no other candidates. */
    public record ExamSession(String candidateNo, String firstName, String paperName, String level, String instructions,
                              int durationMinutes, CandidateSitting.Status status, LocalDateTime startedAt,
                              LocalDateTime deadlineAt, LocalDateTime serverNow, List<String> subjects, int questionCount,
                              List<ExamSection> sections,
                              Map<String, List<String>> answers) {}

    public record ExamSection(String id, String subject, List<ExamQuestion> questions) {}

    public record ExamQuestion(UUID id, AdmissionQuestion.Type type, String text, List<AdmissionQuestion.Option> options, int marks) {}
}
