package com.school.attendance.teacher.service;

import com.school.attendance.attendance.dto.AttendanceDtos.DayInfo;
import com.school.attendance.attendance.entity.AttendanceStatus;
import com.school.attendance.attendance.entity.StudentMark;
import com.school.attendance.attendance.repository.StudentMarkRepository;
import com.school.attendance.attendance.repository.StudentRegisterRepository;
import com.school.attendance.attendance.service.SchoolDays;
import com.school.attendance.attendance.service.StudentAttendanceService;
import com.school.attendance.attendance.service.StudentAttendanceService.Viewer;
import com.school.attendance.classmanagement.entity.ClassArm;
import com.school.attendance.classmanagement.repository.ClassArmRepository;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.common.exception.ResourceNotFoundException;
import com.school.attendance.school.repository.SchoolRepository;
import com.school.attendance.student.dto.StudentResponse;
import com.school.attendance.student.entity.Student;
import com.school.attendance.student.entity.StudentGuardian;
import com.school.attendance.student.repository.StudentGuardianRepository;
import com.school.attendance.student.repository.StudentRepository;
import com.school.attendance.student.service.StudentService;
import com.school.attendance.teacher.dto.TeacherDtos.*;
import com.school.attendance.user.entity.Staff;
import com.school.attendance.user.entity.User;
import com.school.attendance.user.repository.StaffRepository;
import com.school.attendance.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;

/**
 * What a teacher sees about their own work. A teacher is a staff record linked to the login;
 * a class teacher leads class arms ({@code ClassArm.leadCaregiverId}). Learners are shown only
 * for the classes the teacher leads.
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true, noRollbackFor = BusinessException.class)
public class TeacherService {

    private final StaffRepository staffRepository;
    private final ClassArmRepository arms;
    private final StudentMarkRepository marks;
    private final StudentRegisterRepository registers;
    private final StudentRepository students;
    private final StudentGuardianRepository guardians;
    private final UserRepository users;
    private final StudentService studentService;
    private final SchoolRepository schools;
    private final SchoolDays schoolDays;

    public Home home(Viewer v) {
        Optional<Staff> self = self(v);
        SchoolDays.Calendar cal = schoolDays.calendar(v.tenantId(), v.schoolId());
        LocalDate today = SchoolDays.today();
        DayInfo day = StudentAttendanceService.dayInfo(cal, today, today);
        TermInfo term = cal.currentOrLast(today).map(t -> termInfo(cal, t, today)).orElse(null);
        if (self.isEmpty()) return new Home(null, List.of(), day, term);
        Staff p = self.get();
        return new Home(profile(p), classes(v, p), day, term);
    }

    public ClassLearners learners(Viewer v, UUID armId) {
        ClassArm arm = myArm(v, armId);
        LocalDate today = SchoolDays.today();
        SchoolDays.Calendar cal = schoolDays.calendar(v.tenantId(), v.schoolId());
        Optional<SchoolDays.Term> term = cal.currentOrLast(today);
        List<Student> list = marks.activeStudentsOfArm(arm.getId());
        List<UUID> ids = list.stream().map(Student::getId).toList();

        Map<UUID, long[]> counts = new HashMap<>();
        if (!ids.isEmpty() && term.isPresent() && !today.isBefore(term.get().start())) {
            LocalDate to = today.isBefore(term.get().end()) ? today : term.get().end();
            for (Object[] r : marks.countByStudent(v.schoolId(), ids, term.get().start(), to)) {
                counts.computeIfAbsent((UUID) r[0], k -> new long[4])[((AttendanceStatus) r[1]).ordinal()] += (Long) r[2];
            }
        }
        Map<UUID, AttendanceStatus> todays = registers.findByClassArmIdAndDate(arm.getId(), today)
                .map(r -> marks.findByRegisterId(r.getId()).stream().collect(Collectors.toMap(StudentMark::getStudentId, StudentMark::getStatus)))
                .orElse(Map.of());

        Map<UUID, StudentGuardian> primary = new HashMap<>();
        if (!ids.isEmpty()) {
            for (StudentGuardian g : guardians.findActiveByStudentIds(ids)) {
                StudentGuardian had = primary.get(g.getStudentId());
                if (had == null || (Boolean.TRUE.equals(g.getIsPrimary()) && !Boolean.TRUE.equals(had.getIsPrimary()))) primary.put(g.getStudentId(), g);
            }
        }
        Map<UUID, User> people = users.findAllById(primary.values().stream().map(StudentGuardian::getGuardianUserId).toList()).stream()
                .collect(Collectors.toMap(User::getId, u -> u));

        List<LearnerRow> rows = list.stream().map(s -> {
            long[] n = counts.getOrDefault(s.getId(), new long[4]);
            long marked = n[0] + n[1] + n[2] + n[3];
            Integer rate = marked == 0 ? null : (int) Math.round((n[0] + n[1]) * 100.0 / marked);
            StudentGuardian g = primary.get(s.getId());
            User u = g == null ? null : people.get(g.getGuardianUserId());
            boolean medical = (s.getMedicalConditions() != null && !s.getMedicalConditions().isEmpty())
                    || (s.getAllergies() != null && !s.getAllergies().isEmpty())
                    || (s.getMedicalNotes() != null && !s.getMedicalNotes().isBlank());
            return new LearnerRow(s.getId(), s.getFirstName(), s.getLastName(), s.getAdmissionNumber(), s.getGender(), s.getDateOfBirth(),
                    todays.get(s.getId()), rate, n[AttendanceStatus.ABSENT.ordinal()],
                    u == null ? null : (u.getFirstName() + " " + u.getLastName()).trim(), g == null ? null : g.getRelationship(),
                    u == null ? null : u.getPhone(), u == null ? null : u.getEmail(), medical);
        }).toList();
        return new ClassLearners(arm.getId(), arm.getFullName(), arm.getSchoolSection(), term.map(SchoolDays.Term::name).orElse(null),
                !todays.isEmpty(), rows);
    }

    /** A learner of one of the teacher's classes: the school record, read-only. */
    public StudentResponse learner(Viewer v, UUID studentId) {
        Student s = students.findById(studentId).filter(x -> v.schoolId().equals(x.getSchoolId()))
                .orElseThrow(() -> new ResourceNotFoundException("Learner not found"));
        Staff p = requireSelf(v);
        boolean mine = s.getClassArmId() != null && arms.findById(s.getClassArmId())
                .map(a -> p.getId().equals(a.getLeadCaregiverId())).orElse(false);
        if (!mine) throw new BusinessException("You can see the learners of your own class only.");
        return studentService.get(studentId, v.schoolId());
    }

    // ---- Helpers ------------------------------------------------------------------------

    private ClassArm myArm(Viewer v, UUID armId) {
        Staff p = requireSelf(v);
        ClassArm arm = arms.findById(armId).filter(a -> a.getSchoolId().equals(v.schoolId()) && a.getDeletedAt() == null)
                .orElseThrow(() -> new ResourceNotFoundException("Class not found"));
        if (!p.getId().equals(arm.getLeadCaregiverId())) throw new BusinessException("You can see the learners of your own class only.");
        return arm;
    }

    private List<MyClass> classes(Viewer v, Staff p) {
        return arms.findBySchoolIdAndLeadCaregiver(v.schoolId(), p.getId()).stream()
                .filter(a -> a.getDeletedAt() == null && !Boolean.FALSE.equals(a.getIsActive()))
                .sorted(Comparator.comparing((ClassArm a) -> a.getClassName().ordinal()).thenComparing(ClassArm::getFullName))
                .map(a -> new MyClass(a.getId(), a.getFullName(), a.getSchoolSection(), marks.activeStudentsOfArm(a.getId()).size()))
                .toList();
    }

    private TermInfo termInfo(SchoolDays.Calendar cal, SchoolDays.Term t, LocalDate today) {
        int left = 0;
        LocalDate nextBreak = null;
        String reason = null;
        for (LocalDate d = today.isBefore(t.start()) ? t.start() : today; !d.isAfter(t.end()); d = d.plusDays(1)) {
            SchoolDays.Day day = cal.day(d);
            if (day.schoolDay()) left++;
            else if (nextBreak == null && d.isAfter(today) && d.getDayOfWeek() != DayOfWeek.SATURDAY && d.getDayOfWeek() != DayOfWeek.SUNDAY) {
                nextBreak = d;
                reason = day.closedReason() == null ? null : day.closedReason().replace(": no school.", "").replace(".", "");
            }
        }
        if (nextBreak == null && !t.end().isBefore(today)) {
            nextBreak = t.end().plusDays(1);
            reason = "End of " + t.name();
        }
        return new TermInfo(t.name(), t.session(), t.start(), t.end(), left, nextBreak, reason);
    }

    private Profile profile(Staff p) {
        String school = schools.findById(p.getSchoolId()).map(s -> s.getName()).orElse(null);
        return new Profile(p.getId(), p.getFirstName(), p.getLastName(), p.getStaffNumber(), p.getEmail(), p.getPhone(),
                p.getPrimaryRole() == null ? null : p.getPrimaryRole().getDisplayName(), p.getSchoolSection(), p.getDepartment(),
                p.getHighestQualification(), p.getTrcnLicenseNumber(), Boolean.TRUE.equals(p.getTrcnVerified()), p.getDateOfBirth(),
                p.getGender(), p.getEmploymentType(), p.getEmploymentStatus(), p.getDateOfEmployment(), school);
    }

    private Optional<Staff> self(Viewer v) {
        return staffRepository.findByUserIdAndDeletedAtIsNull(v.userId()).filter(p -> p.getSchoolId().equals(v.schoolId()));
    }

    private Staff requireSelf(Viewer v) {
        return self(v).orElseThrow(() -> new BusinessException("Your login is not linked to a staff record at this school."));
    }
}
