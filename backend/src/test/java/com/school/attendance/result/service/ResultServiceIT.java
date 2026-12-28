package com.school.attendance.result.service;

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
import com.school.attendance.score.service.ScoreService;
import com.school.attendance.result.dto.ResultDtos.*;
import com.school.attendance.attendance.service.AttendanceEvents;
import com.school.attendance.teaching.dto.TeachingDtos.Slot;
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

/** Term results: the figures, who sees and remarks, and publishing. */
@DataJpaTest
@ActiveProfiles("test")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import({com.school.attendance.school.service.SchoolTiers.class, com.school.attendance.academiccalendar.service.CalendarScope.class, ResultService.class, ScoreService.class, TeachingAssignmentService.class, com.school.attendance.student.service.LearnerPlacements.class, ClassSubjectService.class, SubjectService.class, AssessmentSchemeService.class, com.school.attendance.teaching.service.TeacherSubjectService.class})
class ResultServiceIT {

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
    @MockBean AttendanceEvents events;
    @Autowired ResultService results;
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
        jss2a.setLeadCaregiverId(bola.getId());
        jss2a = arms.save(jss2a);
        for (Slot s : teaching.overview(now.getId()).arms().stream().filter(a -> a.armId().equals(jss2a.getId())).findFirst().orElseThrow().slots()) {
            teaching.assign(now.getId(), jss2a.getId(), s.subjectId(), ada.getId());
        }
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

    List<UUID> jssSubjects() {
        return teaching.overview(now.getId()).arms().stream().filter(a -> a.armId().equals(jss2a.getId())).findFirst().orElseThrow()
                .slots().stream().map(Slot::subjectId).toList();
    }

    void scoreAndSubmitAll() {
        for (UUID s : jssSubjects()) {
            service.save(asAda, now.getId(), jss2a.getId(), s, new SaveRequest(List.of(
                    scores(kemi, m("CA_1", 14, "CA_2", 14, "EXAM", 42), List.of()),
                    scores(tolu, m("CA_1", 8, "CA_2", 9, "EXAM", 20), List.of()))));
            service.submit(asAda, now.getId(), jss2a.getId(), s);
        }
    }

    void remarkAll() {
        results.saveRemarks(asBola, now.getId(), jss2a.getId(), new RemarksRequest(List.of(
                new RemarkRow(kemi.getId(), "A diligent learner.", null, Map.of("PUNCTUALITY", 5)),
                new RemarkRow(tolu.getId(), "Can do better with more effort.", null, null))));
        results.saveRemarks(asHead, now.getId(), jss2a.getId(), new RemarksRequest(List.of(
                new RemarkRow(kemi.getId(), null, "Keep it up.", null),
                new RemarkRow(tolu.getId(), null, "Work harder next term.", null))));
    }

    @Test
    void theFiguresAddUpWithoutRanking() {
        UUID english = subjectId("JSS_ENG");
        service.save(asAda, now.getId(), jss2a.getId(), maths, new SaveRequest(List.of(
                scores(kemi, m("CA_1", 15, "CA_2", "18.5", "EXAM", 50), List.of()),
                scores(tolu, m("CA_1", 10, "CA_2", 12), List.of("EXAM")))));
        service.save(asAda, now.getId(), jss2a.getId(), english, new SaveRequest(List.of(
                scores(kemi, m("CA_1", 10, "CA_2", 10, "EXAM", 40), List.of()),
                new RowRequest(tolu.getId(), null, null, true, null, null))));

        ClassResult r = results.classResult(asHead, now.getId(), jss2a.getId());
        SubjectColumn m = r.subjects().stream().filter(c -> c.subjectId().equals(maths)).findFirst().orElseThrow();
        assertThat(m.average()).isEqualByComparingTo("52.8"); // (83.5 + 22) / 2
        assertThat(m.highest()).isEqualByComparingTo("83.5");
        assertThat(m.lowest()).isEqualByComparingTo("22");
        assertThat(m.passed()).isEqualTo(1);

        LearnerResult k = r.learners().stream().filter(l -> l.studentId().equals(kemi.getId())).findFirst().orElseThrow();
        assertThat(k.total()).isEqualByComparingTo("143.5");
        assertThat(k.average()).isEqualByComparingTo("71.8");
        assertThat(k.passed()).isEqualTo(2);
        assertThat(k.subjects().get(maths).grade()).isEqualTo("A");
        LearnerResult t = r.learners().stream().filter(l -> l.studentId().equals(tolu.getId())).findFirst().orElseThrow();
        assertThat(t.subjects().get(english).exempt()).isTrue();
        assertThat(t.taken()).isEqualTo(k.taken() - 1);
        assertThat(t.total()).isEqualByComparingTo("22");
        assertThat(t.attendance().rate()).isNull();
        assertThat(r.readiness().problems()).anyMatch(p -> p.contains("not submitted"));
    }

    @Test
    void theClassTeacherAndLeadersSeeItAndRemark() {
        assertThat(results.classResult(asBola, now.getId(), jss2a.getId()).classTeacherView()).isTrue();
        assertThatThrownBy(() -> results.classResult(asAda, now.getId(), jss2a.getId()))
                .isInstanceOf(BusinessException.class).hasMessageContaining("class teacher");
        assertThat(results.overview(asBola, now.getId()).classes()).singleElement().satisfies(c -> assertThat(c.armId()).isEqualTo(jss2a.getId()));
        assertThatThrownBy(() -> results.overview(asAda, now.getId())).isInstanceOf(BusinessException.class);

        assertThatThrownBy(() -> results.saveRemarks(asBola, now.getId(), jss2a.getId(), new RemarksRequest(List.of(
                new RemarkRow(kemi.getId(), null, "Excellent", null)))))
                .isInstanceOf(BusinessException.class).hasMessageContaining("head's remark");
        assertThatThrownBy(() -> results.saveRemarks(asBola, now.getId(), jss2a.getId(), new RemarksRequest(List.of(
                new RemarkRow(kemi.getId(), null, null, Map.of("NEATNESS", 6))))))
                .isInstanceOf(BusinessException.class).hasMessageContaining("1 (poor) to 5");
        ClassResult r = results.saveRemarks(asBola, now.getId(), jss2a.getId(), new RemarksRequest(List.of(
                new RemarkRow(kemi.getId(), "Neat and attentive.", null, Map.of("NEATNESS", 4, "HANDWRITING", 5)))));
        LearnerResult k = r.learners().stream().filter(l -> l.studentId().equals(kemi.getId())).findFirst().orElseThrow();
        assertThat(k.classTeacherRemark()).isEqualTo("Neat and attentive.");
        assertThat(k.traits()).containsEntry("NEATNESS", 4).containsEntry("HANDWRITING", 5);
        assertThat(r.readiness().classTeacherRemarks()).isEqualTo(1);
    }

    @Test
    void publishingLocksTheClassUntilALeaderUnpublishesWithAReason() {
        assertThatThrownBy(() -> results.publish(asHead, now.getId(), jss2a.getId()))
                .isInstanceOf(BusinessException.class).hasMessageContaining("Not ready");
        scoreAndSubmitAll();
        remarkAll();
        ClassResult r = results.classResult(asHead, now.getId(), jss2a.getId());
        assertThat(r.readiness().problems()).isEmpty();
        assertThat(r.canPublish()).isTrue();
        assertThatThrownBy(() -> results.publish(asBola, now.getId(), jss2a.getId())).isInstanceOf(BusinessException.class);

        r = results.publish(asHead, now.getId(), jss2a.getId());
        assertThat(r.published()).isTrue();
        assertThat(r.canClassRemark()).isFalse();
        assertThatThrownBy(() -> service.save(asHead, now.getId(), jss2a.getId(), maths, new SaveRequest(List.of(
                scores(kemi, m("CA_1", 15), List.of())))))
                .isInstanceOf(BusinessException.class).hasMessageContaining("published");
        assertThatThrownBy(() -> results.saveRemarks(asBola, now.getId(), jss2a.getId(), new RemarksRequest(List.of(
                new RemarkRow(kemi.getId(), "Changed", null, null)))))
                .isInstanceOf(BusinessException.class).hasMessageContaining("published");

        assertThatThrownBy(() -> results.unpublish(asHead, now.getId(), jss2a.getId(), "no"))
                .isInstanceOf(BusinessException.class).hasMessageContaining("Say why");
        r = results.unpublish(asHead, now.getId(), jss2a.getId(), "Kemi's Mathematics exam was marked wrongly.");
        assertThat(r.published()).isFalse();
        assertThat(r.unpublishReason()).contains("marked wrongly");
        assertThat(service.save(asHead, now.getId(), jss2a.getId(), maths, new SaveRequest(List.of(
                scores(kemi, m("CA_1", 15, "CA_2", 14, "EXAM", 42), List.of())))).canEdit()).isTrue();
    }

    @Test
    void aLearnerWhoMovesClassStaysOnTheOldClassListForTheDaysTheyWereInIt() {
        Student ade = learnerRecord("Ade", jss2a, SchoolSection.JUNIOR_SECONDARY);
        LocalDate moved = LocalDate.of(2026, 12, 10);
        var P = com.school.attendance.student.entity.LearnerPlacement.Reason.RECORDED;
        placementRepo.save(com.school.attendance.student.entity.LearnerPlacement.builder().tenantId(tenant).schoolId(school).studentId(ade.getId())
                .classArmId(jss2a.getId()).startDate(LocalDate.of(2026, 9, 7)).endDate(moved).reason(P).build());
        placementRepo.save(com.school.attendance.student.entity.LearnerPlacement.builder().tenantId(tenant).schoolId(school).studentId(ade.getId())
                .classArmId(creche.getId()).startDate(moved).reason(P).build());

        assertThat(placementRepo.learnersOn(school, jss2a.getId(), moved.minusDays(1))).extracting(Student::getId).contains(ade.getId());
        assertThat(placementRepo.learnersOn(school, jss2a.getId(), moved)).extracting(Student::getId).doesNotContain(ade.getId());
        assertThat(placementRepo.learnersOn(school, creche.getId(), moved)).extracting(Student::getId).contains(ade.getId());
    }
}
