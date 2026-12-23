package com.school.attendance.teacher.service;

import com.school.attendance.academiccalendar.entity.*;
import com.school.attendance.academiccalendar.repository.AcademicSessionRepository;
import com.school.attendance.academiccalendar.repository.AcademicTermRepository;
import com.school.attendance.academiccalendar.repository.CalendarHolidayRepository;
import com.school.attendance.attendance.dto.AttendanceDtos.*;
import com.school.attendance.attendance.entity.AttendanceStatus;
import com.school.attendance.attendance.repository.StudentMarkRepository;
import com.school.attendance.attendance.service.*;
import com.school.attendance.attendance.service.StudentAttendanceService.Viewer;
import com.school.attendance.student.service.StudentService;
import com.school.attendance.teacher.dto.TeacherDtos.*;
import com.school.attendance.audit.enums.AuditLogCategory;
import com.school.attendance.audit.repository.AuditLogRepository;
import com.school.attendance.classmanagement.entity.ArmName;
import com.school.attendance.classmanagement.entity.ClassArm;
import com.school.attendance.classmanagement.entity.ClassName;
import com.school.attendance.classmanagement.repository.ClassArmRepository;
import com.school.attendance.email.service.EmailService;
import com.school.attendance.school.entity.School;
import com.school.attendance.school.repository.SchoolRepository;
import com.school.attendance.student.entity.Student;
import com.school.attendance.student.entity.StudentGuardian;
import com.school.attendance.student.repository.StudentGuardianRepository;
import com.school.attendance.student.repository.StudentRepository;
import com.school.attendance.user.entity.SchoolSection;
import com.school.attendance.user.entity.Staff;
import com.school.attendance.user.entity.StaffRole;
import com.school.attendance.user.entity.User;
import com.school.attendance.user.repository.StaffRepository;
import com.school.attendance.user.repository.UserRepository;
import org.junit.jupiter.api.Assumptions;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.transaction.TestTransaction;
import org.testcontainers.containers.PostgreSQLContainer;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

/** The teacher's own pages: profile, the classes they lead, term progress, and their learners only. */
@DataJpaTest
@ActiveProfiles("test")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import({com.school.attendance.academiccalendar.service.CalendarScope.class, TeacherService.class, StudentAttendanceService.class, SchoolDays.class, AttendanceEvents.class,
        com.school.attendance.audit.service.AuditLogService.class, com.school.attendance.audit.mapper.AuditLogMapper.class})
class TeacherServiceIT {

    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16-alpine");

    static {
        POSTGRES.start();
    }

    @DynamicPropertySource
    static void datasource(DynamicPropertyRegistry r) {
        r.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        r.add("spring.datasource.username", POSTGRES::getUsername);
        r.add("spring.datasource.password", POSTGRES::getPassword);
        r.add("spring.jpa.hibernate.ddl-auto", () -> "create-drop");
        r.add("spring.flyway.enabled", () -> "false");
    }

    @MockBean EmailService emailService;
    @MockBean SchoolRepository schoolRepository;
    @MockBean StudentService studentService;

    @Autowired TeacherService teachers;
    @Autowired StudentAttendanceService attendance;
    @Autowired AcademicSessionRepository sessions;
    @Autowired AcademicTermRepository terms;
    @Autowired CalendarHolidayRepository holidays;
    @Autowired ClassArmRepository arms;
    @Autowired StudentRepository students;
    @Autowired StaffRepository staff;
    @Autowired UserRepository users;
    @Autowired StudentGuardianRepository guardians;

    final UUID tenantId = UUID.randomUUID();
    final UUID schoolId = UUID.randomUUID();
    final LocalDate today = SchoolDays.today();
    final LocalDate recent = weekdayOnOrBefore(today.minusDays(1));
    final LocalDate holiday = weekdayOnOrBefore(today.plusDays(10));

    Viewer admin, teacher, otherTeacher, stranger;
    ClassArm gold, blue;
    Student ada, bayo, dele;

    @BeforeEach
    void school() {
        when(schoolRepository.findById(any())).thenReturn(Optional.of(School.builder().name("Covenant College").tenantId(tenantId).build()));
        AcademicSession session = sessions.save(AcademicSession.builder().tenantId(tenantId).name("2026/2027").label("2026/2027 session")
                .startDate(today.minusDays(60)).endDate(today.plusDays(200)).status(SessionStatus.CURRENT).inheritStatutoryHolidays(false)
                .revision(0L).build());
        AcademicTerm term = terms.save(AcademicTerm.builder().sessionId(session.getId()).tenantId(tenantId).sequence(1).name("First Term")
                .startDate(today.minusDays(40)).endDate(today.plusDays(40)).build());
        holidays.save(CalendarHoliday.builder().sessionId(session.getId()).tenantId(tenantId).name("Mid-term break").startDate(holiday)
                .endDate(holiday).type(HolidayType.PUBLIC_HOLIDAY).statutory(true).build());

        Staff grace = staff.save(staff("Grace", "Udo"));
        Staff musa = staff.save(staff("Musa", "Bello"));
        gold = arms.save(arm(ArmName.SUNSHINE, "JSS 1 Sunshine", grace.getId()));
        blue = arms.save(arm(ArmName.RAINBOW, "JSS 1 Rainbow", musa.getId()));
        ada = students.save(student("Ada", "Okafor", gold, session.getId(), term.getId()));
        bayo = students.save(student("Bayo", "Adeyemi", gold, session.getId(), term.getId()));
        bayo.setAllergies(List.of("Peanuts"));
        students.save(bayo);
        dele = students.save(student("Dele", "Ojo", blue, session.getId(), term.getId()));

        User parent = users.save(User.builder().email("parent." + UUID.randomUUID().toString().substring(0, 8) + "@example.com")
                .firstName("Ngozi").lastName("Okafor").phone("+23480" + String.format("%08d", (long) (Math.random() * 100_000_000L)))
                .keycloakId(UUID.randomUUID().toString()).tenantId(tenantId).isPlatformAdmin(false).build());
        guardians.save(StudentGuardian.builder().tenantId(tenantId).schoolId(schoolId).studentId(ada.getId()).guardianUserId(parent.getId())
                .relationship("MOTHER").isPrimary(true).linkedAt(LocalDateTime.now()).build());

        admin = new Viewer(tenantId, schoolId, UUID.randomUUID(), "Mrs. Admin", "SCHOOL_ADMIN", true);
        teacher = new Viewer(tenantId, schoolId, grace.getUserId(), "Grace Udo", "CLASS_TEACHER", false);
        otherTeacher = new Viewer(tenantId, schoolId, musa.getUserId(), "Musa Bello", "TEACHER", false);
        stranger = new Viewer(tenantId, schoolId, UUID.randomUUID(), "No Record", "TEACHER", false);
    }

    @Test
    void homeShowsTheProfileTheClassesLedAndTheTerm() {
        Home h = teachers.home(teacher);
        assertThat(h.profile().firstName()).isEqualTo("Grace");
        assertThat(h.profile().school()).isEqualTo("Covenant College");
        assertThat(h.classes()).extracting(MyClass::name).containsExactly("JSS 1 Sunshine");
        assertThat(h.classes().get(0).learners()).isEqualTo(2);
        assertThat(h.term().term()).isEqualTo("First Term");
        assertThat(h.term().schoolDaysLeft()).isPositive();
        assertThat(h.term().nextBreak()).isEqualTo(holiday);
        assertThat(h.term().nextBreakReason()).isEqualTo("Mid-term break");

        Home none = teachers.home(stranger);
        assertThat(none.profile()).isNull();
        assertThat(none.classes()).isEmpty();
        assertThat(none.term()).isNotNull();
    }

    @Test
    void aClassTeacherSeesOnlyTheirOwnLearnersWithAttendanceAndGuardian() {
        attendance.save(admin, gold.getId(), recent, new SaveRegister(List.of(
                new Entry(ada.getId(), AttendanceStatus.ABSENT, null),
                new Entry(bayo.getId(), AttendanceStatus.PRESENT, null))));

        ClassLearners c = teachers.learners(teacher, gold.getId());
        assertThat(c.arm()).isEqualTo("JSS 1 Sunshine");
        assertThat(c.learners()).extracting(LearnerRow::firstName).containsExactlyInAnyOrder("Ada", "Bayo");
        LearnerRow a = c.learners().stream().filter(r -> r.firstName().equals("Ada")).findFirst().orElseThrow();
        assertThat(a.termRate()).isZero();
        assertThat(a.absences()).isEqualTo(1);
        assertThat(a.guardianName()).isEqualTo("Ngozi Okafor");
        assertThat(a.guardianRelationship()).isEqualTo("MOTHER");
        assertThat(a.medicalNeeds()).isFalse();
        LearnerRow b = c.learners().stream().filter(r -> r.firstName().equals("Bayo")).findFirst().orElseThrow();
        assertThat(b.termRate()).isEqualTo(100);
        assertThat(b.medicalNeeds()).isTrue();

        assertThatThrownBy(() -> teachers.learners(teacher, blue.getId())).hasMessage("You can see the learners of your own class only.");
        assertThatThrownBy(() -> teachers.learner(teacher, dele.getId())).hasMessage("You can see the learners of your own class only.");
        assertThatThrownBy(() -> teachers.learners(stranger, gold.getId())).hasMessage("Your login is not linked to a staff record at this school.");
        teachers.learner(teacher, ada.getId());
        verify(studentService).get(ada.getId(), schoolId);
        assertThat(teachers.learners(otherTeacher, blue.getId()).learners()).extracting(LearnerRow::firstName).containsExactly("Dele");
    }

    private Staff staff(String first, String last) {
        return Staff.builder().schoolId(schoolId).tenantId(tenantId).userId(UUID.randomUUID()).email(first.toLowerCase() + "@school.ng")
                .firstName(first).lastName(last).schoolSection(SchoolSection.JUNIOR_SECONDARY).primaryRole(StaffRole.FORM_TUTOR)
                .trcnVerified(false).accountProvisioned(true).build();
    }

    private ClassArm arm(ArmName name, String full, UUID lead) {
        return ClassArm.builder().tenantId(tenantId).schoolId(schoolId).schoolSection(SchoolSection.JUNIOR_SECONDARY).className(ClassName.JSS_1)
                .armName(name).fullName(full).capacity(30).currentEnrollment(0).leadCaregiverId(lead).isActive(true).build();
    }

    private Student student(String first, String last, ClassArm arm, UUID sessionId, UUID termId) {
        return Student.builder().tenantId(tenantId).schoolId(schoolId).admissionNumber("COV/" + first).schoolSection(SchoolSection.JUNIOR_SECONDARY)
                .classArmId(arm.getId()).academicSessionId(sessionId).academicTermId(termId).firstName(first).lastName(last)
                .dateOfBirth(LocalDate.of(2014, 3, 1)).gender("FEMALE").guardianUserId(UUID.randomUUID()).status("ACTIVE").build();
    }

    private static LocalDate weekdayOnOrBefore(LocalDate d) {
        while (d.getDayOfWeek() == DayOfWeek.SATURDAY || d.getDayOfWeek() == DayOfWeek.SUNDAY) d = d.minusDays(1);
        return d;
    }
}
