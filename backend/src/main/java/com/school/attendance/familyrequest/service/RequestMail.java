package com.school.attendance.familyrequest.service;

import com.school.attendance.email.service.EmailService;
import com.school.attendance.familyrequest.entity.FamilyRequest;
import jakarta.annotation.PreDestroy;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Emails about parents' requests, sent in the background once saved. A failed email never undoes the request. */
@Slf4j
@Component
@RequiredArgsConstructor
public class RequestMail {

    private final EmailService email;
    private final JdbcTemplate jdbc;
    private final ExecutorService worker = Executors.newSingleThreadExecutor(r -> {
        Thread t = new Thread(r, "request-mail");
        t.setDaemon(true);
        return t;
    });

    @Value("${app.mail.app-url:http://localhost:3005}")
    private String appUrl;

    /** To the School Admins. What the parent wrote can be about health, so it stays in the app. */
    public void toSchool(FamilyRequest r, String parent, String child, String what) {
        String subject = what + " #" + r.getId() + ": " + RequestRules.Type.valueOf(r.getType()).label + " for " + child;
        String body = parent + " wrote about " + child + ".\n\n" + "Read and answer it here: " + appUrl + "/parent-requests/" + r.getId();
        afterCommit(() -> jdbc.queryForList("""
                select distinct u.email from users u join user_roles r on r.user_id = u.id
                where r.school_id = ? and r.role = 'SCHOOL_ADMIN' and r.is_active and u.deleted_at is null and u.email is not null""",
                String.class, r.getSchoolId()).forEach(to -> send(to, subject, body)));
    }

    /** To the parent, unless they turned these emails off (the caller checks). */
    public void toParent(FamilyRequest r, String to, String firstName, String school, String headline, String message, String signedBy) {
        String hello = firstName == null || firstName.isBlank() ? "Dear Parent/Guardian" : "Dear " + firstName.trim();
        String body = hello + ",\n\n" + headline + (message == null ? "" : "\n\n" + message) + "\n\n" + signedBy + "\n" + school
                + "\n\n--\nYour requests: " + appUrl + "/family/requests?open=" + r.getId() + "\nChoose which emails you get: " + appUrl + "/family/settings\n";
        afterCommit(() -> send(to, school + ": your request #" + r.getId() + ", " + r.getTitle(), body));
    }

    private void send(String to, String subject, String body) {
        try {
            // What a parent typed can't carry a line break into the email's headers
            email.sendTextEmail(to, subject.replaceAll("[\\r\\n]+", " "), body);
        } catch (Exception e) {
            log.warn("An email about a parent's request could not be sent: {}", e.getMessage());
        }
    }

    private void afterCommit(Runnable job) {
        Runnable safe = () -> {
            try {
                job.run();
            } catch (Exception e) {
                log.warn("Emails about a parent's request could not be prepared: {}", e.getMessage());
            }
        };
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            worker.execute(safe);
            return;
        }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                worker.execute(safe);
            }
        });
    }

    @PreDestroy
    void stop() {
        worker.shutdown();
    }
}
