package com.school.attendance.meeting.service;

import com.school.attendance.attendance.service.AttendanceEvents;
import com.school.attendance.attendance.service.SchoolDays;
import com.school.attendance.audit.enums.AuditLogCategory;
import com.school.attendance.classmanagement.entity.ClassArm;
import com.school.attendance.classmanagement.repository.ClassArmRepository;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.common.exception.ResourceNotFoundException;
import com.school.attendance.family.entity.GuardianSettings;
import com.school.attendance.family.repository.GuardianSettingsRepository;
import com.school.attendance.meeting.dto.MeetingDtos.Answer;
import com.school.attendance.meeting.dto.MeetingDtos.FreeDay;
import com.school.attendance.meeting.dto.MeetingDtos.SchoolMeeting;
import com.school.attendance.meeting.entity.ParentMeeting;
import com.school.attendance.meeting.repository.ParentMeetingRepository;
import com.school.attendance.meeting.service.MeetingRules.Action;
import com.school.attendance.meeting.service.MeetingRules.Mode;
import com.school.attendance.meeting.service.MeetingRules.Status;
import com.school.attendance.school.repository.SchoolRepository;
import com.school.attendance.security.TenantContext;
import com.school.attendance.student.entity.Student;
import com.school.attendance.student.repository.StudentGuardianRepository;
import com.school.attendance.student.repository.StudentRepository;
import com.school.attendance.user.entity.Staff;
import com.school.attendance.user.entity.User;
import com.school.attendance.user.repository.StaffRepository;
import com.school.attendance.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Meetings from the school's side. Staff see and answer the ones asked with them; the School Admin,
 * Principal and Head Teacher see every one at their school and can answer for a colleague.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class SchoolMeetingService {

    private final ParentMeetingRepository meetings;
    private final MeetingPeople people;
    private final StaffRepository staff;
    private final StudentRepository students;
    private final StudentGuardianRepository links;
    private final ClassArmRepository classArms;
    private final UserRepository users;
    private final GuardianSettingsRepository settings;
    private final SchoolRepository schools;
    private final TenantContext context;
    private final MeetingMail mail;
    private final AttendanceEvents events;

    @Transactional(readOnly = true)
    public List<SchoolMeeting> list() {
        LocalDate from = SchoolDays.today().minusMonths(MeetingRules.KEPT_MONTHS);
        if (leader()) return view(meetings.findBySchoolIdAndDateGreaterThanEqualOrderByDateAscTimeAsc(school(), from));
        return myStaffId().map(id -> view(meetings.findBySchoolIdAndStaffIdAndDateGreaterThanEqualOrderByDateAscTimeAsc(school(), id, from))).orElse(List.of());
    }

    /** Other times both sides are free, to suggest. */
    @Transactional(readOnly = true)
    public List<FreeDay> times(Long id) {
        ParentMeeting m = own(id);
        return people.free(m.getTenantId(), m.getSchoolId(), m.getStaffId(), m.getGuardianUserId());
    }

    public SchoolMeeting answer(Long id, Answer a) {
        ParentMeeting m = own(id);
        if (!MeetingRules.actions(m, MeetingRules.now()).contains(a.action())) {
            throw new BusinessException("This meeting has changed, so that can’t be done any more. Refresh the page to see the latest.");
        }
        String message = a.message() == null || a.message().isBlank() ? null : a.message().trim();
        if (a.action() != Action.NOTES && message != null && message.length() > 1000) throw new BusinessException("Keep the message under 1,000 letters.");
        Mode mode = Mode.valueOf(m.getMode());
        String was = MeetingMail.when(m), who = host(m).map(MeetingPeople::name).orElse("the school’s leaders"), headline;
        switch (a.action()) {
            case CONFIRM -> {
                m.setPlace(MeetingRules.place(mode, a.place()));
                m.setStatus(Status.CONFIRMED.name());
                headline = "Your meeting with " + who + " is confirmed: " + was + "." + how(m, mode);
            }
            case SUGGEST -> {
                if (a.date() == null || a.time() == null) throw new BusinessException("Choose the day and time you suggest.");
                m.setPlace(MeetingRules.place(mode, a.place()));
                people.requireFree(m.getTenantId(), m.getSchoolId(), m.getStaffId(), m.getGuardianUserId(), a.date(), a.time());
                m.setDate(a.date());
                m.setTime(a.time());
                m.setStatus(Status.PROPOSED.name());
                headline = "The school suggests another time for your meeting with " + who + ": " + MeetingMail.when(m) + ", instead of " + was
                        + ". Open your meetings to accept it or choose another.";
            }
            case DECLINE, CANCEL -> {
                boolean off = a.action() == Action.CANCEL;
                if (message == null) throw new BusinessException(off ? "Tell the parent why it is cancelled." : "Tell the parent why, or suggest another time.");
                m.setStatus((off ? Status.CANCELLED : Status.DECLINED).name());
                m.setEndedBySchool(true);
                headline = "Your meeting with " + who + " on " + was + (off ? " is cancelled." : " can’t take place.");
            }
            default -> {
                if (message == null) throw new BusinessException("Write what you agreed.");
                headline = "Notes from your meeting with " + who + " on " + was + ":";
            }
        }
        if (a.action() == Action.NOTES) m.setNotes(message);
        else m.setSchoolMessage(message);
        m.setAnsweredBy(myName());
        m.setUpdatedAt(Instant.now());
        emailParent(m, headline, message);
        tellColleague(m, a.action());
        events.audit(m.getTenantId(), m.getSchoolId(), m.getStudentId(), "Meeting #" + m.getId(), "ParentMeeting", switch (a.action()) {
            case CONFIRM -> "Parent meeting confirmed";
            case SUGGEST -> "Another meeting time suggested";
            case DECLINE -> "Parent meeting declined";
            case CANCEL -> "Parent meeting cancelled";
            case NOTES -> "Parent meeting notes shared";
        }, "Meeting #" + m.getId() + " with " + who + ", " + MeetingMail.when(m) + ".", UUID.fromString(me()), myName(), myTitle(), AuditLogCategory.AUDIT_TRAIL);
        return view(List.of(m)).get(0);
    }

    private static String how(ParentMeeting m, Mode mode) {
        return switch (mode) {
            case PHONE -> " The school will call you.";
            case VIDEO -> " Join here: " + m.getPlace();
            case IN_PERSON -> m.getPlace() == null ? " It is at the school." : " Where: " + m.getPlace() + ".";
        };
    }

    private void emailParent(ParentMeeting m, String headline, String message) {
        if (!linked(List.of(m)).contains(m.getId())) return;
        if (!settings.findById(m.getGuardianUserId()).map(GuardianSettings::wantsRequestEmails).orElse(true)) return;
        users.findById(m.getGuardianUserId()).filter(u -> u.getDeletedAt() == null && u.getEmail() != null && !u.getEmail().isBlank()).ifPresent(u ->
                mail.toParent(m, u.getEmail(), u.getFirstName(), schools.findById(m.getSchoolId()).map(s -> s.getName().trim()).orElse("The school"), headline, message, myName()));
    }

    /** A leader answered for them: they have to know where to be. */
    private void tellColleague(ParentMeeting m, Action did) {
        if (did == Action.NOTES || m.getStaffId() == null || myStaffId().filter(m.getStaffId()::equals).isPresent()) return;
        host(m).map(Staff::getEmail).ifPresent(to -> mail.toSchool(m, to, "Your meeting with a parent", myName() + switch (did) {
            case CONFIRM -> " confirmed this meeting for you.";
            case SUGGEST -> " suggested this time to the parent for you.";
            case DECLINE -> " declined this meeting for you.";
            default -> " cancelled this meeting for you.";
        }));
    }

    private Optional<Staff> host(ParentMeeting m) {
        return m.getStaffId() == null ? Optional.empty() : staff.findById(m.getStaffId());
    }

    private List<SchoolMeeting> view(List<ParentMeeting> rows) {
        if (rows.isEmpty()) return List.of();
        LocalDateTime now = MeetingRules.now();
        Map<UUID, Student> kids = byId(students.findAllById(rows.stream().map(ParentMeeting::getStudentId).collect(Collectors.toSet())), Student::getId);
        Map<UUID, User> parents = byId(users.findAllById(rows.stream().map(ParentMeeting::getGuardianUserId).collect(Collectors.toSet())), User::getId);
        Map<UUID, String> arms = classArms.findBySchoolIdAndDeletedAtIsNull(rows.get(0).getSchoolId()).stream().collect(Collectors.toMap(ClassArm::getId, ClassArm::getFullName));
        Map<UUID, Staff> hosts = people.staffOf(rows);
        Set<Long> linked = linked(rows);
        boolean leader = leader();
        UUID mine = myStaffId().orElse(null);
        return rows.stream().map(m -> {
            Student s = kids.get(m.getStudentId());
            User p = parents.get(m.getGuardianUserId());
            Staff host = m.getStaffId() == null ? null : hosts.get(m.getStaffId());
            Status status = MeetingRules.shown(m, now);
            boolean still = linked.contains(m.getId());
            return new SchoolMeeting(m.getId(), host == null ? MeetingPeople.LEADERS : MeetingPeople.name(host), m.getStaffId() == null ? leader : m.getStaffId().equals(mine),
                    m.getDate(), m.getTime(), MeetingRules.MINUTES, Mode.valueOf(m.getMode()), m.getTopic(), status, MeetingRules.open(status), m.getPlace(),
                    m.getSchoolMessage(), m.getNotes(), m.getAnsweredBy(), m.getCreatedAt(), m.getStudentId(), s == null ? "A learner" : s.getFullName(),
                    s == null || s.getSchoolSection() == null ? null : s.getSchoolSection().name(), s == null || s.getClassArmId() == null ? null : arms.get(s.getClassArmId()),
                    p == null ? "A parent" : FamilyMeetingService.name(p), still && p != null ? p.getPhone() : null, still,
                    MeetingRules.actions(m, now).stream().sorted().toList());
        }).toList();
    }

    /** Meetings whose parent is still linked to the child: only then is their phone shown and are they emailed. */
    private Set<Long> linked(List<ParentMeeting> rows) {
        Set<String> open = links.findActiveByStudentIds(rows.stream().map(ParentMeeting::getStudentId).collect(Collectors.toSet())).stream()
                .map(l -> key(l.getStudentId(), l.getGuardianUserId())).collect(Collectors.toSet());
        return rows.stream().filter(m -> open.contains(key(m.getStudentId(), m.getGuardianUserId()))).map(ParentMeeting::getId).collect(Collectors.toSet());
    }

    private static String key(UUID student, UUID guardian) {
        return student + "/" + guardian;
    }

    private static <T> Map<UUID, T> byId(List<T> rows, Function<T, UUID> id) {
        return rows.stream().collect(Collectors.toMap(id, Function.identity()));
    }

    /** A colleague's meeting is "not found" for anyone but the school's leaders. */
    private ParentMeeting own(Long id) {
        return meetings.findByIdAndSchoolId(id, school())
                .filter(m -> leader() || (m.getStaffId() != null && myStaffId().filter(m.getStaffId()::equals).isPresent()))
                .orElseThrow(() -> new ResourceNotFoundException("Meeting not found"));
    }

    private boolean leader() {
        return context.hasRole("SCHOOL_ADMIN") || context.hasRole("PRINCIPAL") || context.hasRole("HEAD_TEACHER");
    }

    /** staff.user_id holds the login's id. */
    private Optional<UUID> myStaffId() {
        return staff.findByUserIdAndDeletedAtIsNull(UUID.fromString(me())).filter(s -> s.getSchoolId().equals(school())).map(Staff::getId);
    }

    private UUID school() {
        return context.getCurrentSchoolId().orElseThrow(() -> new BusinessException("Your session is not linked to a school."));
    }

    private String me() {
        return context.getCurrentUserId().orElseThrow(() -> new BusinessException("Sign in again to continue."));
    }

    private String myName() {
        String name = context.getAuthentication().map(a -> a.getPrincipal() instanceof Jwt jwt ? jwt.getClaimAsString("name") : null).orElse(null);
        return name != null && !name.isBlank() ? name : context.getCurrentUsername().orElse("The school");
    }

    private String myTitle() {
        return context.hasRole("PRINCIPAL") ? "Principal" : context.hasRole("HEAD_TEACHER") ? "Head Teacher" : context.hasRole("SCHOOL_ADMIN") ? "School Admin" : "Staff";
    }
}
