package com.school.attendance.meeting.service;

import com.school.attendance.attendance.service.SchoolDays;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.common.exception.ResourceNotFoundException;
import com.school.attendance.family.service.FamilyService;
import com.school.attendance.meeting.dto.MeetingDtos.FreeDay;
import com.school.attendance.meeting.dto.MeetingDtos.MyMeeting;
import com.school.attendance.meeting.dto.MeetingDtos.NewMeeting;
import com.school.attendance.meeting.dto.MeetingDtos.NewTime;
import com.school.attendance.meeting.dto.MeetingDtos.Person;
import com.school.attendance.meeting.entity.ParentMeeting;
import com.school.attendance.meeting.repository.ParentMeetingRepository;
import com.school.attendance.meeting.service.MeetingRules.Mode;
import com.school.attendance.meeting.service.MeetingRules.Status;
import com.school.attendance.school.entity.School;
import com.school.attendance.school.repository.SchoolRepository;
import com.school.attendance.student.entity.Student;
import com.school.attendance.user.entity.Staff;
import com.school.attendance.user.entity.User;
import com.school.attendance.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

/**
 * The parent's Meetings & Appointments page. A parent sees only the meetings they asked for themselves,
 * about a child still linked to them; anything else is "not found".
 */
@Service
@RequiredArgsConstructor
@Transactional
public class FamilyMeetingService {

    private final FamilyService family;
    private final MeetingPeople people;
    private final ParentMeetingRepository meetings;
    private final SchoolRepository schools;
    private final UserRepository users;
    private final MeetingMail mail;

    @Transactional(readOnly = true)
    public List<MyMeeting> list() {
        List<UUID> kids = family.myChildren().stream().map(Student::getId).toList();
        return kids.isEmpty() ? List.of() : view(meetings.findByGuardianUserIdAndStudentIdInOrderByDateAscTimeAsc(family.myUserId(), kids));
    }

    @Transactional(readOnly = true)
    public List<Person> people(UUID childId) {
        return people.forChild(family.myChild(childId));
    }

    @Transactional(readOnly = true)
    public List<FreeDay> times(UUID childId, UUID staffId) {
        Student child = family.myChild(childId);
        person(child, staffId);
        return people.free(child.getTenantId(), child.getSchoolId(), staffId, family.myUserId());
    }

    public MyMeeting ask(NewMeeting n) {
        Student child = family.myChild(n.childId());
        person(child, n.staffId());
        UUID me = family.myUserId();
        // Takes the school's lock first, so the count below is right too
        people.requireFree(child.getTenantId(), child.getSchoolId(), n.staffId(), me, n.date(), n.time());
        if (meetings.waiting(me, SchoolDays.today()) >= MeetingRules.WAITING) {
            throw new BusinessException("You already have " + MeetingRules.WAITING + " meetings waiting for an answer. Wait for one, or cancel one you no longer need.");
        }
        Instant now = Instant.now();
        ParentMeeting m = meetings.save(ParentMeeting.builder().tenantId(child.getTenantId()).schoolId(child.getSchoolId()).studentId(child.getId())
                .guardianUserId(me).staffId(n.staffId()).date(n.date()).time(n.time()).mode(n.mode().name()).topic(n.topic().trim())
                .status(Status.REQUESTED.name()).createdAt(now).updatedAt(now).build());
        tellSchool(m, "Meeting request", " asks to meet you about ");
        return one(m);
    }

    /** Another time instead. Whoever they meet has to agree again. */
    public MyMeeting change(Long id, NewTime t) {
        ParentMeeting m = open(id);
        person(family.myChild(m.getStudentId()), m.getStaffId());
        people.requireFree(m.getTenantId(), m.getSchoolId(), m.getStaffId(), m.getGuardianUserId(), t.date(), t.time());
        m.setDate(t.date());
        m.setTime(t.time());
        m.setSchoolMessage(null);
        move(m, Status.REQUESTED);
        tellSchool(m, "Meeting: another time asked for", " asks for another time to meet you about ");
        return one(m);
    }

    /** Yes to the time the school suggested. */
    public MyMeeting accept(Long id) {
        ParentMeeting m = open(id);
        if (!Status.PROPOSED.name().equals(m.getStatus())) throw new BusinessException("There is no suggested time to accept. Refresh the page to see the latest.");
        move(m, Status.CONFIRMED);
        tellSchool(m, "Meeting confirmed", " accepted the time you suggested, to talk about ");
        return one(m);
    }

    public MyMeeting cancel(Long id) {
        ParentMeeting m = open(id);
        move(m, Status.CANCELLED);
        tellSchool(m, "Meeting cancelled", " cancelled the meeting about ");
        return one(m);
    }

    private static void move(ParentMeeting m, Status to) {
        m.setStatus(to.name());
        m.setUpdatedAt(Instant.now());
    }

    private void tellSchool(ParentMeeting m, String subject, String did) {
        Student child = family.myChild(m.getStudentId());
        Staff host = m.getStaffId() == null ? null : people.staffOf(List.of(m)).get(m.getStaffId());
        String parent = users.findById(m.getGuardianUserId()).map(FamilyMeetingService::name).orElse("A parent");
        mail.toSchool(m, host == null ? null : host.getEmail(), subject, parent + did + child.getFullName() + ".");
    }

    static String name(User u) {
        String n = (Objects.toString(u.getFirstName(), "") + " " + Objects.toString(u.getLastName(), "")).trim();
        return n.isEmpty() ? "A parent" : n;
    }

    private void person(Student child, UUID staffId) {
        if (people.forChild(child).stream().noneMatch(p -> Objects.equals(p.staffId(), staffId))) {
            throw new BusinessException("You can’t book this person for " + child.getFirstName() + " now. Choose someone else.");
        }
    }

    private ParentMeeting open(Long id) {
        ParentMeeting m = meetings.findByIdAndGuardianUserId(id, family.myUserId())
                .filter(x -> family.myChildren().stream().anyMatch(k -> k.getId().equals(x.getStudentId())))
                .orElseThrow(() -> new ResourceNotFoundException("Meeting not found"));
        if (!MeetingRules.open(MeetingRules.shown(m, MeetingRules.now()))) throw new BusinessException("This meeting is over or was cancelled. Book a new one.");
        return m;
    }

    private MyMeeting one(ParentMeeting m) {
        return view(List.of(m)).get(0);
    }

    private List<MyMeeting> view(List<ParentMeeting> rows) {
        if (rows.isEmpty()) return List.of();
        LocalDateTime now = MeetingRules.now();
        Map<UUID, Staff> hosts = people.staffOf(rows);
        Map<UUID, String> schoolNames = schools.findAllById(rows.stream().map(ParentMeeting::getSchoolId).collect(Collectors.toSet())).stream()
                .collect(Collectors.toMap(School::getId, School::getName));
        Map<UUID, List<Person>> known = new HashMap<>();
        for (Student k : family.myChildren()) if (rows.stream().anyMatch(m -> m.getStudentId().equals(k.getId()))) known.put(k.getId(), people.forChild(k));
        return rows.stream().map(m -> {
            Status s = MeetingRules.shown(m, now);
            Staff host = m.getStaffId() == null ? null : hosts.get(m.getStaffId());
            String role = known.getOrDefault(m.getStudentId(), List.of()).stream().filter(p -> Objects.equals(p.staffId(), m.getStaffId())).map(Person::role)
                    .findFirst().orElse(host == null ? "School office" : "Staff");
            return new MyMeeting(m.getId(), m.getStudentId(), m.getStaffId(), host == null ? MeetingPeople.LEADERS : MeetingPeople.name(host), role, m.getDate(), m.getTime(),
                    MeetingRules.MINUTES, Mode.valueOf(m.getMode()), m.getTopic(), s, MeetingRules.open(s), m.isEndedBySchool(), m.getPlace(),
                    m.getSchoolMessage(), m.getNotes(), schoolNames.get(m.getSchoolId()));
        }).toList();
    }
}
