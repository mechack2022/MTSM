package com.school.attendance.user.service;

import com.school.attendance.codeset.service.CodeSetLookupService;
import com.school.attendance.school.service.SchoolTiers;
import com.school.attendance.user.dto.CreateStaffRequest;
import com.school.attendance.user.dto.StaffResponse;
import com.school.attendance.user.entity.AccessRole;
import com.school.attendance.user.entity.SchoolSection;
import com.school.attendance.user.entity.StaffRole;
import com.school.attendance.user.repository.StaffRepository;
import com.school.attendance.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.ObjectProvider;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class StaffImportServiceTest {

    StaffService staffService = mock(StaffService.class);
    StaffRepository staffRepository = mock(StaffRepository.class);
    UserRepository userRepository = mock(UserRepository.class);
    UserContactRules contactRules = mock(UserContactRules.class);
    SchoolTiers tiers = mock(SchoolTiers.class);
    CodeSetLookupService codeSets = mock(CodeSetLookupService.class);
    @SuppressWarnings("unchecked")
    ObjectProvider<com.school.attendance.audit.service.AuditLogService> audit = mock(ObjectProvider.class);
    com.school.attendance.teaching.service.TeacherSubjectService teacherSubjects = mock(com.school.attendance.teaching.service.TeacherSubjectService.class);
    StaffImportService service;
    static final UUID SSS_MATH = UUID.randomUUID(), SSS_FMATH = UUID.randomUUID(), SSS_PHY = UUID.randomUUID(), JSS_MATH = UUID.randomUUID();
    UUID school = UUID.randomUUID(), tenant = UUID.randomUUID(), user = UUID.randomUUID();

    @BeforeEach
    void setUp() {
        service = new StaffImportService(staffService, staffRepository, userRepository, contactRules, tiers, codeSets, audit, teacherSubjects);
        when(teacherSubjects.offered(any(), any())).thenReturn(List.of(
                new com.school.attendance.teaching.dto.TeacherSubjectDtos.SubjectRef(SSS_MATH, "SSS_MATH", "General Mathematics", null, "SENIOR_SECONDARY", "Senior Secondary"),
                new com.school.attendance.teaching.dto.TeacherSubjectDtos.SubjectRef(SSS_FMATH, "SSS_FMATH", "Further Mathematics", null, "SENIOR_SECONDARY", "Senior Secondary"),
                new com.school.attendance.teaching.dto.TeacherSubjectDtos.SubjectRef(SSS_PHY, "SSS_PHY", "Physics", null, "SENIOR_SECONDARY", "Senior Secondary"),
                new com.school.attendance.teaching.dto.TeacherSubjectDtos.SubjectRef(JSS_MATH, "JSS_MATH", "General Mathematics", null, "JUNIOR_SECONDARY", "Junior Secondary")));
        when(tiers.offers(any(), any())).thenAnswer(a -> a.getArgument(1) != SchoolSection.EARLY_YEARS);
        when(codeSets.labels(any(), any(), anyCollection())).thenReturn(Map.of(
                "GENDER", Map.of("MALE", "Male", "FEMALE", "Female"),
                "STAFF_DEPARTMENT", Map.of("MATHEMATICS", "Mathematics", "SCIENCES_AND_STEM", "Sciences & STEM"),
                "QUALIFICATION", Map.of("B_ED", "B.Ed", "B_SC_PGDE", "B.Sc + PGDE"),
                "EMPLOYMENT_TYPE", Map.of("FULL_TIME", "Full Time", "CONTRACT", "Contract")));
        when(staffRepository.existsByEmailAndDeletedAtIsNull("taken@example.com")).thenReturn(true);
    }

    static final String FILE = """
            First name,Last name,Email,Section,Job title,Phone,Department,Qualification,Date of birth,Gender,Employment type
            Olumide,Adeyemi,Olumide.A@Example.com,Senior Secondary,Mathematics Teacher,08031234567,Mathematics,B.Ed,21/03/1985,Male,
            Ngozi,Chukwu,olumide.a@example.com,SSS,Physics Teacher,,,,,,
            Emeka,Obi,taken@example.com,JSS,Basic Science Teacher,,,,,,
            Adaeze,Okafor,adaeze@example.com,Early Years,Nursery Teacher,,,,,,
            Kemi,,kemi@example.com,Primary,Physics Teacher,,Astronomy,,1990-13-01,,Weekly
            Bisi,Lawal,bisi@example.com,Senior Secondary,Chemistry Teacher,,"Sciences & STEM",B.Sc + PGDE,1988-07-02,female,contract
            """;

    @Test
    void aCheckListsEveryProblemAndSavesNothing() {
        var r = service.run(school, tenant, user, "Admin", FILE.getBytes(StandardCharsets.UTF_8), false, false, true);
        assertThat(r.imported()).isFalse();
        assertThat(r.total()).isEqualTo(6);
        assertThat(r.ready()).isEqualTo(2);
        assertThat(r.rows()).extracting(StaffImportService.Row::status)
                .containsExactly("READY", "ERROR", "ERROR", "ERROR", "ERROR", "READY");
        assertThat(r.rows().get(0).email()).isEqualTo("olumide.a@example.com");
        assertThat(r.rows().get(0).access()).isEqualTo("Teacher");
        assertThat(r.rows().get(1).problems()).anyMatch(p -> p.contains("earlier row"));
        assertThat(r.rows().get(2).problems()).anyMatch(p -> p.contains("already exists"));
        assertThat(r.rows().get(3).problems()).anyMatch(p -> p.contains("doesn't offer Early Years"));
        assertThat(r.rows().get(4).problems())
                .anyMatch(p -> p.startsWith("Last name is missing"))
                .anyMatch(p -> p.contains("isn't a job title in Primary"))
                .anyMatch(p -> p.startsWith("Department 'Astronomy'"))
                .anyMatch(p -> p.startsWith("Date of birth"))
                .anyMatch(p -> p.startsWith("Employment type 'Weekly'"));
        verifyNoInteractions(staffService);
    }

    @Test
    void anImportAddsTheGoodRowsWithCodesFromLabels() {
        StaffResponse added = new StaffResponse();
        added.setStaffNumber("SS-0001");
        when(staffService.createStaff(eq(school), eq(tenant), eq(user), any(), eq(true))).thenReturn(added);
        var r = service.run(school, tenant, user, "Admin", FILE.getBytes(StandardCharsets.UTF_8), true, true, true);
        assertThat(r.added()).isEqualTo(2);
        var captor = ArgumentCaptor.forClass(CreateStaffRequest.class);
        verify(staffService, times(2)).createStaff(eq(school), eq(tenant), eq(user), captor.capture(), eq(true));
        CreateStaffRequest bisi = captor.getAllValues().get(1);
        assertThat(bisi.getSchoolSection()).isEqualTo(SchoolSection.SENIOR_SECONDARY);
        assertThat(bisi.getPrimaryRole()).isEqualTo(StaffRole.CHEMISTRY_TEACHER);
        assertThat(bisi.getDepartment()).isEqualTo("SCIENCES_AND_STEM");
        assertThat(bisi.getHighestQualification()).isEqualTo("B_SC_PGDE");
        assertThat(bisi.getGender()).isEqualTo("FEMALE");
        assertThat(bisi.getEmploymentType()).isEqualTo("CONTRACT");
        assertThat(bisi.getEmploymentStatus()).isEqualTo("ACTIVE");
        assertThat(bisi.getDateOfBirth()).isEqualTo(LocalDate.of(1988, 7, 2));
        assertThat(bisi.getSendInvitationEmail()).isTrue();
        assertThat(captor.getAllValues().get(0).getEmploymentType()).isEqualTo("FULL_TIME");
    }

    @Test
    void theSubjectsColumnFindsSubjectsByNameOrCodeInTheTeachersSection() {
        StaffResponse added = new StaffResponse();
        UUID staffId = UUID.randomUUID();
        added.setId(staffId);
        when(staffService.createStaff(any(), any(), any(), any(), anyBoolean())).thenReturn(added);
        String file = "First name,Last name,Email,Section,Job title,Subjects\n"
                + "Ada,Eze,ada@example.com,Senior Secondary,Mathematics Teacher,General Mathematics; ssS_fmath; JSS General Mathematics\n"
                + "Bayo,Ojo,bayo@example.com,Senior Secondary,Physics Teacher,Mathematics\n"
                + "Chi,Obi,chi@example.com,Senior Secondary,Physics Teacher,Astrology\n";
        var r = service.run(school, tenant, user, "Admin", file.getBytes(StandardCharsets.UTF_8), true, false, true);
        assertThat(r.rows()).extracting(StaffImportService.Row::status).containsExactly("ADDED", "ERROR", "ERROR");
        assertThat(r.rows().get(1).problems()).anyMatch(p -> p.contains("could be") && p.contains("Further Mathematics"));
        assertThat(r.rows().get(2).problems()).anyMatch(p -> p.contains("doesn't offer a subject called 'Astrology'"));
        verify(teacherSubjects).setFromImport(eq(staffId), eq(List.of(SSS_MATH, SSS_FMATH, JSS_MATH)), any());
    }

    @Test
    void seniorOfficesAreLeftToTheTenantAdmin() {
        String file = "First name,Last name,Email,Section,Job title\nAda,Eze,ada@example.com,Senior Secondary,Principal\n"
                + "Bayo,Ojo,bayo@example.com,Senior Secondary,Bursar\n";
        var r = service.run(school, tenant, user, "Admin", file.getBytes(StandardCharsets.UTF_8), true, false, true);
        assertThat(r.rows()).allSatisfy(row -> assertThat(row.problems()).anyMatch(p -> p.contains("The Tenant Admin appoints it")));
        verify(staffService, org.mockito.Mockito.never()).createStaff(any(), any(), any(), any(), anyBoolean());
    }

    @Test
    void onlyTheSchoolAdminGivesLeadershipAccess() {
        String file = "First name,Last name,Email,Section,Job title,App access\nAda,Eze,ada@example.com,Senior Secondary,Principal,\n";
        var r = service.run(school, tenant, user, "Head", file.getBytes(StandardCharsets.UTF_8), false, false, false);
        assertThat(r.rows().get(0).problems()).anyMatch(p -> p.contains("Only the School Admin"));
        assertThat(StaffImportService.accessRole("Non-teaching staff")).isEqualTo(AccessRole.STAFF);
    }
}
