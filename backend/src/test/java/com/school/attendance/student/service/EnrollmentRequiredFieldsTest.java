package com.school.attendance.student.service;

import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.student.dto.EnrollStudentRequest;
import com.school.attendance.user.entity.SchoolSection;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class EnrollmentRequiredFieldsTest {

    @Test
    void admittedApplicantsDetailsCannotChange() {
        com.school.attendance.admission.entity.AdmissionApplication a = com.school.attendance.admission.entity.AdmissionApplication.builder()
                .firstName("Chidera").lastName("Okafor").dateOfBirth(java.time.LocalDate.of(2015, 3, 2)).gender("F").admissionType("NEW")
                .level("JSS 1").guardianFirstName("Ada").guardianLastName("Okafor").guardianEmail("ada@example.com")
                .guardianRelationship("MOTHER").guardianPhone("+2348031234567").build();
        EnrollStudentRequest r = new EnrollStudentRequest();
        r.setFirstName(" chidera ");
        r.setLastName("Okafor");
        r.setDateOfBirth(java.time.LocalDate.of(2015, 3, 2));
        r.setGender("F");
        r.setAdmissionType("NEW");
        EnrollStudentRequest.GuardianDetails g = new EnrollStudentRequest.GuardianDetails();
        g.setFirstName("Ada");
        g.setLastName("Okafor");
        g.setEmail("ADA@example.com");
        g.setRelationship("MOTHER");
        g.setPhone("08031234567");
        r.setGuardian(g);
        com.school.attendance.classmanagement.entity.ClassArm jss1 = com.school.attendance.classmanagement.entity.ClassArm.builder()
                .className(com.school.attendance.classmanagement.entity.ClassName.JSS_1).build();
        assertThat(StudentService.changedFromApplication(a, r, jss1)).isEmpty();

        r.setDateOfBirth(java.time.LocalDate.of(2015, 3, 3));
        g.setEmail("someone.else@example.com");
        com.school.attendance.classmanagement.entity.ClassArm jss2 = com.school.attendance.classmanagement.entity.ClassArm.builder()
                .className(com.school.attendance.classmanagement.entity.ClassName.JSS_2).build();
        assertThat(StudentService.changedFromApplication(a, r, jss2))
                .containsExactly("date of birth", "class (admitted into JSS 1)", "guardian email");
    }

    /** Enrolment locks the class arm row (SELECT … FOR UPDATE), which needs a transaction. */
    @Test
    void enrolRunsInATransaction() throws NoSuchMethodException {
        assertThat(StudentService.class.getMethod("enroll", UUID.class, UUID.class, Actor.class, EnrollStudentRequest.class)
                .isAnnotationPresent(Transactional.class)).isTrue();
    }

    private static EnrollStudentRequest complete() {
        EnrollStudentRequest r = new EnrollStudentRequest();
        r.setNationality("NG");
        r.setStateOfOriginId("state");
        r.setLgaId("lga");
        r.setResidencyStatus("BOARDING");
        return r;
    }

    @Test
    void completePrimaryRequestPasses() {
        assertThatCode(() -> StudentService.requireConditionalFields(SchoolSection.PRIMARY, complete())).doesNotThrowAnyException();
    }

    @Test
    void nigerianLearnerNeedsStateAndLga() {
        EnrollStudentRequest r = complete();
        r.setStateOfOriginId(null);
        r.setLgaId(" ");
        assertThatThrownBy(() -> StudentService.requireConditionalFields(SchoolSection.PRIMARY, r))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("state of origin")
                .hasMessageContaining("LGA");
    }

    @Test
    void foreignLearnerDoesNotNeedStateOrLga() {
        EnrollStudentRequest r = complete();
        r.setNationality("GH");
        r.setStateOfOriginId(null);
        r.setLgaId(null);
        assertThatCode(() -> StudentService.requireConditionalFields(SchoolSection.PRIMARY, r)).doesNotThrowAnyException();
    }

    @Test
    void dayLearnerNeedsTransportAndSeniorNeedsDepartment() {
        EnrollStudentRequest r = complete();
        r.setResidencyStatus("DAY");
        assertThatThrownBy(() -> StudentService.requireConditionalFields(SchoolSection.SENIOR_SECONDARY, r))
                .hasMessageContaining("transport mode")
                .hasMessageContaining("department track");
    }

    @Test
    void earlyYearsNeedsScheduleButNotResidency() {
        EnrollStudentRequest r = complete();
        r.setResidencyStatus(null);
        assertThatThrownBy(() -> StudentService.requireConditionalFields(SchoolSection.EARLY_YEARS, r))
                .hasMessageContaining("attendance schedule")
                .satisfies(e -> org.assertj.core.api.Assertions.assertThat(e.getMessage()).doesNotContain("residency"));
    }

    @Test
    void emergencyPhoneNeedsRelationship() {
        EnrollStudentRequest r = complete();
        r.setEmergencyContactPhone("+2348031234567");
        assertThatThrownBy(() -> StudentService.requireConditionalFields(SchoolSection.PRIMARY, r))
                .hasMessageContaining("emergency contact relationship");
    }
}
