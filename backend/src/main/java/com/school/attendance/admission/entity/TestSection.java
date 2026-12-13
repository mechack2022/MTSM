package com.school.attendance.admission.entity;

import java.util.List;
import java.util.UUID;

/**
 * One subject of a test paper, stored as JSON inside {@link EntranceTestPaper}.
 * FIXED uses the listed questions (their own marks); RANDOM draws {@code randomCount}
 * approved bank questions per candidate, each worth {@code marksEach}.
 * {@code paperMaxMarks} is only used by paper (non-CBT) tests.
 */
public record TestSection(String id, String subject, Selection selection, List<UUID> questionIds,
                          int randomCount, int marksEach, int paperMaxMarks) {

    public enum Selection { FIXED, RANDOM }

    public List<UUID> questionIds() {
        return questionIds == null ? List.of() : questionIds;
    }
}
