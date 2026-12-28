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
import com.school.attendance.result.dto.OutsideDtos.*;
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

/** Results from outside the app: typed in for a transferred learner, and imported from a previous system. */
@DataJpaTest
@ActiveProfiles("test")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import({com.school.attendance.school.service.SchoolTiers.class, com.school.attendance.academiccalendar.service.CalendarScope.class, OutsideResultService.class, ResultService.class, ScoreService.class, TeachingAssignmentService.class, com.school.attendance.student.service.LearnerPlacements.class, ClassSubjectService.class, SubjectService.class, AssessmentSchemeService.class, com.school.attendance.teaching.service.TeacherSubjectService.class})
class OutsideResultServiceIT {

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
    @Autowired OutsideResultService outside;
    @MockBean com.school.attendance.storage.service.StorageService storage;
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
    Viewer asAda, asBola, asHead, asAdmin;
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
        asAdmin = new Viewer(tenant, school, UUID.randomUUID(), "School Admin", "SCHOOL_ADMIN", true);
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

    @Test
    void theSchoolAdminTypesInAnOldReportCard() {
        LearnerOutside before = outside.forLearner(asAdmin, kemi.getId());
        assertThat(before.subjects()).extracting(SubjectOption::id).contains(maths);
        LearnerOutside after = outside.create(asAdmin, kemi.getId(), new OutsideRequest("PREVIOUS_SCHOOL", "2026/27", 1, "Old School", "JSS 2",
                List.of(new LineRequest(maths, null, new java.math.BigDecimal("45"), new java.math.BigDecimal("60"), "B3", null),
                        new LineRequest(null, "French", null, null, "Very good", "B"),
                        new LineRequest(null, "Hausa", null, null, "Merit", null)), "Promising", null));
        OutsideView r = after.results().get(0);
        assertThat(r.sessionName()).isEqualTo("2026/2027");
        assertThat(r.inCalendar()).isTrue();
        assertThat(r.counted()).isEqualTo(2);
        assertThat(r.estimated()).isEqualTo(1);
        assertThat(r.average()).isEqualByComparingTo("69.8"); // (75 + 64.5) / 2
        assertThat(r.lines().get(0).grade()).isEqualTo("A");
        assertThat(r.lines().get(2).counted()).isFalse();

        assertThatThrownBy(() -> outside.create(asAdmin, kemi.getId(), new OutsideRequest("PREVIOUS_SCHOOL", "2026/2027", 1, null, null,
                List.of(new LineRequest(maths, null, java.math.BigDecimal.TEN, null, null, null)), null, null)))
                .isInstanceOf(BusinessException.class).hasMessageContaining("already has");
        assertThatThrownBy(() -> outside.create(asHead, kemi.getId(), new OutsideRequest("PREVIOUS_SCHOOL", "2026/2027", 2, null, null,
                List.of(new LineRequest(maths, null, java.math.BigDecimal.TEN, null, null, null)), null, null)))
                .isInstanceOf(BusinessException.class).hasMessageContaining("School Admin");
        assertThat(outside.delete(asAdmin, kemi.getId(), r.id()).results()).isEmpty();
    }

    @Test
    void aPreviousSystemsResultsAreImportedForgivingly() {
        String csv = """
                Admission No,Session,Term,Subject,Score,Out of,Grade
                ADM/Kemi,2024/2025,First,General Mathematics,55,100,
                ADM/Kemi,2024/2025,First,Underwater Basket Weaving,30,50,
                ADM/Kemi,2024/2025,First,English Language,,,C
                ADM/Tolu,2024/2025,2nd,General Mathematics,abc,100,
                ADM/Tolu,2024/2025,2nd,English Language,50,100,
                ADM/Nobody,2024/2025,1,General Mathematics,40,100,
                """;
        ImportResult check = outside.importCsv(asAdmin, new ImportRequest(csv, false, null));
        assertThat(check.applied()).isFalse();
        assertThat(check.records()).singleElement().satisfies(x -> {
            assertThat(x.admissionNumber()).isEqualTo("ADM/Kemi");
            assertThat(x.subjects()).isEqualTo(3);
            assertThat(x.estimated()).isEqualTo(1);
            assertThat(x.unmatchedSubjects()).isEqualTo(1);
        });
        assertThat(check.errors()).extracting(ImportProblem::row).containsExactlyInAnyOrder(5, 7);
        assertThat(check.warnings()).anyMatch(w -> w.message().contains("skipped"));
        assertThat(outside.forLearner(asAdmin, kemi.getId()).results()).isEmpty();

        ImportResult done = outside.importCsv(asAdmin, new ImportRequest(csv, true, null));
        assertThat(done.applied()).isTrue();
        OutsideView r = outside.forLearner(asAdmin, kemi.getId()).results().get(0);
        assertThat(r.source()).isEqualTo("PREVIOUS_SYSTEM");
        assertThat(r.inCalendar()).isFalse();
        assertThat(r.lines()).extracting(LineView::mark).extracting(m -> m == null ? null : m.stripTrailingZeros().toPlainString())
                .containsExactly("55", "60", "54.5");

        assertThat(outside.importCsv(asAdmin, new ImportRequest(csv, false, null)).records().get(0).replaces()).isTrue();
    }

    @Test
    void theMinimumTermsSettingDefaultsToTwoAndOnlyTheSchoolAdminChangesIt() {
        assertThat(outside.settings(asHead).minTermsForSuggestion()).isEqualTo(2);
        assertThatThrownBy(() -> outside.updateSettings(asHead, new SettingsRequest(1))).isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> outside.updateSettings(asAdmin, new SettingsRequest(4))).isInstanceOf(BusinessException.class);
        assertThat(outside.updateSettings(asAdmin, new SettingsRequest(1)).minTermsForSuggestion()).isEqualTo(1);
    }
}
