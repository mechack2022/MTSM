package com.school.attendance.academiccalendar.service;

import com.school.attendance.academiccalendar.entity.AcademicSession;
import com.school.attendance.academiccalendar.entity.SessionStatus;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class NoCurrentSessionMessageTest {

    static final LocalDate TODAY = LocalDate.of(2026, 12, 23);

    static AcademicSession session(String name, LocalDate start, UUID schoolId) {
        return AcademicSession.builder().tenantId(UUID.randomUUID()).schoolId(schoolId).name(name)
                .startDate(start).endDate(start.plusMonths(10)).status(SessionStatus.UPCOMING).build();
    }

    @Test
    void aStartedSessionNeverSetAsCurrent_namesItAndTheTenantAdmin() {
        String m = CalendarScope.noCurrentMessage(List.of(session("2026/2027", LocalDate.of(2026, 11, 20), null)), TODAY);
        assertThat(m).contains("2026/2027 began on 20 Nov 2026", "still marked Upcoming", "Tenant Admin", "Tenant Settings");
    }

    @Test
    void aSchoolsOwnSessionPointsToSchoolSettings() {
        String m = CalendarScope.noCurrentMessage(List.of(session("2026/2027", LocalDate.of(2026, 11, 20), UUID.randomUUID())), TODAY);
        assertThat(m).contains("School Admin", "School Settings").doesNotContain("Tenant Admin does");
    }

    @Test
    void notStartedYet_orNothingAtAll() {
        assertThat(CalendarScope.noCurrentMessage(List.of(session("2027/2028", LocalDate.of(2027, 9, 7), null)), TODAY))
                .contains("2027/2028 starts on 7 Sep 2027", "once it begins");
        assertThat(CalendarScope.noCurrentMessage(List.of(), TODAY)).contains("no upcoming one", "Add the session");
    }
}
