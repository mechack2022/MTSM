package com.school.attendance.admission.service;

import com.school.attendance.admission.dto.AdmissionRequests;
import com.school.attendance.admission.entity.*;
import com.school.attendance.admission.entity.AdmissionApplication.PaymentStatus;
import com.school.attendance.admission.entity.AdmissionApplication.Status;
import com.school.attendance.admission.entity.PipelineStage.Type;
import com.school.attendance.admission.repository.AdmissionApplicationRepository;
import com.school.attendance.admission.repository.AdmissionPipelineRepository;
import com.school.attendance.admission.repository.CandidateSittingRepository;
import com.school.attendance.audit.enums.AuditLogCategory;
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
import java.util.LinkedHashMap;
import java.util.Map;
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
    private final AdmissionSeats seats;
    private final AdmissionAudit audit;
    private final CandidateSittingRepository sittingRepository;
    private final com.school.attendance.user.service.UserContactRules contactRules;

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
        AdmissionRequests.Guardian g = completed(tenantId, r.guardian());
        AdmissionIntake intake = intakeService.get(r.intakeId(), schoolId);
        AdmissionIntakeService.requireNotLegacy(intake, "new applicants");
        if (intake.getStatus() != AdmissionIntake.Status.OPEN) throw new BusinessException(intake.getName() + " is not open for applications.");
        if (!intake.getSections().contains(r.section())) {
            throw new BusinessException(intake.getName() + " does not admit into " + r.section().getDisplayName() + ".");
        }
        StudentAgePolicy.requireAllowed(r.section(), r.dateOfBirth());
        codeSets.requireValidCode("GENDER", r.gender(), schoolId, "Gender");
        codeSets.requireValidCode("ADMISSION_TYPE", r.admissionType(), schoolId, "Admission type");
        codeSets.requireValidCode("RELATIONSHIP", g.relationship(), schoolId, "Guardian relationship");
        String phone = PhoneNumberValidator.validateAndFormat(g.phone());
        // The guardian gets a portal account at enrolment: catch a phone or email clash now, not at the end
        contactRules.requireGuardianUsable(tenantId, g.email(), phone);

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
                .guardianFirstName(g.firstName().trim())
                .guardianLastName(g.lastName().trim())
                .guardianRelationship(g.relationship())
                .guardianPhone(phone)
                .guardianEmail(g.email().trim().toLowerCase())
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

    /**
     * Correct the applicant's details. Allowed while the application is open (not closed or
     * enrolled: an enrolled child is changed on the student record). The class can only change
     * before a test, an exemption or an offer, because those are for one class. Every change is
     * kept in the history and the audit log.
     */
    public AdmissionApplication updateDetails(UUID id, UUID schoolId, AdmissionRequests.UpdateApplicant r, Actor actor) {
        AdmissionApplication a = get(id, schoolId);
        AdmissionRequests.Guardian g = completed(a.getTenantId(), r.guardian());
        if (a.getStatus() == Status.ENROLLED) throw new BusinessException("This applicant is enrolled. Change the details on the learner record instead.");
        if (a.isClosed()) throw new BusinessException("This application is closed, so its details can no longer be changed.");

        String level = AdmissionLevels.canonical(r.section(), r.level());
        boolean classChanged = r.section() != a.getSection() || !level.equalsIgnoreCase(a.getLevel());
        if (classChanged) {
            if (a.getResult() != null || a.isTestExempt() || a.getStatus() != Status.IN_PROGRESS
                    || sittingRepository.findByApplicationId(a.getId()).isPresent()) {
                throw new BusinessException("The class can only be changed before the applicant is scheduled for a test, exempted or offered a place. "
                        + "Withdraw this application and register a new one for " + level + ".");
            }
            AdmissionIntake intake = intakeService.get(a.getIntakeId(), schoolId);
            if (!intake.getSections().contains(r.section())) {
                throw new BusinessException(intake.getName() + " does not admit into " + r.section().getDisplayName() + ".");
            }
        }
        StudentAgePolicy.requireAllowed(r.section(), r.dateOfBirth());
        codeSets.requireValidCode("GENDER", r.gender(), schoolId, "Gender");
        codeSets.requireValidCode("ADMISSION_TYPE", r.admissionType(), schoolId, "Admission type");
        codeSets.requireValidCode("RELATIONSHIP", g.relationship(), schoolId, "Guardian relationship");
        String phone = PhoneNumberValidator.validateAndFormat(g.phone());
        // The guardian gets a portal account at enrolment: catch a phone or email clash now, not at the end
        contactRules.requireGuardianUsable(a.getTenantId(), g.email(), phone);
        String first = r.firstName().trim();
        String last = r.lastName().trim();
        String email = g.email().trim().toLowerCase();
        if (repository.existsOtherActiveDuplicate(a.getId(), a.getIntakeId(), first, last, r.dateOfBirth())) {
            throw new DuplicateResourceException(first + " " + last + " with this date of birth already has an application in this intake.");
        }

        List<String> changed = new java.util.ArrayList<>();
        if (classChanged) changed.add("class (" + a.getLevel() + " to " + level + ")");
        if (!first.equals(a.getFirstName()) || !last.equals(a.getLastName())) changed.add("name");
        if (!r.dateOfBirth().equals(a.getDateOfBirth())) changed.add("date of birth");
        if (!r.gender().equals(a.getGender())) changed.add("gender");
        if (!java.util.Objects.equals(blankToNull(r.priorSchool()), a.getPriorSchool())) changed.add("previous school");
        if (!r.admissionType().equals(a.getAdmissionType())) changed.add("admission type");
        if (!g.firstName().trim().equals(a.getGuardianFirstName()) || !g.lastName().trim().equals(a.getGuardianLastName())) changed.add("guardian name");
        if (!g.relationship().equals(a.getGuardianRelationship())) changed.add("guardian relationship");
        if (!phone.equals(a.getGuardianPhone())) changed.add("guardian phone");
        boolean emailChanged = !email.equals(a.getGuardianEmail());
        if (emailChanged) changed.add("guardian email");
        if (changed.isEmpty()) return a;

        a.setSection(r.section());
        a.setLevel(level);
        a.setFirstName(first);
        a.setLastName(last);
        a.setDateOfBirth(r.dateOfBirth());
        a.setGender(r.gender());
        a.setPriorSchool(blankToNull(r.priorSchool()));
        a.setAdmissionType(r.admissionType());
        a.setGuardianFirstName(g.firstName().trim());
        a.setGuardianLastName(g.lastName().trim());
        a.setGuardianRelationship(g.relationship());
        a.setGuardianPhone(phone);
        a.setGuardianEmail(email);

        String what = String.join(", ", changed);
        String text = "Details corrected: " + what;
        if (emailChanged && a.getStatus() == Status.OFFERED) text += ". The offer link went to the old email: send a new link";
        journal.event(a, "edit", text, actor);
        audit.application(a, AuditLogCategory.ADMISSION_DECISION, "Applicant details changed",
                "Changed " + what + " for " + a.getFirstName() + " " + a.getLastName() + " (" + a.getRef() + ").", AdmissionAudit.By.of(actor));
        return repository.save(a);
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
        seats.requireFreeSeat(intakeService.get(a.getIntakeId(), schoolId), a);
        return sendOffer(a, stage, respondByOrDefault(respondBy), actor, null);
    }

    /** Issues the offer; {@code autoNote} is set when the system offers a freed seat to the waiting list. */
    private AdmissionApplication sendOffer(AdmissionApplication a, PipelineStage stage, LocalDate by, Actor actor, String autoNote) {
        UUID schoolId = a.getSchoolId();
        a.setStatus(Status.OFFERED);
        a.setOfferIssuedAt(LocalDateTime.now());
        a.setOfferReminderSentAt(null);
        a.setOfferLapsedAt(null);
        String token = newOfferLink(a, by);
        journal.event(a, "mark_email_read", (autoNote == null ? "Admission offer issued" : autoNote)
                + ". The guardian can answer online until " + LONG_DATE.format(by) + ".", actor);
        audit.application(a, AuditLogCategory.ADMISSION_DECISION, autoNote == null ? "Admission offer issued" : "Admission offer issued automatically",
                "Offer of admission into " + a.getLevel() + " for " + a.getRef() + ", answer by " + by
                        + (autoNote == null ? "" : ". " + autoNote + "."), AdmissionAudit.By.of(actor));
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
        boolean lapsed = a.offerLapsed(LocalDate.now());
        // A lapsed offer gave its seat up, so extending it needs a free seat again
        if (lapsed) seats.requireFreeSeat(intakeService.get(a.getIntakeId(), schoolId), a);
        LocalDate by = respondBy == null && a.getOfferRespondBy() != null && !a.getOfferRespondBy().isBefore(LocalDate.now())
                ? a.getOfferRespondBy() : respondByOrDefault(respondBy);
        String token = newOfferLink(a, by);
        a.setOfferReminderSentAt(null);
        a.setOfferLapsedAt(null);
        journal.event(a, "forward_to_inbox", (lapsed ? "Offer extended: new" : "New") + " offer link sent to the guardian (answer by "
                + LONG_DATE.format(by) + "). The old link no longer works.", actor);
        if (lapsed) {
            audit.application(a, AuditLogCategory.ADMISSION_DECISION, "Lapsed admission offer extended",
                    "Offer for " + a.getRef() + " (" + a.getLevel() + ") extended to " + by, AdmissionAudit.By.of(actor));
        }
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
        audit.application(a, AuditLogCategory.ADMISSION_DECISION, accepted ? "Offer accepted (recorded by staff)" : "Offer declined (recorded by staff)",
                "Guardian's answer for " + a.getRef() + " recorded by staff: " + how, AdmissionAudit.By.of(actor));
        AdmissionApplication saved = repository.save(a);
        if (!accepted) offerFreedSeats(a.getIntakeId(), a.getSchoolId(), a.getLevel());
        return saved;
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
        audit.application(a, AuditLogCategory.ADMISSION_DECISION, p.paid() ? "Admission payment marked as received" : "Admission payment mark removed",
                a.getRef() + (note == null ? "" : ": " + note), AdmissionAudit.By.of(actor));
        return repository.save(a);
    }

    public AdmissionApplication withdraw(UUID id, UUID schoolId, String reason, Actor actor) {
        AdmissionApplication a = open(id, schoolId);
        boolean heldSeat = a.getStatus() == Status.ACCEPTED || (a.getStatus() == Status.OFFERED && !a.offerLapsed(LocalDate.now()));
        a.setStatus(Status.WITHDRAWN);
        a.setClosedReason(reason.trim());
        journal.event(a, "block", "Application withdrawn: " + reason.trim(), actor);
        audit.application(a, AuditLogCategory.ADMISSION_DECISION, "Application withdrawn", a.getRef() + ": " + reason.trim(), AdmissionAudit.By.of(actor));
        AdmissionApplication saved = repository.save(a);
        if (heldSeat) offerFreedSeats(a.getIntakeId(), schoolId, a.getLevel());
        return saved;
    }

    public AdmissionMessage sendMessage(UUID id, UUID schoolId, AdmissionRequests.Message m, Actor actor) {
        AdmissionApplication a = get(id, schoolId);
        AdmissionMessage msg = journal.message(a, m.subject().trim(), m.body().trim(), schoolName(schoolId), actor);
        journal.event(a, "mail", "Message sent to guardian: " + m.subject().trim(), actor);
        return msg;
    }

    // ---- Entrance test exemption ---------------------------------------------------

    /**
     * School Admin only: lets an applicant skip the entrance test (a transfer with previous results,
     * a sibling, a staff child, ...). The reason is kept, the applicant moves to the next stage and
     * is ranked after the scored applicants on the waiting list.
     */
    public AdmissionApplication exemptFromTest(UUID id, UUID schoolId, String kind, String reason, Actor actor) {
        if (!actor.schoolAdmin()) throw new BusinessException("Only the School Admin can exempt an applicant from the entrance test.");
        AdmissionApplication a = open(id, schoolId);
        requireStage(a, Type.ENTRANCE_TEST, "Exemptions are given at the entrance test stage.");
        if (a.getResult() != null) throw new BusinessException("The entrance test result is already published and final.");
        TestExemption why = TestExemption.of(kind);
        String note = reason == null ? "" : reason.trim();
        if (note.isEmpty()) throw new BusinessException("Give the reason for the exemption.");
        sittingRepository.findByApplicationId(a.getId()).ifPresent(s -> {
            if (s.getStatus() != CandidateSitting.Status.ABSENT) {
                throw new BusinessException(a.getFirstName() + " is scheduled for an entrance test. Mark them absent from that paper first, then exempt them.");
            }
        });
        a.setTestExemptKind(why.name());
        a.setTestExemptReason(note);
        a.setTestExemptBy(actor.name());
        a.setTestExemptAt(LocalDateTime.now());
        journal.event(a, "verified_user", "Exempted from the entrance test (" + why.label() + "): " + note, actor);
        audit.application(a, AuditLogCategory.ENTRANCE_TEST, "Exempted from the entrance test",
                a.getRef() + " (" + a.getLevel() + "): " + why.label() + ". " + note, AdmissionAudit.By.of(actor));
        AdmissionPipeline pipeline = pipelineOf(a);
        PipelineRules.next(pipeline.getStages(), a.getStageId()).ifPresent(next -> {
            a.setStageId(next.id());
            journal.event(a, icon(next.type()), "Moved to " + next.name(), actor);
            enterStage(a, next);
        });
        return repository.save(a);
    }

    // ---- Seats: offer freed seats to the waiting list ------------------------------

    /**
     * When the intake offers freed seats automatically, offers each free seat in the class to the
     * top of its waiting list. Does nothing when the class has no seat limit or auto-offer is off.
     */
    public int offerFreedSeats(UUID intakeId, UUID schoolId, String level) {
        AdmissionIntake intake = intakeService.get(intakeId, schoolId);
        if (!intake.isAutoOffer() || intake.getStatus() == AdmissionIntake.Status.DRAFT) return 0;
        int offered = 0;
        Integer free = seats.free(intake, level);
        while (free != null && free > 0) {
            List<AdmissionApplication> waiting = seats.waitingList(intakeId, level);
            if (waiting.isEmpty()) break;
            AdmissionApplication next = waiting.get(0);
            PipelineStage stage = stageOf(next);
            sendOffer(next, stage, LocalDate.now().plusDays(DEFAULT_OFFER_DAYS), null,
                    "A seat in " + level + " was freed and offered automatically to the top of the waiting list");
            repository.saveAndFlush(next);
            offered++;
            free = seats.free(intake, level);
        }
        return offered;
    }

    // ---- Offer reminders and lapses (hourly job) -------------------------------------

    /** Days before the respond-by date that the guardian is reminded. */
    static final int REMIND_DAYS_BEFORE = 2;

    /** What the job did to one offer. */
    public enum OfferSweep { NONE, REMINDED, LAPSED }

    /**
     * One offer, checked by {@code AdmissionOfferJob}: emails a reminder {@value #REMIND_DAYS_BEFORE} days
     * before the respond-by date, and when the date has passed marks the offer lapsed (the seat is free
     * again; a new link extends it), tells the guardian and offers the seat to the waiting list.
     */
    public OfferSweep sweepOffer(UUID id, LocalDate today) {
        AdmissionApplication a = repository.findById(id).orElse(null);
        if (a == null || a.getStatus() != Status.OFFERED || a.getOfferRespondBy() == null) return OfferSweep.NONE;
        LocalDate by = a.getOfferRespondBy();
        String school = schoolName(a.getSchoolId());
        if (a.offerLapsed(today)) {
            if (a.getOfferLapsedAt() != null) return OfferSweep.NONE;
            a.setOfferLapsedAt(LocalDateTime.now());
            journal.systemEvent(a, "event_busy", "Offer lapsed: the guardian did not answer by " + LONG_DATE.format(by)
                    + ". The seat is free again. Send a new link to extend the offer.");
            journal.message(a, "Offer of admission lapsed", "The offer of admission for " + a.getFirstName() + " (" + a.getLevel()
                    + ") was not answered by " + LONG_DATE.format(by) + ", so the place is no longer held. "
                    + "If you are still interested, please contact the school as soon as possible.", school, null);
            audit.application(a, AuditLogCategory.ADMISSION_DECISION, "Admission offer lapsed",
                    a.getRef() + " (" + a.getLevel() + "): no answer by " + by + ". Seat released.", AdmissionAudit.By.SYSTEM);
            repository.saveAndFlush(a);
            offerFreedSeats(a.getIntakeId(), a.getSchoolId(), a.getLevel());
            return OfferSweep.LAPSED;
        }
        boolean due = !by.isAfter(today.plusDays(REMIND_DAYS_BEFORE));
        boolean issuedAWhileAgo = a.getOfferIssuedAt() == null || a.getOfferIssuedAt().isBefore(LocalDateTime.now().minusDays(1));
        if (due && issuedAWhileAgo && a.getOfferReminderSentAt() == null) {
            a.setOfferReminderSentAt(LocalDateTime.now());
            journal.systemEvent(a, "notifications_active", "Reminder emailed: the guardian has until " + LONG_DATE.format(by) + " to answer.");
            journal.message(a, "Reminder: please answer the offer of admission", "This is a reminder to accept or decline the offer of admission for "
                    + a.getFirstName() + " (" + a.getLevel() + ") by " + LONG_DATE.format(by) + ", using the private link in the offer email"
                    + (a.getOfferIssuedAt() == null ? "" : " sent on " + LONG_DATE.format(a.getOfferIssuedAt().toLocalDate()))
                    + ". If you cannot find that email, please contact the school for a new link.", school, null);
            repository.save(a);
            return OfferSweep.REMINDED;
        }
        return OfferSweep.NONE;
    }

    @Transactional(readOnly = true)
    public List<UUID> openOfferIds() {
        return repository.findByStatusAndOfferRespondByNotNull(Status.OFFERED).stream().map(AdmissionApplication::getId).toList();
    }

    // ---- Enrolment (called by StudentService inside the enrolment transaction) ------

    /**
     * Checks that the application may become a student now; returns it for {@link #markEnrolled}.
     * The learner is placed in the session the intake admitted them for ({@code sessionId} is the
     * placement session; intakes made before the calendar link accept any).
     */
    public AdmissionApplication requireReadyForEnrolment(UUID id, UUID schoolId, SchoolSection section, UUID sessionId, Actor actor) {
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
        AdmissionIntake intake = intakeService.get(a.getIntakeId(), schoolId);
        if (intake.getSessionId() != null && sessionId != null && !intake.getSessionId().equals(sessionId)) {
            throw new BusinessException(a.getRef() + " was admitted for the " + intake.getSession() + " session. Place the learner in that session.");
        }
        return a;
    }

    public void markEnrolled(AdmissionApplication a, UUID studentId, String admissionNumber, Actor actor) {
        a.setStatus(Status.ENROLLED);
        a.setStudentId(studentId);
        journal.event(a, "how_to_reg", "Enrolment confirmed as " + admissionNumber + ". Learner record and guardian account created.", actor);
        audit.application(a, AuditLogCategory.ADMISSION_DECISION, "Enrolment confirmed",
                a.getRef() + " enrolled into " + a.getLevel() + " as " + admissionNumber, AdmissionAudit.By.of(actor));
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

    /**
     * The guardian as given, with a blank name or phone taken from the parent account the email
     * already has. Without an account they are required.
     */
    private AdmissionRequests.Guardian completed(UUID tenantId, AdmissionRequests.Guardian g) {
        var account = contactRules.reusableGuardian(tenantId, g.email());
        String first = blank(g.firstName()) ? account.map(u -> u.getFirstName()).orElse(null) : g.firstName();
        String last = blank(g.lastName()) ? account.map(u -> u.getLastName()).orElse(null) : g.lastName();
        String phone = blank(g.phone()) ? account.map(u -> u.getPhone()).orElse(null) : g.phone();
        Map<String, String> missing = new LinkedHashMap<>();
        if (blank(first)) missing.put("guardian.firstName", "Guardian first name is required");
        if (blank(last)) missing.put("guardian.lastName", "Guardian last name is required");
        if (blank(phone)) missing.put("guardian.phone", "Guardian phone is required");
        if (!missing.isEmpty()) throw new com.school.attendance.common.exception.FieldValidationException(missing);
        return new AdmissionRequests.Guardian(first, last, g.relationship(), phone, g.email());
    }

    private static boolean blank(String s) {
        return s == null || s.isBlank();
    }
}
