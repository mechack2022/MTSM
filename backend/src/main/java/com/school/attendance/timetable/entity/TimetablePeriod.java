package com.school.attendance.timetable.entity;

import com.school.attendance.user.entity.SchoolSection;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalTime;
import java.util.List;
import java.util.Objects;
import java.util.UUID;

/**
 * One period of a section's school day (the bell schedule): a lesson or a break. Rows without a day
 * are the usual day; a weekday with rows of its own (e.g. a short Friday) uses only those.
 */
@Entity
@Table(name = "timetable_periods", indexes = @Index(name = "idx_timetable_periods_school", columnList = "school_id, school_section"))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TimetablePeriod {

    public static final String LESSON = "LESSON";
    public static final String BREAK = "BREAK";

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "tenant_id", nullable = false)
    private UUID tenantId;

    @Column(name = "school_id", nullable = false)
    private UUID schoolId;

    @Enumerated(EnumType.STRING)
    @Column(name = "school_section", nullable = false, length = 50)
    private SchoolSection schoolSection;

    /** ISO day (Monday = 1) when this row belongs to that day's own periods; null = the usual day. */
    @Column(name = "day_of_week")
    private Integer dayOfWeek;

    /** 1, 2, 3 … in the day. */
    @Column(name = "sequence", nullable = false)
    private Integer sequence;

    /** e.g. "Period 1", "Short break", "Assembly". */
    @Column(name = "label", nullable = false, length = 40)
    private String label;

    @Column(name = "start_time", nullable = false)
    private LocalTime startTime;

    @Column(name = "end_time", nullable = false)
    private LocalTime endTime;

    /** LESSON or BREAK (stored as text). */
    @Column(name = "kind", nullable = false, length = 10)
    private String kind;

    /** A section's rows for one weekday: the day's own when it has any, else the usual ones. */
    public static List<TimetablePeriod> on(List<TimetablePeriod> sectionRows, Integer day) {
        List<TimetablePeriod> own = own(sectionRows, day);
        return own.isEmpty() ? own(sectionRows, null) : own;
    }

    /** Only the rows set for that weekday (null: the usual day's). */
    public static List<TimetablePeriod> own(List<TimetablePeriod> sectionRows, Integer day) {
        return sectionRows.stream().filter(p -> Objects.equals(p.getDayOfWeek(), day)).toList();
    }
}
