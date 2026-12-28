package com.school.attendance.email.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.common.exception.ResourceNotFoundException;
import com.school.attendance.common.util.PasswordGenerator;
import com.school.attendance.email.entity.EmailVerification;
import com.school.attendance.email.repository.EmailVerificationRepository;
import com.school.attendance.keycloak.KeycloakUserService;
import com.school.attendance.user.entity.User;
import com.school.attendance.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Service for managing email verification tokens and flow
 * Reusable for various verification scenarios
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class EmailVerificationService {

    public static final String TEMP_PASSWORD = "tempPassword";
    /** How long after verifying the link still gives a password to someone who hasn't signed in. */
    static final int PASSWORD_DAYS = 7;
    private static final Set<EmailVerification.VerificationType> LOGIN_TYPES = Set.of(
            EmailVerification.VerificationType.TENANT_ADMIN,
            EmailVerification.VerificationType.SCHOOL_ADMIN,
            EmailVerification.VerificationType.GUARDIAN_EMAIL);

    private final EmailVerificationRepository verificationRepository;
    private final EmailService emailService;
    private final KeycloakUserService keycloakUserService;
    private final UserRepository userRepository;
    private final ObjectMapper objectMapper;

    @Value("${app.mail.app-url:http://localhost:3000}")
    private String appUrl;

    /**
     * Create verification token and send verification email
     *
     * @param email The email address to verify
     * @param recipientName Name of the recipient
     * @param verificationType Type of verification
     * @param metadata Additional context data (tenantId, userId, etc.)
     * @return The verification token
     */
    @Transactional
    public String createVerificationAndSendEmail(
            String email,
            String recipientName,
            EmailVerification.VerificationType verificationType,
            Map<String, Object> metadata
    ) {
        // Delete any existing unverified tokens for this email and type
        verificationRepository.deleteByEmailAndVerificationTypeAndVerifiedFalse(email, verificationType);

        // Generate unique token
        String token = UUID.randomUUID().toString();

        // Convert metadata to JSON
        String metadataJson = null;
        if (metadata != null && !metadata.isEmpty()) {
            Map<String, Object> kept = new HashMap<>(metadata);
            kept.remove(TEMP_PASSWORD); // a password is never stored
            try {
                metadataJson = objectMapper.writeValueAsString(kept);
            } catch (JsonProcessingException e) {
                log.error("Failed to serialize metadata", e);
            }
        }

        // Create verification record
        EmailVerification verification = EmailVerification.builder()
                .email(email)
                .token(token)
                .verificationType(verificationType)
                .verified(false)
                .expiresAt(Instant.now().plus(24, ChronoUnit.HOURS)) // 24 hour expiry
                .metadata(metadataJson)
                .build();

        verificationRepository.save(verification);

        // Build verification link
        String verificationLink = String.format("%s/verify-email?token=%s", appUrl, token);

        // Send verification email
        emailService.sendVerificationEmail(email, recipientName, verificationLink);

        log.info("Created verification token for email: {} (type: {})", email, verificationType);
        return token;
    }

    /**
     * Verifies an email from its private link and returns what the page shows. A person who has
     * not signed in yet gets a temporary password made at that moment: it goes to Keycloak and to
     * this answer, and is never stored. Opening the link again (within {@link #PASSWORD_DAYS} days,
     * until the first sign-in) makes another, which replaces the one before.
     */
    @Transactional
    public Map<String, Object> verifyEmail(String token) {
        EmailVerification verification = verificationRepository.findByToken(token)
                .orElseThrow(() -> new ResourceNotFoundException("Invalid verification token"));
        boolean already = verification.isVerified();
        if (!already && verification.isExpired()) {
            throw new BusinessException("Verification token has expired. Please request a new one.");
        }

        Map<String, Object> metadata = parseMetadata(verification.getMetadata());
        User user = userOf(metadata);
        // The account's email was changed after this link was sent: the link must not open it
        if (user != null && !verification.getEmail().equalsIgnoreCase(user.getEmail())) {
            throw new BusinessException("This link is no longer valid because the account's email address has changed. Use the newest email we sent.");
        }

        if (!already) {
            verification.setVerified(true);
            verification.setVerifiedAt(Instant.now());
            verificationRepository.save(verification);
            if (user != null && !Boolean.TRUE.equals(user.getEmailVerified())) {
                user.setEmailVerified(true);
                userRepository.save(user);
            }
        }

        String keycloakUserId = (String) metadata.get("keycloakUserId");
        boolean hasLogin = LOGIN_TYPES.contains(verification.getVerificationType())
                && keycloakUserId != null && !keycloakUserId.isBlank();
        if (hasLogin && !already) {
            try {
                updateKeycloakEmailVerified(keycloakUserId);
            } catch (Exception e) {
                log.error("Failed to update Keycloak email verification status", e);
                // Don't fail the whole verification if Keycloak update fails
            }
        }

        // Only what the page needs: no ids, nothing about the account
        Map<String, Object> out = new HashMap<>();
        out.put("alreadyVerified", already);
        out.put("portalUrl", appUrl);
        if (metadata.get("recipientName") != null) out.put("recipientName", metadata.get("recipientName"));
        boolean recent = verification.getVerifiedAt() != null
                && verification.getVerifiedAt().isAfter(Instant.now().minus(PASSWORD_DAYS, ChronoUnit.DAYS));
        if (hasLogin && user != null && recent) {
            String password = newFirstPassword(keycloakUserId);
            if (password != null) out.put(TEMP_PASSWORD, password);
        }
        log.info("Verified email: {} (type: {}, again: {})", verification.getEmail(), verification.getVerificationType(), already);
        return out;
    }

    /** A new temporary password for a login never used yet; null once the person has chosen their own (or Keycloak is down). */
    private String newFirstPassword(String keycloakUserId) {
        try {
            if (!keycloakUserService.isWaitingForFirstPassword(keycloakUserId)) return null;
            String password = PasswordGenerator.generatePassword();
            keycloakUserService.setUserPassword(keycloakUserId, password, true);
            return password;
        } catch (Exception e) {
            log.error("Could not make a temporary password for login {}: {}", keycloakUserId, e.getMessage());
            return null;
        }
    }

    private User userOf(Map<String, Object> metadata) {
        String userId = (String) metadata.get("userId");
        return userId == null || userId.isBlank() ? null : userRepository.findById(UUID.fromString(userId)).orElse(null);
    }

    /**
     * Resend verification email
     */
    @Transactional
    public void resendVerificationEmail(String email, EmailVerification.VerificationType verificationType) {
        EmailVerification verification = verificationRepository
                .findFirstByEmailAndVerificationTypeAndVerifiedFalseOrderByCreatedAtDesc(email, verificationType)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "No pending verification found for this email"));

        if (verification.isVerified()) {
            throw new BusinessException("Email is already verified");
        }

        // Create new token (invalidates old one)
        Map<String, Object> metadata = parseMetadata(verification.getMetadata());
        String recipientName = (String) metadata.getOrDefault("recipientName", "User");

        createVerificationAndSendEmail(email, recipientName, verificationType, metadata);
    }

    /**
     * Check if email is verified
     */
    public boolean isEmailVerified(String email, EmailVerification.VerificationType verificationType) {
        return verificationRepository.existsByEmailAndVerificationTypeAndVerifiedTrue(email, verificationType);
    }

    /**
     * Update Keycloak user's emailVerified status
     */
    private void updateKeycloakEmailVerified(String keycloakUserId) {
        try {
            keycloakUserService.setEmailVerified(keycloakUserId, true);
            log.info("Updated Keycloak emailVerified for user: {}", keycloakUserId);
        } catch (Exception e) {
            log.error("Failed to update Keycloak emailVerified status for user {}: {}",
                    keycloakUserId, e.getMessage());
            throw e;
        }
    }

    /**
     * Parse JSON metadata to Map
     */
    @SuppressWarnings("unchecked")
    private Map<String, Object> parseMetadata(String metadataJson) {
        if (metadataJson == null || metadataJson.isBlank()) {
            return Map.of();
        }
        try {
            return objectMapper.readValue(metadataJson, Map.class);
        } catch (JsonProcessingException e) {
            log.error("Failed to parse metadata JSON", e);
            return Map.of();
        }
    }

    /**
     * Cleanup expired verification tokens (scheduled job)
     */
    @Transactional
    public void cleanupExpiredTokens() {
        verificationRepository.deleteExpiredTokens(Instant.now());
        log.info("Cleaned up expired verification tokens");
    }
}
