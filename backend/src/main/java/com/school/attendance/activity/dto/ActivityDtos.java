package com.school.attendance.activity.dto;

import com.school.attendance.activity.service.ActivityRecorder.Detail;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/** What the platform admin sees: every tenant's activity, and the platform's figures. */
public final class ActivityDtos {

    private ActivityDtos() {}

    public record Row(UUID id, Instant at, UUID tenantId, String tenant, UUID schoolId, String school, String userName, String userRole,
                      String area, String areaLabel, String action, String target, String outcome, boolean important, String note,
                      List<Detail> details, String ip, String device, Integer durationMs, String source) {}

    /** One thing a staff member did in the school, for their profile: no address, device or details. */
    public record StaffAction(Instant at, String area, String action, String target) {}

    public record ActivityPage(List<Row> rows, long total, int page, int size) {}

    public record Option(String id, String label) {}

    public record SchoolOption(UUID id, String name, UUID tenantId) {}

    public record Filters(List<Option> tenants, List<SchoolOption> schools, List<Option> areas) {}

    public record Totals(long tenants, long schools, long learners, long staff, long guardians) {}

    public record Today(long actions, long yesterday, long people, long schools, long refused, long errors) {}

    public record DayCount(LocalDate date, long actions) {}

    public record AreaCount(String area, String label, long actions) {}

    public record SchoolPulse(UUID id, String name, UUID tenantId, String tenant, String status, long learners, long staff,
                              long actions, Instant lastAt) {}

    /** Areas and schools count the last 7 days, today included; recordingSince is when automatic recording began. */
    public record Overview(Totals totals, Today today, List<DayCount> trend, List<AreaCount> areas, List<SchoolPulse> schools,
                           List<Row> attention, List<Row> latest, Instant recordingSince) {}

    /** How many there were at the end of that day, counting only those still on the system. */
    public record GrowthPoint(LocalDate date, long learners, long staff, long guardians) {}

    /** One school day in every school together; attended = present + late. */
    public record AttendanceDay(LocalDate date, long marked, long attended) {}

    public record HourCount(int hour, long actions) {}

    public record NamedCount(String key, long actions) {}

    public record SchoolSize(UUID id, String name, long learners, long staff) {}

    /** Hours, roles and outcomes count the last {@code days} days, today included. */
    public record Charts(int days, List<GrowthPoint> growth, List<AttendanceDay> attendance, List<HourCount> hours,
                         List<NamedCount> roles, List<NamedCount> outcomes, List<SchoolSize> sizes) {}
}
