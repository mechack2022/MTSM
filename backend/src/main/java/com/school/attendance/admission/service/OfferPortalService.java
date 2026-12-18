package com.school.attendance.admission.service;

import com.school.attendance.admission.dto.AdmissionRequests;
import com.school.attendance.admission.dto.AdmissionResponses;
import com.school.attendance.admission.entity.AdmissionApplication;
import com.school.attendance.admission.entity.AdmissionApplication.Status;
import com.school.attendance.admission.repository.AdmissionApplicationRepository;
import com.school.attendance.admission.repository.AdmissionIntakeRepository;
import com.school.attendance.audit.enums.AuditLogCategory;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.school.repository.SchoolRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;

/**
 * The guardian's side of the admission offer. The guardian has no account: the private
 * link in the offer email is the key, and the child's date of birth confirms it is them.
 * The link works once, expires on the respond-by date and locks after too many wrong checks.
 */
@Service
@RequiredArgsConstructor
// A refused answer must still count the wrong date-of-birth check.
@Transactional(noRollbackFor = BusinessException.class)
public class OfferPortalService {

    /** Wrong date-of-birth checks allowed before the link locks (the school sends a new one). */
    static final int MAX_FAILED_CHECKS = 5;
    static final String NOT_FOUND = "This link is not valid. Please use the link in the most recent offer email, or contact the school.";

    private final AdmissionApplicationRepository repository;
    private final AdmissionIntakeRepository intakeRepository;
    private final SchoolRepository schoolRepository;
    private final AdmissionJournal journal;
    private final AdmissionAudit audit;
    private final AdmissionApplicationService applications;

    @Transactional(readOnly = true)
    public AdmissionResponses.OfferView view(String token) {
        return toView(byToken(token, false));
    }

    public AdmissionResponses.OfferView respond(String token, AdmissionRequests.OfferResponse r) {
        AdmissionApplication a = byToken(token, true);
        OfferState state = state(a);
        if (state != OfferState.OPEN) throw new BusinessException(closedMessage(state));
        if (!a.getDateOfBirth().equals(r.dateOfBirth())) {
            int failed = a.failedOfferChecks() + 1;
            a.setOfferFailedChecks(failed);
            repository.save(a);
            journal.systemEvent(a, "gpp_maybe", "Wrong date of birth entered on the offer link (" + failed + " of " + MAX_FAILED_CHECKS + ")");
            throw new BusinessException(failed >= MAX_FAILED_CHECKS
                    ? closedMessage(OfferState.LOCKED)
                    : "That date of birth does not match our records. " + (MAX_FAILED_CHECKS - failed) + " tries left.");
        }
        String guardian = a.getGuardianFirstName() + " " + a.getGuardianLastName();
        String reason = r.accept() ? null : r.reason();
        AdmissionApplicationService.answerOffer(a, r.accept(), AdmissionApplication.OfferChannel.GUARDIAN_LINK, guardian, reason);
        a.setOfferFailedChecks(0);
        String school = schoolName(a);
        if (r.accept()) {
            journal.systemEvent(a, "thumb_up", "Guardian (" + guardian + ") accepted the offer online");
            journal.message(a, "Offer accepted",
                    "Thank you. We have recorded that you accepted the offer of admission for " + a.getFirstName() + " into " + a.getLevel()
                            + ". The school will contact you about the next steps.", school, null);
        } else {
            journal.systemEvent(a, "thumb_down", "Guardian (" + guardian + ") declined the offer online"
                    + (a.getOfferAnswerNote() == null ? "" : ": " + a.getOfferAnswerNote()));
            journal.message(a, "Offer declined",
                    "We have recorded that you declined the offer of admission for " + a.getFirstName()
                            + ". If this was a mistake, please contact the school.", school, null);
        }
        audit.application(a, AuditLogCategory.ADMISSION_DECISION, r.accept() ? "Offer accepted by the guardian" : "Offer declined by the guardian",
                a.getRef() + " (" + a.getLevel() + "), answered online through the private link"
                        + (a.getOfferAnswerNote() == null ? "" : ": " + a.getOfferAnswerNote()), AdmissionAudit.By.guardian(guardian));
        AdmissionApplication saved = repository.saveAndFlush(a);
        if (!r.accept()) applications.offerFreedSeats(a.getIntakeId(), a.getSchoolId(), a.getLevel());
        return toView(saved);
    }

    enum OfferState { OPEN, ACCEPTED, DECLINED, EXPIRED, LOCKED, CLOSED }

    static OfferState state(AdmissionApplication a) {
        if (a.getStatus() == Status.ACCEPTED || a.getStatus() == Status.ENROLLED) return OfferState.ACCEPTED;
        if (a.getStatus() == Status.DECLINED) return OfferState.DECLINED;
        if (a.getStatus() != Status.OFFERED) return OfferState.CLOSED;
        if (a.getOfferRespondBy() != null && LocalDate.now().isAfter(a.getOfferRespondBy())) return OfferState.EXPIRED;
        if (a.failedOfferChecks() >= MAX_FAILED_CHECKS) return OfferState.LOCKED;
        return OfferState.OPEN;
    }

    private static String closedMessage(OfferState s) {
        return switch (s) {
            case ACCEPTED -> "This offer has already been accepted.";
            case DECLINED -> "This offer has already been declined.";
            case EXPIRED -> "This offer link has expired. Please contact the school for a new one.";
            case LOCKED -> "This link is locked after too many wrong dates of birth. Please contact the school for a new link.";
            case CLOSED -> "This offer is no longer open. Please contact the school.";
            case OPEN -> "";
        };
    }

    /** {@code lock}: answering locks the row so two answers cannot race; showing the offer (read-only) must not lock. */
    private AdmissionApplication byToken(String token, boolean lock) {
        if (token == null || token.isBlank() || token.length() > 100) throw new BusinessException(NOT_FOUND);
        String hash = ExamPortalService.sha256(token.trim());
        return (lock ? repository.findByOfferTokenHash(hash) : repository.readByOfferTokenHash(hash)).orElseThrow(() -> new BusinessException(NOT_FOUND));
    }

    private String schoolName(AdmissionApplication a) {
        return schoolRepository.findById(a.getSchoolId()).map(s -> s.getName()).orElse("The school");
    }

    private AdmissionResponses.OfferView toView(AdmissionApplication a) {
        OfferState s = state(a);
        String intake = intakeRepository.findById(a.getIntakeId()).map(i -> i.getName() + " (" + i.getSession() + ")").orElse(null);
        return new AdmissionResponses.OfferView(schoolName(a), a.getFirstName(), a.getLastName(), a.getLevel(), intake,
                a.getGuardianFirstName(), a.getOfferRespondBy(), s.name(), s == OfferState.OPEN ? null : closedMessage(s),
                a.getOfferAnsweredAt());
    }
}
