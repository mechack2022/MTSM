package com.school.attendance.classmanagement.dto;

import java.util.UUID;

/** Who is changing a class: for the audit log. */
public record ArmActor(UUID userId, String name, String role) {
    public static final ArmActor SYSTEM = new ArmActor(null, "System", "SYSTEM");
}
