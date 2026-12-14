package com.school.attendance.admission.dto;

import java.util.List;

/**
 * Outcome of a question import, or of its preview ({@code dryRun}: nothing saved).
 * READY = would be added; CREATED = added; SKIPPED = already in the bank; ERROR = not imported.
 */
public record QuestionImportResult(boolean dryRun, int rowsRead, int ready, int created, int skipped, int errors, List<RowResult> rows) {

    public enum Action { READY, CREATED, SKIPPED, ERROR }

    public record RowResult(int row, String subject, String tier, String level, String type, String question, Action action, String message) {}
}
