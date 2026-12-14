package com.school.attendance.student.service;

import com.school.attendance.student.entity.Student;
import com.school.attendance.student.entity.StudentHistory;
import com.school.attendance.student.entity.StudentHistory.FieldChange;
import com.school.attendance.student.repository.StudentHistoryRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.Objects;

@Component
@RequiredArgsConstructor
public class StudentHistoryRecorder {

    private final StudentHistoryRepository historyRepository;

    public void record(Student s, StudentHistory.Action action, String summary, List<FieldChange> changes,
                       String reason, Actor actor) {
        historyRepository.save(StudentHistory.builder()
                .tenantId(s.getTenantId())
                .schoolId(s.getSchoolId())
                .studentId(s.getId())
                .action(action)
                .summary(summary.length() > 500 ? summary.substring(0, 497) + "..." : summary)
                .changes(changes == null ? new ArrayList<>() : new ArrayList<>(changes))
                .reason(reason)
                .actorId(actor == null ? null : actor.userId())
                .actorName(actor == null ? "System" : actor.name())
                .build());
    }

    /** Collects field changes, skipping fields whose value didn't change. */
    public static final class Changes {
        private final List<FieldChange> list = new ArrayList<>();

        public Changes add(String field, String label, Object from, Object to) {
            return add(field, label, from, to, null);
        }

        public Changes add(String field, String label, Object from, Object to, String codeSet) {
            String a = str(from), b = str(to);
            if (!Objects.equals(a, b)) list.add(new FieldChange(field, label, a, b, codeSet));
            return this;
        }

        public boolean isEmpty() { return list.isEmpty(); }

        public List<FieldChange> list() { return list; }

        public List<String> labels() { return list.stream().map(FieldChange::label).toList(); }

        private static String str(Object v) {
            if (v == null) return null;
            if (v instanceof List<?> l) return l.isEmpty() ? null : String.join(", ", l.stream().map(String::valueOf).toList());
            String s = v.toString();
            return s.isBlank() ? null : s;
        }
    }
}
