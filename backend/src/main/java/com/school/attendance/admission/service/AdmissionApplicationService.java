package com.school.attendance.admission.service;

import com.school.attendance.admission.dto.AdmissionRequests;
import com.school.attendance.admission.entity.*;
import com.school.attendance.admission.entity.AdmissionApplication.PaymentStatus;
import com.school.attendance.admission.entity.AdmissionApplication.Status;
import com.school.attendance.admission.entity.PipelineStage.Type;
import com.school.attendance.admission.repository.AdmissionApplicationRepository;
import com.school.attendance.admission.repository.AdmissionPipelineRepository;
import com.school.attendance.codeset.service.CodeSetLookupService;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.common.exception.DuplicateResourceException;
import com.school.attendance.common.exception.ResourceNotFoundException;
import com.school.attendance.common.util.PhoneNumberValidator;
import com.school.attendance.school.repository.SchoolRepository;
import com.school.attendance.student.service.Actor;
import com.school.attendance.student.service.StudentAgePolicy;
import com.school.attendance.user.entity.SchoolSection;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Base64;
import java.util.Locale;
import java.util.List;
import java.util.UUID;

/**
 * Applicants and their way through the pipeline. Only the actions a stage allows can
 * run, and "move on" is refused while {@link PipelineRules#advanceBlocker} names a reason.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class AdmissionApplicationService {

    private final AdmissionApplicationRepository repository;
    private final AdmissionPipelineRepository pipelineRepository;
    private final AdmissionPipelineService pipelineService;
    private final AdmissionIntakeService intakeService;
    private final AdmissionJournal journal;
    private final SchoolRepository schoolRepository;
    private final CodeSetLookupService codeSets;

    // ---- Reads -------------------------------------------------------------------

    @Transactional(readOnly = true)
    public List<AdmissionApplication> list(UUID schoolId) {
        return repository.findBySchoolIdOrderByCreatedAtDesc(schoolId);
    }

    @Transactional(readOnly = true)
    public AdmissionApplication get(UUID id, UUID schoolId) {
        return repository.findByIdAndSchoolId(id, schoolId).orElseThrow(() -> new ResourceNotFoundException("Application not found"));
    }

    public AdmissionPipeline pipelineOf(AdmissionApplication a) {
        return pipelineRepository.findById(a.getPipelineId())
                .orElseThrow(() -> new IllegalStateException("Pipeline " + a.getPipelineId() + " is missing"));
    }

    public PipelineStage stageOf(AdmissionApplication a) {
        return PipelineRules.stage(pipelineOf(a).getStages(), a.getStageId()).orElse(null);
    }

    public String schoolName(UUID schoolId) {
        return schoolRepository.findById(schoolId).map(s -> s.getName()).orElse("The school");
    }

    // ---- Register ------------------------------------------------------------------

    public AdmissionApplication register(UUID tenantId, UUID schoolId, AdmissionRequests.RegisterApplicant r, Actor actor) {
        AdmissionIntake intake = intakeService.get(r.intakeId(), schoolId);
        if (intake.getStatus() != AdmissionIntake.Status.OPEN) throw new BusinessException(intake.getName() + " is not open for applications.");
        if (!intake.getSections().contains(r.section())) {
            throw new BusinessException(intake.getName() + " does not admit into " + r.section().getDisplayName() + ".");
        }
        StudentAgePolicy.requireAllowed(r.section(), r.dateOfBirth());
        codeSets.requireValidCode("GENDER", r.gender(), schoolId, "Gender");
        codeSets.requireValidCode("ADMISSION_TYPE", r.admissionType(), schoolId, "Admission type");
        codeSets.requireValidCode("RELATIONSHIP", r.guardian().relationship(), schoolId, "Guardian relationship");
        String phone = PhoneNumberValidator.validateAndFormat(r.guardian().phone());

        String first = r.firstName().trim();
        String last = r.lastName().trim();
        if (repository.existsActiveDuplicate(intake.getId(), first, last, r.dateOfBirth())) throw new DuplicateResourceException(first + " " + last + " has already applied in " + intake.getName() + ".");

        AdmissionPipeline pipeline = pipelineService.current(tenantId);
        PipelineStage firstStage = pipeline.activeStages().get(0);
        String year = intake.getSession().substring(0, 4);
        String prefix = "ADM-" + year + "-";
        long seq = repository.countRefs(schoolId, prefix + "%") + 1;

        AdmissionApplication a = repository.save(AdmissionApplication.builder()
                .tenantId(tenantId)
                .schoolId(schoolId)
                .intakeId(intake.getId())
                .ref(prefix + String.format("%04d", seq))
                .section(r.section())
                .level(AdmissionLevels.canonical(r.section(), r.level()))
                .firstName(first)
                .lastName(last)
                .dateOfBirth(r.dateOfBirth())
                .gender(r.gender())
                .priorSchool(blankToNull(r.priorSchool()))
                .admissionType(r.admissionType())
                .guardianFirstName(r.guardian().firstName().trim())
                .guardianLastName(r.guardian().lastName().trim())
                .guardianRelationship(r.guardian().relationship())
                .guardianPhone(phone)
                .guardianEmail(r.guardian().email().trim().toLowerCase())
                .pipelineId(pipeline.getId())
                .stageId(firstStage.id())
                .status(Status.IN_PROGRESS)
                .docBirthCertificate(r.documents().birthCertificate())
                .docReportCard(r.documents().reportCard())
                .docPassportPhoto(r.documents().passportPhoto())
                .paymentStatus(PaymentStatus.NOT_PAID)
                .createdBy(actor.userId())
                .build());
        journal.event(a, "person_add", "Application " + a.getRef() + " registered", actor);
        enterStage(a, firstStage);
        return a;
    }

    // ---- Stage actions -------------------------------------------------------------

    public AdmissionApplication setDocuments(UUID id, UUID schoolId, AdmissionRequests.Documents d, Actor actor) {
        AdmissionApplication a = open(id, schoolId);
        requireStage(a, Type.DOCUMENT_REVIEW, "Documents are checked at the document review stage.");
        a.setDocBirthCertificate(d.birthCertificate());
        a.setDocReportCard(d.reportCard());
        a.setDocPassportPhoto(d.passportPhoto());
        journal.event(a, "fact_check", "Document checklist updated", actor);
        return repository.save(a);
    }

    /** Moves the applicant to the next stage when nothing blocks it. */
    public AdmissionApplication advance(UUID id, UUID schoolId, Actor actor) {
        AdmissionApplication a = get(id, schoolId);
        AdmissionPipeline pipeline = pipelineOf(a);
        PipelineStage stage = PipelineRules.stage(pipeline.getStages(), a.getStageId()).orElse(null);
        String blocker = PipelineRules.advanceBlocker(a, stage);
        if (blocker != null) throw new BusinessException(blocker);
        PipelineStage next = PipelineRules.next(pipeline.getStages(), a.getStageId())
                .orElseThrow(() -> new BusinessException("This is the last stage."));
        a.setStageId(next.id());
        journal.event(a, icon(next.type()), "Moved to " + next.name(), actor);
        enterStage(a, next);
        return repository.save(a);
    }

    /** Days the guardian has to answer when no respond-by date is given. */
    static final int DEFAULT_OFFER_DAYS = 14;
    private static final DateTimeFormatter LONG_DATE = DateTimeFormatter.ofPattern("EEEE d MMMM yyyy", Locale.UK);
    private static final SecureRandom RANDOM = new SecureRandom();

    /** Where the guardian's offer link points (the web app, not the API). */
    @Value("${app.mail.app-url:http://localhost:3005}")
    private String appUrl;

    /**
     * Issues the offer and emails the guardian a private link to accept or decline it.
     * The school does not answer for the guardian (see {@link #recordOfferAnswer} for the fallback).
     */
    public AdmissionApplication issueOffer(UUID id, UUID schoolId, LocalDate respondBy, Actor actor) {
        AdmissionApplication a = open(id, schoolId);
        PipelineStage stage = requireStage(a, Type.OFFER, "Offers are issued at the admission offer stage.");
        if (a.getStatus() != Status.IN_PROGRESS) throw new BusinessException("An offer has already been issued.");
        LocalDate by = respondByOrDefault(respondBy);
        a.setStatus(Status.OFFERED);
        a.setOfferIssuedAt(LocalDateTime.now());
        String token = newOfferLink(a, by);
        journal.event(a, "mark_email_read", "Admission offer issued. The guardian can answer online until " + LONG_DATE.format(by) + ".", actor);
        String school = schoolName(schoolId);
        String lead = stage.message() == null || stage.message().isBlank()
                ? "We are pleased to offer " + a.getFirstName() + " admission into " + a.getLevel() + "."
                : PipelineRules.fill(stage.message(), a.getFirstName(), school) + " (Class: " + a.getLevel() + ")";
        journal.message(a, "Offer of admission", lead + "\n\n" + howToAnswer(a, by), linkText(token, a, by), school, actor);
        return repository.save(a);
    }

    /** A new private link (the old one stops working), e.g. the email was lost or the link expired or locked. */
    public AdmissionApplication resendOfferLink(UUID id, UUID schoolId, LocalDate respondBy, Actor actor) {
        AdmissionApplication a = open(id, schoolId);
        requireStage(a, Type.OFFER, "The offer link is sent at the admission offer stage.");
        if (a.getStatus() != Status.OFFERED) throw new BusinessException("The guardian has already answered the offer.");
        LocalDate by = respondBy == null && a.getOfferRespondBy() != null && !a.getOfferRespondBy().isBefore(LocalDate.now())
                ? a.getOfferRespondBy() : respondByOrDefault(respondBy);
        String token = newOfferLink(a, by);
        journal.event(a, "forward_to_inbox", "New offer link sent to the guardian (answer by " + LONG_DATE.format(by) + "). The old link no longer works.", actor);
        journal.message(a, "Offer of admission (new link)",
                "Here is a new link to answer the offer of admission for " + a.getFirstName() + " (" + a.getLevel() + "). Any earlier link no longer works.\n\n"
                        + howToAnswer(a, by), linkText(token, a, by), schoolName(schoolId), actor);
        return repository.save(a);
    }

    /**
     * Fallback for a guardian who cannot use the link (no email, answered in person or by letter).
     * The note records how they answered; the history shows it was recorded by staff.
     */
    public AdmissionApplication recordOfferAnswer(UUID id, UUID schoolId, boolean accepted, String note, Actor actor) {
        AdmissionApplication a = open(id, schoolId);
        requireStage(a, Type.OFFER, "The guardian's answer is recorded at the admission offer stage.");
        if (a.getStatus() != Status.OFFERED) throw new BusinessException("Issue the admission offer first.");
        String how = note == null ? "" : note.trim();
        if (how.isEmpty()) throw new BusinessException("Say how the guardian gave their answer.");
        answerOffer(a, accepted, AdmissionApplication.OfferChannel.STAFF, actor.name(), how);
        journal.event(a, accepted ? "thumb_up" : "thumb_down",
                (accepted ? "Guardian accepted the offer" : "Guardian declined the offer") + ", recorded by staff: " + how, actor);
        return repository.save(a);
    }

    /** Applies the guardian's answer; the link stops working once it is used. */
    static void answerOffer(AdmissionApplication a, boolean accepted, AdmissionApplication.OfferChannel via, String by, String note) {
        a.setStatus(accepted ? Status.ACCEPTED : Status.DECLINED);
        if (!accepted) a.setClosedReason("Guardian declined the offer");
        a.setOfferAnsweredAt(LocalDateTime.now());
        a.setOfferAnsweredVia(via);
        a.setOfferAnsweredBy(by);
        a.setOfferAnswerNote(note == null || note.isBlank() ? null : note.trim());
    }

    private static LocalDate respondByOrDefault(LocalDate respondBy) {
        LocalDate by = respondBy == null ? LocalDate.now().plusDays(DEFAULT_OFFER_DAYS) : respondBy;
        if (by.isBefore(LocalDate.now())) throw new BusinessException("The respond-by date cannot be in the past.");
        if (by.isAfter(LocalDate.now().plusDays(90))) throw new BusinessException("The respond-by date must be within 90 days.");
        return by;
    }

    private static String newOfferLink(AdmissionApplication a, LocalDate respondBy) {
        byte[] raw = new byte[32];
        RANDOM.nextBytes(raw);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
        a.setOfferTokenHash(ExamPortalService.sha256(token));
        a.setOfferRespondBy(respondBy);
        a.setOfferFailedChecks(0);
        return token;
    }

    /** Stored with the message, so staff can see what the guardian was told (without the link). */
    private static String howToAnswer(AdmissionApplication a, LocalDate by) {
        return "Please accept or decline the offer by " + LONG_DATE.format(by) + " using the private link in this email. "
                + "You will be asked for " + a.getFirstName() + "'s date of birth to confirm it is you.";
    }

    /** Only in the email itself. */
    private String linkText(String token, AdmissionApplication a, LocalDate by) {
        return "Answer the offer here:\n" + appUrl.replaceAll("/+$", "") + "/admission-offer/" + token
                + "\n\nThis link is for you only. Do not forward it. It works once and expires at the end of " + LONG_DATE.format(by) + ".";
    }

    public AdmissionApplication setPayment(UUID id, UUID schoolId, AdmissionRequests.Payment p, Actor actor) {
        AdmissionApplication a = open(id, schoolId);
        requireStage(a, Type.PAYMENT, "Payment is recorded at the payment stage.");
        String note = blankToNull(p.note());
        if (p.paid()) {
            a.setPaymentStatus(PaymentStatus.PAID);
            a.setPaymentBy(actor.name());
            a.setPaymentAt(LocalDateTime.now());
            a.setPaymentNote(note);
        } else {
            a.setPaymentStatus(PaymentStatus.NOT_PAID);
            a.setPaymentBy(null);
            a.setPaymentAt(null);
            a.setPaymentNote(null);
        }
        journal.event(a, "payments", p.paid() ? "Payment marked as received" + (note == null ? "" : " (" + note + ")") : "Payment mark removed", actor);
        return repository.save(a);
    }

    public AdmissionApplication withdraw(UUID id, UUID schoolId, String reason, Actor actor) {
        AdmissionApplication a = open(id, schoolId);
        a.setStatus(Status.WITHDRAWN);
        a.setClosedReason(reason.trim());
        journal.event(a, "block", "Application withdrawn: " + reason.trim(), actor);
        return repository.save(a);
    }

    public AdmissionMessage sendMessage(UUID id, UUID schoolId, AdmissionRequests.Message m, Actor actor) {
        AdmissionApplication a = get(id, schoolId);
        AdmissionMessage msg = journal.message(a, m.subject().trim(), m.body().trim(), schoolName(schoolId), actor);
        journal.event(a, "mail", "Message sent to guardian: " + m.subject().trim(), actor);
        return msg;
    }

    // ---- Enrolment (called by StudentService inside the enrolment transaction) ------

    /** Checks that the application may become a student now; returns it for {@link #markEnrolled}. */
    public AdmissionApplication requireReadyForEnrolment(UUID id, UUID schoolId, SchoolSection section, Actor actor) {
        if (!actor.schoolAdmin()) throw new BusinessException("Only the School Admin can confirm enrolment.");
        AdmissionApplication a = get(id, schoolId);
        if (a.getStatus() == Status.ENROLLED) throw new BusinessException("Application " + a.getRef() + " is already enrolled.");
        PipelineStage stage = stageOf(a);
        if (stage == null || stage.type() != Type.PLACEMENT) {
            throw new BusinessException("Application " + a.getRef() + " has not reached placement & enrolment yet.");
        }
        if (a.getStatus() != Status.ACCEPTED) throw new BusinessException("The offer for " + a.getRef() + " has not been accepted.");
        if (a.getSection() != section) {
            throw new BusinessException(a.getRef() + " applied for " + a.getSection().getDisplayName() + ", not " + section.getDisplayName() + ".");
        }
        return a;
    }

    public void markEnrolled(AdmissionApplication a, UUID studentId, String admissionNumber, Actor actor) {
        a.setStatus(Status.ENROLLED);
        a.setStudentId(studentId);
        journal.event(a, "how_to_reg", "Enrolment confirmed as " + admissionNumber + ". Student record and guardian account created.", actor);
        repository.save(a);
    }

    // ---- Helpers -------------------------------------------------------------------

    /** Sends the stage's guardian message, if it has one. The offer stage's message goes with the offer itself. */
    void enterStage(AdmissionApplication a, PipelineStage stage) {
        if (!stage.notifyGuardian() || stage.type() == Type.OFFER || stage.message() == null || stage.message().isBlank()) return;
        String school = schoolName(a.getSchoolId());
        journal.message(a, stage.name(), PipelineRules.fill(stage.message(), a.getFirstName(), school), school, null);
    }

    private AdmissionApplication open(UUID id, UUID schoolId) {
        AdmissionApplication a = get(id, schoolId);
        if (a.isClosed()) throw new BusinessException("This application is " + a.getStatus().name().toLowerCase().replace('_', ' ') + ".");
        return a;
    }

    private PipelineStage requireStage(AdmissionApplication a, Type type, String message) {
        PipelineStage stage = stageOf(a);
        if (stage == null || stage.type() != type) throw new BusinessException(message);
        return stage;
    }

    public static String icon(Type t) {
        return switch (t) {
            case DOCUMENT_REVIEW -> "fact_check";
            case ENTRANCE_TEST -> "quiz";
            case INTERVIEW -> "record_voice_over";
            case OFFER -> "mark_email_read";
            case PAYMENT -> "payments";
            case PLACEMENT -> "how_to_reg";
            case CUSTOM -> "checklist";
        };
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
