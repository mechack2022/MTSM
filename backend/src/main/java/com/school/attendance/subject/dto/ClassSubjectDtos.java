package com.school.attendance.subject.dto;

import java.util.List;
import java.util.Map;
import java.util.UUID;

public final class ClassSubjectDtos {
    private ClassSubjectDtos() {}

    public record SessionRef(UUID id, String name) {}

    public record Arm(UUID id, String name, String stream, String streamLabel) {}

    /** One stream's load in a class level (stream ALL outside Senior Secondary). */
    public record StreamLoad(String stream, String label, int compulsory, int elective, int compulsoryPeriods, int arms) {}

    public record LevelSummary(String className, String label, String section, String sectionLabel,
                               List<Arm> arms, List<StreamLoad> streams, int armsWithoutStream) {}

    public record Overview(SessionRef session, List<LevelSummary> levels, int maxPeriods) {}

    /**
     * A subject the level could take, with what it is in each stream.
     *
     * @param cells   stream → COMPULSORY or ELECTIVE; a stream missing = not taken
     * @param offered false: the school no longer offers it; saving removes it from the class
     */
    public record SubjectLine(UUID subjectId, String code, String name, String icon, String type, String typeLabel,
                              String track, String trackLabel, int periodsPerWeek, boolean offered,
                              boolean retired, Map<String, String> cells, Integer levelPeriods,
                              int schoolPeriods) {}

    public record Option(String code, String label) {}

    public record Level(SessionRef session, String className, String label, String section, String sectionLabel,
                        List<Option> streams, List<Arm> arms, List<SubjectLine> subjects, int maxPeriods) {}

    /** periodsPerWeek: this level's own periods for the subject (1–20); null = the school's subject periods. */
    public record Entry(UUID subjectId, String stream, boolean compulsory, Integer periodsPerWeek) {
        public Entry(UUID subjectId, String stream, boolean compulsory) {
            this(subjectId, stream, compulsory, null);
        }
    }

    public record SaveRequest(List<Entry> entries) {}

    public record StreamRequest(String stream) {}
}
