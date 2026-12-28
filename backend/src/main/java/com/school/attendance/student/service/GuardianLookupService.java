package com.school.attendance.student.service;

import com.school.attendance.audit.dto.CreateAuditLogRequest;
import com.school.attendance.audit.enums.AuditLogCategory;
import com.school.attendance.audit.service.AuditLogService;
import com.school.attendance.classmanagement.repository.ClassArmRepository;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.student.entity.Student;
import com.school.attendance.student.entity.StudentGuardian;
import com.school.attendance.student.repository.StudentGuardianRepository;
import com.school.attendance.student.repository.StudentRepository;
import com.school.attendance.user.entity.User;
import com.school.attendance.user.repository.UserRepository;
import com.school.attendance.user.service.UserContactRules;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Pattern;

/**
 * "Does this guardian email already have an account?" for the forms that take a guardian
 * (register an applicant, enrol a learner, add a guardian). What it reveals depends on who
 * already knows the family, so a school can't use it to find out about children elsewhere:
 * <ul>
 *   <li>HERE: the parent already has a child in this school. The school holds their details
 *       already, so they are returned with the children's names and classes.</li>
 *   <li>ELSEWHERE: the email has a parent account, but no child in this school. Nothing about
 *       the parent or children is returned; the server fills the name and phone from the
 *       account when the learner is saved, and the parent is emailed when the link is made.</li>
 *   <li>NEW: no account. UNUSABLE: the email can't be used as a guardian's (e.g. a staff login).</li>
 * </ul>
 * Every lookup is audited, and each person is limited to {@value #LIMIT} lookups per
 * {@value #WINDOW_MINUTES} minutes so emails can't be tried in bulk.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class GuardianLookupService {

    static final int LIMIT = 40;
    static final int WINDOW_MINUTES = 10;
    private static final Pattern EMAIL = Pattern.compile("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$");

    public enum Status { NEW, HERE, ELSEWHERE, UNUSABLE }

    public record Child(String name, String className) {}

    public record Result(Status status, String message, String firstName, String lastName, String phone,
                         String relationship, List<Child> children) {
        static Result of(Status status, String message) {
            return new Result(status, message, null, null, null, null, List.of());
        }
    }

    private final UserRepository userRepository;
    private final UserContactRules contactRules;
    private final StudentGuardianRepository links;
    private final StudentRepository students;
    private final ClassArmRepository arms;
    private final AuditLogService auditLogService;

    private final Map<UUID, Deque<Instant>> recent = new ConcurrentHashMap<>();

    @Transactional(readOnly = true)
    public Result lookup(UUID tenantId, UUID schoolId, String rawEmail, Actor actor) {
        String email = rawEmail == null ? "" : rawEmail.trim().toLowerCase(Locale.ROOT);
        if (!EMAIL.matcher(email).matches()) throw new BusinessException("Enter a valid email address.");
        throttle(actor.userId());

        Result result = decide(tenantId, schoolId, email);
        audit(tenantId, schoolId, email, result.status(), actor);
        return result;
    }

    public Result decide(UUID tenantId, UUID schoolId, String email) {
        Optional<User> found = userRepository.findByEmail(email);
        if (found.isEmpty()) return Result.of(Status.NEW, null);
        Optional<String> problem = contactRules.guardianProblem(tenantId, email, null);
        if (problem.isPresent()) return Result.of(Status.UNUSABLE, problem.get());
        User user = found.get();

        // Children of this parent in this school only: never another school's
        List<StudentGuardian> here = links.findActiveLinksForGuardian(user.getId()).stream()
                .filter(l -> schoolId.equals(l.getSchoolId())).toList();
        Map<UUID, Student> byId = new HashMap<>();
        students.findAllById(here.stream().map(StudentGuardian::getStudentId).toList()).stream()
                .filter(s -> s.getDeletedAt() == null)
                .forEach(s -> byId.put(s.getId(), s));
        if (byId.isEmpty()) {
            return Result.of(Status.ELSEWHERE, "This email already has a parent account. Their name and phone come from "
                    + "that account, so you don't need to type them. The parent is emailed when the learner is linked.");
        }
        List<Child> children = byId.values().stream()
                .sorted(Comparator.comparing(Student::getFirstName, String.CASE_INSENSITIVE_ORDER))
                .map(s -> new Child(s.getFirstName() + " " + s.getLastName(),
                        s.getClassArmId() == null ? null : arms.findById(s.getClassArmId()).map(a -> a.getFullName()).orElse(null)))
                .toList();
        String relationship = here.stream().filter(l -> byId.containsKey(l.getStudentId()))
                .max(Comparator.comparing(StudentGuardian::getLinkedAt)).map(StudentGuardian::getRelationship).orElse(null);
        String names = children.stream().map(c -> c.name() + (c.className() == null ? "" : " (" + c.className() + ")"))
                .reduce((a, b) -> a + ", " + b).orElse("");
        return new Result(Status.HERE, "This parent already has " + (children.size() == 1 ? "a child" : "children")
                + " in your school: " + names + ". Their details are filled in.",
                user.getFirstName(), user.getLastName(), user.getPhone(), relationship, children);
    }

    private void throttle(UUID userId) {
        Instant now = Instant.now();
        Deque<Instant> times = recent.computeIfAbsent(userId, k -> new ArrayDeque<>());
        synchronized (times) {
            while (!times.isEmpty() && times.peekFirst().isBefore(now.minusSeconds(WINDOW_MINUTES * 60L))) times.pollFirst();
            if (times.size() >= LIMIT) {
                throw new BusinessException("Too many guardian email checks. Wait a few minutes and try again.");
            }
            times.addLast(now);
        }
    }

    private void audit(UUID tenantId, UUID schoolId, String email, Status status, Actor actor) {
        try {
            auditLogService.createAuditLog(CreateAuditLogRequest.builder()
                    .tenantId(tenantId).schoolId(schoolId).userId(actor.userId()).userName(actor.name())
                    .userRole(actor.schoolAdmin() ? "SCHOOL_ADMIN" : "SCHOOL_STAFF")
                    .category(AuditLogCategory.AUDIT_TRAIL)
                    .eventTitle("Guardian email checked")
                    .eventDescription(email + " → " + status.name().toLowerCase(Locale.ROOT))
                    .affectedEntity(email).affectedEntityType("GUARDIAN_EMAIL")
                    .severity("INFO").isSystemGenerated(false)
                    .build());
        } catch (Exception e) {
            log.warn("Could not audit the guardian email check: {}", e.getMessage());
        }
    }
}
