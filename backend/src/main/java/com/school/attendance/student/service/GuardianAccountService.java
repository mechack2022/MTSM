package com.school.attendance.student.service;

import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.common.exception.DuplicateResourceException;
import com.school.attendance.common.util.PasswordGenerator;
import com.school.attendance.common.util.PhoneNumberValidator;
import com.school.attendance.email.entity.EmailVerification;
import com.school.attendance.email.service.EmailService;
import com.school.attendance.email.service.EmailVerificationService;
import com.school.attendance.school.entity.School;
import com.school.attendance.school.repository.SchoolRepository;
import com.school.attendance.keycloak.KeycloakUserService;
import com.school.attendance.student.dto.EnrollStudentRequest.GuardianDetails;
import com.school.attendance.user.entity.User;
import com.school.attendance.user.entity.UserRole;
import com.school.attendance.user.repository.UserRepository;
import com.school.attendance.user.repository.UserRoleRepository;
import com.school.attendance.user.service.UserContactRules;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.util.HtmlUtils;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Locale;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

/**
 * Finds or creates the login account for a learner's guardian.
 *
 * <p>New guardians go through the same flow as school admins: a Keycloak user with the
 * {@code guardian} realm role and a temporary password, a {@code users} row, a school-scoped
 * {@code GUARDIAN} role, and a verification email. The guardian verifies, sees the temporary
 * password, and must change it at first login.</p>
 *
 * <p>A guardian who already has an account in this tenant (e.g. a sibling is enrolled) is
 * reused: no new account and no new email.</p>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class GuardianAccountService {

    public static final String GUARDIAN_ROLE = "GUARDIAN";
    private static final String KEYCLOAK_GUARDIAN_ROLE = "guardian";

    private final UserRepository userRepository;
    private final UserRoleRepository userRoleRepository;
    private final KeycloakUserService keycloakUserService;
    private final EmailVerificationService emailVerificationService;
    private final UserContactRules contactRules;
    private final EmailService emailService;
    private final SchoolRepository schoolRepository;

    @Value("${app.mail.app-url:http://localhost:3000}")
    private String appUrl;

    public record GuardianAccount(User user, boolean created) {}

    /** Normalized guardian phone (+234…), or an IllegalArgumentException (400) if invalid. */
    public String normalizePhone(String phone) {
        return PhoneNumberValidator.validateAndFormat(phone);
    }

    @Transactional
    /**
     * Fills a blank name or phone from the parent account the email already has, so a school
     * doesn't retype them (and can't see them before the link). Without an account they are required.
     */
    public void complete(UUID tenantId, GuardianDetails d) {
        var account = contactRules.reusableGuardian(tenantId, d.getEmail());
        if (blank(d.getFirstName())) d.setFirstName(account.map(User::getFirstName).orElse(null));
        if (blank(d.getLastName())) d.setLastName(account.map(User::getLastName).orElse(null));
        if (blank(d.getPhone())) d.setPhone(account.map(User::getPhone).orElse(null));
        Map<String, String> missing = new LinkedHashMap<>();
        if (blank(d.getFirstName())) missing.put("guardian.firstName", "Guardian first name is required");
        if (blank(d.getLastName())) missing.put("guardian.lastName", "Guardian surname is required");
        if (blank(d.getPhone())) missing.put("guardian.phone", "Guardian phone is required");
        if (!missing.isEmpty()) throw new com.school.attendance.common.exception.FieldValidationException(missing);
    }

    private static boolean blank(String s) {
        return s == null || s.isBlank();
    }

    public GuardianAccount findOrCreate(UUID tenantId, UUID schoolId, UUID createdBy, GuardianDetails details) {
        return findOrCreate(tenantId, schoolId, createdBy, details, true);
    }

    /**
     * {@code sendEmail} false (learner import with emails held back): a new login is made with a
     * temporary password nobody is told, marked {@code loginEmailPending}, and nothing is emailed,
     * not even the "linked to your account" note; {@link #sendLogin} sends it later.
     */
    public GuardianAccount findOrCreate(UUID tenantId, UUID schoolId, UUID createdBy, GuardianDetails details, boolean sendEmail) {
        complete(tenantId, details);
        String email = details.getEmail().trim().toLowerCase(Locale.ROOT);
        String phone = normalizePhone(details.getPhone());
        // Same rule the admission form checks up front (deactivated, other organisation, phone in use)
        contactRules.requireGuardianUsable(tenantId, email, phone);

        var existing = userRepository.findByEmail(email);
        if (existing.isPresent()) {
            User user = existing.get();
            // A school this parent wasn't linked to before: tell them (a wrong link is then noticed)
            boolean newSchool = userRoleRepository.findSchoolRoleAnyState(user.getId(), GUARDIAN_ROLE, schoolId).isEmpty();
            ensureGuardianRole(user, tenantId, schoolId, createdBy);
            log.info("Linked existing user {} as guardian for school {}", user.getId(), schoolId);
            // One parent, one login: a school of another organisation reuses the account and
            // tells the parent, who signs in as usual. No new password is sent.
            if (newSchool && sendEmail) notifyLinked(user, schoolId);
            return new GuardianAccount(user, false);
        }

        String tempPassword = PasswordGenerator.generatePassword();
        String keycloakUserId = keycloakUserService.createUserWithTenantAndSchool(
                email, details.getFirstName().trim(), details.getLastName().trim(),
                tempPassword, KEYCLOAK_GUARDIAN_ROLE, tenantId, schoolId);

        User user = userRepository.save(User.builder()
                .email(email)
                .firstName(details.getFirstName().trim())
                .lastName(details.getLastName().trim())
                .phone(phone)
                .keycloakId(keycloakUserId)
                .emailVerified(false)
                .tenantId(tenantId)
                .isPlatformAdmin(false)
                .createdBy(createdBy)
                .loginEmailPending(sendEmail ? null : true)
                .build());

        userRoleRepository.save(UserRole.builder()
                .userId(user.getId())
                .role(GUARDIAN_ROLE)
                .tenantId(tenantId)
                .schoolId(schoolId)
                .isActive(true)
                .assignedAt(LocalDateTime.now())
                .assignedBy(createdBy)
                .build());

        if (!sendEmail) {
            log.info("Created guardian account {} for school {}; login email held back", user.getId(), schoolId);
            return new GuardianAccount(user, true);
        }
        emailLogin(user, tenantId, schoolId, keycloakUserId, tempPassword);
        log.info("Created guardian account {} for school {} and sent verification email", user.getId(), schoolId);
        return new GuardianAccount(user, true);
    }

    /**
     * Sends a held-back login: a new temporary password, emailed with the verification link (the
     * same email as at enrolment). Only for a login whose email is still pending.
     */
    public void sendLogin(User user, UUID tenantId, UUID schoolId) {
        if (!Boolean.TRUE.equals(user.getLoginEmailPending())) {
            throw new BusinessException(user.getFullName() + " already has their login.");
        }
        if (user.getKeycloakId() == null) throw new BusinessException(user.getFullName() + " has no login.");
        String tempPassword = PasswordGenerator.generatePassword();
        keycloakUserService.setUserPassword(user.getKeycloakId(), tempPassword, true);
        emailLogin(user, tenantId, schoolId, user.getKeycloakId(), tempPassword);
        user.setLoginEmailPending(null);
        userRepository.save(user);
        log.info("Sent the held-back login of guardian {} (school {})", user.getId(), schoolId);
    }

    private void emailLogin(User user, UUID tenantId, UUID schoolId, String keycloakUserId, String tempPassword) {
        String email = user.getEmail();
        String recipientName = user.getFullName();
        emailVerificationService.createVerificationAndSendEmail(
                email,
                recipientName,
                EmailVerification.VerificationType.GUARDIAN_EMAIL,
                Map.of(
                        "tenantId", tenantId.toString(),
                        "schoolId", schoolId.toString(),
                        "userId", user.getId().toString(),
                        "keycloakUserId", keycloakUserId,
                        "recipientName", recipientName,
                        "tempPassword", tempPassword
                ));
    }

    private void ensureGuardianRole(User user, UUID tenantId, UUID schoolId, UUID createdBy) {
        // One role row per scope (uk_user_role_scope): reactivate a revoked one instead of inserting
        var role = userRoleRepository.findSchoolRoleAnyState(user.getId(), GUARDIAN_ROLE, schoolId).orElse(null);
        if (role == null) {
            userRoleRepository.save(UserRole.builder()
                    .userId(user.getId())
                    .role(GUARDIAN_ROLE)
                    .tenantId(tenantId)
                    .schoolId(schoolId)
                    .isActive(true)
                    .assignedAt(LocalDateTime.now())
                    .assignedBy(createdBy)
                    .build());
        } else if (!Boolean.TRUE.equals(role.getIsActive())) {
            role.setIsActive(true);
            role.setRevokedAt(null);
            role.setRevokedBy(null);
            role.setAssignedAt(LocalDateTime.now());
            role.setAssignedBy(createdBy);
            userRoleRepository.save(role);
        }
        if (user.getKeycloakId() != null) {
            // Logs and carries on if the user already has the role
            keycloakUserService.assignRoleToUser(user.getKeycloakId(), KEYCLOAK_GUARDIAN_ROLE);
        }
    }

    /**
     * Has this guardian signed in to the app? From then on their name, phone and email are theirs:
     * schools can no longer change them. Known from our own record, or from Keycloak (a login
     * that has replaced its temporary password has signed in), which is then recorded.
     */
    public boolean hasSignedIn(User user) {
        if (user.getFirstSignedInAt() != null) return true;
        if (user.getKeycloakId() == null) return false;
        boolean signedIn;
        try {
            signedIn = keycloakUserService.hasCompletedFirstSignIn(user.getKeycloakId());
        } catch (Exception e) {
            // Can't tell: refuse the school's edit rather than overwrite details the parent may own
            throw new BusinessException("Can't check the guardian's account right now. Please try again shortly.");
        }
        if (signedIn) {
            user.setFirstSignedInAt(LocalDateTime.now());
            userRepository.save(user);
        }
        return signedIn;
    }

    /** Records the guardian's first sign-in (called by the parent pages). */
    public void recordSignIn(User user) {
        if (user.getFirstSignedInAt() == null) {
            user.setFirstSignedInAt(LocalDateTime.now());
            userRepository.save(user);
        }
    }

    /**
     * Corrects a guardian's own account: name, phone and email. The account is shared by
     * all their linked learners. A new email becomes their login: it is marked unverified
     * in Keycloak and a verification email goes to the new address.
     *
     * @return true when the email changed
     */
    @Transactional
    public boolean updateContact(User user, UUID tenantId, UUID schoolId,
                                 String firstName, String lastName, String rawEmail, String rawPhone) {
        String email = rawEmail.trim().toLowerCase(Locale.ROOT);
        String phone = normalizePhone(rawPhone);
        boolean emailChanged = !email.equalsIgnoreCase(user.getEmail());

        if (emailChanged && userRepository.findByEmail(email).isPresent()) {
            throw new DuplicateResourceException("The email " + email + " is already used by another account.");
        }
        contactRules.requirePhoneFree(phone, user.getId(), "The phone number");

        user.setFirstName(firstName.trim());
        user.setLastName(lastName.trim());
        user.setPhone(phone);
        if (emailChanged) {
            user.setEmail(email);
            user.setEmailVerified(false);
        }
        userRepository.save(user);

        if (user.getKeycloakId() != null) {
            // Remote call last: if it fails the transaction rolls back and nothing changes
            keycloakUserService.updateUserProfile(user.getKeycloakId(), email, user.getFirstName(), user.getLastName());
        }

        if (emailChanged) {
            emailVerificationService.createVerificationAndSendEmail(
                    email,
                    user.getFullName(),
                    EmailVerification.VerificationType.GUARDIAN_EMAIL,
                    Map.of(
                            "tenantId", tenantId.toString(),
                            "schoolId", schoolId.toString(),
                            "userId", user.getId().toString(),
                            "keycloakUserId", user.getKeycloakId() == null ? "" : user.getKeycloakId(),
                            "recipientName", user.getFullName()
                    ));
            log.info("Guardian {} email changed; verification sent to the new address", user.getId());
        }
        return emailChanged;
    }

    private void notifyLinked(User user, UUID schoolId) {
        String school = schoolRepository.findById(schoolId).map(School::getName).orElse("A new school");
        String to = user.getEmail();
        String name = user.getFullName();
        Runnable send = () -> {
            try {
                emailService.sendHtmlEmail(to, school + " has linked your child to your account",
                        "<p>Dear " + HtmlUtils.htmlEscape(name) + ",</p>"
                                + "<p><b>" + HtmlUtils.htmlEscape(school) + "</b> has added your child to your parent account.</p>"
                                + "<p>Sign in with your usual email and password to see them alongside your other children: "
                                + "<a href=\"" + appUrl + "\">" + appUrl + "</a></p>"
                                + "<p><b>Has your child moved from another school?</b> Let the old school know, so they stop "
                                + "marking your child absent: in the parent portal, open your child at the old school and choose "
                                + "<i>Tell the school my child has left</i>. The old school isn't told where your child has gone. "
                                + "You can also download a transfer pack there to give the new school.</p>"
                                + "<p>If you don't recognise this school, please contact them.</p>");
            } catch (Exception e) {
                log.warn("Could not send the linked-account email to {}: {}", to, e.getMessage());
            }
        };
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
    }
}
