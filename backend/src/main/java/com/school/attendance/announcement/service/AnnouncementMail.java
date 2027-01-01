package com.school.attendance.announcement.service;

import com.school.attendance.email.service.EmailService;
import jakarta.annotation.PreDestroy;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.List;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Emails an announcement to its parents, one by one and in the background, once it is saved: a school
 * can have hundreds. Each parent gets their own email, so nobody sees another parent's address.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class AnnouncementMail {

    public record Recipient(String email, String firstName) {}

    private final EmailService email;
    private final JdbcTemplate jdbc;
    private final ExecutorService worker = Executors.newSingleThreadExecutor(r -> {
        Thread t = new Thread(r, "announcement-mail");
        t.setDaemon(true);
        return t;
    });

    @Value("${app.mail.app-url:http://localhost:3005}")
    private String appUrl;

    public void send(UUID id, String school, String title, String body, String signedBy, List<Recipient> to) {
        // A title can't carry a line break into the email's headers
        String subject = (school + ": " + title).replaceAll("[\\r\\n]+", " ");
        String text = body + "\n\n" + signedBy + "\n" + school + "\n\n--\nAll announcements: " + appUrl + "/family/announcements\n"
                + "Choose which emails you get: " + appUrl + "/family/settings\n";
        Runnable job = () -> {
            int sent = 0;
            for (Recipient r : to) {
                try {
                    String hello = r.firstName() == null || r.firstName().isBlank() ? "Dear Parent/Guardian" : "Dear " + r.firstName().trim();
                    email.sendTextEmail(r.email(), subject, hello + ",\n\n" + text);
                    sent++;
                } catch (Exception e) {
                    log.warn("Announcement {} could not be emailed to one parent: {}", id, e.getMessage());
                }
            }
            jdbc.update("update announcements set emails_sent = ? where id = ?", sent, id);
        };
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            worker.execute(job);
            return;
        }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                worker.execute(job);
            }
        });
    }

    @PreDestroy
    void stop() {
        worker.shutdown();
    }
}
