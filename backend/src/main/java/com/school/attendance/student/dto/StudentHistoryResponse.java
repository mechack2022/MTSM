package com.school.attendance.student.dto;

import com.school.attendance.student.entity.StudentHistory;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

public record StudentHistoryResponse(
        UUID id,
        StudentHistory.Action action,
        String summary,
        List<StudentHistory.FieldChange> changes,
        String reason,
        UUID actorId,
        String actorName,
        LocalDateTime createdAt) {

    public static StudentHistoryResponse of(StudentHistory h) {
        return new StudentHistoryResponse(h.getId(), h.getAction(), h.getSummary(),
                h.getChanges() == null ? List.of() : h.getChanges(), h.getReason(),
                h.getActorId(), h.getActorName(), h.getCreatedAt());
    }
}
