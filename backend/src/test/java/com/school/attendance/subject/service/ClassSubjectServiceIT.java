package com.school.attendance.subject.service;

import com.school.attendance.academiccalendar.entity.AcademicSession;
import com.school.attendance.academiccalendar.entity.SessionStatus;
import com.school.attendance.academiccalendar.repository.AcademicSessionRepository;
import com.school.attendance.classmanagement.entity.ArmName;
import com.school.attendance.classmanagement.entity.ClassArm;
import com.school.attendance.classmanagement.entity.ClassName;
import com.school.attendance.classmanagement.repository.ClassArmRepository;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.security.TenantContext;
import com.school.attendance.subject.dto.ClassSubjectDtos.*;
import com.school.attendance.subject.dto.SubjectDtos.SchoolSettingRequest;
import com.school.attendance.subject.dto.SubjectDtos.TenantSubject;
import com.school.attendance.user.entity.SchoolSection;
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
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

/** Subjects per class level: the starting list, SSS streams, saving, and carrying a list into a new session. */
@DataJpaTest
@ActiveProfiles("test")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import({com.school.attendance.academiccalendar.service.CalendarScope.class, ClassSubjectService.class, SubjectService.class})
class ClassSubjectServiceIT {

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
    @Autowired ClassSubjectService service;
    @Autowired SubjectService subjects;
    @Autowired AcademicSessionRepository sessions;
    @Autowired ClassArmRepository arms;

    final UUID tenant = UUID.randomUUID();
    final UUID school = UUID.randomUUID();
    AcademicSession current;
    ClassArm jss2a, sss1a, sss1b;

    @BeforeEach
    void setUp() {
        when(ctx.getCurrentTenantId()).thenReturn(Optional.of(tenant));
        when(ctx.getCurrentSchoolId()).thenReturn(Optional.of(school));
        when(ctx.getCurrentUserId()).thenReturn(Optional.of("tester"));
        current = session("2026/2027", LocalDate.of(2026, 9, 7), SessionStatus.CURRENT);
        jss2a = arm(SchoolSection.JUNIOR_SECONDARY, ClassName.JSS_2, ArmName.values()[0]);
        sss1a = arm(SchoolSection.SENIOR_SECONDARY, ClassName.SSS_1, ArmName.values()[0]);
        sss1b = arm(SchoolSection.SENIOR_SECONDARY, ClassName.SSS_1, ArmName.values()[1]);
    }

    AcademicSession session(String name, LocalDate start, SessionStatus status) {
        return sessions.save(AcademicSession.builder().tenantId(tenant).name(name).label(name).startDate(start)
                .endDate(start.plusMonths(10)).status(status).inheritStatutoryHolidays(false).revision(0L).build());
    }

    ClassArm arm(SchoolSection section, ClassName level, ArmName name) {
        return arms.save(ClassArm.builder().tenantId(tenant).schoolId(school).schoolSection(section).className(level)
                .armName(name).capacity(30).currentEnrollment(0).isActive(true).build());
    }

    UUID subjectId(String code) {
        return subjects.tenantCatalogue().stream().filter(s -> s.code().equals(code)).findFirst().map(TenantSubject::id).orElseThrow();
    }

    SubjectLine line(Level l, String code) {
        return l.subjects().stream().filter(s -> s.code().equals(code)).findFirst().orElseThrow();
    }

    @Test
    void aLevelStartsWithItsCoreSubjectsAndSssSplitsByStream() {
        Level jss2 = service.level("JSS_2");
        assertThat(jss2.streams()).extracting(Option::code).containsExactly("ALL");
        assertThat(line(jss2, "JSS_MATH").cells()).containsEntry("ALL", "COMPULSORY");
        assertThat(line(jss2, "JSS_LANG").cells()).containsEntry("ALL", "ELECTIVE"); // pick one
        assertThat(line(jss2, "JSS_FRN").cells()).isEmpty(); // electives are added by the school
        assertThat(jss2.subjects()).allMatch(s -> s.code().startsWith("JSS_"));

        Level sss1 = service.level("SSS_1");
        assertThat(sss1.streams()).extracting(Option::code).containsExactly("SCIENCE", "ARTS", "COMMERCIAL");
        assertThat(line(sss1, "SSS_ENG").cells()).containsOnlyKeys("SCIENCE", "ARTS", "COMMERCIAL");
        assertThat(line(sss1, "SSS_PHY").cells()).containsOnlyKeys("SCIENCE");
        assertThat(line(sss1, "SSS_LIT").cells()).containsOnlyKeys("ARTS");
        assertThat(line(sss1, "SSS_ACC").cells()).containsOnlyKeys("COMMERCIAL");

        Overview o = service.overview();
        assertThat(o.levels()).extracting(LevelSummary::className).containsExactly("JSS_2", "SSS_1");
        LevelSummary s1 = o.levels().get(1);
        assertThat(s1.armsWithoutStream()).isEqualTo(2);
        assertThat(s1.streams()).extracting(StreamLoad::stream).containsExactly("SCIENCE", "ARTS", "COMMERCIAL");
    }

    @Test
    void aClassLevelCanHaveItsOwnPeriodsForASubject() {
        UUID maths = subjectId("JSS_MATH");
        Level saved = service.save("JSS_3", new SaveRequest(List.of(new Entry(maths, "ALL", true, 7))));
        SubjectLine m = saved.subjects().stream().filter(x -> x.subjectId().equals(maths)).findFirst().orElseThrow();
        assertThat(m.periodsPerWeek()).isEqualTo(7);
        assertThat(m.levelPeriods()).isEqualTo(7);
        // JSS 2 keeps the school's periods
        SubjectLine other = service.level("JSS_2").subjects().stream().filter(x -> x.subjectId().equals(maths)).findFirst().orElseThrow();
        assertThat(other.levelPeriods()).isNull();
        assertThatThrownBy(() -> service.save("JSS_3", new SaveRequest(List.of(new Entry(maths, "ALL", true, 25)))))
                .isInstanceOf(BusinessException.class).hasMessageContaining("between 1 and 20");
    }

    @Test
    void savingReplacesTheListAndOnlyOfferedSubjectsOfTheSectionAreAllowed() {
        UUID maths = subjectId("JSS_MATH");
        UUID french = subjectId("JSS_FRN");
        Level saved = service.save("JSS_2", new SaveRequest(List.of(new Entry(maths, "ALL", true), new Entry(french, "ALL", false))));
        assertThat(saved.subjects()).filteredOn(s -> !s.cells().isEmpty()).extracting(SubjectLine::code)
                .containsExactlyInAnyOrder("JSS_MATH", "JSS_FRN");
        assertThat(service.level("JSS_2").subjects()).filteredOn(s -> !s.cells().isEmpty()).hasSize(2);

        assertThatThrownBy(() -> service.save("JSS_2", new SaveRequest(List.of(new Entry(subjectId("PRI_MATH"), "ALL", true)))))
                .isInstanceOf(BusinessException.class).hasMessageContaining("Primary");
        assertThatThrownBy(() -> service.save("JSS_2", new SaveRequest(List.of(new Entry(maths, "SCIENCE", true)))))
                .isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> service.save("JSS_2", new SaveRequest(List.of())))
                .isInstanceOf(BusinessException.class).hasMessageContaining("at least one");

        // The school stops offering French: it shows as not offered, and can't be saved again
        subjects.setSchoolSetting(french, new SchoolSettingRequest(false, null));
        assertThat(line(service.level("JSS_2"), "JSS_FRN").offered()).isFalse();
        assertThatThrownBy(() -> service.save("JSS_2", new SaveRequest(List.of(new Entry(french, "ALL", false)))))
                .isInstanceOf(BusinessException.class);
        assertThat(line(service.level("JSS_2"), "JSS_FRN").retired()).isFalse();
    }

    @Test
    void aSubjectTheGroupRetiresStillShowsOnTheLevelUntilSaved() {
        UUID maths = subjectId("JSS_MATH");
        UUID french = subjectId("JSS_FRN");
        service.save("JSS_2", new SaveRequest(List.of(new Entry(maths, "ALL", true), new Entry(french, "ALL", false))));

        subjects.setTenantSubjectActive(french, false);
        SubjectLine fr = line(service.level("JSS_2"), "JSS_FRN");
        assertThat(fr.offered()).isFalse();
        assertThat(fr.retired()).isTrue();
        assertThat(fr.cells()).containsEntry("ALL", "ELECTIVE");

        Level saved = service.save("JSS_2", new SaveRequest(List.of(new Entry(maths, "ALL", true))));
        assertThat(saved.subjects()).extracting(SubjectLine::code).doesNotContain("JSS_FRN");
    }

    @Test
    void sssArmsGetAStreamAndOthersCannot() {
        assertThat(service.setArmStream(sss1a.getId(), "SCIENCE").streamLabel()).isEqualTo("Science");
        assertThat(service.overview().levels().get(1).armsWithoutStream()).isEqualTo(1);
        assertThatThrownBy(() -> service.setArmStream(jss2a.getId(), "SCIENCE")).isInstanceOf(BusinessException.class);
        assertThatThrownBy(() -> service.setArmStream(sss1b.getId(), "MUSIC")).isInstanceOf(BusinessException.class);
        assertThat(service.setArmStream(sss1a.getId(), null).stream()).isNull();
    }

    @Test
    void aNewSessionStartsFromLastSessionsList() {
        UUID maths = subjectId("JSS_MATH");
        UUID french = subjectId("JSS_FRN");
        service.save("JSS_2", new SaveRequest(List.of(new Entry(maths, "ALL", true), new Entry(french, "ALL", false))));

        current.setStatus(SessionStatus.ARCHIVED);
        sessions.save(current);
        session("2027/2028", LocalDate.of(2027, 9, 6), SessionStatus.CURRENT);

        Level next = service.level("JSS_2");
        assertThat(next.session().name()).isEqualTo("2027/2028");
        List<String> taken = new ArrayList<>();
        next.subjects().stream().filter(s -> !s.cells().isEmpty()).forEach(s -> taken.add(s.code()));
        assertThat(taken).containsExactlyInAnyOrder("JSS_MATH", "JSS_FRN");
    }

    @Test
    void withoutACurrentSessionItSaysWhatToDo() {
        current.setStatus(SessionStatus.ARCHIVED);
        sessions.save(current);
        assertThatThrownBy(() -> service.overview()).isInstanceOf(BusinessException.class).hasMessageContaining("Academic Calendar");
    }
}
