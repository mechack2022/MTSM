package com.school.attendance.admission.service;

import com.school.attendance.admission.entity.AdmissionApplication;
import com.school.attendance.admission.entity.AdmissionEvent;
import com.school.attendance.admission.entity.AdmissionMessage;
import com.school.attendance.admission.repository.AdmissionEventRepository;
import com.school.attendance.admission.repository.AdmissionMessageRepository;
import com.school.attendance.email.service.EmailService;
import com.school.attendance.student.service.Actor;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.UUID;

/**
 * Writes an application's timeline and its guardian messages.
 * Messages are saved as QUEUED and emailed only after the surrounding transaction
 * commits, so a failed action never emails a guardian; the row then becomes SENT or FAILED.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class AdmissionJournal {

    public static final String SYSTEM = "System";

    private final AdmissionEventRepository eventRepository;
    private final AdmissionMessageRepository messageRepository;
    private final EmailService emailService;
    private final PlatformTransactionManager transactionManager;

    public void event(AdmissionApplication a, String icon, String text, Actor actor) {
        eventRepository.save(AdmissionEvent.builder()
                .schoolId(a.getSchoolId())
                .applicationId(a.getId())
                .icon(icon)
                .text(truncate(text, 500))
                .actorId(actor == null ? null : actor.userId())
                .actorName(actor == null ? SYSTEM : actor.name())
                .build());
    }

    public void systemEvent(AdmissionApplication a, String icon, String text) {
        event(a, icon, text, null);
    }

    /** Queues an email to the applicant's guardian, sent once the transaction commits. */
    public AdmissionMessage message(AdmissionApplication a, String subject, String body, String schoolName, Actor sender) {
        return message(a, subject, body, null, schoolName, sender);
    }

    /**
     * As above, with {@code emailOnly} added to the email but not to the stored copy staff
     * can read: used for the guardian's private offer link.
     */
    public AdmissionMessage message(AdmissionApplication a, String subject, String body, String emailOnly, String schoolName, Actor sender) {
        AdmissionMessage m = messageRepository.save(AdmissionMessage.builder()
                .schoolId(a.getSchoolId())
                .applicationId(a.getId())
                .channel(AdmissionMessage.Channel.EMAIL)
                .toAddress(a.getGuardianEmail())
                .subject(truncate(subject, 200))
                .body(truncate(body, 4000))
                .status(AdmissionMessage.Status.QUEUED)
                .sentByName(sender == null ? SYSTEM : sender.name())
                .build());
        String to = a.getGuardianEmail();
        String fullSubject = schoolName + ": " + m.getSubject();
        String fullBody = "Dear " + a.getGuardianFirstName() + " " + a.getGuardianLastName() + ",\n\n"
                + m.getBody() + (emailOnly == null ? "" : "\n\n" + emailOnly) + "\n\n" + schoolName + "\nAdmissions Office\n\n(Application " + a.getRef() + ")";
        UUID id = m.getId();
        Runnable send = () -> deliver(id, to, fullSubject, fullBody);
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    send.run();
                }
            });
        } else {
            send.run();
        }
        return m;
    }

    private void deliver(UUID messageId, String to, String subject, String body) {
        AdmissionMessage.Status status;
        try {
            emailService.sendTextEmail(to, subject, body);
            status = AdmissionMessage.Status.SENT;
        } catch (Exception e) {
            log.warn("Admission email {} could not be sent: {}", messageId, e.getMessage());
            status = AdmissionMessage.Status.FAILED;
        }
        AdmissionMessage.Status finalStatus = status;
        TransactionTemplate tx = new TransactionTemplate(transactionManager);
        tx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        try {
            tx.executeWithoutResult(t -> messageRepository.findById(messageId).ifPresent(msg -> {
                msg.setStatus(finalStatus);
                messageRepository.save(msg);
            }));
        } catch (Exception e) {
            log.warn("Could not record delivery status of admission email {}: {}", messageId, e.getMessage());
        }
    }

    private static String truncate(String s, int max) {
        return s == null ? "" : s.length() <= max ? s : s.substring(0, max);
    }
}
