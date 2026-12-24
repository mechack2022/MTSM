package com.school.attendance.student.service;

import com.school.attendance.academiccalendar.entity.AcademicSession;
import com.school.attendance.academiccalendar.entity.AcademicTerm;
import com.school.attendance.academiccalendar.repository.AcademicTermRepository;
import com.school.attendance.academiccalendar.service.CalendarScope;
import com.school.attendance.classmanagement.entity.ClassArm;
import com.school.attendance.classmanagement.repository.ClassArmRepository;
import com.school.attendance.codeset.service.CodeSetLookupService;
import com.school.attendance.location.entity.LocalGovernment;
import com.school.attendance.location.entity.State;
import com.school.attendance.location.repository.LocalGovernmentRepository;
import com.school.attendance.location.repository.StateRepository;
import com.school.attendance.student.dto.EnrollStudentRequest;
import com.school.attendance.student.dto.StudentActionRequests;
import com.school.attendance.student.dto.StudentResponse;
import com.school.attendance.student.entity.JoiningRoute;
import com.school.attendance.student.repository.StudentRepository;
import com.school.attendance.user.entity.SchoolSection;
import com.school.attendance.user.repository.UserRepository;
import com.school.attendance.user.service.UserContactRules;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.ObjectProvider;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class StudentImportServiceTest {

    StudentService students = mock(StudentService.class);
    StudentGuardianService guardians = mock(StudentGuardianService.class);
    StudentRepository studentRepository = mock(StudentRepository.class);
    ClassArmRepository arms = mock(ClassArmRepository.class);
    AcademicTermRepository terms = mock(AcademicTermRepository.class);
    CalendarScope calendar = mock(CalendarScope.class);
    CodeSetLookupService codeSets = mock(CodeSetLookupService.class);
    UserRepository users = mock(UserRepository.class);
    UserContactRules contactRules = mock(UserContactRules.class);
    StateRepository states = mock(StateRepository.class);
    LocalGovernmentRepository lgas = mock(LocalGovernmentRepository.class);
    @SuppressWarnings("unchecked")
    ObjectProvider<com.school.attendance.audit.service.AuditLogService> audit = mock(ObjectProvider.class);
    StudentImportService service;

    UUID school = UUID.randomUUID(), tenant = UUID.randomUUID();
    Actor actor = new Actor(UUID.randomUUID(), "Ada Admin", true);
    AcademicSession session = AcademicSession.builder().id(UUID.randomUUID()).name("2026/2027").build();
    AcademicTerm first = AcademicTerm.builder().id(UUID.randomUUID()).name("First Term").sequence(1)
            .startDate(LocalDate.now().minusDays(30)).endDate(LocalDate.now().plusDays(30)).build();
    ClassArm gold = arm("JSS 1 Gold", SchoolSection.JUNIOR_SECONDARY, 30, 0);
    ClassArm silver = arm("JSS 1 Silver", SchoolSection.JUNIOR_SECONDARY, 1, 1);  // full
    State lagos = State.builder().id(UUID.randomUUID()).name("Lagos").code("LA").build();
    LocalGovernment ikeja = LocalGovernment.builder().id(UUID.randomUUID()).name("Ikeja").state(lagos).build();

    static final String HEADER = "First name,Surname,Gender,Date of birth,Class,Admission number,Admission type,Nationality,State of origin,LGA,"
            + "Residency,Transport,Residential address,Guardian first name,Guardian surname,Guardian email,Guardian phone,Guardian relationship,"
            + "Guardian 2 email,Guardian 2 relationship,Guardian 2 first name,Guardian 2 surname,Guardian 2 phone\n";
    final String dob = LocalDate.now().minusYears(11).toString();

    @BeforeEach
    void setUp() {
        service = new StudentImportService(students, guardians, studentRepository, arms, terms, calendar, codeSets, users,
                contactRules, states, lgas, audit);
        when(calendar.requireCurrent(tenant, school)).thenReturn(session);
        when(terms.findBySessionIdOrderBySequenceAsc(session.getId())).thenReturn(List.of(first));
        when(arms.findBySchoolIdAndDeletedAtIsNull(school)).thenReturn(List.of(gold, silver));
        when(states.findAll()).thenReturn(List.of(lagos));
        when(lgas.findByStateId(lagos.getId())).thenReturn(List.of(ikeja));
        when(contactRules.reusableGuardian(any(), any())).thenReturn(Optional.empty());
        when(studentRepository.findPossibleMatches(any(), any(), any(), any(), any())).thenReturn(List.of());
        when(codeSets.labels(any(), any(), anyCollection())).thenReturn(Map.of(
                "GENDER", Map.of("MALE", "Male", "FEMALE", "Female"),
                "NATIONALITY", Map.of("NG", "Nigerian", "GH", "Ghanaian"),
                "ADMISSION_TYPE", Map.of("FRESH_INTAKE", "Fresh Intake"),
                "RESIDENCY_STATUS", Map.of("DAY", "Day", "BOARDING", "Full Boarding"),
                "TRANSPORT_MODE", Map.of("PARENT_DROP_OFF", "Parent Drop-off"),
                "RELATIONSHIP", Map.of("FATHER", "Father", "MOTHER", "Mother")));
    }

    private static ClassArm arm(String name, SchoolSection section, int capacity, int enrolled) {
        return ClassArm.builder().id(UUID.randomUUID()).fullName(name).schoolSection(section)
                .capacity(capacity).currentEnrollment(enrolled).isActive(true).build();
    }

    private String row(String first, String cls, String number, String guardianEmail, String guardian2) {
        return first + ",Okafor,Male," + dob + "," + cls + "," + number + ",Fresh Intake,Nigerian,Lagos,Ikeja,Day,Parent Drop-off,"
                + "\"12 Allen Avenue, Ikeja\",Chidi,Okafor," + guardianEmail + ",08031234567,Father," + guardian2 + "\n";
    }

    private StudentImportService.Result run(String csv, boolean doImport) {
        return service.run(school, tenant, actor, "SCHOOL_ADMIN", csv.getBytes(StandardCharsets.UTF_8), doImport, false);
    }

    @Test
    void theCheckListsEveryRowsProblemsAndSavesNothing() {
        String csv = HEADER
                + row("Emeka", "jss1 gold", "ADM/001", "chidi@example.com", "ngozi@example.com,Mother,Ngozi,Okafor,08039876543")
                + row("Ifeanyi", "JSS 1 Blue", "ADM/002", "chidi@example.com", ",,,,")
                + row("Obi", "JSS 1 Gold", "", "obi@example.com", ",,,,")
                + row("Kene", "JSS 1 Silver", "ADM/003", "kene@example.com", ",,,,")
                + row("Uche", "JSS 1 Gold", "ADM/001", "uche@example.com", ",,,,");

        var result = run(csv, false);

        assertThat(result.imported()).isFalse();
        assertThat(result.session()).isEqualTo("2026/2027");
        assertThat(result.term()).isEqualTo("First Term");
        assertThat(result.rows()).extracting(StudentImportService.Row::status)
                .containsExactly("READY", "ERROR", "ERROR", "ERROR", "ERROR");
        assertThat(result.rows().get(0).className()).isEqualTo("JSS 1 Gold");
        assertThat(result.rows().get(1).problems()).anyMatch(p -> p.contains("no class 'JSS 1 Blue'"));
        assertThat(result.rows().get(2).problems()).anyMatch(p -> p.startsWith("Admission number is missing"));
        assertThat(result.rows().get(3).problems()).anyMatch(p -> p.contains("JSS 1 Silver is full"));
        assertThat(result.rows().get(4).problems()).anyMatch(p -> p.contains("ADM/001 is on an earlier row"));
        verifyNoInteractions(students, guardians);
    }

    @Test
    void theImportEnrolsGoodRowsWithoutEmailingGuardians() {
        StudentResponse added = StudentResponse.builder().id(UUID.randomUUID()).admissionNumber("ADM/001").build();
        when(students.enroll(eq(school), eq(tenant), eq(actor), any(), eq(false))).thenReturn(added);
        String csv = HEADER
                + row("Emeka", "JSS 1 Gold", "ADM/001", "chidi@example.com", "ngozi@example.com,Mother,Ngozi,Okafor,08039876543")
                + row("Obi", "JSS 1 Blue", "ADM/002", "obi@example.com", ",,,,");

        var result = run(csv, true);

        assertThat(result.added()).isEqualTo(1);
        assertThat(result.guardianLoginsSent()).isFalse();
        assertThat(result.rows()).extracting(StudentImportService.Row::status).containsExactly("ADDED", "ERROR");
        ArgumentCaptor<EnrollStudentRequest> req = ArgumentCaptor.forClass(EnrollStudentRequest.class);
        verify(students).enroll(eq(school), eq(tenant), eq(actor), req.capture(), eq(false));
        EnrollStudentRequest r = req.getValue();
        assertThat(r.getClassArmId()).isEqualTo(gold.getId());
        assertThat(r.getSchoolSection()).isEqualTo(SchoolSection.JUNIOR_SECONDARY);
        assertThat(r.getAcademicSessionId()).isEqualTo(session.getId());
        assertThat(r.getAcademicTermId()).isEqualTo(first.getId());
        assertThat(r.getJoiningRoute()).isEqualTo(JoiningRoute.MIGRATED);
        assertThat(r.getExistingAdmissionNumber()).isEqualTo("ADM/001");
        assertThat(r.getGender()).isEqualTo("MALE");
        assertThat(r.getStateOfOriginId()).isEqualTo(lagos.getId().toString());
        assertThat(r.getLgaId()).isEqualTo(ikeja.getId().toString());
        assertThat(r.getGuardian().getRelationship()).isEqualTo("FATHER");
        assertThat(r.getGuardian().getPhone()).isEqualTo("+2348031234567");
        ArgumentCaptor<StudentActionRequests.AddGuardian> second = ArgumentCaptor.forClass(StudentActionRequests.AddGuardian.class);
        verify(guardians).add(eq(added.getId()), eq(school), second.capture(), eq(actor), eq(false));
        assertThat(second.getValue().getGuardian().getEmail()).isEqualTo("ngozi@example.com");
        assertThat(second.getValue().isPrimary()).isFalse();
    }

    @Test
    void aNewParentNeedsANameAndPhone_anExistingParentDoesNot() {
        when(contactRules.reusableGuardian(tenant, "known@example.com")).thenReturn(Optional.of(new com.school.attendance.user.entity.User()));
        String csv = HEADER
                + "Ada,Obi,Female," + dob + ",JSS 1 Gold,ADM/010,Fresh Intake,Ghanaian,,,Day,Parent Drop-off,Lekki,,,new@example.com,,Mother,,,,,\n"
                + "Bola,Obi,Female," + dob + ",JSS 1 Gold,ADM/011,Fresh Intake,Ghanaian,,,Day,Parent Drop-off,Lekki,,,known@example.com,,Mother,,,,,\n";

        var result = run(csv, false);

        assertThat(result.rows().get(0).problems()).anyMatch(p -> p.contains("first name, surname, phone are missing"));
        assertThat(result.rows().get(1).status()).isEqualTo("READY");
    }

    @Test
    void anExistingLearnerMayStartEarlierInTheTerm_othersMayNot() {
        String header = "First name,Surname,Gender,Date of birth,Class,Admission number,Joining route,Joining note,Start date,Admission type,Nationality,"
                + "Residency,Transport,Residential address,Guardian first name,Guardian surname,Guardian email,Guardian phone,Guardian relationship\n";
        String tail = ",Fresh Intake,Ghanaian,Day,Parent Drop-off,Lekki,Kofi,Mensah,";
        LocalDate inTerm = first.getStartDate().plusDays(3);
        String csv = header
                + "Ama,Mensah,Female," + dob + ",JSS 1 Gold,ADM/101,,," + inTerm + tail + "kofi1@example.com,08031110001,Father\n"
                + "Efua,Mensah,Female," + dob + ",JSS 1 Gold,,Transfer,From Accra," + inTerm + tail + "kofi2@example.com,08031110002,Father\n"
                + "Esi,Mensah,Female," + dob + ",JSS 1 Gold,ADM/103,,," + first.getStartDate().minusDays(1) + tail + "kofi3@example.com,08031110003,Father\n";

        var result = run(csv, false);

        assertThat(result.rows()).extracting(StudentImportService.Row::status).containsExactly("READY", "ERROR", "ERROR");
        assertThat(result.rows().get(1).problems()).anyMatch(p -> p.startsWith("Only an existing learner can have a start date"));
        assertThat(result.rows().get(2).problems()).anyMatch(p -> p.contains("can't be before the term began"));

        when(students.enroll(any(), any(), any(), any(), anyBoolean())).thenReturn(StudentResponse.builder().id(UUID.randomUUID()).admissionNumber("ADM/101").build());
        run(csv, true);
        ArgumentCaptor<EnrollStudentRequest> req = ArgumentCaptor.forClass(EnrollStudentRequest.class);
        verify(students).enroll(any(), any(), any(), req.capture(), anyBoolean());
        assertThat(req.getValue().getClassStartDate()).isEqualTo(inTerm);
    }

    @Test
    void newLearnersJoinTheTermRunningToday() {
        LocalDate today = LocalDate.of(2027, 1, 20);
        AcademicTerm t1 = AcademicTerm.builder().name("First").startDate(LocalDate.of(2026, 9, 7)).endDate(LocalDate.of(2026, 12, 18)).build();
        AcademicTerm t2 = AcademicTerm.builder().name("Second").startDate(LocalDate.of(2027, 1, 11)).endDate(LocalDate.of(2027, 4, 2)).build();
        AcademicTerm t3 = AcademicTerm.builder().name("Third").startDate(LocalDate.of(2027, 4, 26)).endDate(LocalDate.of(2027, 7, 23)).build();
        assertThat(StudentImportService.termFor(List.of(t1, t2, t3), today).getName()).isEqualTo("Second");
        assertThat(StudentImportService.termFor(List.of(t1, t2, t3), LocalDate.of(2027, 4, 10)).getName()).isEqualTo("Second"); // holiday
        assertThat(StudentImportService.termFor(List.of(t1, t2, t3), LocalDate.of(2026, 8, 1)).getName()).isEqualTo("First");
    }
}
