package com.school.attendance.score.service;

import com.school.attendance.academiccalendar.entity.AcademicSession;
import com.school.attendance.academiccalendar.entity.AcademicTerm;
import com.school.attendance.academiccalendar.entity.SessionStatus;
import com.school.attendance.academiccalendar.repository.AcademicSessionRepository;
import com.school.attendance.academiccalendar.repository.AcademicTermRepository;
import com.school.attendance.assessment.dto.AssessmentDtos.SchemeRequest;
import com.school.attendance.assessment.entity.AssessmentScheme.Component;
import com.school.attendance.assessment.service.AssessmentSchemeService;
import com.school.attendance.attendance.service.StudentAttendanceService.Viewer;
import com.school.attendance.classmanagement.entity.ArmName;
import com.school.attendance.classmanagement.entity.ClassArm;
import com.school.attendance.classmanagement.entity.ClassName;
import com.school.attendance.classmanagement.repository.ClassArmRepository;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.score.dto.ScoreDtos.*;
import com.school.attendance.security.TenantContext;
import com.school.attendance.student.entity.Student;
import com.school.attendance.student.repository.StudentRepository;
import com.school.attendance.subject.dto.SubjectDtos.TenantSubject;
import com.school.attendance.subject.service.ClassSubjectService;
import com.school.attendance.subject.service.SubjectService;
import com.school.attendance.teaching.service.TeachingAssignmentService;
import com.school.attendance.user.entity.SchoolSection;
import com.school.attendance.user.entity.Staff;
import com.school.attendance.user.entity.StaffRole;
import com.school.attendance.user.repository.StaffRepository;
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
import org.testcontainers.containers.PostgreSQLContainer;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

/** Score entry: who can reach a sheet, the checks, submitting and sending back, fixed rules, Early Years ratings. */
@DataJpaTest
@ActiveProfiles("test")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import({com.school.attendance.school.service.SchoolTiers.class, com.school.attendance.academiccalendar.service.CalendarScope.class, ScoreService.class, TeachingAssignmentService.class, com.school.attendance.student.service.LearnerPlacements.class, ClassSubjectService.class, SubjectService.class, AssessmentSchemeService.class, com.school.attendance.teaching.service.TeacherSubjectService.class})
class ScoreServiceIT {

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

    @MockBean TenantContext ctx;
    @Autowired ScoreService service;
    @Autowired TeachingAssignmentService teaching;
    @Autowired SubjectService subjects;
    @Autowired AssessmentSchemeService schemes;
    @Autowired AcademicSessionRepository sessions;
    @Autowired AcademicTermRepository terms;
    @Autowired ClassArmRepository arms;
    @Autowired StaffRepository staff;
    @Autowired StudentRepository students;

    final UUID tenant = UUID.randomUUID();
    final UUID school = UUID.randomUUID();
    final LocalDate today = LocalDate.now();
    AcademicSession session;
    AcademicTerm now, next;
    ClassArm jss2a, creche;
    Staff ada, bola;
    Student kemi, tolu, baby;
    Viewer asAda, asBola, asHead;
    UUID maths;

    @BeforeEach
    void setUp() {
        when(ctx.getCurrentTenantId()).thenReturn(Optional.of(tenant));
        when(ctx.getCurrentSchoolId()).thenReturn(Optional.of(school));
        when(ctx.getCurrentUserId()).thenReturn(Optional.of("tester"));
        session = sessions.save(AcademicSession.builder().tenantId(tenant).name("2026/2027").label("2026/2027")
                .startDate(today.minusDays(150)).endDate(today.plusDays(200)).status(SessionStatus.CURRENT)
                .inheritStatutoryHolidays(false).revision(0L).build());
        now = term(1, "First Term", today.minusDays(10), today.plusDays(60));
        next = term(2, "Second Term", today.plusDays(80), today.plusDays(170));
        jss2a = arm(SchoolSection.JUNIOR_SECONDARY, ClassName.JSS_2);
        creche = arm(SchoolSection.EARLY_YEARS, ClassName.values()[0]);
        ada = person("Ada");
        bola = person("Bola");
        kemi = learner("Kemi", jss2a, SchoolSection.JUNIOR_SECONDARY);
        tolu = learner("Tolu", jss2a, SchoolSection.JUNIOR_SECONDARY);
        baby = learner("Zara", creche, SchoolSection.EARLY_YEARS);
        asAda = new Viewer(tenant, school, ada.getUserId(), "Ada Teacher", "TEACHER", false);
        asBola = new Viewer(tenant, school, bola.getUserId(), "Bola Teacher", "TEACHER", false);
        asHead = new Viewer(tenant, school, UUID.randomUUID(), "Head Teacher", "HEAD_TEACHER", true);
        maths = subjectId("JSS_MATH");
        teaching.assign(now.getId(), jss2a.getId(), maths, ada.getId());
    }

    AcademicTerm term(int seq, String name, LocalDate start, LocalDate end) {
        return terms.save(AcademicTerm.builder().sessionId(session.getId()).tenantId(tenant).sequence(seq).name(name)
                .startDate(start).endDate(end).build());
    }

    ClassArm arm(SchoolSection section, ClassName level) {
        return arms.save(ClassArm.builder().tenantId(tenant).schoolId(school).schoolSection(section).className(level)
                .armName(ArmName.values()[0]).capacity(30).currentEnrollment(0).isActive(true).build());
    }

    Staff person(String first) {
        return staff.save(Staff.builder().tenantId(tenant).schoolId(school).userId(UUID.randomUUID())
                .email(first.toLowerCase() + "@example.test").firstName(first).lastName("Teacher")
                .schoolSection(SchoolSection.JUNIOR_SECONDARY).primaryRole(StaffRole.values()[0])
                .employmentStatus("ACTIVE").trcnVerified(false).accountProvisioned(false).build());
    }

    @Autowired com.school.attendance.student.repository.LearnerPlacementRepository placementRepo;

    Student learner(String first, ClassArm arm, SchoolSection section) {
        Student st = learnerRecord(first, arm, section);
        placementRepo.save(com.school.attendance.student.entity.LearnerPlacement.builder().tenantId(tenant).schoolId(school)
                .studentId(st.getId()).sessionId(session.getId()).classArmId(arm.getId()).startDate(now.getStartDate())
                .reason(com.school.attendance.student.entity.LearnerPlacement.Reason.ENROLLED).build());
        return st;
    }

    Student learnerRecord(String first, ClassArm arm, SchoolSection section) {
        return students.save(Student.builder().tenantId(tenant).schoolId(school).admissionNumber("ADM/" + first).schoolSection(section)
                .classArmId(arm.getId()).academicSessionId(session.getId()).academicTermId(now.getId()).firstName(first).lastName("Learner")
                .dateOfBirth(LocalDate.of(2014, 3, 1)).gender("FEMALE").guardianUserId(UUID.randomUUID()).status("ACTIVE").build());
    }

    UUID subjectId(String code) {
        return subjects.tenantCatalogue().stream().filter(s -> s.code().equals(code)).findFirst().map(TenantSubject::id).orElseThrow();
    }

    static RowRequest scores(Student s, Map<String, BigDecimal> scores, List<String> absent) {
        return new RowRequest(s.getId(), scores, absent, false, null, null);
    }

    static Map<String, BigDecimal> m(Object... kv) {
        java.util.LinkedHashMap<String, BigDecimal> out = new java.util.LinkedHashMap<>();
        for (int i = 0; i < kv.length; i += 2) out.put((String) kv[i], new BigDecimal(kv[i + 1].toString()));
        return out;
    }

    LearnerRow row(Sheet s, Student who) {
        return s.rows().stream().filter(r -> r.studentId().equals(who.getId())).findFirst().orElseThrow();
    }

    @Test
    void aTeacherEntersAndSubmitsAndALeaderCanSendItBack() {
        Sheet s = service.sheet(asAda, now.getId(), jss2a.getId(), maths);
        assertThat(s.rows()).hasSize(2);
        assertThat(s.rules().fixed()).isFalse();
        assertThat(s.canEdit()).isTrue();

        s = service.save(asAda, now.getId(), jss2a.getId(), maths, new SaveRequest(List.of(
                scores(kemi, m("CA_1", 15, "CA_2", "18.5", "EXAM", 50), List.of()),
                scores(tolu, m("CA_1", 10), List.of()))));
        assertThat(s.rules().fixed()).isTrue();
        LearnerRow k = row(s, kemi);
        assertThat(k.total()).isEqualByComparingTo("83.5");
        assertThat(k.grade()).isEqualTo("A");
        assertThat(k.passed()).isTrue();
        assertThat(row(s, tolu).complete()).isFalse();
        assertThat(s.complete()).isEqualTo(1);

        assertThatThrownBy(() -> service.submit(asAda, now.getId(), jss2a.getId(), maths))
                .isInstanceOf(BusinessException.class).hasMessageContaining("1 learner still needs");

        // Tolu missed the exam: absent counts as 0
        s = service.save(asAda, now.getId(), jss2a.getId(), maths, new SaveRequest(List.of(
                scores(tolu, m("CA_1", 10, "CA_2", 12), List.of("EXAM")))));
        assertThat(row(s, tolu).total()).isEqualByComparingTo("22");
        assertThat(row(s, tolu).grade()).isEqualTo("F");
        assertThat(row(s, tolu).passed()).isFalse();

        s = service.submit(asAda, now.getId(), jss2a.getId(), maths);
        assertThat(s.status()).isEqualTo("SUBMITTED");
        assertThat(s.canEdit()).isFalse();
        assertThatThrownBy(() -> service.save(asAda, now.getId(), jss2a.getId(), maths, new SaveRequest(List.of(
                scores(tolu, m("CA_1", 11), List.of())))))
                .isInstanceOf(BusinessException.class).hasMessageContaining("You submitted");

        // Only the teacher assigned (or a leader) reaches the sheet
        assertThatThrownBy(() -> service.sheet(asBola, now.getId(), jss2a.getId(), maths))
                .isInstanceOf(BusinessException.class).hasMessageContaining("assigned to teach");
        assertThat(service.sheet(asHead, now.getId(), jss2a.getId(), maths).canReturn()).isTrue();

        assertThatThrownBy(() -> service.sendBack(asAda, now.getId(), jss2a.getId(), maths, "Check Tolu"))
                .isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> service.sendBack(asHead, now.getId(), jss2a.getId(), maths, " "))
                .isInstanceOf(BusinessException.class).hasMessageContaining("what needs changing");
        s = service.sendBack(asHead, now.getId(), jss2a.getId(), maths, "Tolu sat the exam late; enter the score.");
        assertThat(s.status()).isEqualTo("RETURNED");
        assertThat(service.sheet(asAda, now.getId(), jss2a.getId(), maths).canEdit()).isTrue();

        MySheets mine = service.mine(asAda, null);
        assertThat(mine.sheets()).singleElement().satisfies(x -> {
            assertThat(x.status()).isEqualTo("RETURNED");
            assertThat(x.complete()).isEqualTo(2);
            assertThat(x.learners()).isEqualTo(2);
        });
        assertThat(service.progress(asHead, null).totals().returned()).isEqualTo(1);
    }

    @Test
    void theChecksHold() {
        assertThatThrownBy(() -> service.save(asAda, now.getId(), jss2a.getId(), maths, new SaveRequest(List.of(
                scores(kemi, m("CA_1", 21), List.of())))))
                .isInstanceOf(BusinessException.class).hasMessageContaining("out of 20");
        assertThatThrownBy(() -> service.save(asAda, now.getId(), jss2a.getId(), maths, new SaveRequest(List.of(
                scores(kemi, m("CA_1", "12.25"), List.of())))))
                .isInstanceOf(BusinessException.class).hasMessageContaining("one decimal");
        assertThatThrownBy(() -> service.save(asAda, now.getId(), jss2a.getId(), maths, new SaveRequest(List.of(
                scores(kemi, m("CA_1", 12), List.of("CA_1"))))))
                .isInstanceOf(BusinessException.class).hasMessageContaining("Choose one");
        assertThatThrownBy(() -> service.save(asAda, now.getId(), jss2a.getId(), maths, new SaveRequest(List.of(
                scores(baby, m("CA_1", 12), List.of())))))
                .isInstanceOf(BusinessException.class).hasMessageContaining("not in");

        // Doesn't take the subject: complete, no scores
        Sheet s = service.save(asAda, now.getId(), jss2a.getId(), maths, new SaveRequest(List.of(
                new RowRequest(kemi.getId(), m("CA_1", 12), List.of(), true, null, null))));
        assertThat(row(s, kemi).exempt()).isTrue();
        assertThat(row(s, kemi).scores()).isEmpty();
        assertThat(row(s, kemi).complete()).isTrue();

        // An upcoming term isn't open yet
        teaching.assign(next.getId(), jss2a.getId(), maths, ada.getId());
        assertThatThrownBy(() -> service.save(asAda, next.getId(), jss2a.getId(), maths, new SaveRequest(List.of(
                scores(kemi, m("CA_1", 12), List.of())))))
                .isInstanceOf(BusinessException.class).hasMessageContaining("hasn't started");
    }

    @Test
    void aTermKeepsTheRulesItStartedWith() {
        service.save(asAda, now.getId(), jss2a.getId(), maths, new SaveRequest(List.of(scores(kemi, m("CA_1", 15), List.of()))));
        schemes.updateSchoolScheme("JUNIOR_SECONDARY", new SchemeRequest(null, null,
                List.of(new Component(null, "Test", 30), new Component(null, "Exam", 70)), null, null, null));
        Sheet s = service.sheet(asAda, now.getId(), jss2a.getId(), maths);
        assertThat(s.rules().components()).extracting(Component::name).containsExactly("CA 1", "CA 2", "Examination");
        assertThat(schemes.effective("JUNIOR_SECONDARY").components()).extracting(Component::name).containsExactly("Test", "Exam");
    }

    @Test
    void earlyYearsUsesRatingsByDefault() {
        UUID numeracy = subjectId("EY_NUM");
        teaching.assign(now.getId(), creche.getId(), numeracy, ada.getId());
        Sheet s = service.sheet(asAda, now.getId(), creche.getId(), numeracy);
        assertThat(s.rules().mode()).isEqualTo("RATINGS");
        assertThatThrownBy(() -> service.save(asAda, now.getId(), creche.getId(), numeracy, new SaveRequest(List.of(
                new RowRequest(baby.getId(), null, null, false, "BRILLIANT", null)))))
                .isInstanceOf(BusinessException.class).hasMessageContaining("unknown rating");
        s = service.save(asAda, now.getId(), creche.getId(), numeracy, new SaveRequest(List.of(
                new RowRequest(baby.getId(), null, null, false, "SECURE", "Counts to 20 with confidence."))));
        assertThat(row(s, baby).grade()).isEqualTo("Secure");
        assertThat(row(s, baby).complete()).isTrue();
        assertThat(service.submit(asAda, now.getId(), creche.getId(), numeracy).status()).isEqualTo("SUBMITTED");
    }
}
