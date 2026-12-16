package com.school.attendance.user.dto;

import java.time.LocalDateTime;

/**
 * The state of a staff member's login, for the School Admin.
 *
 * @param state          NONE (never had a login), BROKEN (linked to a login that no longer exists), ACTIVE, DISABLED
 * @param accessRole     the access the login gives (from its roles), else the one recorded on the staff record
 * @param suggestedAccess the access the job title suggests, for creating a login
 * @param recordMismatch the recorded access and the login's roles disagree
 */
public record StaffLoginStatus(
        String state,
        String accessRole,
        String accessRoleDisplay,
        String suggestedAccess,
        boolean recordMismatch,
        LocalDateTime invitationSentAt,
        LocalDateTime accountActivatedAt,
        Boolean invitationSent) {

    public StaffLoginStatus withInvitationSent(boolean sent) {
        return new StaffLoginStatus(state, accessRole, accessRoleDisplay, suggestedAccess, recordMismatch,
                invitationSentAt, accountActivatedAt, sent);
    }
}
