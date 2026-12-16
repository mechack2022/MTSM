package com.school.attendance.user.entity;

import java.util.Set;

/**
 * What a staff member can do in the app: the Keycloak realm role their login gets.
 * Separate from the job title ({@link StaffRole}): a Bursar is not a School Admin,
 * a Head of Department still teaches.
 */
public enum AccessRole {
    SCHOOL_ADMIN("school_admin", "School Admin", "Everything at this school: staff, learners, admissions, settings, audit logs."),
    PRINCIPAL("principal", "Principal", "Leads the school: staff and learner attendance, staff records, learners and guardians, admissions (view)."),
    HEAD_TEACHER("head_teacher", "Head Teacher", "Leads teaching: staff and learner attendance, staff records, learners, admissions (view)."),
    REGISTRAR("registrar", "Registrar", "Runs admissions: applicants, intakes, entrance tests. Own sign-in and profile."),
    TEACHER("teacher", "Teacher", "Own classes and teaching: registers, learners of their class, own sign-in and profile."),
    STAFF("staff", "Non-teaching staff", "Own sign-in, attendance record and profile only.");

    /** Only the School Admin gives these. */
    public static final Set<AccessRole> ADMIN_GRANTS = Set.of(SCHOOL_ADMIN, PRINCIPAL, HEAD_TEACHER);

    /** Every realm role that gives app access to a staff login, old per-teacher roles included: a login holds one. */
    public static final Set<String> APP_ROLES = Set.of(
            "school_admin", "principal", "head_teacher", "registrar", "teacher", "staff", "class_teacher", "subject_teacher");

    /** The access a login's realm roles give, highest first; null when it holds none. */
    public static AccessRole fromRealmRoles(java.util.Collection<String> roles) {
        for (AccessRole a : values()) if (roles.contains(a.keycloakRole)) return a;
        if (roles.contains("class_teacher") || roles.contains("subject_teacher")) return TEACHER;
        return null;
    }

    private final String keycloakRole;
    private final String label;
    private final String description;

    AccessRole(String keycloakRole, String label, String description) {
        this.keycloakRole = keycloakRole;
        this.label = label;
        this.description = description;
    }

    public String keycloakRole() { return keycloakRole; }
    public String label() { return label; }
    public String description() { return description; }

    /** The suggested access for a job title. School Admin is never a default: it is always chosen on purpose. */
    public static AccessRole defaultFor(StaffRole job) {
        if (job == null) return TEACHER;
        return switch (job) {
            case PRINCIPAL -> PRINCIPAL;
            case VICE_PRINCIPAL, HEAD_TEACHER -> HEAD_TEACHER;
            case REGISTRAR -> REGISTRAR;
            case BURSAR, EXAMINATION_OFFICER, TIMETABLE_OFFICER, ADMIN_STAFF, COUNSELOR, LIBRARIAN, LAB_TECHNICIAN,
                 ICT_COORDINATOR, SECURITY_STAFF, MAINTENANCE_STAFF -> STAFF;
            default -> TEACHER; // teaching roles, HODs, coordinators, sports
        };
    }
}
