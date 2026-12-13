package com.school.attendance.admission.entity;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/** A published entrance test result. Final: it is written once and never changed. */
public record TestResult(UUID paperId, int total, int max, int pct, int passMark, boolean passed,
                         List<SubjectScore> bySubject, LocalDateTime publishedAt, String publishedBy) {

    public record SubjectScore(String subject, int score, int max) {}
}
