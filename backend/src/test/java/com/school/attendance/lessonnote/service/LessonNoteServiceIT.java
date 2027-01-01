package com.school.attendance.lessonnote.service;

import com.school.attendance.academiccalendar.entity.AcademicSession;
import com.school.attendance.academiccalendar.entity.AcademicTerm;
import com.school.attendance.academiccalendar.entity.SessionStatus;
import com.school.attendance.academiccalendar.repository.AcademicSessionRepository;
import com.school.attendance.academiccalendar.repository.AcademicTermRepository;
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
import com.school.attendance.lessonnote.dto.LessonNoteDtos.*;
import com.school.attendance.lessonnote.dto.LessonNoteDtos.SchemeRequest;
import com.school.attendance.lessonnote.dto.LessonNoteDtos.Scheme;
import com.school.attendance.lessonnote.dto.LessonNoteDtos.Settings;
import com.school.attendance.lessonnote.dto.LessonNoteDtos.Week;
import com.school.attendance.score.service.ScoreService;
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

/** Lesson notes: weeks and due dates, the scheme of work, and a note from draft to approved. */
@DataJpaTest
@ActiveProfiles("test")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import({com.school.attendance.school.service.SchoolTiers.class, com.school.attendance.academiccalendar.service.CalendarScope.class, LessonNoteService.class, com.school.attendance.attendance.service.SchoolDays.class, com.school.attendance.result.service.ResultService.class, ScoreService.class, TeachingAssignmentService.class, com.school.attendance.student.service.LearnerPlacements.class, ClassSubjectService.class, SubjectService.class, AssessmentSchemeService.class, com.school.attendance.teaching.service.TeacherSubjectService.class})
class LessonNoteServiceIT {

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
    @Autowired LessonNoteService lessons;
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

    static final String JSS2 = "JSS_2";

    Map<String, String> full() {
        return Map.of("OBJECTIVES", "Add fractions", "INTRODUCTION", "Pizza slices", "PRESENTATION", "Step 1 ...", "EVALUATION", "Three questions");
    }

    @Test
    void weeksRunMondayToFridayAndADueDateIsTheFridayBefore() {
        MyNotes m = lessons.mine(asAda, now.getId());
        Week first = m.weeks().get(0);
        assertThat(first.start().getDayOfWeek()).isEqualTo(java.time.DayOfWeek.MONDAY);
        assertThat(first.start()).isBeforeOrEqualTo(now.getStartDate());
        assertThat(first.due()).isEqualTo(first.start().minusDays(3));
        assertThat(m.weeks()).filteredOn(Week::current).hasSize(1);
        assertThat(m.lines()).anyMatch(l -> l.subjectId().equals(maths) && l.className().equals(JSS2) && l.arms().contains(jss2a.getFullName()));
        assertThatThrownBy(() -> lessons.mine(asHead, now.getId())).isInstanceOf(BusinessException.class);
    }

    @Test
    void leadersConfirmTheSchemeOfWorkAndTeachersDraftIt() {
        Scheme s = lessons.saveScheme(asHead, now.getId(), JSS2, maths, new SchemeRequest(List.of(new SchemeRowRequest(1, "Whole numbers", null))));
        assertThat(s.weeks().get(0).status()).isEqualTo("CONFIRMED");
        s = lessons.saveScheme(asAda, now.getId(), JSS2, maths, new SchemeRequest(List.of(new SchemeRowRequest(2, "Fractions", "Adding and subtracting"))));
        assertThat(s.weeks().get(1).status()).isEqualTo("DRAFT");
        assertThatThrownBy(() -> lessons.saveScheme(asAda, now.getId(), JSS2, maths, new SchemeRequest(List.of(new SchemeRowRequest(1, "Something else", null)))))
                .isInstanceOf(BusinessException.class).hasMessageContaining("confirmed");
        assertThatThrownBy(() -> lessons.saveScheme(asBola, now.getId(), JSS2, maths, new SchemeRequest(List.of(new SchemeRowRequest(3, "Decimals", null)))))
                .isInstanceOf(BusinessException.class).hasMessageContaining("only for subjects you teach");
        assertThatThrownBy(() -> lessons.confirmScheme(asAda, now.getId(), JSS2, maths, null)).isInstanceOf(BusinessException.class);
        s = lessons.confirmScheme(asHead, now.getId(), JSS2, maths, null);
        assertThat(s.weeks().get(1).status()).isEqualTo("CONFIRMED");
        SchemeOverview o = lessons.schemeOverview(asAda, now.getId());
        assertThat(o.subjects()).filteredOn(SchemeSubject::mine).allMatch(x -> x.className().equals(JSS2) && x.canEdit());
        assertThat(o.subjects()).filteredOn(x -> !x.mine()).noneMatch(SchemeSubject::canEdit);
        assertThat(o.notice()).isNull();

        // Another teacher can read it, but not change it
        Scheme read = lessons.scheme(asBola, now.getId(), JSS2, maths);
        assertThat(read.weeks().get(0).topic()).isEqualTo("Whole numbers");
        assertThat(read.canEdit()).isFalse();
        assertThat(read.mine()).isFalse();
        assertThat(read.readOnlyReason()).contains("teacher");
        assertThat(lessons.scheme(asAda, now.getId(), JSS2, maths).canEdit()).isTrue();
        assertThat(o.subjects()).filteredOn(x -> x.subjectId().equals(maths)).singleElement().satisfies(x -> assertThat(x.confirmed()).isEqualTo(2));
    }

    @Test
    void aNoteGoesFromDraftToApprovedWithReturnsAndLateMarking() {
        int week = lessons.mine(asAda, now.getId()).weeks().stream().filter(Week::current).findFirst().orElseThrow().number();
        lessons.saveScheme(asHead, now.getId(), JSS2, maths, new SchemeRequest(List.of(new SchemeRowRequest(week, "Fractions", null))));

        Note blank = lessons.myNote(asAda, now.getId(), JSS2, maths, week);
        assertThat(blank.id()).isNull();
        assertThat(blank.topic()).isEqualTo("Fractions");
        assertThat(blank.sections()).extracting(s -> s.code()).contains("OBJECTIVES", "PRESENTATION");
        assertThatThrownBy(() -> lessons.myNote(asBola, now.getId(), JSS2, maths, week))
                .isInstanceOf(BusinessException.class).hasMessageContaining("assigned to teach");

        Note draft = lessons.saveNote(asAda, now.getId(), JSS2, maths, week, new NoteRequest("Fractions", null, Map.of("OBJECTIVES", "Add fractions")));
        assertThat(draft.status()).isEqualTo("DRAFT");
        assertThatThrownBy(() -> lessons.submit(asAda, now.getId(), JSS2, maths, week, new NoteRequest("Fractions", null, Map.of("OBJECTIVES", "Add fractions"))))
                .isInstanceOf(BusinessException.class).hasMessageContaining("Introduction").hasMessageContaining("Evaluation");
        Note sent = lessons.submit(asAda, now.getId(), JSS2, maths, week, new NoteRequest("Fractions", "Like denominators", full()));
        assertThat(sent.status()).isEqualTo("SUBMITTED");
        assertThat(sent.late()).isTrue(); // the Friday before this week has passed
        assertThat(sent.canEdit()).isFalse();
        assertThatThrownBy(() -> lessons.saveNote(asAda, now.getId(), JSS2, maths, week, new NoteRequest("x", null, full())))
                .isInstanceOf(BusinessException.class).hasMessageContaining("Take it back");

        assertThat(lessons.withdraw(asAda, now.getId(), JSS2, maths, week).status()).isEqualTo("DRAFT");
        sent = lessons.submit(asAda, now.getId(), JSS2, maths, week, new NoteRequest("Fractions", "Like denominators", full()));

        ReviewWeek r = lessons.review(asHead, now.getId(), week);
        assertThat(r.week().number()).isEqualTo(week);
        assertThat(r.rows()).filteredOn(x -> x.subjectId().equals(maths)).singleElement().satisfies(x -> {
            assertThat(x.status()).isEqualTo("SUBMITTED");
            assertThat(x.late()).isTrue();
        });
        assertThat(r.totals().missing()).isEqualTo(r.totals().expected() - 1);

        UUID id = sent.id();
        assertThatThrownBy(() -> lessons.returnNote(asHead, id, new ReviewRequest(""))).isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> lessons.approve(asAda, id, null)).isInstanceOf(BusinessException.class);
        Note back = lessons.returnNote(asHead, id, new ReviewRequest("Add an evaluation for slow learners."));
        assertThat(back.status()).isEqualTo("RETURNED");
        assertThat(lessons.myNote(asAda, now.getId(), JSS2, maths, week).canEdit()).isTrue();
        lessons.submit(asAda, now.getId(), JSS2, maths, week, new NoteRequest("Fractions", "Like denominators", full()));
        Note ok = lessons.approve(asHead, id, new ReviewRequest("Good."));
        assertThat(ok.status()).isEqualTo("APPROVED");
        assertThatThrownBy(() -> lessons.saveNote(asAda, now.getId(), JSS2, maths, week, new NoteRequest("x", null, full())))
                .isInstanceOf(BusinessException.class).hasMessageContaining("approved");
        assertThat(lessons.earlier(asAda, maths)).extracting(EarlierNote::id).containsExactly(id);
    }

    @Test
    void aProfileCountsTheNotesOwedSoFar() {
        int subjectsTaught = lessons.mine(asAda, now.getId()).lines().size();
        long started = lessons.mine(asAda, now.getId()).weeks().stream().filter(w -> w.schoolDays() > 0 && (w.current() || w.past())).count();
        TeacherTerm before = lessons.teacherTerm(asHead, ada.getId());
        assertThat(before.expected()).isEqualTo((int) (subjectsTaught * started)).isPositive();
        assertThat(before.in()).isZero();
        lessons.saveNote(asAda, now.getId(), JSS2, maths, 1, new NoteRequest("Draft only", null, full()));
        assertThat(lessons.teacherTerm(asHead, ada.getId()).in()).isZero();
        lessons.submit(asAda, now.getId(), JSS2, maths, 1, new NoteRequest("Fractions", null, full()));
        // A week that hasn't started isn't owed yet, so a note sent early doesn't count either
        lessons.submit(asAda, now.getId(), JSS2, maths, 8, new NoteRequest("Early", null, full()));
        assertThat(lessons.teacherTerm(asHead, ada.getId()).in()).isEqualTo(1);
        assertThat(lessons.teacherTerm(asHead, bola.getId()).expected()).isZero();
        assertThatThrownBy(() -> lessons.teacherTerm(asAda, ada.getId())).isInstanceOf(BusinessException.class);
        Viewer elsewhere = new Viewer(tenant, UUID.randomUUID(), UUID.randomUUID(), "Other Head", "HEAD_TEACHER", true);
        assertThatThrownBy(() -> lessons.teacherTerm(elsewhere, ada.getId()))
                .isInstanceOf(com.school.attendance.common.exception.ResourceNotFoundException.class);
    }

    @Test
    void aTemplateChangeLeavesStartedNotesAlone() {
        int week = 1;
        lessons.saveNote(asAda, now.getId(), JSS2, maths, week, new NoteRequest("Numbers", null, Map.of("OBJECTIVES", "Count")));
        assertThatThrownBy(() -> lessons.updateSettings(asAda, new SettingsRequest(List.of(), "NONE"))).isInstanceOf(BusinessException.class);
        Settings s = lessons.updateSettings(asHead, new SettingsRequest(List.of(
                new com.school.attendance.lessonnote.entity.LessonNoteSettings.Section(null, "Objectives", null, true),
                new com.school.attendance.lessonnote.entity.LessonNoteSettings.Section(null, "Steps", null, true)), "NONE"));
        assertThat(s.sections()).extracting(x -> x.code()).containsExactly("OBJECTIVES", "STEPS");
        assertThat(lessons.myNote(asAda, now.getId(), JSS2, maths, week).sections()).hasSize(LessonNoteService.DEFAULT_SECTIONS.size());
        assertThat(lessons.myNote(asAda, now.getId(), JSS2, maths, 2).sections()).hasSize(2);
        assertThat(lessons.myNote(asAda, now.getId(), JSS2, maths, 2).due()).isNull();
    }
}
