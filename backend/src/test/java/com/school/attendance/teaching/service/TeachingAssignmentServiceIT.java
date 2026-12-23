package com.school.attendance.teaching.service;

import com.school.attendance.academiccalendar.entity.AcademicSession;
import com.school.attendance.academiccalendar.entity.AcademicTerm;
import com.school.attendance.academiccalendar.entity.SessionStatus;
import com.school.attendance.academiccalendar.repository.AcademicSessionRepository;
import com.school.attendance.academiccalendar.repository.AcademicTermRepository;
import com.school.attendance.classmanagement.entity.ArmName;
import com.school.attendance.classmanagement.entity.ClassArm;
import com.school.attendance.classmanagement.entity.ClassName;
import com.school.attendance.classmanagement.repository.ClassArmRepository;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.security.TenantContext;
import com.school.attendance.subject.dto.SubjectDtos.TenantSubject;
import com.school.attendance.subject.service.ClassSubjectService;
import com.school.attendance.subject.service.SubjectService;
import com.school.attendance.teaching.dto.TeachingDtos.*;
import com.school.attendance.teaching.entity.TeachingAssignment;
import com.school.attendance.teaching.repository.TeachingAssignmentRepository;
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

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

/** Teaching assignments: what each arm needs, assigning, the rules, and copying from the term before. */
@DataJpaTest
@ActiveProfiles("test")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import({com.school.attendance.academiccalendar.service.CalendarScope.class, TeachingAssignmentService.class, ClassSubjectService.class, SubjectService.class, com.school.attendance.teaching.service.TeacherSubjectService.class, com.school.attendance.school.service.SchoolTiers.class})
class TeachingAssignmentServiceIT {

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
    @Autowired TeachingAssignmentService service;
    @Autowired ClassSubjectService classSubjects;
    @Autowired SubjectService subjects;
    @Autowired AcademicSessionRepository sessions;
    @Autowired AcademicTermRepository terms;
    @Autowired ClassArmRepository arms;
    @Autowired StaffRepository staff;
    @Autowired TeachingAssignmentRepository assignments;
    @Autowired TeacherSubjectService teacherSubjects;

    final UUID tenant = UUID.randomUUID();
    final UUID school = UUID.randomUUID();
    final LocalDate today = LocalDate.now();
    AcademicTerm past, now, next;
    ClassArm jss2a, sss1a;
    Staff ada, bola, gone;

    @BeforeEach
    void setUp() {
        when(ctx.getCurrentTenantId()).thenReturn(Optional.of(tenant));
        when(ctx.getCurrentSchoolId()).thenReturn(Optional.of(school));
        when(ctx.getCurrentUserId()).thenReturn(Optional.of("tester"));
        AcademicSession session = sessions.save(AcademicSession.builder().tenantId(tenant).name("2026/2027").label("2026/2027")
                .startDate(today.minusDays(150)).endDate(today.plusDays(200)).status(SessionStatus.CURRENT)
                .inheritStatutoryHolidays(false).revision(0L).build());
        past = term(session, 1, "First Term", today.minusDays(140), today.minusDays(30));
        now = term(session, 2, "Second Term", today.minusDays(10), today.plusDays(60));
        next = term(session, 3, "Third Term", today.plusDays(80), today.plusDays(170));
        jss2a = arm(SchoolSection.JUNIOR_SECONDARY, ClassName.JSS_2);
        sss1a = arm(SchoolSection.SENIOR_SECONDARY, ClassName.SSS_1);
        ada = person("Ada", "ACTIVE");
        bola = person("Bola", "ON_LEAVE");
        gone = person("Gone", "TERMINATED");
    }

    AcademicTerm term(AcademicSession s, int seq, String name, LocalDate start, LocalDate end) {
        return terms.save(AcademicTerm.builder().sessionId(s.getId()).tenantId(tenant).sequence(seq).name(name)
                .startDate(start).endDate(end).build());
    }

    ClassArm arm(SchoolSection section, ClassName level) {
        return arms.save(ClassArm.builder().tenantId(tenant).schoolId(school).schoolSection(section).className(level)
                .armName(ArmName.values()[0]).capacity(30).currentEnrollment(0).isActive(true).build());
    }

    Staff person(String first, String status) {
        return staff.save(Staff.builder().tenantId(tenant).schoolId(school).userId(UUID.randomUUID())
                .email(first.toLowerCase() + "@example.test").firstName(first).lastName("Teacher")
                .schoolSection(SchoolSection.JUNIOR_SECONDARY).primaryRole(StaffRole.values()[0])
                .employmentStatus(status).trcnVerified(false).accountProvisioned(false).build());
    }

    UUID subjectId(String code) {
        return subjects.tenantCatalogue().stream().filter(s -> s.code().equals(code)).findFirst().map(TenantSubject::id).orElseThrow();
    }

    ArmPlan plan(Overview o, ClassArm arm) {
        return o.arms().stream().filter(a -> a.armId().equals(arm.getId())).findFirst().orElseThrow();
    }

    @Test
    void aSubjectOutsideTheTeachersListNeedsAReasonAndIsFlagged() {
        UUID maths = subjectId("JSS_MATH");
        UUID english = subjectId("JSS_ENG");
        UUID science = subjectId("JSS_BSC");

        // Ada has no subjects on her list yet: a reason is needed
        assertThatThrownBy(() -> service.assign(now.getId(), jss2a.getId(), maths, ada.getId(), null, null))
                .isInstanceOf(BusinessException.class).hasMessageContaining("isn't one of Ada Teacher's subjects");
        assertThatThrownBy(() -> service.assign(now.getId(), jss2a.getId(), maths, ada.getId(), "OTHER", " "))
                .isInstanceOf(BusinessException.class).hasMessageContaining("note");
        Overview o = service.assign(now.getId(), jss2a.getId(), maths, ada.getId(), "COVER", null);
        Slot m = plan(o, jss2a).slots().stream().filter(x -> x.subjectId().equals(maths)).findFirst().orElseThrow();
        assertThat(m.outside()).isTrue();
        assertThat(m.outsideReason()).isEqualTo("Covering an absence");
        assertThat(o.totals().outside()).isEqualTo(1);
        assertThat(o.subjectPolicy()).isEqualTo("GUIDE");

        // On her list, the same assignment is no longer outside
        teacherSubjects.setList(ada.getId(), List.of(maths));
        o = service.overview(now.getId());
        assertThat(o.totals().outside()).isZero();
        assertThat(o.teachers().stream().filter(t -> t.staffId().equals(ada.getId())).findFirst().orElseThrow().subjectIds()).containsExactly(maths);

        // "She can teach it" puts the subject on her list
        o = service.assign(now.getId(), jss2a.getId(), english, ada.getId(), "QUALIFIED", null);
        assertThat(o.totals().outside()).isZero();
        assertThat(teacherSubjects.approvedBySchool(school).get(ada.getId())).containsExactlyInAnyOrder(maths, english);

        // A teacher proposes a subject; a leader approves it
        when(ctx.getCurrentUserId()).thenReturn(Optional.of(ada.getUserId().toString()));
        var mine = teacherSubjects.propose(science, "I studied Integrated Science");
        assertThat(mine.proposals()).singleElement().satisfies(p -> assertThat(p.status()).isEqualTo("PROPOSED"));
        assertThatThrownBy(() -> teacherSubjects.propose(science, null)).hasMessageContaining("already asked");
        when(ctx.getCurrentUserId()).thenReturn(Optional.of("tester"));
        assertThat(teacherSubjects.pending()).singleElement().satisfies(p -> assertThat(p.staffName()).isEqualTo("Ada Teacher"));
        assertThat(service.overview(now.getId()).pendingProposals()).isEqualTo(1);
        assertThatThrownBy(() -> teacherSubjects.decline(teacherSubjects.pending().get(0).id(), " ")).hasMessageContaining("Say why");
        var profile = teacherSubjects.approve(teacherSubjects.pending().get(0).id());
        assertThat(profile.subjects()).extracting(l -> l.subject().subjectId()).containsExactlyInAnyOrder(maths, english, science);
        assertThat(teacherSubjects.pending()).isEmpty();
    }

    @Test
    void anArmNeedsWhatItsClassTakesAndATeacherCanBeGivenIt() {
        Overview o = service.overview(null);
        assertThat(o.term().id()).isEqualTo(now.getId());
        assertThat(o.editable()).isTrue();
        assertThat(o.terms()).extracting(TermRef::status).containsExactly("COMPLETED", "ACTIVE", "UPCOMING");
        ArmPlan jss = plan(o, jss2a);
        assertThat(jss.slots()).extracting(Slot::code).contains("JSS_MATH", "JSS_ENG").doesNotContain("PRI_MATH");
        assertThat(jss.open()).isEqualTo(jss.slots().size());

        UUID maths = subjectId("JSS_MATH");
        o = service.assign(now.getId(), jss2a.getId(), maths, ada.getId());
        Slot slot = plan(o, jss2a).slots().stream().filter(s -> s.subjectId().equals(maths)).findFirst().orElseThrow();
        assertThat(slot.staffName()).isEqualTo("Ada Teacher");
        assertThat(o.totals().assigned()).isEqualTo(1);
        TeacherLoad load = o.teachers().stream().filter(t -> t.staffId().equals(ada.getId())).findFirst().orElseThrow();
        assertThat(load.periods()).isEqualTo(5);

        MyTeaching mine = service.mine(ada.getUserId());
        assertThat(mine.linked()).isTrue();
        assertThat(mine.lines()).extracting(MyLine::code).containsExactly("JSS_MATH");
        assertThat(service.mine(UUID.randomUUID()).linked()).isFalse();

        // Someone on leave can be given it; taking it away leaves it open again
        o = service.assign(now.getId(), jss2a.getId(), maths, bola.getId());
        assertThat(o.totals().assigned()).isEqualTo(1);
        o = service.assign(now.getId(), jss2a.getId(), maths, null);
        assertThat(o.totals().assigned()).isZero();
        assertThat(service.mine(ada.getUserId()).lines()).isEmpty();
    }

    @Test
    void theRulesHold() {
        UUID maths = subjectId("JSS_MATH");
        assertThatThrownBy(() -> service.assign(now.getId(), jss2a.getId(), subjectId("SSS_PHY"), ada.getId()))
                .isInstanceOf(BusinessException.class).hasMessageContaining("doesn't take");
        assertThatThrownBy(() -> service.assign(now.getId(), jss2a.getId(), maths, gone.getId()))
                .isInstanceOf(BusinessException.class).hasMessageContaining("not active");
        assertThatThrownBy(() -> service.assign(past.getId(), jss2a.getId(), maths, ada.getId()))
                .isInstanceOf(BusinessException.class).hasMessageContaining("has ended");
        assertThat(service.overview(past.getId()).editable()).isFalse();
        assertThat(service.overview(next.getId()).editable()).isTrue();

        // An SSS arm with no stream needs one before it has subjects
        ArmPlan sss = plan(service.overview(null), sss1a);
        assertThat(sss.needsStream()).isTrue();
        assertThat(sss.slots()).isEmpty();
        classSubjects.setArmStream(sss1a.getId(), "SCIENCE");
        sss = plan(service.overview(null), sss1a);
        assertThat(sss.slots()).extracting(Slot::code).contains("SSS_PHY", "SSS_ENG").doesNotContain("SSS_LIT");
    }

    @Test
    void aTermCanStartFromTheTermBefore() {
        UUID maths = subjectId("JSS_MATH");
        UUID english = subjectId("JSS_ENG");
        UUID basicScience = subjectId("JSS_BSC");
        service.overview(null); // starts the class lists
        save(past, jss2a, maths, ada);
        save(past, jss2a, english, gone);            // has left: not copied
        save(past, jss2a, subjectId("PRI_MATH"), ada); // not taken by the class any more: not copied
        service.assign(now.getId(), jss2a.getId(), basicScience, bola.getId());

        Overview o = service.overview(now.getId());
        assertThat(o.previous().id()).isEqualTo(past.getId());
        assertThat(o.previousCount()).isEqualTo(3);

        CopyResult r = service.copyFromPrevious(now.getId());
        assertThat(r.copied()).isEqualTo(1);
        assertThat(r.skipped()).isEqualTo(2);
        assertThat(r.overview().totals().assigned()).isEqualTo(2);

        // Copying again changes nothing: the places are filled
        assertThat(service.copyFromPrevious(now.getId()).copied()).isZero();
    }

    void save(AcademicTerm term, ClassArm arm, UUID subject, Staff who) {
        assignments.save(TeachingAssignment.builder().tenantId(tenant).schoolId(school).sessionId(term.getSessionId())
                .termId(term.getId()).classArmId(arm.getId()).subjectId(subject).staffId(who.getId()).build());
    }
}
