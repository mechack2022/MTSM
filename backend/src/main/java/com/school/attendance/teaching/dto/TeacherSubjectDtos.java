package com.school.attendance.teaching.dto;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

public final class TeacherSubjectDtos {

    private TeacherSubjectDtos() {}

    /** A subject the school offers, at one section (JSS Mathematics, SSS Mathematics, ...). */
    public record SubjectRef(UUID subjectId, String code, String name, String icon, String section, String sectionLabel) {}

    /** On the teacher's list. source: JOB_TITLE, ASSIGNED, LEADER, TEACHER, IMPORT. */
    public record ListedSubject(UUID id, SubjectRef subject, String source, LocalDateTime addedAt) {}

    /** status: PROPOSED or DECLINED (the last few declined are kept so the teacher sees why). */
    public record Proposal(UUID id, UUID staffId, String staffName, SubjectRef subject, String status, String note,
                           LocalDateTime proposedAt, String decisionNote, LocalDateTime decidedAt) {}

    /**
     * One teacher's "subjects I can teach". canEdit: the caller is a leader (edits the list,
     * decides proposals). canPropose: the caller is this teacher.
     */
    public record Profile(UUID staffId, String staffName, String jobTitle, String section, String sectionLabel,
                          List<ListedSubject> subjects, List<Proposal> proposals, List<SubjectRef> suggestions,
                          List<SubjectRef> offered, boolean canEdit, boolean canPropose, String policy) {}

    public record SetListRequest(List<UUID> subjectIds) {}

    public record ProposeRequest(UUID subjectId, String note) {}

    public record DecideRequest(String note) {}

    public record PolicyRequest(String policy) {}

    public record PolicyResult(String policy) {}
}
