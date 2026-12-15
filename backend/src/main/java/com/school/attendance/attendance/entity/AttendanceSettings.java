package com.school.attendance.attendance.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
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

    public static AttendanceSettings defaults(UUID schoolId, UUID tenantId) {
        return AttendanceSettings.builder().schoolId(schoolId).tenantId(tenantId).notifyGuardianOnAbsence(false)
                .teacherEditDays(DEFAULT_TEACHER_EDIT_DAYS).build();
    }
}
