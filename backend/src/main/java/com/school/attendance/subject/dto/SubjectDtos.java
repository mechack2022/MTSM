package com.school.attendance.subject.dto;

import java.util.List;
import java.util.UUID;

public final class SubjectDtos {
    private SubjectDtos() {}

    /** A subject in the Tenant Admin's catalogue. */
    public record TenantSubject(UUID id, String code, String name, String description, String icon,
                                String section, String sectionLabel, String type, String typeLabel,
                                String track, String trackLabel, int periodsPerWeek, boolean practical,
                                boolean locked, boolean active, long schoolsNotOffering, long schoolsChanged) {}

    /**
     * A subject as one school sees it.
     *
     * @param source INHERITED (as the tenant set it), CHANGED (this school changed it), LOCKED (the tenant
     *               decides), SCHOOL (this school added it)
     */
    public record SchoolSubject(UUID id, String code, String name, String description, String icon,
                                String section, String sectionLabel, String type, String typeLabel,
                                String track, String trackLabel, boolean practical,
                                String source, boolean offered, int periodsPerWeek, Integer tenantPeriods,
                                boolean active) {}

    public record Option(String code, String label) {}

    public record Options(List<Option> sections, List<Option> types, List<Option> tracks) {}

    /** Create or edit a subject. The code is only read on create; blank = generated from the name. */
    public record SubjectRequest(String code, String name, String description, String icon, String section,
                                 String type, String track, Integer periodsPerWeek, Boolean practical,
                                 Boolean locked) {}

    /** A school's use of a tenant subject. periodsPerWeek null = the tenant's. */
    public record SchoolSettingRequest(Boolean offered, Integer periodsPerWeek) {}
}
