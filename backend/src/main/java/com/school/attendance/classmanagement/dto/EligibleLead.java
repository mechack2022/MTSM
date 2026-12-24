package com.school.attendance.classmanagement.dto;

import java.util.UUID;

/**
 * A staff member of the section who can be made a class's lead teacher. {@code signedIn}: has
 * used their login at least once (they can take the register only once they have).
 * {@code leadsArmId}/{@code leadsArm}: the class they already lead (a teacher leads one class).
 */
public record EligibleLead(UUID id, String fullName, String staffNumber, String primaryRoleDisplay,
                           boolean signedIn, boolean onLeave, UUID leadsArmId, String leadsArm) {}
