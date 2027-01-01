package com.school.attendance.support.service;

import com.school.attendance.email.service.EmailService;
import com.school.attendance.support.entity.SupportTicket;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.List;

/** Emails about tickets, sent once the message is saved. A failed email never undoes the message. */
@Slf4j
@Component
@RequiredArgsConstructor
public class SupportMail {

    private final EmailService email;
    private final JdbcTemplate jdbc;

    @Value("${app.mail.app-url:http://localhost:3005}")
    private String appUrl;

    void toSupport(SupportTicket t, String body, boolean isNew) {
        List<String> admins = jdbc.queryForList("select email from users where is_platform_admin and deleted_at is null and email is not null", String.class);
        String title = (isNew ? "URGENT".equals(t.getPriority()) ? "URGENT help request" : "New help request" : "New reply") + " #" + t.getId() + ": " + t.getSubject();
        String text = t.getOpenedByName() + " wrote:\n\n" + body + "\n\nAnswer here: " + appUrl + "/platform/help-desk/" + t.getId();
        admins.forEach(to -> afterCommit(to, title, text));
    }

    void toOpener(SupportTicket t, String body) {
        if (t.getOpenedByEmail() == null) return;
        afterCommit(t.getOpenedByEmail(), "Reply to your help request #" + t.getId() + ": " + t.getSubject(),
                "Hello " + t.getOpenedByName() + ",\n\n" + body + "\n\nRead or answer it here: " + appUrl + "/help/" + t.getId());
    }

    void solved(SupportTicket t) {
        if (t.getOpenedByEmail() == null) return;
        afterCommit(t.getOpenedByEmail(), "Solved: your help request #" + t.getId(),
                "Hello " + t.getOpenedByName() + ",\n\nYour help request \"" + t.getSubject() + "\" is marked as solved.\n\n"
                        + "If it isn't, answer within 7 days and it opens again: " + appUrl + "/help/" + t.getId());
    }

    private void afterCommit(String to, String subject, String body) {
        Runnable send = () -> {
            try {
                // A title can't carry a line break into the email's headers
                email.sendTextEmail(to, subject.replaceAll("[\\r\\n]+", " "), body);
            } catch (Exception e) {
                log.warn("Help desk email could not be sent: {}", e.getMessage());
            }
        };
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            send.run();
            return;
        }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                send.run();
            }
        });
    }
}
