package com.school.attendance.timetable.service;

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
import com.school.attendance.school.entity.School;
import com.school.attendance.school.repository.SchoolRepository;
import com.school.attendance.security.TenantContext;
import com.school.attendance.subject.dto.SubjectDtos.TenantSubject;
import com.school.attendance.subject.service.ClassSubjectService;
import com.school.attendance.subject.service.SubjectService;
import com.school.attendance.teaching.dto.TeachingDtos.ArmPlan;
import com.school.attendance.teaching.dto.TeachingDtos.Slot;
import com.school.attendance.teaching.service.TeacherSubjectService;
import com.school.attendance.teaching.service.TeachingAssignmentService;
import com.school.attendance.timetable.dto.TimetableDtos.*;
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
import java.time.LocalTime;
import java.util.*;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

/** Teachers' period limits, the school day, and generating, moving and publishing a timetable. */
@DataJpaTest
@ActiveProfiles("test")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import({com.school.attendance.academiccalendar.service.CalendarScope.class, TeachingAssignmentService.class, ClassSubjectService.class,
        SubjectService.class, TeacherSubjectService.class, com.school.attendance.school.service.SchoolTiers.class, TimetableService.class})
class TimetableServiceIT {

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
    @MockBean SchoolRepository schools;
    @Autowired TeachingAssignmentService teaching;
    @Autowired TimetableService timetable;
    @Autowired SubjectService subjects;
    @Autowired AcademicSessionRepository sessions;
    @Autowired AcademicTermRepository terms;
    @Autowired ClassArmRepository arms;
    @Autowired StaffRepository staff;
    @Autowired TeacherSubjectService teacherSubjects;
    @Autowired ClassSubjectService classSubjects;

    final UUID tenant = UUID.randomUUID();
    final UUID school = UUID.randomUUID();
    final LocalDate today = LocalDate.now();
    final School theSchool = School.builder().name("Test College").tenantId(tenant).build();
    AcademicTerm now;
    ClassArm gold, silver;
    Staff wale, ada;

    @BeforeEach
    void setUp() {
        theSchool.setId(school);
        when(schools.findById(any())).thenReturn(Optional.of(theSchool));
        when(schools.save(any())).thenAnswer(i -> i.getArgument(0));
        when(ctx.getCurrentTenantId()).thenReturn(Optional.of(tenant));
        when(ctx.getCurrentSchoolId()).thenReturn(Optional.of(school));
        when(ctx.getCurrentUserId()).thenReturn(Optional.of("tester"));
        when(ctx.isSchoolAdmin()).thenReturn(true);
        AcademicSession session = sessions.save(AcademicSession.builder().tenantId(tenant).name("2026/2027").label("2026/2027")
                .startDate(today.minusDays(150)).endDate(today.plusDays(200)).status(SessionStatus.CURRENT)
                .inheritStatutoryHolidays(false).revision(0L).build());
        now = terms.save(AcademicTerm.builder().sessionId(session.getId()).tenantId(tenant).sequence(1).name("First Term")
                .startDate(today.minusDays(10)).endDate(today.plusDays(60)).build());
        gold = arm(ArmName.values()[0]);
        silver = arm(ArmName.values()[1]);
        wale = person("Wale");
        ada = person("Ada");
    }

    ClassArm arm(ArmName name) {
        return arms.save(ClassArm.builder().tenantId(tenant).schoolId(school).schoolSection(SchoolSection.JUNIOR_SECONDARY)
                .className(ClassName.JSS_2).armName(name).capacity(30).currentEnrollment(0).isActive(true).build());
    }

    Staff person(String first) {
        return staff.save(Staff.builder().tenantId(tenant).schoolId(school).userId(UUID.randomUUID())
                .email(first.toLowerCase() + "@example.test").firstName(first).lastName("Teacher")
                .schoolSection(SchoolSection.JUNIOR_SECONDARY).primaryRole(StaffRole.values()[0])
                .employmentStatus("ACTIVE").trcnVerified(false).accountProvisioned(false).build());
    }

    UUID subjectId(String code) {
        return subjects.tenantCatalogue().stream().filter(s -> s.code().equals(code)).findFirst().map(TenantSubject::id).orElseThrow();
    }

    Slot slot(ClassArm arm, UUID subject) {
        ArmPlan a = teaching.overview(now.getId()).arms().stream().filter(x -> x.armId().equals(arm.getId())).findFirst().orElseThrow();
        return a.slots().stream().filter(s -> s.subjectId().equals(subject)).findFirst().orElseThrow();
    }

    /** 8 lessons a day with a break after the 4th. */
    void jssDay() {
        List<PeriodInput> day = new ArrayList<>();
        LocalTime t = LocalTime.of(8, 0);
        for (int i = 1; i <= 8; i++) {
            day.add(new PeriodInput(null, t, t.plusMinutes(40), "LESSON"));
            t = t.plusMinutes(40);
            if (i == 4) {
                day.add(new PeriodInput("Short break", t, t.plusMinutes(20), "BREAK"));
                t = t.plusMinutes(20);
            }
        }
        timetable.saveSectionDay("JUNIOR_SECONDARY", new SaveSectionDay(day));
    }

    @Test
    void aTeacherCantBeGivenMoreThanTheirLimit() {
        UUID maths = subjectId("JSS_MATH");
        UUID english = subjectId("JSS_ENG");
        teacherSubjects.setList(wale.getId(), List.of(maths, english));
        int m = slot(gold, maths).periodsPerWeek();
        int e = slot(gold, english).periodsPerWeek();

        teaching.setTeacherLimit(wale.getId(), m * 2 + 1, now.getId());
        teaching.assign(now.getId(), gold.getId(), maths, wale.getId());
        teaching.assign(now.getId(), silver.getId(), maths, wale.getId());
        assertThatThrownBy(() -> teaching.assign(now.getId(), gold.getId(), english, wale.getId()))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("already teaches " + (m * 2) + " of their " + (m * 2 + 1) + " periods")
                .hasMessageContaining("adds " + e);
        // Re-assigning a subject they already have doesn't count it twice
        teaching.assign(now.getId(), gold.getId(), maths, wale.getId());

        // Their own limit can't go below what they teach; back to the school's (30) is fine
        assertThatThrownBy(() -> teaching.setTeacherLimit(wale.getId(), m, now.getId()))
                .isInstanceOf(BusinessException.class).hasMessageContaining("already teaches " + (m * 2));
        var o = teaching.setTeacherLimit(wale.getId(), null, now.getId());
        var load = o.teachers().stream().filter(t -> t.staffId().equals(wale.getId())).findFirst().orElseThrow();
        assertThat(load.limit()).isEqualTo(30);
        assertThat(load.ownLimit()).isNull();

        // The school's limit applies to everyone without their own
        o = teaching.setSchoolLimit(m * 2, now.getId());
        assertThat(o.maxTeacherPeriods()).isEqualTo(m * 2);
        assertThatThrownBy(() -> teaching.assign(now.getId(), gold.getId(), english, wale.getId())).isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> teaching.setSchoolLimit(2, now.getId())).isInstanceOf(BusinessException.class);
    }

    @Test
    void theTimetableNeverPutsATeacherInTwoClassesAtOnce() {
        UUID maths = subjectId("JSS_MATH");
        UUID english = subjectId("JSS_ENG");
        teacherSubjects.setList(wale.getId(), List.of(maths));
        teacherSubjects.setList(ada.getId(), List.of(english));
        teaching.assign(now.getId(), gold.getId(), maths, wale.getId());
        teaching.assign(now.getId(), silver.getId(), maths, wale.getId());
        teaching.assign(now.getId(), gold.getId(), english, ada.getId());
        teaching.assign(now.getId(), silver.getId(), english, ada.getId());

        assertThatThrownBy(() -> timetable.generate(now.getId(), "Tester"))
                .isInstanceOf(BusinessException.class).hasMessageContaining("school day");
        jssDay();
        SchoolDay day = timetable.schoolDay();
        SectionDay jss = day.sections().stream().filter(s -> s.section().equals("JUNIOR_SECONDARY")).findFirst().orElseThrow();
        assertThat(jss.periods()).hasSize(9);
        assertThat(jss.periods().get(5).label()).isEqualTo("Period 5");
        assertThat(jss.lessonsPerWeek()).isEqualTo(40);

        GenerateResult r = timetable.generate(now.getId(), "Tester");
        Overview o = r.overview();
        int mathsPeriods = slot(gold, maths).periodsPerWeek();
        List<Lesson> waleLessons = o.lessons().stream().filter(l -> wale.getId().equals(l.staffId())).toList();
        assertThat(waleLessons).hasSize(mathsPeriods * 2);
        Set<String> times = new HashSet<>();
        for (Lesson l : waleLessons) assertThat(times.add(l.day() + "|" + l.periodId())).as("Wale in two classes at once").isTrue();
        assertThat(o.problems()).noneMatch(p -> p.kind().equals("CLASH"));

        // Moving Gold's Maths to where Wale is teaching Silver is refused
        Lesson goldMaths = waleLessons.stream().filter(l -> l.armId().equals(gold.getId())).findFirst().orElseThrow();
        Lesson silverMaths = waleLessons.stream().filter(l -> l.armId().equals(silver.getId())).findFirst().orElseThrow();
        assertThatThrownBy(() -> timetable.move(goldMaths.id(), new MoveRequest(silverMaths.day(), silverMaths.periodId())))
                .isInstanceOf(BusinessException.class).hasMessageContaining("can't be in two classes at once");

        // Swapping two of Gold's own lessons is fine when both teachers are free
        Lesson target = o.lessons().stream().filter(l -> l.armId().equals(gold.getId()) && l.staffId() == null
                && waleLessons.stream().noneMatch(w -> w.day() == l.day() && w.periodId().equals(l.periodId()))).findFirst().orElseThrow();
        Overview moved = timetable.move(goldMaths.id(), new MoveRequest(target.day(), target.periodId()));
        assertThat(moved.lessons().stream().filter(l -> l.id().equals(goldMaths.id())).findFirst().orElseThrow().day()).isEqualTo(target.day());
        assertThat(moved.lessons()).hasSize(o.lessons().size());

        // Teachers see nothing until it is published
        when(ctx.getCurrentUserId()).thenReturn(Optional.of(wale.getUserId().toString()));
        assertThat(timetable.mine(wale.getUserId(), now.getId()).published()).isFalse();
        timetable.publish(now.getId(), true, "Tester");
        MyTimetable mine = timetable.mine(wale.getUserId(), now.getId());
        assertThat(mine.published()).isTrue();
        assertThat(mine.lessons()).hasSize(mathsPeriods * 2);

        // A lesson that becomes a break goes
        List<PeriodInput> shorter = new ArrayList<>();
        for (Period p : jss.periods()) shorter.add(new PeriodInput(p.label(), p.start(), p.end(), p.sequence() == 1 ? "BREAK" : p.kind()));
        timetable.saveSectionDay("JUNIOR_SECONDARY", new SaveSectionDay(shorter));
        UUID first = jss.periods().get(0).id();
        assertThat(timetable.overview(now.getId()).lessons()).noneMatch(l -> l.periodId().equals(first));
    }

    @Test
    void lockedLessonsOfAClassOrSubjectThatIsGoneDontSurviveABuild() {
        UUID maths = subjectId("JSS_MATH");
        teacherSubjects.setList(wale.getId(), List.of(maths));
        teaching.assign(now.getId(), gold.getId(), maths, wale.getId());
        teaching.assign(now.getId(), silver.getId(), maths, wale.getId());
        jssDay();
        Overview o = timetable.generate(now.getId(), "Tester").overview();

        // Lock every Gold Maths lesson and one Silver lesson
        List<Lesson> goldMaths = o.lessons().stream().filter(l -> l.armId().equals(gold.getId()) && l.subjectId().equals(maths)).toList();
        goldMaths.forEach(l -> timetable.lock(l.id(), true));
        Lesson silverOne = o.lessons().stream().filter(l -> l.armId().equals(silver.getId())).findFirst().orElseThrow();
        timetable.lock(silverOne.id(), true);

        // Silver closes; JSS 2 Maths drops to 2 periods a week
        silver.setIsActive(false);
        arms.saveAndFlush(silver);
        var level = classSubjects.level("JSS_2");
        List<com.school.attendance.subject.dto.ClassSubjectDtos.Entry> entries = new ArrayList<>();
        for (var line : level.subjects()) {
            line.cells().forEach((stream, v) -> entries.add(new com.school.attendance.subject.dto.ClassSubjectDtos.Entry(
                    line.subjectId(), stream, "COMPULSORY".equals(v), line.subjectId().equals(maths) ? 2 : null)));
        }
        classSubjects.save("JSS_2", new com.school.attendance.subject.dto.ClassSubjectDtos.SaveRequest(entries));

        o = timetable.generate(now.getId(), "Tester").overview();
        assertThat(o.lessons()).noneMatch(l -> l.armId().equals(silver.getId()));
        List<Lesson> nowGold = o.lessons().stream().filter(l -> l.armId().equals(gold.getId()) && l.subjectId().equals(maths)).toList();
        assertThat(nowGold).hasSize(2).allMatch(Lesson::locked);
        assertThat(o.problems()).noneMatch(p -> p.kind().equals("TOO_MANY") || p.kind().equals("NOT_TAKEN"));
    }

    SectionDay jss() {
        return timetable.schoolDay().sections().stream().filter(s -> s.section().equals("JUNIOR_SECONDARY")).findFirst().orElseThrow();
    }

    @Test
    void fridayCanHaveItsOwnShorterPeriods() {
        UUID maths = subjectId("JSS_MATH");
        teacherSubjects.setList(wale.getId(), List.of(maths));
        teaching.assign(now.getId(), gold.getId(), maths, wale.getId());
        teaching.assign(now.getId(), silver.getId(), maths, wale.getId());
        List<PeriodInput> friday = new ArrayList<>();
        for (int i = 0; i < 5; i++) {
            friday.add(new PeriodInput(null, LocalTime.of(8, 0).plusMinutes(30L * i), LocalTime.of(8, 30).plusMinutes(30L * i), "LESSON"));
        }
        friday.add(new PeriodInput("Jumu'ah", LocalTime.of(12, 30), LocalTime.of(14, 0), "BREAK"));
        assertThatThrownBy(() -> timetable.saveOwnDay("JUNIOR_SECONDARY", 5, new SaveSectionDay(friday)))
                .isInstanceOf(BusinessException.class).hasMessageContaining("usual school day first");
        jssDay();
        List<UUID> usual = jss().periods().stream().filter(p -> p.kind().equals("LESSON")).map(Period::id).toList();
        Overview before = timetable.generate(now.getId(), "Tester").overview();
        long kept = before.lessons().stream().filter(l -> l.day() == 5 && usual.indexOf(l.periodId()) < 5).count();

        // Friday gets its own day: its lessons move over by place, the rest of the week doesn't change
        timetable.saveOwnDay("JUNIOR_SECONDARY", 5, new SaveSectionDay(friday));
        assertThat(jss().periods()).hasSize(9);
        assertThat(jss().ownDays()).singleElement().satisfies(d -> {
            assertThat(d.day()).isEqualTo(5);
            assertThat(d.periods()).hasSize(6);
        });
        assertThat(jss().lessonsPerWeek()).isEqualTo(4 * 8 + 5);
        List<UUID> fri = jss().ownDays().get(0).periods().stream().filter(p -> p.kind().equals("LESSON")).map(Period::id).toList();
        Overview after = timetable.overview(now.getId());
        assertThat(after.lessons().stream().filter(l -> l.day() == 5)).hasSize((int) kept).allMatch(l -> fri.contains(l.periodId()));
        assertThat(after.lessons().stream().filter(l -> l.day() != 5).toList())
                .containsExactlyInAnyOrderElementsOf(before.lessons().stream().filter(l -> l.day() != 5).toList());

        // Building again fills each day's own periods only
        Overview built = timetable.generate(now.getId(), "Tester").overview();
        assertThat(built.arms()).allMatch(a -> a.slots() == 37);
        assertThat(built.lessons()).anyMatch(l -> l.day() == 5).allMatch(l -> (l.day() == 5 ? fri : usual).contains(l.periodId()));
        assertThat(built.problems()).noneMatch(p -> p.kind().equals("CLASH"));

        // A lesson can't be put in another day's period
        Lesson one = built.lessons().stream().filter(l -> l.day() == 1).findFirst().orElseThrow();
        assertThatThrownBy(() -> timetable.move(one.id(), new MoveRequest(5, usual.get(0))))
                .isInstanceOf(BusinessException.class).hasMessageContaining("different periods");
        assertThatThrownBy(() -> timetable.move(one.id(), new MoveRequest(1, fri.get(0)))).isInstanceOf(BusinessException.class);

        // Changing the usual day leaves Friday alone
        jssDay();
        assertThat(jss().ownDays().get(0).periods()).hasSize(6);
        assertThatThrownBy(() -> timetable.saveOwnDay("JUNIOR_SECONDARY", 6, new SaveSectionDay(friday)))
                .isInstanceOf(BusinessException.class).hasMessageContaining("isn't a school day");

        // Back to the usual day: no lesson is lost
        int fridayLessons = (int) built.lessons().stream().filter(l -> l.day() == 5).count();
        timetable.removeOwnDay("JUNIOR_SECONDARY", 5);
        assertThat(jss().ownDays()).isEmpty();
        assertThat(jss().lessonsPerWeek()).isEqualTo(40);
        assertThat(timetable.overview(now.getId()).lessons().stream().filter(l -> l.day() == 5))
                .hasSize(fridayLessons).allMatch(l -> usual.contains(l.periodId()));
    }
}
