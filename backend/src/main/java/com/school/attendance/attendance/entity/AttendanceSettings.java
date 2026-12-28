package com.school.attendance.attendance.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.UUID;

/** A school's attendance settings. A school with no row uses the defaults. */
@Entity
@Table(name = "attendance_settings")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AttendanceSettings {

    public static final int DEFAULT_TEACHER_EDIT_DAYS = 7;
    public static final LocalTime DEFAULT_STAFF_START = LocalTime.of(7, 30);
    public static final int DEFAULT_STAFF_GRACE_MINUTES = 10;
    public static final int DEFAULT_STAFF_EDIT_DAYS = 7;

    @Id
    @Column(name = "school_id")
    private UUID schoolId;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    /** Email the guardian when their child is marked absent (not excused). */
    @Column(name = "notify_guardian_on_absence")
    private Boolean notifyGuardianOnAbsence;

    /** How many days back a class teacher may take or correct a register. */
    @Column(name = "teacher_edit_days")
    private Integer teacherEditDays;

    /** When staff are due at school. Signing in after this plus the grace minutes is late. */
    @Column(name = "staff_start_time")
    private LocalTime staffStartTime;

    @Column(name = "staff_grace_minutes")
    private Integer staffGraceMinutes;

    /** Staff may sign themselves in and out. When off, only supervisors mark the staff register. */
    @Column(name = "staff_self_sign_in")
    private Boolean staffSelfSignIn;

    /** How far back Head Teachers and Principals may mark staff, and staff may ask for a correction. */
    @Column(name = "staff_edit_days")
    private Integer staffEditDays;

    /** When the staff day closes: everyone on the register not yet marked becomes absent (on leave: excused). */
    @Column(name = "staff_close_time")
    private LocalTime staffCloseTime;

    /** Close the staff day by itself at {@code staffCloseTime}. null = yes. */
    @Column(name = "staff_auto_close")
    private Boolean staffAutoClose;

    @Column(name = "updated_by_name", length = 200)
    private String updatedByName;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    public boolean notifyOnAbsence() {
        return Boolean.TRUE.equals(notifyGuardianOnAbsence);
    }

    public int editDays() {
        return teacherEditDays == null ? DEFAULT_TEACHER_EDIT_DAYS : teacherEditDays;
    }

    public LocalTime startTime() {
        return staffStartTime == null ? DEFAULT_STAFF_START : staffStartTime;
    }

    public int graceMinutes() {
        return staffGraceMinutes == null ? DEFAULT_STAFF_GRACE_MINUTES : staffGraceMinutes;
    }

    public boolean selfSignIn() {
        return staffSelfSignIn == null || staffSelfSignIn;
    }

    public int staffDays() {
        return staffEditDays == null ? DEFAULT_STAFF_EDIT_DAYS : staffEditDays;
    }

    public static final LocalTime DEFAULT_STAFF_CLOSE = LocalTime.of(16, 0);

    public LocalTime closeTime() {
        return staffCloseTime == null ? DEFAULT_STAFF_CLOSE : staffCloseTime;
    }

    public boolean autoClose() {
        return staffAutoClose == null || staffAutoClose;
    }

    /** Late when signing in after the start time plus the grace minutes. */
    public boolean isLate(LocalTime signIn) {
        return signIn.isAfter(startTime().plusMinutes(graceMinutes()));
    }

    public static AttendanceSettings defaults(UUID schoolId, UUID tenantId) {
        return AttendanceSettings.builder().schoolId(schoolId).tenantId(tenantId).notifyGuardianOnAbsence(false)
                .teacherEditDays(DEFAULT_TEACHER_EDIT_DAYS).build();
    }
}
