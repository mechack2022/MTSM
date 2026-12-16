package com.school.attendance.security;

import com.school.attendance.student.controller.StudentController;
import com.school.attendance.tenant.controller.TenantController;
import com.school.attendance.user.controller.StaffController;
import com.school.attendance.user.entity.AccessRole;
import com.school.attendance.user.entity.StaffRole;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;

import java.lang.reflect.Method;
import java.util.Arrays;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/** Teachers see their own class through /api/v1/teacher, never the whole school's learners or staff records. */
class RoleAccessTest {

    private static final List<String> TEACHERS = List.of("'TEACHER'", "'CLASS_TEACHER'", "'SUBJECT_TEACHER'", "'STAFF'");

    private static List<String> readRules(Class<?> controller) {
        return Arrays.stream(controller.getDeclaredMethods())
                .filter(m -> m.isAnnotationPresent(GetMapping.class) && m.isAnnotationPresent(PreAuthorize.class))
                .map(m -> m.getAnnotation(PreAuthorize.class).value())
                .toList();
    }

    @Test
    void teachersCannotReadTheWholeSchoolsLearnersOrStaff() {
        for (Class<?> c : List.of(StudentController.class, StaffController.class)) {
            assertThat(readRules(c)).as(c.getSimpleName()).isNotEmpty()
                    .allSatisfy(rule -> TEACHERS.forEach(t -> assertThat(rule).doesNotContain(t)));
        }
    }

    @Test
    void everySchoolRoleCanLoadItsTenant() throws NoSuchMethodException {
        Method me = Arrays.stream(TenantController.class.getDeclaredMethods()).filter(m -> m.getName().equals("getMyTenant")).findFirst().orElseThrow();
        String rule = me.getAnnotation(PreAuthorize.class).value();
        for (String r : List.of("SCHOOL_ADMIN", "PRINCIPAL", "HEAD_TEACHER", "TEACHER", "CLASS_TEACHER", "SUBJECT_TEACHER")) assertThat(rule).contains("'" + r + "'");
    }

    @Test
    void theJobTitleSuggestsAccessButNeverSchoolAdmin() {
        assertThat(AccessRole.defaultFor(StaffRole.PRINCIPAL)).isEqualTo(AccessRole.PRINCIPAL);
        assertThat(AccessRole.defaultFor(StaffRole.HEAD_TEACHER)).isEqualTo(AccessRole.HEAD_TEACHER);
        assertThat(AccessRole.defaultFor(StaffRole.REGISTRAR)).isEqualTo(AccessRole.REGISTRAR);
        assertThat(AccessRole.defaultFor(StaffRole.BURSAR)).isEqualTo(AccessRole.STAFF);
        assertThat(AccessRole.defaultFor(StaffRole.HEAD_OF_DEPARTMENT)).isEqualTo(AccessRole.TEACHER);
        assertThat(AccessRole.defaultFor(StaffRole.MATHEMATICS_TEACHER)).isEqualTo(AccessRole.TEACHER);
        assertThat(Arrays.stream(StaffRole.values()).map(AccessRole::defaultFor)).doesNotContain(AccessRole.SCHOOL_ADMIN);
        assertThat(AccessRole.ADMIN_GRANTS).containsExactlyInAnyOrder(AccessRole.SCHOOL_ADMIN, AccessRole.PRINCIPAL, AccessRole.HEAD_TEACHER);
    }

    @Test
    void aLoginsRolesGiveItsHighestAccess() {
        assertThat(AccessRole.fromRealmRoles(List.of("default-roles-mtsms", "subject_teacher"))).isEqualTo(AccessRole.TEACHER);
        assertThat(AccessRole.fromRealmRoles(List.of("teacher", "school_admin"))).isEqualTo(AccessRole.SCHOOL_ADMIN);
        assertThat(AccessRole.fromRealmRoles(List.of("offline_access"))).isNull();
        assertThat(AccessRole.APP_ROLES).doesNotContain("platform_admin", "tenant_admin", "guardian", "student");
        for (AccessRole a : AccessRole.values()) assertThat(AccessRole.APP_ROLES).contains(a.keycloakRole());
    }
}
