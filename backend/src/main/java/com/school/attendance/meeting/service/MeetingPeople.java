package com.school.attendance.meeting.service;

import com.school.attendance.attendance.entity.AttendanceSettings;
import com.school.attendance.attendance.repository.AttendanceSettingsRepository;
import com.school.attendance.attendance.service.SchoolDays;
import com.school.attendance.classmanagement.entity.ClassArm;
import com.school.attendance.classmanagement.repository.ClassArmRepository;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.meeting.dto.MeetingDtos.FreeDay;
import com.school.attendance.meeting.dto.MeetingDtos.Person;
import com.school.attendance.meeting.entity.ParentMeeting;
import com.school.attendance.meeting.repository.ParentMeetingRepository;
import com.school.attendance.student.entity.Student;
import com.school.attendance.subject.entity.Subject;
import com.school.attendance.subject.repository.SubjectRepository;
import com.school.attendance.teaching.entity.TeachingAssignment;
import com.school.attendance.teaching.repository.TeachingAssignmentRepository;
import com.school.attendance.timetable.entity.TimetableLesson;
import com.school.attendance.timetable.entity.TimetablePeriod;
import com.school.attendance.timetable.repository.TimetableLessonRepository;
import com.school.attendance.timetable.repository.TimetablePeriodRepository;
import com.school.attendance.user.entity.AccessRole;
import com.school.attendance.user.entity.Staff;
import com.school.attendance.user.entity.StaffRole;
import com.school.attendance.user.repository.StaffRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.*;
import java.util.stream.Collectors;

/** Who a parent can meet about a child, and when that person is free. The school is always passed in, never read from the session. */
@Component
@RequiredArgsConstructor
public class MeetingPeople {

    static final String LEADERS = "The school’s leaders";
    /** Days with free times to offer, and how far ahead to look for them (over a long holiday). */
    private static final int DAYS_OFFERED = 8, LOOK_AHEAD = 75;

    private final StaffRepository staff;
    private final ClassArmRepository classArms;
    private final TeachingAssignmentRepository assignments;
    private final SubjectRepository subjects;
    private final TimetableLessonRepository lessons;
    private final TimetablePeriodRepository periods;
    private final AttendanceSettingsRepository settings;
    private final SchoolDays schoolDays;
    private final ParentMeetingRepository meetings;

    /** The class teacher, the class's subject teachers, the counsellor, the school's heads, then the leaders as a group. */
    List<Person> forChild(Student child) {
        Map<UUID, Staff> here = staff.findBySchoolIdAndDeletedAtIsNull(child.getSchoolId()).stream()
                .filter(s -> s.getEmploymentStatus() == null || s.isActive()).collect(Collectors.toMap(Staff::getId, s -> s));
        Map<UUID, Set<String>> roles = new LinkedHashMap<>();
        ClassArm arm = child.getClassArmId() == null ? null : classArms.findById(child.getClassArmId()).orElse(null);
        if (arm != null) {
            if (arm.getLeadCaregiverId() != null) roles.computeIfAbsent(arm.getLeadCaregiverId(), k -> new LinkedHashSet<>()).add("Class teacher");
            List<TeachingAssignment> taught = taught(child, arm);
            Map<UUID, String> names = subjects.findAllById(taught.stream().map(TeachingAssignment::getSubjectId).toList()).stream()
                    .collect(Collectors.toMap(Subject::getId, Subject::getName));
            taught.stream().sorted(Comparator.comparing(a -> names.getOrDefault(a.getSubjectId(), "")))
                    .forEach(a -> roles.computeIfAbsent(a.getStaffId(), k -> new LinkedHashSet<>()).add(names.getOrDefault(a.getSubjectId(), "Teacher")));
        }
        here.values().stream().sorted(Comparator.comparing(MeetingPeople::name)).forEach(s -> {
            String role = AccessRole.PRINCIPAL.name().equals(s.getAccessRole()) ? "Principal"
                    : AccessRole.HEAD_TEACHER.name().equals(s.getAccessRole()) ? "Head Teacher" : s.getPrimaryRole() == StaffRole.COUNSELOR ? "Counsellor" : null;
            if (role != null) roles.computeIfAbsent(s.getId(), k -> new LinkedHashSet<>()).add(role);
        });
        List<Person> out = new ArrayList<>();
        roles.forEach((id, r) -> { if (here.containsKey(id)) out.add(new Person(id, name(here.get(id)), String.join(", ", r))); });
        out.add(new Person(null, LEADERS, "School office"));
        return out;
    }

    /** The term of the next school day, so that in a holiday it is the coming term's teachers; else the last term's. */
    private List<TeachingAssignment> taught(Student child, ClassArm arm) {
        SchoolDays.Calendar calendar = schoolDays.calendar(child.getTenantId(), child.getSchoolId());
        LocalDate today = SchoolDays.today();
        List<UUID> terms = new ArrayList<>();
        calendar.schoolDays(today, today.plusDays(LOOK_AHEAD)).stream().findFirst().flatMap(calendar::termOf).ifPresent(t -> terms.add(t.id()));
        calendar.currentOrLast(today).ifPresent(t -> terms.add(t.id()));
        for (UUID term : terms) {
            List<TeachingAssignment> found = assignments.findBySchoolIdAndTermId(child.getSchoolId(), term).stream().filter(a -> a.getClassArmId().equals(arm.getId())).toList();
            if (!found.isEmpty()) return found;
        }
        return List.of();
    }

    /**
     * Half-hours from tomorrow on, inside the staff's working day, when the person has no lesson and nobody
     * (them or the parent) has another meeting. Days with none left out.
     */
    List<FreeDay> free(UUID tenantId, UUID schoolId, UUID staffId, UUID guardian) {
        LocalDate from = SchoolDays.today().plusDays(1), to = from.plusDays(LOOK_AHEAD);
        SchoolDays.Calendar calendar = schoolDays.calendar(tenantId, schoolId);
        AttendanceSettings set = settings.findById(schoolId).orElse(null);
        LocalTime opens = halfHour(set == null || set.getStaffStartTime() == null ? AttendanceSettings.DEFAULT_STAFF_START : set.getStaffStartTime());
        LocalTime closes = set == null || set.getStaffCloseTime() == null ? AttendanceSettings.DEFAULT_STAFF_CLOSE : set.getStaffCloseTime();
        Set<String> taken = meetings.held(schoolId, guardian, from, to).stream()
                .filter(m -> m.getGuardianUserId().equals(guardian) || Objects.equals(m.getStaffId(), staffId))
                .map(m -> m.getDate() + " " + m.getTime()).collect(Collectors.toSet());
        Map<UUID, TimetablePeriod> rows = staffId == null ? Map.of()
                : periods.findBySchoolIdOrderBySchoolSectionAscSequenceAsc(schoolId).stream().collect(Collectors.toMap(TimetablePeriod::getId, p -> p));
        Map<UUID, List<TimetableLesson>> byTerm = new HashMap<>();

        List<FreeDay> out = new ArrayList<>();
        for (LocalDate d = from; !d.isAfter(to) && out.size() < DAYS_OFFERED; d = d.plusDays(1)) {
            SchoolDays.Day day = calendar.day(d);
            if (!day.schoolDay()) continue;
            int weekday = d.getDayOfWeek().getValue();
            List<TimetablePeriod> busy = staffId == null ? List.of()
                    : byTerm.computeIfAbsent(day.term().id(), t -> lessons.findBySchoolIdAndTermId(schoolId, t).stream().filter(l -> staffId.equals(l.getStaffId())).toList())
                            .stream().filter(l -> l.getDayOfWeek() == weekday).map(l -> rows.get(l.getPeriodId())).filter(Objects::nonNull).toList();
            List<LocalTime> times = new ArrayList<>();
            // In minutes, so a school closing near midnight can't loop round
            for (int m = opens.toSecondOfDay() / 60; m + MeetingRules.MINUTES <= closes.toSecondOfDay() / 60; m += MeetingRules.MINUTES) {
                LocalTime start = LocalTime.of(m / 60, m % 60), end = start.plusMinutes(MeetingRules.MINUTES);
                if (busy.stream().noneMatch(p -> p.getStartTime().isBefore(end) && p.getEndTime().isAfter(start)) && !taken.contains(d + " " + start)) times.add(start);
            }
            if (!times.isEmpty()) out.add(new FreeDay(d, times));
        }
        return out;
    }

    /** Holds the school's bookings until this is saved, then checks the time is still one of the free ones. */
    void requireFree(UUID tenantId, UUID schoolId, UUID staffId, UUID guardian, LocalDate date, LocalTime time) {
        meetings.oneAtATime(schoolId.toString());
        if (free(tenantId, schoolId, staffId, guardian).stream().noneMatch(d -> d.date().equals(date) && d.times().contains(time))) {
            throw new BusinessException("That time is no longer free. Choose another one.");
        }
    }

    Map<UUID, Staff> staffOf(Collection<ParentMeeting> rows) {
        return staff.findAllById(rows.stream().map(ParentMeeting::getStaffId).filter(Objects::nonNull).collect(Collectors.toSet())).stream()
                .collect(Collectors.toMap(Staff::getId, s -> s));
    }

    static String name(Staff s) {
        String n = (Objects.toString(s.getFirstName(), "") + " " + Objects.toString(s.getLastName(), "")).trim();
        return n.isEmpty() ? "A member of staff" : n;
    }

    private static LocalTime halfHour(LocalTime t) {
        int m = Math.min((t.toSecondOfDay() / 60 + 29) / 30 * 30, 23 * 60 + 30);
        return LocalTime.of(m / 60, m % 60);
    }
}
