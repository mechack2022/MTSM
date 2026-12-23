package com.school.attendance.student.service;

import com.school.attendance.classmanagement.entity.ClassArm;
import com.school.attendance.classmanagement.repository.ClassArmRepository;
import com.school.attendance.school.entity.School;
import com.school.attendance.school.repository.SchoolRepository;
import com.school.attendance.student.entity.JoiningRoute;
import com.school.attendance.student.entity.Student;
import com.school.attendance.student.repository.StudentRepository;
import com.school.attendance.user.entity.User;
import com.school.attendance.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Learners who joined without going through admissions (migrated, transfers, government
 * placements, returning, special placements), so leaders and the group can see them per term
 * and spot unusual numbers. A tenant admin sees every school of the tenant; school leaders
 * see their own school.
 */
@Service
@RequiredArgsConstructor
public class DirectEnrolmentService {

    public record Row(UUID studentId, String name, String admissionNumber, UUID schoolId, String schoolName, String className,
                      String route, String routeLabel, String note, LocalDateTime enrolledAt, String enrolledBy, String status) {}

    public record Count(String key, String label, long count) {}

    public record Report(LocalDate from, LocalDate to, int total, List<Count> byRoute, List<Count> bySchool, List<Row> rows) {}

    private final StudentRepository students;
    private final SchoolRepository schools;
    private final ClassArmRepository arms;
    private final UserRepository users;

    /** {@code schoolId} null = every school of the tenant (tenant admin). */
    @Transactional(readOnly = true)
    public Report report(UUID tenantId, UUID schoolId, LocalDate from, LocalDate to) {
        List<Student> direct = students.findByTenantIdAndDeletedAtIsNullAndCreatedAtBetweenOrderByCreatedAtDesc(
                        tenantId, from.atStartOfDay(), to.plusDays(1).atStartOfDay()).stream()
                .filter(s -> schoolId == null || schoolId.equals(s.getSchoolId()))
                .filter(s -> s.getJoiningRoute() != JoiningRoute.ADMISSIONS)
                .toList();

        Map<UUID, School> schoolById = schools.findAllByTenantId(tenantId).stream().collect(Collectors.toMap(School::getId, Function.identity()));
        Map<UUID, ClassArm> armById = arms.findAllById(direct.stream().map(Student::getClassArmId).filter(Objects::nonNull).collect(Collectors.toSet()))
                .stream().collect(Collectors.toMap(ClassArm::getId, Function.identity()));
        Map<UUID, User> userById = users.findAllById(direct.stream().map(Student::getCreatedBy).filter(Objects::nonNull).collect(Collectors.toSet()))
                .stream().collect(Collectors.toMap(User::getId, Function.identity()));

        List<Row> rows = direct.stream().map(s -> {
            JoiningRoute r = s.getJoiningRoute();
            School sc = schoolById.get(s.getSchoolId());
            ClassArm a = s.getClassArmId() == null ? null : armById.get(s.getClassArmId());
            User by = s.getCreatedBy() == null ? null : userById.get(s.getCreatedBy());
            return new Row(s.getId(), s.getFirstName() + " " + s.getLastName(), s.getAdmissionNumber(), s.getSchoolId(),
                    sc == null ? null : sc.getName(), a == null ? null : a.getFullName(),
                    r == null ? "NOT_RECORDED" : r.name(), r == null ? "Not recorded" : r.label(), s.getJoiningNote(),
                    s.getCreatedAt(), by == null ? null : by.getFullName(), s.getStatus());
        }).toList();

        Map<String, Long> routeCounts = rows.stream().collect(Collectors.groupingBy(Row::route, LinkedHashMap::new, Collectors.counting()));
        List<Count> byRoute = new ArrayList<>();
        for (JoiningRoute r : JoiningRoute.values()) {
            if (r != JoiningRoute.ADMISSIONS) byRoute.add(new Count(r.name(), r.label(), routeCounts.getOrDefault(r.name(), 0L)));
        }
        if (routeCounts.containsKey("NOT_RECORDED")) byRoute.add(new Count("NOT_RECORDED", "Not recorded", routeCounts.get("NOT_RECORDED")));
        List<Count> bySchool = rows.stream().collect(Collectors.groupingBy(Row::schoolId, Collectors.counting())).entrySet().stream()
                .map(e -> new Count(e.getKey().toString(), Optional.ofNullable(schoolById.get(e.getKey())).map(School::getName).orElse("Unknown school"), e.getValue()))
                .sorted(Comparator.comparingLong(Count::count).reversed()).toList();
        return new Report(from, to, rows.size(), byRoute, bySchool, rows);
    }
}
