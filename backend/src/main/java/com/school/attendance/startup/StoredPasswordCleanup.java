package com.school.attendance.startup;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.school.attendance.email.entity.EmailVerification;
import com.school.attendance.email.repository.EmailVerificationRepository;
import com.school.attendance.email.service.EmailVerificationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;

/**
 * Older versions kept each new login's temporary password, readable, in
 * {@code email_verification.metadata}. This removes them and keeps the rest of the row, so the
 * links still work. Safe to run every start: nothing is left to do after the first.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class StoredPasswordCleanup {

    private final EmailVerificationRepository repository;
    private final ObjectMapper objectMapper;

    @Order(0)
    @EventListener(ApplicationReadyEvent.class)
    public void run() {
        try {
            List<EmailVerification> rows = repository.findByMetadataContaining(EmailVerificationService.TEMP_PASSWORD);
            if (rows.isEmpty()) return;
            rows.forEach(r -> r.setMetadata(without(r.getMetadata())));
            repository.saveAll(rows);
            log.info("Stored temporary passwords removed from {} email verification row(s)", rows.size());
        } catch (Exception e) {
            log.error("Stored temporary passwords could NOT be removed: {}", e.getMessage());
        }
    }

    /** The metadata without the password; unreadable metadata is dropped rather than left holding one. */
    @SuppressWarnings("unchecked")
    private String without(String json) {
        try {
            Map<String, Object> m = objectMapper.readValue(json, Map.class);
            m.remove(EmailVerificationService.TEMP_PASSWORD);
            return objectMapper.writeValueAsString(m);
        } catch (Exception e) {
            return null;
        }
    }
}
