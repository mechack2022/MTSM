package com.school.attendance.meeting.service;

import com.school.attendance.email.service.EmailService;
import com.school.attendance.meeting.entity.ParentMeeting;
import jakarta.annotation.PreDestroy;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Emails about meetings, sent in the background once saved. A failed email never undoes the meeting. */
@Slf4j
@Component
@RequiredArgsConstructor
public class MeetingMail {

    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("EEEE d MMMM yyyy", Locale.ENGLISH);

    private final EmailService email;
    private final JdbcTemplate jdbc;
    private final ExecutorService worker = Executors.newSingleThreadExecutor(r -> {
        Thread t = new Thread(r, "meeting-mail");
        t.setDaemon(true);
        return t;
    });

    @Value("${app.mail.app-url:http://localhost:3005}")
    private String appUrl;

    static String when(ParentMeeting m) {
        return DAY.format(m.getDate()) + " at " + m.getTime().format(DateTimeFormatter.ofPattern("HH:mm"));
    }

    /**
     * To the person they meet, or the School Admins when it is for the school's leaders (staffEmail null).
     * What the parent wants to talk about can be private, so it stays in the app.
     */
    public void toSchool(ParentMeeting m, String staffEmail, String subject, String line) {
        String body = line + "\n\n" + when(m) + ", " + MeetingRules.Mode.valueOf(m.getMode()).label.toLowerCase(Locale.ENGLISH)
                + "\n\nSee it here: " + appUrl + "/meetings?open=" + m.getId();
        String title = subject + " (#" + m.getId() + ")";
        afterCommit(() -> {
            if (staffEmail != null) {
                send(staffEmail, title, body);
                return;
            }
            jdbc.queryForList("""
                    select distinct u.email from users u join user_roles r on r.user_id = u.id
                    where r.school_id = ? and r.role = 'SCHOOL_ADMIN' and r.is_active and u.deleted_at is null and u.email is not null""",
                    String.class, m.getSchoolId()).forEach(to -> send(to, title, body));
        });
    }

    /** To the parent, unless they turned these emails off (the caller checks). */
    public void toParent(ParentMeeting m, String to, String firstName, String school, String headline, String message, String signedBy) {
        String hello = firstName == null || firstName.isBlank() ? "Dear Parent/Guardian" : "Dear " + firstName.trim();
        String body = hello + ",\n\n" + headline + (message == null ? "" : "\n\n" + message) + "\n\n" + signedBy + "\n" + school
                + "\n\n--\nYour meetings: " + appUrl + "/family/meetings\nChoose which emails you get: " + appUrl + "/family/settings\n";
        afterCommit(() -> send(to, school + ": your meeting #" + m.getId(), body));
    }

    private void send(String to, String subject, String body) {
        try {
            // A typed name can't carry a line break into the email's headers
            email.sendTextEmail(to, subject.replaceAll("[\\r\\n]+", " "), body);
        } catch (Exception e) {
            log.warn("An email about a parent's meeting could not be sent: {}", e.getMessage());
        }
    }

    private void afterCommit(Runnable job) {
        Runnable safe = () -> {
            try {
                job.run();
            } catch (Exception e) {
                log.warn("Emails about a parent's meeting could not be prepared: {}", e.getMessage());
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
