package com.school.attendance.teaching.dto;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public final class TeachingDtos {

    private TeachingDtos() {}

    /** status: UPCOMING, ACTIVE or COMPLETED, from today's date. */
    public record TermRef(UUID id, String name, String session, LocalDate start, LocalDate end, String status) {}

    /**
     * One subject an arm takes, and who teaches it (staffId null = nobody yet). outside: the teacher
     * doesn't have this subject on their "subjects I can teach" list; outsideReason/Note say why it was given anyway.
     */
    public record Slot(UUID subjectId, String code, String name, String icon, boolean compulsory, int periodsPerWeek,
                       UUID staffId, String staffName, String staffStatus,
                       boolean outside, String outsideReason, String outsideNote) {}

    public record ArmPlan(UUID armId, String name, String className, String levelLabel, String section, String sectionLabel,
                          String stream, String streamLabel, boolean needsStream, String classTeacher,
                          List<Slot> slots, int open) {}

    public record TeacherLine(UUID armId, String armName, UUID subjectId, String subjectName, int periodsPerWeek) {}

    /** status: the staff record's employment status (ACTIVE, ON_LEAVE, or another when they have left). */
    /** subjectIds: the teacher's "subjects I can teach" (approved). */
    /** limit: their most periods a week (their own, else the school's); ownLimit: set for them alone. */
    public record TeacherLoad(UUID staffId, String name, String staffNumber, String role, String section, String status,
                              boolean assignable, int periods, List<TeacherLine> lines, List<UUID> subjectIds,
                              int limit, Integer ownLimit) {}

    /** outside: assignments to a teacher without the subject on their list. */
    public record Totals(int slots, int assigned, int open, int teachers, int overloaded, int needsAttention, int outside) {}

    /**
     * subjectPolicy: GUIDE (a subject outside a teacher's list needs a reason and is flagged) or
     * STRICT (only teachers with it on their list). canSetPolicy: the School Admin.
     */
    public record Overview(String session, List<TermRef> terms, TermRef term, boolean editable, String readOnlyReason,
                           List<ArmPlan> arms, List<TeacherLoad> teachers, Totals totals, int maxTeacherPeriods,
                           TermRef previous, long previousCount,
                           String subjectPolicy, boolean canSetPolicy, long pendingProposals) {}

    /**
     * reason, when the teacher doesn't have the subject on their list: COVER (covering an absence),
     * SHORTAGE (no qualified teacher free), QUALIFIED (they can teach it: it is added to their list),
     * OTHER (with a note).
     */
    public record AssignRequest(UUID staffId, String reason, String note) {}

    public record CopyResult(int copied, int skipped, Overview overview) {}

    /** maxPeriods: most periods a week; for a teacher, null = back to the school's limit. */
    public record LimitRequest(Integer maxPeriods) {}

    public record MyLine(UUID armId, String armName, String levelLabel, UUID subjectId, String subjectName, String code,
                         String icon, boolean compulsory, int periodsPerWeek, int learners) {}

    /** linked false: the login has no staff record at this school. */
    public record MyTeaching(boolean linked, TermRef term, List<MyLine> lines, int periods, int maxTeacherPeriods) {}
}
