package com.school.attendance.announcement.service;

import com.school.attendance.announcement.service.AnnouncementMail.Recipient;
import com.school.attendance.email.service.EmailService;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.List;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class AnnouncementMailTest {

    private final EmailService email = mock(EmailService.class);
    private final JdbcTemplate jdbc = mock(JdbcTemplate.class);

    /** One bad address must not stop the rest, and the count says how many really went. */
    @Test
    void eachParentGetsTheirOwnEmail_andAFailureIsNotCounted() {
        doThrow(new RuntimeException("no such mailbox")).when(email).sendTextEmail(eq("bad@x.ng"), any(), any());
        UUID id = UUID.randomUUID();
        AnnouncementMail mail = new AnnouncementMail(email, jdbc);

        mail.send(id, "Bright College", "Resumption\r\nBcc: x@y.z", "We resume on Monday.", "Ada Obi, Principal",
                List.of(new Recipient("a@x.ng", "Ada"), new Recipient("bad@x.ng", "Ben"), new Recipient("c@x.ng", null)));

        verify(jdbc, timeout(5000)).update(anyString(), eq(2), eq(id));
        verify(email).sendTextEmail(eq("a@x.ng"), eq("Bright College: Resumption Bcc: x@y.z"), startsWith("Dear Ada,\n\nWe resume on Monday."));
        verify(email).sendTextEmail(eq("c@x.ng"), any(), startsWith("Dear Parent/Guardian,"));
        mail.stop();
    }
}
