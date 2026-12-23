package com.school.attendance.startup;

import com.school.attendance.teaching.service.TeacherSubjectService;
import com.school.attendance.teaching.dto.TeacherSubjectDtos.SubjectRef;
import com.school.attendance.teaching.repository.TeacherSubjectRepository;
import com.school.attendance.user.entity.Staff;
import com.school.attendance.user.repository.StaffRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.util.*;

/**
 * Staff who were added before "subjects I can teach" existed get a starting list once: the
 * subjects they already teach (so today's assignments aren't flagged) and those their job title
 * suggests. Anyone who has ever had a list is left alone, so a leader's edits are never undone.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class TeacherSubjectBackfill {

    private final StaffRepository staffRepository;
    private final TeacherSubjectRepository rows;
    private final TeacherSubjectService teacherSubjects;
    private final JdbcTemplate jdbc;

    @Order(23)
    @EventListener(ApplicationReadyEvent.class)
    public void run() {
        try {
            Map<UUID, Set<UUID>> taught = new HashMap<>();
            jdbc.query("SELECT DISTINCT staff_id, subject_id FROM teaching_assignments",
                    rs -> { taught.computeIfAbsent((UUID) rs.getObject(1), k -> new LinkedHashSet<>()).add((UUID) rs.getObject(2)); });
            Map<UUID, List<SubjectRef>> offeredBySchool = new HashMap<>();
            int staffDone = 0, added = 0;
            for (Staff s : staffRepository.findAll()) {
                if (s.getDeletedAt() != null || s.getSchoolId() == null || s.getTenantId() == null) continue;
                boolean teaches = (s.getPrimaryRole() != null && s.getPrimaryRole().isTeachingRole()) || taught.containsKey(s.getId());
                if (!teaches || rows.existsByStaffId(s.getId())) continue;
                List<SubjectRef> offered = offeredBySchool.computeIfAbsent(s.getSchoolId(), id -> teacherSubjects.offered(s.getTenantId(), id));
                Set<UUID> ok = new HashSet<>();
                offered.forEach(o -> ok.add(o.subjectId()));
                int n = teacherSubjects.addAll(s, taught.getOrDefault(s.getId(), Set.of()).stream().filter(ok::contains).toList(), "ASSIGNED");
                n += teacherSubjects.addAll(s, TeacherSubjectService.suggestions(s, offered).stream().map(SubjectRef::subjectId).toList(), "JOB_TITLE");
                if (n > 0) { staffDone++; added += n; }
            }
            if (staffDone > 0) log.info("Subjects I can teach: started {} staff member(s) with {} subject(s)", staffDone, added);
        } catch (Exception e) {
            log.warn("Teacher subject backfill skipped: {}", e.getMessage());
        }
    }
}
