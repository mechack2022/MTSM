package com.school.attendance.academiccalendar.service;

import com.school.attendance.academiccalendar.dto.TermRequest;
import com.school.attendance.academiccalendar.entity.AcademicSession;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

/**
 * Date rules for a session and its terms. Pure: no database, no "today".
 *
 * <p>The client mirrors these rules in {@code client/src/lib/academic-calendar/validation.ts}:
 * change both together. The server stays the final authority.</p>
 *
 * <ul>
 *   <li>Session start and end are required, and the end is after the start. Both lie within the
 *       session's two years (2026/2027 → 1 Jan 2026 to 31 Dec 2027).</li>
 *   <li>Sessions of the same calendar (tenant default, or one school's) don't overlap.</li>
 *   <li>Each term has a start and an end, and the end is after the start.</li>
 *   <li>The first term starts on or after the session start; each later term starts after the
 *       one before ends (gaps for holidays are fine, overlaps are not); every term ends on or
 *       before the session end.</li>
 *   <li>A mid-term break is optional (both dates or neither). It starts after the term's first
 *       day and ends before its last day. Its length is the school's choice.</li>
 * </ul>
 *
 * Errors are keyed by the request's JSON path ({@code endDate}, {@code terms[1].startDate}) and
 * collected, not thrown one by one, so the form can mark every field at once.
 */
public final class CalendarRules {

    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("d MMM yyyy", Locale.ENGLISH);

    private CalendarRules() {
    }

    /** A term's display name, given its position. */
    public interface TermNamer {
        String name(TermRequest term, int index);
    }

    /** @param firstYear the session's first year (2026 for "2026/2027"); null skips the year check */
    public static Map<String, String> check(Integer firstYear, LocalDate start, LocalDate end, List<TermRequest> terms,
                                            List<AcademicSession> sameCalendar, UUID selfId, TermNamer namer) {
        Map<String, String> errors = new LinkedHashMap<>();

        // ---- session
        if (start == null) errors.put("startDate", "Session start date is required.");
        if (end == null) errors.put("endDate", "Session end date is required.");
        boolean sessionOk = start != null && end != null;
        if (firstYear != null) {
            String range = " (" + firstYear + "/" + (firstYear + 1) + " runs from 1 Jan " + firstYear
                    + " to 31 Dec " + (firstYear + 1) + ").";
            if (start != null && (start.getYear() < firstYear || start.getYear() > firstYear + 1)) {
                errors.put("startDate", "Session start date must fall within the session's years" + range);
                sessionOk = false;
            }
            if (end != null && (end.getYear() < firstYear || end.getYear() > firstYear + 1)) {
                errors.put("endDate", "Session end date must fall within the session's years" + range);
                sessionOk = false;
            }
        }
        if (sessionOk && !end.isAfter(start)) {
            errors.put("endDate", "Session end date must be after the start date.");
            sessionOk = false;
        }
        if (sessionOk) {
            for (AcademicSession other : sameCalendar) {
                if (other.getId().equals(selfId)) continue;
                boolean overlaps = !end.isBefore(other.getStartDate()) && !start.isAfter(other.getEndDate());
                if (overlaps) {
                    String msg = "These dates overlap the " + other.getName() + " session ("
                            + fmt(other.getStartDate()) + " – " + fmt(other.getEndDate()) + ").";
                    errors.put("startDate", msg);
                    errors.put("endDate", msg);
                    break;
                }
            }
        }

        // ---- terms
        LocalDate previousEnd = null;
        String previousName = null;
        for (int i = 0; i < terms.size(); i++) {
            TermRequest t = terms.get(i);
            String name = namer.name(t, i);
            String key = "terms[" + i + "].";
            LocalDate ts = t.getStartDate();
            LocalDate te = t.getEndDate();

            if (ts == null) errors.put(key + "startDate", name + ": start date is required.");
            if (te == null) errors.put(key + "endDate", name + ": end date is required.");

            if (ts != null) {
                if (previousEnd != null && !ts.isAfter(previousEnd)) {
                    errors.put(key + "startDate", name + " must start after " + previousName
                            + " ends (" + fmt(previousEnd) + ").");
                } else if (i == 0 && start != null && ts.isBefore(start)) {
                    errors.put(key + "startDate", name + " can't start before the session starts ("
                            + fmt(start) + ").");
                } else if (end != null && !ts.isBefore(end)) {
                    errors.put(key + "startDate", name + " must start before the session ends ("
                            + fmt(end) + ").");
                }
            }
            if (te != null) {
                if (ts != null && !te.isAfter(ts)) {
                    errors.put(key + "endDate", name + ": end date must be after the start date.");
                } else if (end != null && te.isAfter(end)) {
                    errors.put(key + "endDate", name + " must end on or before the session end date ("
                            + fmt(end) + ").");
                }
            }

            checkMidTerm(t, name, key, errors);

            // An unusable term leaves the next one checked against the last known end
            if (te != null) {
                previousEnd = te;
                previousName = name;
            }
        }
        return errors;
    }

    private static void checkMidTerm(TermRequest t, String name, String key, Map<String, String> errors) {
        LocalDate ms = t.getMidTermStart();
        LocalDate me = t.getMidTermEnd();
        if (ms == null && me == null) return;
        if (ms == null) {
            errors.put(key + "midTermStart", name + ": give the mid-term break start too, or clear both.");
            return;
        }
        if (me == null) {
            errors.put(key + "midTermEnd", name + ": give the mid-term break end too, or clear both.");
            return;
        }
        if (me.isBefore(ms)) {
            errors.put(key + "midTermEnd", name + ": the mid-term break ends before it starts.");
            return;
        }
        LocalDate ts = t.getStartDate();
        LocalDate te = t.getEndDate();
        if (ts == null || te == null || !te.isAfter(ts)) return;
        if (!ms.isAfter(ts)) {
            errors.put(key + "midTermStart", name + ": the mid-term break must start after the term starts ("
                    + fmt(ts) + ").");
        }
        if (!me.isBefore(te)) {
            errors.put(key + "midTermEnd", name + ": the mid-term break must end before the term ends ("
                    + fmt(te) + ").");
        }
    }

    static String fmt(LocalDate d) {
        return d.format(DAY);
    }
}
