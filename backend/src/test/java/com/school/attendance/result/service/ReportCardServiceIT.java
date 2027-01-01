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

/** Report cards: real PDFs, one page per learner; preview before publishing; email only after, to the primary guardian. */
@DataJpaTest
@ActiveProfiles("test")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import({com.school.attendance.school.service.SchoolTiers.class, com.school.attendance.academiccalendar.service.CalendarScope.class, ReportCardService.class, PublishedResults.class, com.school.attendance.family.service.FamilyResultService.class, ResultService.class, ScoreService.class, TeachingAssignmentService.class, com.school.attendance.student.service.LearnerPlacements.class, ClassSubjectService.class, SubjectService.class, AssessmentSchemeService.class, com.school.attendance.teaching.service.TeacherSubjectService.class})
class ReportCardServiceIT {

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
    @Autowired ReportCardService cards;
    @Autowired com.school.attendance.family.service.FamilyResultService familyResults;
    @MockBean com.school.attendance.family.service.FamilyService family;
    @Autowired com.school.attendance.user.repository.UserRepository users;
    @Autowired com.school.attendance.student.repository.StudentGuardianRepository links;
    @MockBean com.school.attendance.email.service.EmailService email;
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

    int pages(byte[] pdf) throws Exception {
        try (var doc = org.apache.pdfbox.pdmodel.PDDocument.load(pdf)) {
            return doc.getNumberOfPages();
        }
    }

    String text(byte[] pdf) throws Exception {
        try (var doc = org.apache.pdfbox.pdmodel.PDDocument.load(pdf)) {
            return new org.apache.pdfbox.text.PDFTextStripper().getText(doc);
        }
    }

    @Test
    void aClassGetsOnePagePerLearnerAndAPreviewUntilPublished() throws Exception {
        scoreAndSubmitAll();
        remarkAll();
        var all = cards.pdf(asHead, now.getId(), jss2a.getId(), null);
        assertThat(new String(all.bytes(), 0, 4)).isEqualTo("%PDF");
        assertThat(pages(all.bytes())).isEqualTo(2);
        assertThat(all.fileName()).endsWith("-report-cards.pdf");
        String t = text(all.bytes());
        assertThat(t).contains("PREVIEW - NOT PUBLISHED").contains("General Mathematics").contains("A diligent learner.").contains("Keep it up.");

        var one = cards.pdf(asBola, now.getId(), jss2a.getId(), kemi.getId());
        assertThat(pages(one.bytes())).isEqualTo(1);
        assertThatThrownBy(() -> cards.pdf(asAda, now.getId(), jss2a.getId(), kemi.getId()))
                .isInstanceOf(BusinessException.class).hasMessageContaining("class teacher");

        assertThatThrownBy(() -> cards.emailGuardians(asHead, now.getId(), jss2a.getId(), null))
                .isInstanceOf(BusinessException.class).hasMessageContaining("Publish");
        results.publish(asHead, now.getId(), jss2a.getId());
        assertThat(text(cards.pdf(asHead, now.getId(), jss2a.getId(), null).bytes())).doesNotContain("PREVIEW");
    }

    @Test
    void aParentSeesTheirChildsResultsOncePublished_withoutTheSchoolInTheirToken() throws Exception {
        scoreAndSubmitAll();
        remarkAll();
        when(family.myChild(kemi.getId())).thenReturn(kemi);
        assertThat(familyResults.results(kemi.getId()).terms()).isEmpty();
        assertThatThrownBy(() -> familyResults.reportCard(kemi.getId(), now.getId()))
                .isInstanceOf(com.school.attendance.common.exception.ResourceNotFoundException.class);

        ClassResult schoolSide = results.publish(asHead, now.getId(), jss2a.getId());
        LearnerResult hers = schoolSide.learners().stream().filter(l -> l.studentId().equals(kemi.getId())).findFirst().orElseThrow();
        // A parent's token: no school, and perhaps another tenant
        when(ctx.getCurrentSchoolId()).thenReturn(Optional.empty());
        when(ctx.getCurrentTenantId()).thenReturn(Optional.of(UUID.randomUUID()));

        var terms = familyResults.results(kemi.getId()).terms();
        assertThat(terms).hasSize(1);
        var t = terms.get(0);
        assertThat(t.term()).isEqualTo("First Term");
        assertThat(t.subjects()).extracting(x -> x.name()).containsExactlyElementsOf(schoolSide.subjects().stream().map(SubjectColumn::name).toList());
        assertThat(t.subjects()).allSatisfy(x -> assertThat(x.total()).isEqualByComparingTo("70"));
        assertThat(t.average()).isEqualByComparingTo(hers.average());
        assertThat(t.classAverage()).isEqualByComparingTo(schoolSide.classAverage());
        assertThat(t.subjects()).allSatisfy(x -> assertThat(x.teacher()).isEqualTo("Ada Teacher"));
        assertThat(t.classTeacher()).isEqualTo("Bola Teacher");
        assertThat(t.classTeacherRemark()).isEqualTo("A diligent learner.");
        assertThat(t.traits()).singleElement().satisfies(x -> assertThat(x.value()).isEqualTo(5));
        assertThat(t.nextTermStarts()).isEqualTo(next.getStartDate());

        var pdf = familyResults.reportCard(kemi.getId(), now.getId());
        assertThat(pages(pdf.bytes())).isEqualTo(1);
        assertThat(text(pdf.bytes())).contains("A diligent learner.").doesNotContain("PREVIEW").doesNotContain("Tolu");

        // Unpublished for a correction: gone from the parent's page again
        when(ctx.getCurrentSchoolId()).thenReturn(Optional.of(school));
        when(ctx.getCurrentTenantId()).thenReturn(Optional.of(tenant));
        results.unpublish(asHead, now.getId(), jss2a.getId(), "A score was wrong");
        assertThat(familyResults.results(kemi.getId()).terms()).isEmpty();
    }

    @Test
    void publishedCardsAreEmailedToThePrimaryGuardianAndRecorded() {
        scoreAndSubmitAll();
        remarkAll();
        results.publish(asHead, now.getId(), jss2a.getId());
        var mum = users.save(com.school.attendance.user.entity.User.builder().email("mum-" + UUID.randomUUID() + "@example.test").firstName("Mum").lastName("Learner")
                .emailVerified(true).isPlatformAdmin(false).createdAt(java.time.LocalDateTime.now()).updatedAt(java.time.LocalDateTime.now()).build());
        links.save(com.school.attendance.student.entity.StudentGuardian.builder().tenantId(tenant).schoolId(school).studentId(kemi.getId())
                .guardianUserId(mum.getId()).isPrimary(true).linkedAt(java.time.LocalDateTime.now()).build());

        assertThatThrownBy(() -> cards.emailGuardians(asBola, now.getId(), jss2a.getId(), null)).isInstanceOf(BusinessException.class);
        var res = cards.emailGuardians(asHead, now.getId(), jss2a.getId(), null);
        assertThat(res.sent()).isEqualTo(1);
        assertThat(res.noEmail()).containsExactly("Learner Tolu");
        org.mockito.Mockito.verify(email).sendWithAttachment(org.mockito.ArgumentMatchers.eq(mum.getEmail()), org.mockito.ArgumentMatchers.contains("report card"),
                org.mockito.ArgumentMatchers.contains("Dear Mum"), org.mockito.ArgumentMatchers.endsWith(".pdf"), org.mockito.ArgumentMatchers.any(), org.mockito.ArgumentMatchers.eq("application/pdf"));
        var kemiRow = res.deliveries().learners().stream().filter(d -> d.studentId().equals(kemi.getId())).findFirst().orElseThrow();
        assertThat(kemiRow.lastStatus()).isEqualTo("SENT");
        assertThat(kemiRow.lastSentTo()).isEqualTo(mum.getEmail());

        org.mockito.Mockito.doThrow(new RuntimeException("SMTP down")).when(email)
                .sendWithAttachment(org.mockito.ArgumentMatchers.any(), org.mockito.ArgumentMatchers.any(), org.mockito.ArgumentMatchers.any(),
                        org.mockito.ArgumentMatchers.any(), org.mockito.ArgumentMatchers.any(), org.mockito.ArgumentMatchers.any());
        var again = cards.emailGuardians(asHead, now.getId(), jss2a.getId(), new ReportCardService.EmailRequest(List.of(kemi.getId())));
        assertThat(again.failed()).isEqualTo(1);
        assertThat(again.deliveries().learners().stream().filter(d -> d.studentId().equals(kemi.getId())).findFirst().orElseThrow().lastStatus()).isEqualTo("FAILED");
    }
}
