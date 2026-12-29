package com.school.attendance.activity.service;

import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

/** Turns the ids in an address into names people know: "SSS 2 · Data Processing · Week 8". */
@Component
@RequiredArgsConstructor
public class ActivityNames {

    private static final String LEARNER = "select concat_ws(' ', first_name, last_name) from students where id = ?";
    private static final String STAFF = "select concat_ws(' ', first_name, last_name) from staff where id = ?";
    private static final String CLASS = "select full_name from class_arms where id = ?";
    private static final String SUBJECT = "select name from subjects where id = ?";
    private static final String APPLICANT = "select concat_ws(' ', first_name, last_name) from admission_applications where id = ?";

    private static final Map<String, String> BY_VARIABLE = Map.of(
            "studentId", LEARNER, "staffId", STAFF, "armId", CLASS, "applicationId", APPLICANT);

    /** What {id} is, by the start of the address. */
    private static final Map<String, String> BY_ROUTE = Map.ofEntries(
            Map.entry("/students/{id}", LEARNER),
            Map.entry("/staff/{id}", STAFF),
            Map.entry("/class-arms/{id}", CLASS),
            Map.entry("/subjects/tenant/{id}", SUBJECT),
            Map.entry("/subjects/school/{id}", SUBJECT),
            Map.entry("/schools/{id}", "select name from schools where id = ?"),
            Map.entry("/tenants/{id}", "select name from tenants where id = ?"),
            Map.entry("/admissions/applications/{id}", APPLICANT),
            Map.entry("/admissions/intakes/{id}", "select name from admission_intakes where id = ?"),
            Map.entry("/academic-calendar/sessions/{id}", "select name from academic_sessions where id = ?"),
            Map.entry("/lesson-notes/{id}", "select replace(n.class_name, '_', ' ') || ' · ' || s.name || ' · Week ' || n.week"
                    + " from lesson_notes n join subjects s on s.id = n.subject_id where n.id = ?"));

    private final JdbcTemplate jdbc;

    String target(String route, Map<String, String> vars) {
        List<String> out = new ArrayList<>();
        if (route.contains("/support/tickets/{id}")) return "Request #" + vars.get("id");
        if (vars.containsKey("id")) {
            for (Map.Entry<String, String> e : BY_ROUTE.entrySet()) {
                if (route.startsWith(e.getKey())) add(out, name(e.getValue(), vars.get("id")));
            }
        }
        for (String v : List.of("studentId", "applicationId", "staffId", "armId")) {
            if (vars.containsKey(v)) add(out, name(BY_VARIABLE.get(v), vars.get(v)));
        }
        for (String v : List.of("className", "section")) {
            if (vars.containsKey(v)) add(out, words(vars.get(v)));
        }
        if (vars.containsKey("subjectId")) add(out, name(SUBJECT, vars.get("subjectId")));
        if (vars.containsKey("week")) add(out, "Week " + vars.get("week"));
        return out.isEmpty() ? null : String.join(" · ", out);
    }

    private static void add(List<String> out, String name) {
        if (name != null && !name.isBlank()) out.add(name);
    }

    /** A name is a nicety: when it can't be read, the action is still recorded without it. */
    private String name(String sql, String id) {
        try {
            List<String> found = jdbc.queryForList(sql, String.class, UUID.fromString(id));
            return found.isEmpty() ? null : found.get(0);
        } catch (IllegalArgumentException | DataAccessException e) {
            return null;
        }
    }

    /** JUNIOR_SECONDARY → Junior Secondary, SSS_2 → SSS 2 */
    static String words(String code) {
        List<String> out = new ArrayList<>();
        for (String w : code.split("_")) {
            if (w.isEmpty()) continue;
            out.add(w.matches("JSS|SSS|KG") ? w : w.charAt(0) + w.substring(1).toLowerCase(Locale.ROOT));
        }
        return String.join(" ", out);
    }
}
