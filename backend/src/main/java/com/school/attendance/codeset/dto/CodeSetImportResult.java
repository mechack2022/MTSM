package com.school.attendance.codeset.dto;

import lombok.*;

import java.util.ArrayList;
import java.util.List;

/**
 * Outcome of an Excel import (or of its dry run / preview).
 * Re-importing the same file yields only SKIPPED rows: nothing is duplicated.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CodeSetImportResult {

    /** true = preview only; nothing was saved. */
    private boolean dryRun;

    private int rowsRead;
    private int setsCreated;
    /** Built-in sets the tenant didn't have, created from the platform default. */
    private int setsSeeded;
    private int setsExisting;
    private int valuesCreated;
    private int valuesSkipped;
    private int errorCount;

    @Builder.Default
    private List<SetSummary> sets = new ArrayList<>();

    /** Only rows worth showing: errors, skips with a reason, and creations. */
    @Builder.Default
    private List<RowResult> rows = new ArrayList<>();

    public enum SetAction { CREATED, SEEDED, EXISTING, ERROR }

    public enum RowAction { VALUE_CREATED, SET_ONLY, SKIPPED, ERROR }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class SetSummary {
        private String code;
        private String name;
        private SetAction action;
        private String status;
        private int valuesAdded;
        private int valuesSkipped;
        private String message;
    }

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class RowResult {
        private int row;
        private String codeSet;
        private String value;
        private String valueCode;
        private RowAction action;
        private String message;
    }
}
