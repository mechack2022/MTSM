package com.school.attendance.teaching.dto;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class TeachingDtos {

    private TeachingDtos() {}

    /** status: UPCOMING, ACTIVE or COMPLETED, from today's date. */
    public record TermRef(UUID id, String name, String session, LocalDate start, LocalDate end, String status) {}

    /** One subject an arm takes, and who teaches it (staffId null = nobody yet). */
    public record Slot(UUID subjectId, String code, String name, String icon, boolean compulsory, int periodsPerWeek,
                       UUID staffId, String staffName, String staffStatus) {}

    public record ArmPlan(UUID armId, String name, String className, String levelLabel, String section, String sectionLabel,
                          String stream, String streamLabel, boolean needsStream, String classTeacher,
                          List<Slot> slots, int open) {}

    public record TeacherLine(UUID armId, String armName, UUID subjectId, String subjectName, int periodsPerWeek) {}

    /** status: the staff record's employment status (ACTIVE, ON_LEAVE, or another when they have left). */
    public record TeacherLoad(UUID staffId, String name, String staffNumber, String role, String section, String status,
                              boolean assignable, int periods, List<TeacherLine> lines) {}

    public record Totals(int slots, int assigned, int open, int teachers, int overloaded, int needsAttention) {}

    public record Overview(String session, List<TermRef> terms, TermRef term, boolean editable, String readOnlyReason,
                           List<ArmPlan> arms, List<TeacherLoad> teachers, Totals totals, int maxTeacherPeriods,
                           TermRef previous, long previousCount) {}

    public record AssignRequest(UUID staffId) {}

    public record CopyResult(int copied, int skipped, Overview overview) {}

    public record MyLine(UUID armId, String armName, String levelLabel, UUID subjectId, String subjectName, String code,
                         String icon, boolean compulsory, int periodsPerWeek, int learners) {}

    /** linked false: the login has no staff record at this school. */
    public record MyTeaching(boolean linked, TermRef term, List<MyLine> lines, int periods, int maxTeacherPeriods) {}
}
