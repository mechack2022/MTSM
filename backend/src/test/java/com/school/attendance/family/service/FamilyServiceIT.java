package com.school.attendance.family.service;

import com.school.attendance.familyrequest.dto.RequestDtos.Answer;
import com.school.attendance.familyrequest.dto.RequestDtos.NewRequest;
import com.school.attendance.familyrequest.service.RequestRules.Status;
import com.school.attendance.familyrequest.service.RequestRules.Type;
import com.school.attendance.meeting.service.MeetingRules.Action;
import com.school.attendance.announcement.dto.AnnouncementDtos.NewAnnouncement;
import com.school.attendance.announcement.service.AnnouncementMail.Recipient;
import com.school.attendance.announcement.service.AnnouncementRules.Audience;
import com.school.attendance.announcement.service.AnnouncementRules.Kind;
import com.school.attendance.family.dto.FamilyDtos.EmailChoices;
import com.school.attendance.academiccalendar.entity.AcademicSession;
import com.school.attendance.academiccalendar.entity.AcademicTerm;
import com.school.attendance.academiccalendar.entity.SessionStatus;
import com.school.attendance.academiccalendar.repository.AcademicSessionRepository;
import com.school.attendance.academiccalendar.repository.AcademicTermRepository;
import com.school.attendance.attendance.service.SchoolDays;
import com.school.attendance.classmanagement.entity.ArmName;
import com.school.attendance.classmanagement.entity.ClassArm;
import com.school.attendance.classmanagement.entity.ClassName;
import com.school.attendance.classmanagement.repository.ClassArmRepository;
import com.school.attendance.codeset.service.CodeSetLookupService;
import com.school.attendance.common.exception.ResourceNotFoundException;
import com.school.attendance.family.dto.FamilyDtos.ChildProfile;
import com.school.attendance.family.dto.FamilyDtos.ChildSummary;
import com.school.attendance.family.dto.FamilyDtos.ChildAttendance;
import com.school.attendance.family.dto.FamilyDtos.ChildTimetable;
import com.school.attendance.family.dto.FamilyDtos.CalendarEvent;
import com.school.attendance.family.dto.FamilyDtos.DayMark;
import com.school.attendance.family.dto.FamilyDtos.SiblingRate;
import com.school.attendance.school.entity.School;
import com.school.attendance.school.repository.SchoolRepository;
import com.school.attendance.security.TenantContext;
import com.school.attendance.storage.service.StorageService;
import com.school.attendance.student.entity.Student;
import com.school.attendance.student.entity.StudentGuardian;
import com.school.attendance.student.repository.StudentGuardianRepository;
import com.school.attendance.student.repository.StudentRepository;
import com.school.attendance.student.service.GuardianAccountService;
import com.school.attendance.user.entity.SchoolSection;
import com.school.attendance.user.entity.Staff;
import com.school.attendance.user.entity.StaffRole;
import com.school.attendance.user.entity.User;
import com.school.attendance.user.repository.StaffRepository;
import com.school.attendance.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

/** The parent pages: one login, every linked active child in any school or tenant, and nobody else's. */
@DataJpaTest
@ActiveProfiles("test")
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@Import({com.school.attendance.academiccalendar.service.CalendarScope.class, FamilyService.class, SchoolDays.class,
        com.school.attendance.student.service.LeavingNoticeService.class,
        com.school.attendance.announcement.service.AnnouncementService.class, com.school.attendance.announcement.service.FamilyAnnouncementService.class,
        com.school.attendance.familyrequest.service.FamilyRequestService.class, com.school.attendance.familyrequest.service.SchoolRequestService.class,
        com.school.attendance.meeting.service.MeetingPeople.class, com.school.attendance.meeting.service.FamilyMeetingService.class,
        com.school.attendance.meeting.service.SchoolMeetingService.class,
        com.school.attendance.school.service.SchoolTiers.class})
class FamilyServiceIT {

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

    @MockBean TenantContext tenantContext;
    @MockBean SchoolRepository schoolRepository;
    @MockBean CodeSetLookupService codeSets;
    @MockBean StorageService storageService;
    @MockBean GuardianAccountService guardianAccounts;
    @MockBean com.school.attendance.announcement.service.AnnouncementMail announcementMail;
    @MockBean com.school.attendance.attendance.service.AttendanceEvents events;
    @MockBean com.school.attendance.familyrequest.service.RequestMail requestMail;
    @MockBean com.school.attendance.meeting.service.MeetingMail meetingMail;
    @Autowired com.school.attendance.meeting.repository.ParentMeetingRepository meetingRows;
    @Autowired com.school.attendance.meeting.service.FamilyMeetingService familyMeetings;
    @Autowired com.school.attendance.meeting.service.SchoolMeetingService schoolMeetings;
    @Autowired com.school.attendance.teaching.repository.TeachingAssignmentRepository teaching;
    @Autowired com.school.attendance.familyrequest.repository.FamilyRequestRepository requestRows;
    @Autowired com.school.attendance.familyrequest.service.FamilyRequestService familyRequests;
    @Autowired com.school.attendance.familyrequest.service.SchoolRequestService schoolRequests;
    @Autowired com.school.attendance.announcement.service.AnnouncementService announcements;
    @Autowired com.school.attendance.announcement.service.FamilyAnnouncementService familyAnnouncements;
    @Autowired com.school.attendance.result.repository.ReportCardDeliveryRepository deliveries;

    @Autowired FamilyService family;
    @Autowired AcademicSessionRepository sessions;
    @Autowired AcademicTermRepository terms;
    @Autowired ClassArmRepository arms;
    @Autowired StudentRepository students;
    @Autowired StaffRepository staff;
    @Autowired UserRepository users;
    @Autowired StudentGuardianRepository links;
    @Autowired com.school.attendance.student.service.LeavingNoticeService leavingNotices;
    @Autowired com.school.attendance.attendance.repository.StudentRegisterRepository registers;
    @Autowired com.school.attendance.attendance.repository.StudentMarkRepository marks;
    @Autowired SchoolDays schoolDays;
    @Autowired com.school.attendance.timetable.repository.TimetablePeriodRepository ttPeriods;
    @Autowired com.school.attendance.timetable.repository.TimetableLessonRepository ttLessons;
    @Autowired com.school.attendance.timetable.repository.TimetableRunRepository ttRuns;
    @Autowired com.school.attendance.academiccalendar.repository.CalendarHolidayRepository holidays;

    final UUID tenantId = UUID.randomUUID();
    final UUID college = UUID.randomUUID();
    final UUID primary = UUID.randomUUID();
    final LocalDate today = SchoolDays.today();

    User mother, father;
    Student tolu, ife, archived, unlinked, neighbour, foreign, mismatched;
    UUID kings;

    @BeforeEach
    void family() {
        when(schoolRepository.findAllById(any())).thenReturn(List.of(school(college, "Bright Future College"), school(primary, "Bright Future Primary")));
        when(schoolRepository.findById(college)).thenReturn(Optional.of(school(college, "Bright Future College")));
        when(schoolRepository.findById(primary)).thenReturn(Optional.of(school(primary, "Bright Future Primary")));
        when(codeSets.labels(any(), any(), any())).thenReturn(Map.of(
                "GENDER", Map.of("FEMALE", "Female", "MALE", "Male"),
                "RELATIONSHIP", Map.of("MOTHER", "Mother", "FATHER", "Father"),
                "ALLERGY", Map.of("GROUNDNUT", "Groundnuts"),
                "BLOOD_GROUP", Map.of("O_POS", "O+")));

        AcademicSession session = sessions.save(AcademicSession.builder().tenantId(tenantId).name("2026/2027").label("2026/2027 session")
                .startDate(today.minusDays(60)).endDate(today.plusDays(200)).status(SessionStatus.CURRENT).inheritStatutoryHolidays(false)
                .revision(0L).build());
        AcademicTerm term = terms.save(AcademicTerm.builder().sessionId(session.getId()).tenantId(tenantId).sequence(1).name("First Term")
                .startDate(today.minusDays(40)).endDate(today.plusDays(40)).build());

        Staff ngozi = staff.save(Staff.builder().schoolId(college).tenantId(tenantId).userId(UUID.randomUUID()).email("ngozi@school.ng")
                .phone("+2348095550101").firstName("Ngozi").lastName("Okeke").schoolSection(SchoolSection.JUNIOR_SECONDARY)
                .primaryRole(StaffRole.FORM_TUTOR).trcnVerified(false).accountProvisioned(true).build());
        ClassArm gold = arms.save(ClassArm.builder().tenantId(tenantId).schoolId(college).schoolSection(SchoolSection.JUNIOR_SECONDARY)
                .className(ClassName.JSS_1).armName(ArmName.SUNSHINE).fullName("JSS 1 Sunshine").capacity(30).currentEnrollment(0)
                .leadCaregiverId(ngozi.getId()).isActive(true).build());
        ClassArm p4 = arms.save(ClassArm.builder().tenantId(tenantId).schoolId(primary).schoolSection(SchoolSection.PRIMARY)
                .className(ClassName.PRIMARY_4).armName(ArmName.RAINBOW).fullName("Primary 4 Rainbow").capacity(30).currentEnrollment(0)
                .isActive(true).build());

        mother = users.save(user("Folake", "Adeyemi"));
        father = users.save(user("Kunle", "Adeyemi"));
        User otherParent = users.save(user("Ada", "Obi"));

        tolu = students.save(student("Tolulope", college, gold, session, term, LocalDate.of(2014, 3, 12)));
        tolu.setAllergies(List.of("GROUNDNUT"));
        tolu.setBloodGroup("O_POS");
        tolu.setResidentialAddress("14 Palm Grove Close, Lekki");
        students.save(tolu);
        ife = students.save(student("Ifeoluwa", primary, p4, session, term, LocalDate.of(2017, 8, 2)));
        archived = student("Old", college, gold, session, term, LocalDate.of(2010, 1, 1));
        archived.setStatus("ARCHIVED");
        archived = students.save(archived);
        unlinked = students.save(student("Gone", college, gold, session, term, LocalDate.of(2012, 1, 1)));
        neighbour = students.save(student("Chidi", college, gold, session, term, LocalDate.of(2014, 1, 1)));

        link(tolu, mother, "MOTHER", true);
        link(tolu, father, "FATHER", false);
        link(ife, mother, "MOTHER", true);
        link(archived, mother, "MOTHER", true);
        StudentGuardian old = link(unlinked, mother, "MOTHER", true);
        old.setUnlinkedAt(LocalDateTime.now());
        links.save(old);
        link(neighbour, otherParent, "MOTHER", true);

        // The same mother also has a child at a school of ANOTHER tenant (one login for all her schools)
        UUID otherTenant = UUID.randomUUID();
        kings = UUID.randomUUID();
        when(schoolRepository.findById(kings)).thenReturn(Optional.of(school(kings, "Kings College")));
        foreign = student("Ada", kings, gold, session, term, LocalDate.of(2015, 6, 1));
        foreign.setTenantId(otherTenant);
        foreign = students.save(foreign);
        links.save(StudentGuardian.builder().tenantId(otherTenant).schoolId(kings).studentId(foreign.getId())
                .guardianUserId(mother.getId()).relationship("MOTHER").isPrimary(true).linkedAt(LocalDateTime.now()).build());

        // Bad data: a link whose tenant is not the child's. Must never show.
        mismatched = students.save(student("Mismatch", college, gold, session, term, LocalDate.of(2013, 2, 2)));
        links.save(StudentGuardian.builder().tenantId(otherTenant).schoolId(college).studentId(mismatched.getId())
                .guardianUserId(mother.getId()).relationship("MOTHER").isPrimary(true).linkedAt(LocalDateTime.now()).build());

        signIn(mother);
    }

    @Test
    void listsOnlyMyActiveLinkedChildren_acrossSchoolsAndTenants_oldestFirst() {
        List<ChildSummary> kids = family.children();

        assertThat(kids).extracting(ChildSummary::firstName).containsExactly("Tolulope", "Ada", "Ifeoluwa");
        ChildSummary t = kids.get(0);
        assertThat(t.schoolName()).isEqualTo("Bright Future College");
        assertThat(t.section()).isEqualTo("Junior Secondary");
        assertThat(t.classArm()).isEqualTo("JSS 1 Sunshine");
        assertThat(t.gender()).isEqualTo("Female");
        assertThat(t.relationship()).isEqualTo("Mother");
        assertThat(t.primaryContact()).isTrue();
        assertThat(kids.get(2).schoolName()).isEqualTo("Bright Future Primary");
    }

    @Test
    void profileShowsLabelsTeacherFamilyAndTerm() {
        ChildProfile p = family.profile(tolu.getId());

        assertThat(p.about().fullName()).isEqualTo("Tolulope Adeyemi");
        assertThat(p.about().homeAddress()).isEqualTo("14 Palm Grove Close, Lekki");
        assertThat(p.health().allergies()).containsExactly("Groundnuts");
        assertThat(p.health().bloodGroup()).isEqualTo("O+");
        assertThat(p.school().classTeacher().name()).isEqualTo("Ngozi Okeke");
        assertThat(p.school().classTeacher().phone()).isEqualTo("+2348095550101");
        assertThat(p.school().enrolledOn()).isNotNull();
        assertThat(p.family().guardians()).hasSize(2);
        assertThat(p.family().guardians()).filteredOn(g -> g.you()).singleElement()
                .satisfies(g -> {
                    assertThat(g.name()).isEqualTo("Folake Adeyemi");
                    assertThat(g.primary()).isTrue();
                });
        assertThat(p.family().guardians()).filteredOn(g -> !g.you()).singleElement()
                .satisfies(g -> assertThat(g.relationship()).isEqualTo("Father"));
        assertThat(p.term().term()).isEqualTo("First Term");
        assertThat(p.term().session()).isEqualTo("2026/2027");
        assertThat(p.term().attendance().rate()).isNull(); // no register marked yet
    }

    @Test
    void attendanceShowsTheTermDayByDay_andOnlyForMyChildren() {
        var cal = schoolDays.calendar(tenantId, college);
        List<LocalDate> days = cal.schoolDays(today.minusDays(40), today.minusDays(1));
        LocalDate absent = days.get(days.size() - 1), present = days.get(days.size() - 2);
        for (var e : Map.of(absent, com.school.attendance.attendance.entity.AttendanceStatus.ABSENT,
                present, com.school.attendance.attendance.entity.AttendanceStatus.PRESENT).entrySet()) {
            var reg = registers.save(com.school.attendance.attendance.entity.StudentRegister.builder().tenantId(tenantId).schoolId(college)
                    .classArmId(tolu.getClassArmId()).date(e.getKey()).takenAt(LocalDateTime.now()).build());
            marks.save(com.school.attendance.attendance.entity.StudentMark.builder().registerId(reg.getId()).tenantId(tenantId).schoolId(college)
                    .classArmId(tolu.getClassArmId()).studentId(tolu.getId()).date(e.getKey()).status(e.getValue())
                    .reason(e.getValue() == com.school.attendance.attendance.entity.AttendanceStatus.ABSENT ? "Malaria" : null).build());
        }

        ChildAttendance a = family.attendance(tolu.getId());

        assertThat(a.term()).isEqualTo("First Term");
        assertThat(a.counts().present()).isEqualTo(1);
        assertThat(a.counts().absent()).isEqualTo(1);
        assertThat(a.counts().rate()).isEqualTo(50);
        assertThat(a.marks()).extracting(DayMark::date).containsExactly(present, absent);
        assertThat(a.marks().get(1).reason()).isEqualTo("Malaria");
        // Every other school day so far had no register: not recorded, never assumed absent
        assertThat(a.notRecorded()).hasSize(days.size() - 2).doesNotContain(present, absent);
        assertThat(a.family()).extracting(SiblingRate::firstName).contains("Tolulope", "Ifeoluwa");

        assertThatThrownBy(() -> family.attendance(neighbour.getId())).isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void timetableShowsTheClassWeekOnlyOncePublished_andTheSchoolsDates() {
        var term = terms.findAll().stream().filter(t -> tenantId.equals(t.getTenantId())).findFirst().orElseThrow();
        holidays.save(com.school.attendance.academiccalendar.entity.CalendarHoliday.builder().sessionId(term.getSessionId()).tenantId(tenantId)
                .name("Inter-house sports").startDate(today.plusDays(3)).endDate(today.plusDays(3))
                .type(com.school.attendance.academiccalendar.entity.HolidayType.SCHOOL_EVENT).statutory(false).build());
        var p1 = ttPeriods.save(com.school.attendance.timetable.entity.TimetablePeriod.builder().tenantId(tenantId).schoolId(college)
                .schoolSection(SchoolSection.JUNIOR_SECONDARY).sequence(1).label("Period 1").startTime(java.time.LocalTime.of(8, 0))
                .endTime(java.time.LocalTime.of(8, 40)).kind("LESSON").build());
        ttLessons.save(com.school.attendance.timetable.entity.TimetableLesson.builder().tenantId(tenantId).schoolId(college).termId(term.getId())
                .classArmId(tolu.getClassArmId()).dayOfWeek(1).periodId(p1.getId()).subjectId(UUID.randomUUID()).locked(false).build());

        ChildTimetable t = family.timetable(tolu.getId());
        assertThat(t.term()).isEqualTo("First Term");
        assertThat(t.published()).isFalse();
        assertThat(t.lessons()).isEmpty();
        assertThat(t.periods()).hasSize(1);
        assertThat(t.days()).containsExactly(1, 2, 3, 4, 5);
        assertThat(t.events()).extracting(CalendarEvent::title).contains("First Term begins", "First Term ends", "Inter-house sports");
        assertThat(t.events()).filteredOn(e -> e.title().equals("Inter-house sports")).singleElement()
                .satisfies(e -> assertThat(e.kind()).isEqualTo("EVENT"));

        ttRuns.save(com.school.attendance.timetable.entity.TimetableRun.builder().tenantId(tenantId).schoolId(college).termId(term.getId())
                .publishedAt(LocalDateTime.now()).build());
        t = family.timetable(tolu.getId());
        assertThat(t.published()).isTrue();
        assertThat(t.lessons()).singleElement().satisfies(l -> assertThat(l.day()).isEqualTo(1));
        assertThat(t.ownDays()).isEmpty();

        // A short Friday comes apart from the usual day
        ttPeriods.save(com.school.attendance.timetable.entity.TimetablePeriod.builder().tenantId(tenantId).schoolId(college)
                .schoolSection(SchoolSection.JUNIOR_SECONDARY).dayOfWeek(5).sequence(1).label("Period 1").startTime(java.time.LocalTime.of(8, 0))
                .endTime(java.time.LocalTime.of(8, 30)).kind("LESSON").build());
        t = family.timetable(tolu.getId());
        assertThat(t.periods()).singleElement().satisfies(p -> assertThat(p.id()).isEqualTo(p1.getId()));
        assertThat(t.ownDays()).singleElement().satisfies(d -> {
            assertThat(d.day()).isEqualTo(5);
            assertThat(d.periods()).hasSize(1);
        });

        assertThatThrownBy(() -> family.timetable(neighbour.getId())).isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void otherPeoplesChildren_archived_andUnlinked_areNotFound() {
        for (Student s : List.of(neighbour, archived, unlinked)) {
            assertThatThrownBy(() -> family.profile(s.getId())).isInstanceOf(ResourceNotFoundException.class);
        }
        for (Student s : List.of(neighbour, archived, unlinked, mismatched)) {
            assertThatThrownBy(() -> family.myChild(s.getId())).isInstanceOf(ResourceNotFoundException.class);
        }
        assertThat(family.myChild(foreign.getId()).getSchoolId()).isEqualTo(kings);
        assertThatThrownBy(() -> family.profile(UUID.randomUUID())).isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void oneLogin_childrenInEverySchoolAndTenantShow_eachFromItsOwnSchool() {
        assertThat(family.children()).extracting(ChildSummary::schoolId).containsExactly(college, kings, primary);
        assertThat(family.profile(ife.getId()).school().schoolName()).isEqualTo("Bright Future Primary");
        assertThat(family.profile(foreign.getId()).school().schoolName()).isEqualTo("Kings College");
    }

    @Test
    void aLinkWhoseTenantIsNotTheChildsIsIgnored() {
        assertThat(family.children()).extracting(ChildSummary::id).doesNotContain(mismatched.getId());
        assertThatThrownBy(() -> family.profile(mismatched.getId())).isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void secondGuardianSeesOnlyTheSharedChild() {
        signIn(father);
        assertThat(family.children()).extracting(ChildSummary::firstName).containsExactly("Tolulope");
        assertThat(family.children().get(0).primaryContact()).isFalse();
    }

    @Test
    void aLoginWithNoUserRecord_isRefused() {
        when(tenantContext.getCurrentUserId()).thenReturn(Optional.of(UUID.randomUUID().toString()));
        assertThatThrownBy(() -> family.children()).isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void myAccountShowsMyOwnDetails() {
        assertThat(family.me().fullName()).isEqualTo("Folake Adeyemi");
        assertThat(family.me().email()).isEqualTo(mother.getEmail());
        assertThat(family.me().linkedSince()).isNotNull();
    }

    @Test
    void savingMyAccountChangesOnlyMyOwnLogin() {
        family.updateMe(new com.school.attendance.family.dto.FamilyDtos.UpdateMyAccount("Folake", "Bello", "new@example.com", "+2348031234567"));
        org.mockito.Mockito.verify(guardianAccounts).updateContact(
                org.mockito.ArgumentMatchers.argThat(u -> u.getId().equals(mother.getId())),
                org.mockito.ArgumentMatchers.any(), org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.eq("Folake"), org.mockito.ArgumentMatchers.eq("Bello"),
                org.mockito.ArgumentMatchers.eq("new@example.com"), org.mockito.ArgumentMatchers.eq("+2348031234567"));
    }

    // ---- announcements and email choices ----------------------------------------------------

    @Test
    void anAnnouncementReachesEachParentOnceAndIsReadByThem() {
        asLeader(college);
        // Folake (1 child here that counts), Kunle and Chidi's mother; not the archived, unlinked or mismatched learners
        var reach = announcements.reach(Audience.SCHOOL, null);
        assertThat(reach.parents()).isEqualTo(3);
        assertThat(reach.learners()).isEqualTo(2);
        var sent = announcements.publish(notice(Kind.GENERAL, Audience.SCHOOL, null));
        assertThat(sent.reach()).isEqualTo(3);
        assertThat(sent.read()).isZero();
        assertThat(emailed()).containsExactlyInAnyOrder("folake", "kunle", "ada");

        signIn(mother);
        var mine = familyAnnouncements.list();
        assertThat(mine).singleElement().satisfies(a -> {
            assertThat(a.read()).isFalse();
            assertThat(a.children()).isEmpty();
            assertThat(a.schoolName()).isEqualTo("Bright Future College");
        });
        familyAnnouncements.markRead(List.of(mine.get(0).id(), UUID.randomUUID()));
        familyAnnouncements.markRead(List.of(mine.get(0).id()));
        assertThat(familyAnnouncements.list().get(0).read()).isTrue();

        asLeader(college);
        assertThat(announcements.list().get(0).read()).isEqualTo(1);
    }

    @Test
    void aClassNoticeStaysWithThatClassAndSchool() {
        asLeader(primary);
        var sent = announcements.publish(notice(Kind.EVENT, Audience.CLASSES, List.of(ife.getClassArmId().toString())));
        assertThat(sent.audienceLabels()).containsExactly("Primary 4 Rainbow");
        assertThatThrownBy(() -> announcements.publish(notice(Kind.EVENT, Audience.CLASSES, List.of(tolu.getClassArmId().toString()))))
                .hasMessageContaining("not in your school");
        assertThatThrownBy(() -> announcements.publish(notice(Kind.EVENT, Audience.CLASSES, List.of()))).hasMessageContaining("at least one class");

        signIn(mother);
        assertThat(familyAnnouncements.list()).singleElement().satisfies(a -> assertThat(a.children()).containsExactly("Ifeoluwa"));
        signIn(father); // his only child is at the college
        assertThat(familyAnnouncements.list()).isEmpty();
        familyAnnouncements.markRead(List.of(sent.id()));
        asLeader(primary);
        assertThat(announcements.list().get(0).read()).isZero();

        asLeader(college); // another school's notice can't be touched
        assertThat(announcements.list()).isEmpty();
        assertThatThrownBy(() -> announcements.withdraw(sent.id())).isInstanceOf(ResourceNotFoundException.class);
        asLeader(primary);
        announcements.withdraw(sent.id());
        signIn(mother);
        assertThat(familyAnnouncements.list()).isEmpty();
    }

    @Test
    void emailChoicesAreKept_andOnlyImportantNoticesIgnoreThem() {
        assertThat(family.emailChoices()).isEqualTo(new EmailChoices(true, true, true, true));
        assertThat(marks.guardianContacts(tolu.getId())).hasSize(2);
        assertThat(deliveries.guardianEmails(tolu.getId()).get(0)[3]).isNull();

        family.saveEmailChoices(new EmailChoices(false, false, false, false));
        assertThat(family.emailChoices()).isEqualTo(new EmailChoices(false, false, false, false));
        assertThat(marks.guardianContacts(tolu.getId())).singleElement().satisfies(c -> assertThat(c[0]).isEqualTo(father.getEmail()));
        assertThat(deliveries.guardianEmails(tolu.getId()).get(0)[3]).isEqualTo(false);
        signIn(father);
        assertThat(family.emailChoices().absence()).isTrue();

        asLeader(college);
        assertThat(announcements.reach(Audience.SCHOOL, null)).satisfies(r -> {
            assertThat(r.byEmail()).isEqualTo(2);
            assertThat(r.emailsOff()).isEqualTo(1);
        });
        announcements.publish(notice(Kind.GENERAL, Audience.SCHOOL, null));
        assertThat(emailed()).containsExactlyInAnyOrder("kunle", "ada");
        org.mockito.Mockito.clearInvocations(announcementMail);
        announcements.publish(notice(Kind.URGENT, Audience.SCHOOL, null));
        assertThat(emailed()).contains("folake");
    }

    // ---- requests to the school --------------------------------------------------------------

    @Test
    void aRequestGoesToTheChildsOwnSchool_andTheAnswerComesBack() {
        var sent = familyRequests.send(ask(ife, Type.LETTER, "Embassy letter for a visa\nWe travel in March.", null, null, null));
        assertThat(sent.title()).isEqualTo("Embassy letter for a visa");
        assertThat(sent.status()).isEqualTo(Status.SUBMITTED);
        org.mockito.Mockito.verify(requestMail).toSchool(any(), any(), any(), org.mockito.ArgumentMatchers.eq("New request"));

        asLeader(college);
        assertThat(schoolRequests.list()).isEmpty();
        assertThatThrownBy(() -> schoolRequests.get(sent.id())).isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> schoolRequests.answer(sent.id(), new Answer(Status.DECLINED, "No", false))).isInstanceOf(ResourceNotFoundException.class);

        asLeader(primary);
        assertThat(schoolRequests.list()).singleElement().satisfies(r -> {
            assertThat(r.ourTurn()).isTrue();
            assertThat(r.classArm()).isEqualTo("Primary 4 Rainbow");
            assertThat(r.parent()).isEqualTo("Folake Adeyemi");
        });
        schoolRequests.answer(sent.id(), new Answer(null, "Check the fees first", true));
        assertThat(schoolRequests.list().get(0).ourTurn()).isTrue();
        // A message on a new request means it is being handled
        assertThat(schoolRequests.answer(sent.id(), new Answer(null, "Which embassy?", false)).request().status()).isEqualTo(Status.IN_REVIEW);
        assertThat(schoolRequests.list().get(0).ourTurn()).isFalse();

        signIn(mother);
        assertThat(familyRequests.list()).singleElement().satisfies(r -> {
            assertThat(r.unread()).isTrue();
            assertThat(r.entries()).extracting(e -> e.body()).contains("Which embassy?").doesNotContain("Check the fees first");
        });
        familyRequests.seen(sent.id());
        assertThat(familyRequests.list().get(0).unread()).isFalse();
        familyRequests.write(sent.id(), "The UK");

        asLeader(primary);
        assertThat(schoolRequests.list().get(0).ourTurn()).isTrue();
        assertThatThrownBy(() -> schoolRequests.answer(sent.id(), new Answer(Status.DECLINED, " ", false))).hasMessageContaining("why");
        assertThat(schoolRequests.answer(sent.id(), new Answer(Status.COMPLETED, "Ready at the office", false)).next()).isEmpty();
        assertThatThrownBy(() -> schoolRequests.answer(sent.id(), new Answer(Status.APPROVED, null, false))).hasMessageContaining("can't be marked");
        signIn(mother);
        assertThatThrownBy(() -> familyRequests.write(sent.id(), "One more")).hasMessageContaining("finished");
        assertThatThrownBy(() -> familyRequests.cancel(sent.id())).hasMessageContaining("finished");
    }

    @Test
    void aRequestStaysWithTheParentWhoSentIt() {
        var sent = familyRequests.send(ask(tolu, Type.OTHER, "A private matter", null, null, null));
        for (Student s : List.of(neighbour, unlinked, archived, mismatched)) {
            assertThatThrownBy(() -> familyRequests.send(ask(s, Type.OTHER, "x", null, null, null))).isInstanceOf(ResourceNotFoundException.class);
        }
        signIn(father);
        assertThat(familyRequests.list()).isEmpty();
        assertThatThrownBy(() -> familyRequests.cancel(sent.id())).isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> familyRequests.seen(sent.id())).isInstanceOf(ResourceNotFoundException.class);

        // Once she is no longer linked, she loses it and the school no longer sees or emails her contacts
        links.findActiveByStudentId(tolu.getId()).stream().filter(l -> l.getGuardianUserId().equals(mother.getId()))
                .forEach(l -> { l.setUnlinkedAt(LocalDateTime.now()); links.save(l); });
        signIn(mother);
        assertThat(familyRequests.list()).isEmpty();
        assertThatThrownBy(() -> familyRequests.write(sent.id(), "Hello")).isInstanceOf(ResourceNotFoundException.class);
        asLeader(college);
        var d = schoolRequests.answer(sent.id(), new Answer(Status.COMPLETED, "Settled", false));
        assertThat(d.stillLinked()).isFalse();
        assertThat(d.parentEmail()).isNull();
        parentEmails(0);
    }

    @Test
    void anAbsenceNeedsRealDates_andCanBeCancelledUntilItIsOver() {
        assertThatThrownBy(() -> familyRequests.send(ask(tolu, Type.ABSENCE, "Travel", null, null, null))).hasMessageContaining("Choose the date");
        assertThatThrownBy(() -> familyRequests.send(ask(tolu, Type.ABSENCE, "Travel", today.minusDays(1), today, null))).hasMessageContaining("today or a later day");
        assertThatThrownBy(() -> familyRequests.send(ask(tolu, Type.ABSENCE, "Travel", today.plusDays(3), today.plusDays(2), null))).hasMessageContaining("before the first day");
        assertThatThrownBy(() -> familyRequests.send(ask(tolu, Type.ABSENCE, "Travel", today, today.plusDays(60), null))).hasMessageContaining("60 days");
        assertThatThrownBy(() -> familyRequests.send(ask(tolu, Type.EARLY_PICKUP, "Dentist", today, null, null))).hasMessageContaining("time");
        assertThat(familyRequests.send(ask(tolu, Type.EARLY_PICKUP, "Dentist", today, null, java.time.LocalTime.of(12, 30))).title()).endsWith("at 12:30");

        var trip = familyRequests.send(ask(tolu, Type.ABSENCE, "Travel", today.plusDays(2), today.plusDays(4), null));
        asLeader(college);
        assertThat(schoolRequests.get(trip.id()).next()).doesNotContain(Status.COMPLETED);
        schoolRequests.answer(trip.id(), new Answer(Status.APPROVED, null, false));
        parentEmails(1);
        signIn(mother);
        assertThat(familyRequests.cancel(trip.id()).status()).isEqualTo(Status.CANCELLED);

        // An approved day that has passed is over
        var old = familyRequests.send(ask(tolu, Type.ABSENCE, "Clinic", today, today, null));
        requestRows.findById(old.id()).ifPresent(r -> {
            r.setStatus("APPROVED");
            r.setFromDate(today.minusDays(1));
            r.setToDate(today.minusDays(1));
            requestRows.saveAndFlush(r);
        });
        assertThatThrownBy(() -> familyRequests.cancel(old.id())).hasMessageContaining("finished");
    }

    @Test
    void aParentWhoTurnedRequestEmailsOffGetsNone_andTenADayIsTheLimit() {
        family.saveEmailChoices(new EmailChoices(true, true, true, false));
        Long id = null;
        for (int i = 0; i < 10; i++) id = familyRequests.send(ask(tolu, Type.MEAL, "Join the lunch plan", null, null, null)).id();
        assertThatThrownBy(() -> familyRequests.send(ask(tolu, Type.MEAL, "Again", null, null, null))).hasMessageContaining("10 requests");
        asLeader(college);
        schoolRequests.answer(id, new Answer(Status.APPROVED, "Done from Monday", false));
        parentEmails(0);
    }

    private NewRequest ask(Student child, Type type, String details, LocalDate from, LocalDate to, java.time.LocalTime time) {
        return new NewRequest(child.getId(), type, details, from, to, time, null);
    }

    private void parentEmails(int n) {
        org.mockito.Mockito.verify(requestMail, org.mockito.Mockito.times(n)).toParent(any(), any(), any(), any(), any(), any(), any());
    }

    private static NewAnnouncement notice(Kind kind, Audience audience, List<String> targets) {
        return new NewAnnouncement(kind, "Resumption", "We resume on Monday.", audience, targets, false, true);
    }

    private void asLeader(UUID school) {
        when(tenantContext.getCurrentUserId()).thenReturn(Optional.of(UUID.randomUUID().toString()));
        when(tenantContext.getCurrentTenantId()).thenReturn(Optional.of(tenantId));
        when(tenantContext.getCurrentSchoolId()).thenReturn(Optional.of(school));
        when(tenantContext.getAuthentication()).thenReturn(Optional.empty());
        when(tenantContext.getCurrentUsername()).thenReturn(Optional.of("Head"));
    }

    /** First names the last announcement was emailed to, lower case. */
    @SuppressWarnings("unchecked")
    private List<String> emailed() {
        org.mockito.ArgumentCaptor<List<Recipient>> to = org.mockito.ArgumentCaptor.forClass(List.class);
        org.mockito.Mockito.verify(announcementMail).send(any(), any(), any(), any(), any(), to.capture());
        return to.getValue().stream().map(r -> r.firstName().toLowerCase()).toList();
    }

    // ---- meetings ------------------------------------------------------------------------------

    @Test
    void aParentMeetsTheirChildsTeachers_onlyWhenTheyAreFree() {
        Staff ngozi = ngozi();
        AcademicTerm term = terms.findAll().get(0);
        // Somebody at the same school who doesn't teach her
        Staff other = staff.save(Staff.builder().schoolId(college).tenantId(tenantId).email("musa@school.ng").firstName("Musa").lastName("Garba")
                .schoolSection(SchoolSection.JUNIOR_SECONDARY).primaryRole(StaffRole.SUBJECT_TEACHER).trcnVerified(false).accountProvisioned(true).build());
        assertThat(familyMeetings.people(tolu.getId())).extracting(p -> p.name() + ": " + p.role())
                .containsExactly("Ngozi Okeke: Class teacher", "The school’s leaders: School office");
        assertThatThrownBy(() -> familyMeetings.times(tolu.getId(), other.getId())).hasMessageContaining("can’t book this person");
        teaching.save(com.school.attendance.teaching.entity.TeachingAssignment.builder().tenantId(tenantId).schoolId(college).sessionId(term.getSessionId())
                .termId(term.getId()).classArmId(tolu.getClassArmId()).subjectId(UUID.randomUUID()).staffId(other.getId()).build());
        assertThat(familyMeetings.people(tolu.getId())).extracting(p -> p.name()).contains("Musa Garba");

        // Half-hours in the staff day, school days only, from tomorrow
        var days = familyMeetings.times(tolu.getId(), ngozi.getId());
        assertThat(days).hasSize(8).allMatch(d -> d.date().isAfter(today) && schoolDays.calendar(tenantId, college).day(d.date()).schoolDay());
        assertThat(days.get(0).times()).startsWith(at(7, 30)).endsWith(at(15, 30)).hasSize(17);

        // A lesson 09:15 to 09:55 that weekday takes both half-hours it touches
        var day = days.get(0);
        var period = ttPeriods.save(com.school.attendance.timetable.entity.TimetablePeriod.builder().tenantId(tenantId).schoolId(college)
                .schoolSection(SchoolSection.JUNIOR_SECONDARY).sequence(1).label("Period 1").startTime(at(9, 15)).endTime(at(9, 55)).kind("LESSON").build());
        ttLessons.save(com.school.attendance.timetable.entity.TimetableLesson.builder().tenantId(tenantId).schoolId(college).termId(term.getId())
                .classArmId(tolu.getClassArmId()).dayOfWeek(day.date().getDayOfWeek().getValue()).periodId(period.getId()).subjectId(UUID.randomUUID())
                .staffId(ngozi.getId()).locked(false).build());
        assertThat(familyMeetings.times(tolu.getId(), ngozi.getId()).get(0).times()).doesNotContain(at(9, 0), at(9, 30)).contains(at(8, 30), at(10, 0));
        assertThat(familyMeetings.times(tolu.getId(), other.getId()).get(0).times()).contains(at(9, 0));
        assertThatThrownBy(() -> familyMeetings.ask(meet(tolu, ngozi, day.date(), at(9, 0)))).hasMessageContaining("no longer free");
        assertThatThrownBy(() -> familyMeetings.ask(meet(tolu, ngozi, today, at(10, 0)))).hasMessageContaining("no longer free");
        assertThatThrownBy(() -> familyMeetings.ask(meet(tolu, ngozi, day.date(), at(10, 10)))).hasMessageContaining("no longer free");

        // Once asked for, neither another parent nor the same one elsewhere can take it; the other teacher is still free for others
        familyMeetings.ask(meet(tolu, ngozi, day.date(), at(10, 0)));
        assertThatThrownBy(() -> familyMeetings.ask(meet(tolu, other, day.date(), at(10, 0)))).hasMessageContaining("no longer free");
        signIn(father);
        assertThat(familyMeetings.list()).isEmpty();
        assertThatThrownBy(() -> familyMeetings.ask(meet(tolu, ngozi, day.date(), at(10, 0)))).hasMessageContaining("no longer free");
        familyMeetings.ask(meet(tolu, other, day.date(), at(10, 0)));
        assertThatThrownBy(() -> familyMeetings.people(ife.getId())).isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void theTeacherAndTheParentAgreeATime() {
        Staff ngozi = ngozi();
        var days = familyMeetings.times(tolu.getId(), ngozi.getId());
        LocalDate day = days.get(0).date(), later = days.get(1).date();
        Long id = familyMeetings.ask(meet(tolu, ngozi, day, at(14, 0))).id();
        org.mockito.Mockito.verify(meetingMail).toSchool(any(), org.mockito.ArgumentMatchers.eq("ngozi@school.ng"), org.mockito.ArgumentMatchers.eq("Meeting request"), any());

        // Another teacher, and a leader of another school, never see it
        asStaff(UUID.randomUUID());
        assertThat(schoolMeetings.list()).isEmpty();
        assertThatThrownBy(() -> schoolMeetings.answer(id, does(Action.CONFIRM, null, null))).isInstanceOf(ResourceNotFoundException.class);
        asHead(primary);
        assertThatThrownBy(() -> schoolMeetings.times(id)).isInstanceOf(ResourceNotFoundException.class);

        asStaff(ngozi.getUserId());
        assertThat(schoolMeetings.list()).singleElement().satisfies(m -> {
            assertThat(m.mine()).isTrue();
            assertThat(m.parent()).isEqualTo("Folake Adeyemi");
            assertThat(m.actions()).containsExactly(Action.CONFIRM, Action.SUGGEST, Action.DECLINE);
        });
        assertThatThrownBy(() -> schoolMeetings.answer(id, does(Action.DECLINE, null, null))).hasMessageContaining("why");
        assertThatThrownBy(() -> schoolMeetings.answer(id, does(Action.NOTES, null, "Went well"))).hasMessageContaining("has changed");
        schoolMeetings.answer(id, new com.school.attendance.meeting.dto.MeetingDtos.Answer(Action.SUGGEST, later, at(15, 0), "Room 4", "I have a staff meeting"));

        signIn(mother);
        assertThat(familyMeetings.list()).singleElement().satisfies(m -> {
            assertThat(m.status()).isEqualTo(com.school.attendance.meeting.service.MeetingRules.Status.PROPOSED);
            assertThat(m.date()).isEqualTo(later);
            assertThat(m.schoolMessage()).isEqualTo("I have a staff meeting");
        });
        assertThat(familyMeetings.accept(id).status()).isEqualTo(com.school.attendance.meeting.service.MeetingRules.Status.CONFIRMED);
        assertThatThrownBy(() -> familyMeetings.accept(id)).hasMessageContaining("no suggested time");
        // Changing it frees the old time and the teacher has to agree again
        assertThat(familyMeetings.change(id, new com.school.attendance.meeting.dto.MeetingDtos.NewTime(day, at(14, 0))).status()).isEqualTo(com.school.attendance.meeting.service.MeetingRules.Status.REQUESTED);
        assertThat(familyMeetings.times(tolu.getId(), ngozi.getId()).get(1).times()).contains(at(15, 0));

        // The Principal can answer for her, and she is told
        asHead(college);
        assertThat(schoolMeetings.answer(id, does(Action.CONFIRM, "Room 4", null)).mine()).isFalse();
        org.mockito.Mockito.verify(meetingMail).toSchool(any(), org.mockito.ArgumentMatchers.eq("ngozi@school.ng"), org.mockito.ArgumentMatchers.eq("Your meeting with a parent"), any());

        // Held: notes, and nothing else
        meetingRows.findById(id).ifPresent(m -> { m.setDate(today.minusDays(1)); meetingRows.saveAndFlush(m); });
        asStaff(ngozi.getUserId());
        assertThat(schoolMeetings.list().get(0).status()).isEqualTo(com.school.attendance.meeting.service.MeetingRules.Status.DONE);
        assertThatThrownBy(() -> schoolMeetings.answer(id, does(Action.CANCEL, null, "Ill"))).hasMessageContaining("has changed");
        schoolMeetings.answer(id, does(Action.NOTES, null, "She will read every evening."));
        signIn(mother);
        assertThat(familyMeetings.list().get(0).notes()).isEqualTo("She will read every evening.");
        assertThatThrownBy(() -> familyMeetings.cancel(id)).hasMessageContaining("over or was cancelled");
        signIn(father);
        assertThatThrownBy(() -> familyMeetings.cancel(id)).isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void meetingsWithTheLeaders_videoLinks_limitsAndEmailChoices() {
        var days = familyMeetings.times(tolu.getId(), null);
        var video = familyMeetings.ask(new com.school.attendance.meeting.dto.MeetingDtos.NewMeeting(tolu.getId(), null, days.get(0).date(), at(9, 0),
                com.school.attendance.meeting.service.MeetingRules.Mode.VIDEO, "Fees"));
        assertThat(video.with()).isEqualTo("The school’s leaders");
        org.mockito.Mockito.verify(meetingMail).toSchool(any(), org.mockito.ArgumentMatchers.isNull(), any(), any());
        for (int i = 1; i < 5; i++) familyMeetings.ask(meet(tolu, null, days.get(i).date(), at(9, 0)));
        assertThatThrownBy(() -> familyMeetings.ask(meet(tolu, null, days.get(6).date(), at(9, 0)))).hasMessageContaining("5 meetings");
        family.saveEmailChoices(new EmailChoices(true, true, true, false));

        // A teacher doesn't see the leaders' meetings
        asStaff(ngozi().getUserId());
        assertThat(schoolMeetings.list()).isEmpty();
        asHead(college);
        assertThat(schoolMeetings.list()).hasSize(5).allMatch(m -> m.mine());
        for (String bad : new String[]{null, "meet.google.com/abc", "http://x.ng", "javascript:alert(1)"}) {
            assertThatThrownBy(() -> schoolMeetings.answer(video.id(), does(Action.CONFIRM, bad, null))).hasMessageContaining("https://");
        }
        schoolMeetings.answer(video.id(), does(Action.CONFIRM, "https://meet.google.com/abc", null));
        schoolMeetings.answer(video.id(), does(Action.CANCEL, null, "The Principal is travelling"));
        org.mockito.Mockito.verify(meetingMail, org.mockito.Mockito.never()).toParent(any(), any(), any(), any(), any(), any(), any());

        signIn(mother);
        assertThat(familyMeetings.list().get(0)).satisfies(m -> {
            assertThat(m.status()).isEqualTo(com.school.attendance.meeting.service.MeetingRules.Status.CANCELLED);
            assertThat(m.endedBySchool()).isTrue();
        });
        // An unanswered one whose time has come is over
        Long late = familyMeetings.list().get(1).id();
        meetingRows.findById(late).ifPresent(m -> { m.setDate(today.minusDays(1)); meetingRows.saveAndFlush(m); });
        assertThat(familyMeetings.list()).filteredOn(m -> m.id().equals(late)).singleElement().satisfies(m -> assertThat(m.status()).isEqualTo(com.school.attendance.meeting.service.MeetingRules.Status.MISSED));
    }

    private Staff ngozi() {
        return staff.findByEmailAndDeletedAtIsNull("ngozi@school.ng").orElseThrow();
    }

    private static java.time.LocalTime at(int h, int m) {
        return java.time.LocalTime.of(h, m);
    }

    private static com.school.attendance.meeting.dto.MeetingDtos.NewMeeting meet(Student child, Staff with, LocalDate day, java.time.LocalTime time) {
        return new com.school.attendance.meeting.dto.MeetingDtos.NewMeeting(child.getId(), with == null ? null : with.getId(), day, time,
                com.school.attendance.meeting.service.MeetingRules.Mode.IN_PERSON, "Her reading");
    }

    private static com.school.attendance.meeting.dto.MeetingDtos.Answer does(Action action, String place, String message) {
        return new com.school.attendance.meeting.dto.MeetingDtos.Answer(action, null, null, place, message);
    }

    private void asStaff(UUID login) {
        asLeader(college);
        when(tenantContext.getCurrentUserId()).thenReturn(Optional.of(login.toString()));
        when(tenantContext.hasRole(any())).thenReturn(false);
    }

    private void asHead(UUID school) {
        asLeader(school);
        when(tenantContext.hasRole("PRINCIPAL")).thenReturn(true);
    }

    // ---- helpers ----------------------------------------------------------------------------

    private void signIn(User u) {
        when(tenantContext.getCurrentUserId()).thenReturn(Optional.of(u.getKeycloakId()));
        when(tenantContext.getCurrentTenantId()).thenReturn(Optional.of(tenantId));
    }

    private School school(UUID id, String name) {
        School s = School.builder().name(name).tenantId(tenantId).build();
        s.setId(id);
        return s;
    }

    @Test
    void theGuardianEmailCheckRevealsOnlyWhatTheSchoolAlreadyKnows() {
        var rules = org.mockito.Mockito.mock(com.school.attendance.user.service.UserContactRules.class);
        when(rules.guardianProblem(any(), any(), any())).thenReturn(Optional.empty());
        var lookup = new com.school.attendance.student.service.GuardianLookupService(users, rules, links, students, arms,
                org.mockito.Mockito.mock(com.school.attendance.audit.service.AuditLogService.class));

        // The college already has Tolulope with this mother: her details and the child come back
        var here = lookup.decide(tenantId, college, mother.getEmail());
        assertThat(here.status().name()).isEqualTo("HERE");
        assertThat(here.firstName()).isEqualTo("Folake");
        assertThat(here.phone()).isEqualTo(mother.getPhone());
        assertThat(here.relationship()).isEqualTo("MOTHER");
        // Only the college's own active children: not Ife (another school), Kings College's Ada, the archived or unlinked
        assertThat(here.children()).extracting(c -> c.name()).contains("Tolulope Adeyemi")
                .doesNotContain("Ifeoluwa Adeyemi", "Ada Adeyemi", "Gone Adeyemi");

        // A school where the family has no child learns only that an account exists: no names, phone or children
        var elsewhere = lookup.decide(tenantId, UUID.randomUUID(), mother.getEmail());
        assertThat(elsewhere.status().name()).isEqualTo("ELSEWHERE");
        assertThat(elsewhere.firstName()).isNull();
        assertThat(elsewhere.phone()).isNull();
        assertThat(elsewhere.children()).isEmpty();
        assertThat(elsewhere.message()).doesNotContain("Folake", "Tolulope", "Bright Future");

        assertThat(lookup.decide(tenantId, college, "nobody@example.com").status().name()).isEqualTo("NEW");
        when(rules.guardianProblem(any(), any(), any())).thenReturn(Optional.of("The email is already registered to another organisation."));
        assertThat(lookup.decide(tenantId, college, mother.getEmail()).status().name()).isEqualTo("UNUSABLE");
    }

    @Test
    void directEnrolmentReportListsLearnersWhoSkippedAdmissions_perSchoolOrGroup() {
        tolu.setJoiningRoute(com.school.attendance.student.entity.JoiningRoute.ADMISSIONS);
        students.save(tolu);
        neighbour.setJoiningRoute(com.school.attendance.student.entity.JoiningRoute.TRANSFER);
        neighbour.setJoiningNote("From Kings College, Abuja");
        students.save(neighbour);
        when(schoolRepository.findAllByTenantId(tenantId)).thenReturn(List.of(school(college, "Bright Future College"), school(primary, "Bright Future Primary")));
        var report = new com.school.attendance.student.service.DirectEnrolmentService(students, schoolRepository, arms, users);

        var college = report.report(tenantId, this.college, today.minusDays(1), today);
        // Tolulope came through admissions: not listed. Chidi is a transfer with the note.
        assertThat(college.rows()).extracting(r -> r.name()).doesNotContain("Tolulope Adeyemi").contains("Chidi Adeyemi");
        assertThat(college.rows()).filteredOn(r -> r.name().equals("Chidi Adeyemi")).singleElement()
                .satisfies(r -> {
                    assertThat(r.routeLabel()).isEqualTo("Transfer from another school");
                    assertThat(r.note()).isEqualTo("From Kings College, Abuja");
                    assertThat(r.className()).isEqualTo("JSS 1 Sunshine");
                });
        assertThat(college.rows()).allMatch(r -> r.schoolId().equals(this.college));
        assertThat(college.byRoute()).filteredOn(c -> c.key().equals("TRANSFER")).singleElement().extracting(c -> c.count()).isEqualTo(1L);

        // The group (tenant admin) sees every school of the tenant, never another tenant's learners
        var group = report.report(tenantId, null, today.minusDays(1), today);
        assertThat(group.rows()).extracting(r -> r.name()).contains("Ifeoluwa Adeyemi").doesNotContain("Ada Adeyemi");
        assertThat(group.bySchool()).hasSize(2);
        // Outside the period: nothing
        assertThat(report.report(tenantId, null, today.minusDays(30), today.minusDays(10)).total()).isZero();
    }

    @Test
    void aParentTellsTheOldSchoolTheChildLeft_withoutSayingWhere() {
        // Tolulope also turns up at the primary school (the same child, enrolled again after a move)
        Student again = students.save(student("Tolulope", primary, arms.findAll().stream()
                .filter(a -> a.getSchoolId().equals(primary)).findFirst().orElseThrow(),
                sessions.findAll().get(0), terms.findAll().get(0), tolu.getDateOfBirth()));
        link(again, mother, "MOTHER", true);

        var kids = family.children();
        var atCollege = kids.stream().filter(k -> k.id().equals(tolu.getId())).findFirst().orElseThrow();
        assertThat(atCollege.possiblySameAs()).containsExactly(again.getId());
        assertThat(atCollege.leavingReportedAt()).isNull();
        // Different children are never flagged
        assertThat(kids.stream().filter(k -> k.id().equals(ife.getId())).findFirst().orElseThrow().possiblySameAs()).isEmpty();

        var after = family.reportLeaving(tolu.getId(), new com.school.attendance.family.dto.FamilyDtos.LeavingRequest("Moved to Kano"));
        assertThat(after.leavingReportedAt()).isNotNull();
        family.reportLeaving(tolu.getId(), null); // twice: still one notice

        var notices = leavingNotices.open(college);
        assertThat(notices).hasSize(1);
        assertThat(notices.get(0).learnerName()).isEqualTo("Tolulope Adeyemi");
        assertThat(notices.get(0).reportedBy()).isEqualTo("Folake Adeyemi");
        assertThat(notices.get(0).note()).isEqualTo("Moved to Kano");
        // The other school sees nothing
        assertThat(leavingNotices.open(primary)).isEmpty();

        // A child who isn't hers can't be reported
        assertThatThrownBy(() -> family.reportLeaving(neighbour.getId(), null)).isInstanceOf(com.school.attendance.common.exception.ResourceNotFoundException.class);

        // Dismissing needs a reason; archiving closes it
        assertThatThrownBy(() -> leavingNotices.dismiss(notices.get(0).id(), college, " ", UUID.randomUUID()))
                .isInstanceOf(com.school.attendance.common.exception.BusinessException.class);
        leavingNotices.closeOnArchive(tolu.getId(), UUID.randomUUID());
        assertThat(leavingNotices.open(college)).isEmpty();
    }

    @Test
    void theTransferPackIsTheChildsOwnRecord() {
        var pack = family.transferPack(tolu.getId());
        assertThat(pack.child().fullName()).isEqualTo("Tolulope Adeyemi");
        assertThat(pack.school().schoolName()).isEqualTo("Bright Future College");
        assertThat(pack.health().allergies()).contains("Groundnuts");
        assertThat(pack.reportCards()).isEmpty();
        assertThatThrownBy(() -> family.transferPack(neighbour.getId())).isInstanceOf(com.school.attendance.common.exception.ResourceNotFoundException.class);
    }

    @Test
    void enrolmentFindsTheSameChildByNameAndBirthDateOrByNumber_inThisSchoolOnly() {
        // Same name and date of birth, any case, archived learners included
        assertThat(students.findPossibleMatches(college, "tolulope", "ADEYEMI", tolu.getDateOfBirth(), ""))
                .extracting(Student::getId).containsExactly(tolu.getId());
        assertThat(students.findPossibleMatches(college, "Old", "Adeyemi", archived.getDateOfBirth(), ""))
                .extracting(Student::getId).containsExactly(archived.getId());
        // Another birth date is another child
        assertThat(students.findPossibleMatches(college, "Tolulope", "Adeyemi", tolu.getDateOfBirth().plusDays(1), "")).isEmpty();
        // By admission number
        assertThat(students.findPossibleMatches(college, "", "", java.time.LocalDate.of(1, 1, 1), tolu.getAdmissionNumber().toLowerCase()))
                .extracting(Student::getId).containsExactly(tolu.getId());
        // Never another school's learners
        assertThat(students.findPossibleMatches(primary, "Tolulope", "Adeyemi", tolu.getDateOfBirth(), "")).isEmpty();
        assertThat(students.existsBySchoolIdAndAdmissionNumberIgnoreCase(college, tolu.getAdmissionNumber().toUpperCase())).isTrue();
    }

    private User user(String first, String last) {
        return User.builder().email(first.toLowerCase() + "." + UUID.randomUUID().toString().substring(0, 8) + "@example.com")
                .firstName(first).lastName(last).phone("+23480" + String.format("%08d", (long) (Math.random() * 100_000_000L)))
                .keycloakId(UUID.randomUUID().toString()).tenantId(tenantId).isPlatformAdmin(false).build();
    }

    private Student student(String first, UUID schoolId, ClassArm arm, AcademicSession session, AcademicTerm term, LocalDate dob) {
        return Student.builder().tenantId(tenantId).schoolId(schoolId).admissionNumber("BF/" + first + "/" + UUID.randomUUID().toString().substring(0, 4))
                .schoolSection(arm.getSchoolSection()).classArmId(arm.getId()).academicSessionId(session.getId()).academicTermId(term.getId())
                .firstName(first).lastName("Adeyemi").dateOfBirth(dob).gender("FEMALE").guardianUserId(UUID.randomUUID()).status("ACTIVE").build();
    }

    private StudentGuardian link(Student s, User g, String relationship, boolean isPrimary) {
        return links.save(StudentGuardian.builder().tenantId(tenantId).schoolId(s.getSchoolId()).studentId(s.getId()).guardianUserId(g.getId())
                .relationship(relationship).isPrimary(isPrimary).linkedAt(LocalDateTime.now()).build());
    }
}
