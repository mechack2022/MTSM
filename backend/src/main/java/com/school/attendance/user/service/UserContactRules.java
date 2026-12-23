package com.school.attendance.user.service;

import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.common.exception.DuplicateResourceException;
import com.school.attendance.user.entity.User;
import com.school.attendance.user.repository.UserRepository;
import com.school.attendance.user.repository.UserRoleRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;
import java.util.Optional;
import java.util.UUID;

/**
 * One place for the rule that a phone number belongs to one user account ({@code users.phone}
 * is unique). Every flow that creates or changes a user's phone checks here first, so a clash
 * is reported up front with a clear message, not as a database error at the end (or after a
 * Keycloak login was already created).
 *
 * <p>Phones must already be normalised (+234…) by {@code PhoneNumberValidator}.</p>
 */
@Component
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class UserContactRules {

    private final UserRepository userRepository;
    private final UserRoleRepository userRoleRepository;

    /**
     * Refuses a phone already used by another account. {@code exceptUserId}: the account being
     * changed (its own number is fine); null when creating.
     */
    public void requirePhoneFree(String phone, UUID exceptUserId, String label) {
        if (phone == null || phone.isBlank()) return;
        Optional<User> owner = userRepository.findByPhone(phone);
        if (owner.isPresent() && !owner.get().getId().equals(exceptUserId)) {
            throw new DuplicateResourceException(label + " " + phone + " is already used by another account. Each person needs their own phone number.");
        }
    }

    /**
     * Why this guardian could not get (or be linked to) a portal account at enrolment, or empty
     * when they can. Mirrors {@code GuardianAccountService.findOrCreate}: an existing account with
     * the same email is reused, so its phone is not a clash; otherwise the phone must not belong
     * to anyone else.
     *
     * <p>One parent, one login: an account from this tenant is always reused (a sibling, or a
     * staff member who is also a parent here). An account from another tenant is reused only if
     * it is a guardian account; a staff or admin login of another organisation is refused.</p>
     */
    public Optional<String> guardianProblem(UUID tenantId, String rawEmail, String phone) {
        String email = rawEmail == null ? "" : rawEmail.trim().toLowerCase(Locale.ROOT);
        Optional<User> byEmail = email.isEmpty() ? Optional.empty() : userRepository.findByEmail(email);
        if (byEmail.isPresent()) {
            User user = byEmail.get();
            if (user.isDeleted()) return Optional.of("The account for " + email + " has been deactivated. Use a different guardian email.");
            if (Boolean.TRUE.equals(user.getIsPlatformAdmin())
                    || (!tenantId.equals(user.getTenantId()) && !isGuardianAccount(user))) {
                return Optional.of("The email " + email + " is already registered to another organisation. Use the guardian's own email.");
            }
            return Optional.empty();
        }
        if (phone != null && userRepository.existsByPhone(phone)) {
            return Optional.of("The phone number " + phone + " is already used by another account. Use the guardian's own number. "
                    + "If the guardian already has an account (for example a brother or sister is enrolled), use the email of that account.");
        }
        return Optional.empty();
    }

    /** A parent's login: it has held the GUARDIAN role and never any other (active or revoked). */
    /**
     * The existing account an email would reuse as a guardian, when it can be used as one. The
     * guardian forms may leave the name and phone blank for it: they come from the account.
     */
    public Optional<User> reusableGuardian(UUID tenantId, String rawEmail) {
        String email = rawEmail == null ? "" : rawEmail.trim().toLowerCase(Locale.ROOT);
        if (email.isEmpty()) return Optional.empty();
        return userRepository.findByEmail(email).filter(u -> guardianProblem(tenantId, email, null).isEmpty());
    }

    public boolean isGuardianAccount(User user) {
        var roles = userRoleRepository.findByUserId(user.getId());
        return !roles.isEmpty() && roles.stream().allMatch(r -> GUARDIAN_ROLE.equals(r.getRole()));
    }

    private static final String GUARDIAN_ROLE = "GUARDIAN";

    public void requireGuardianUsable(UUID tenantId, String email, String phone) {
        guardianProblem(tenantId, email, phone).ifPresent(msg -> {
            if (msg.contains("already used")) throw new DuplicateResourceException(msg);
            throw new BusinessException(msg);
        });
    }
}
