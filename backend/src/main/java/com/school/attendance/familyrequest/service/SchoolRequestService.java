package com.school.attendance.familyrequest.service;

import com.school.attendance.attendance.service.AttendanceEvents;
import com.school.attendance.attendance.service.SchoolDays;
import com.school.attendance.audit.enums.AuditLogCategory;
import com.school.attendance.classmanagement.entity.ClassArm;
import com.school.attendance.classmanagement.repository.ClassArmRepository;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.common.exception.ResourceNotFoundException;
import com.school.attendance.family.entity.GuardianSettings;
import com.school.attendance.family.repository.GuardianSettingsRepository;
import com.school.attendance.familyrequest.dto.RequestDtos.Answer;
import com.school.attendance.familyrequest.dto.RequestDtos.SchoolRequest;
import com.school.attendance.familyrequest.dto.RequestDtos.SchoolRequestDetail;
import com.school.attendance.familyrequest.entity.FamilyRequest;
import com.school.attendance.familyrequest.entity.FamilyRequestEntry;
import com.school.attendance.familyrequest.repository.FamilyRequestEntryRepository;
import com.school.attendance.familyrequest.repository.FamilyRequestRepository;
import com.school.attendance.familyrequest.service.RequestRules.Status;
import com.school.attendance.familyrequest.service.RequestRules.Type;
import com.school.attendance.school.repository.SchoolRepository;
import com.school.attendance.security.TenantContext;
import com.school.attendance.storage.service.StorageService;
import com.school.attendance.student.entity.Student;
import com.school.attendance.student.repository.StudentGuardianRepository;
import com.school.attendance.student.repository.StudentRepository;
import com.school.attendance.user.entity.User;
import com.school.attendance.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Parents' requests from the school's side: the School Admin, Principal and Head Teacher answer them. */
@Service
@RequiredArgsConstructor
@Transactional
public class SchoolRequestService {

    private final FamilyRequestRepository requests;
    private final FamilyRequestEntryRepository entries;
    private final StudentRepository students;
    private final StudentGuardianRepository links;
    private final ClassArmRepository classArms;
    private final UserRepository users;
    private final GuardianSettingsRepository settings;
    private final SchoolRepository schools;
    private final StorageService storage;
    private final TenantContext context;
    private final RequestMail mail;
    private final AttendanceEvents events;

    @Transactional(readOnly = true)
    public List<SchoolRequest> list() {
        return view(requests.forSchool(school(), Instant.now().minus(RequestRules.SHOWN_FOR)));
    }

    @Transactional(readOnly = true)
    public SchoolRequestDetail get(Long id) {
        return detail(own(id));
    }

    public SchoolRequestDetail answer(Long id, Answer a) {
        FamilyRequest r = own(id);
        String body = a.body() == null || a.body().isBlank() ? null : a.body().trim();
        Status to = a.status();
        if (a.note()) {
            if (to != null) throw new BusinessException("A private note can't change the status.");
            if (body == null) throw new BusinessException("Write the note.");
            add(r, true, null, body, Instant.now());
            return detail(r);
        }
        if (to == null && body == null) throw new BusinessException("Write a message or choose a status.");
        if (to != null && !RequestRules.next(r).contains(to)) {
            throw new BusinessException("This request is " + Status.valueOf(r.getStatus()).label.toLowerCase() + ", so it can't be marked \"" + to.label + "\". Open it again to see the latest.");
        }
        if (to == null && Status.CANCELLED.name().equals(r.getStatus())) throw new BusinessException("The parent cancelled this request.");
        if (to == Status.DECLINED && body == null) throw new BusinessException("Tell the parent why it is declined.");

        // Answering a new one is already handling it
        if (to == null && Status.SUBMITTED.name().equals(r.getStatus())) to = Status.IN_REVIEW;
        Instant now = Instant.now();
        add(r, false, to, body, now);
        if (to != null) r.setStatus(to.name());
        r.setLastActivityAt(now);
        r.setSchoolActedLast(true);
        emailParent(r, a.status(), body);
        if (a.status() != null) {
            events.audit(r.getTenantId(), r.getSchoolId(), r.getStudentId(), "Request #" + r.getId(), "FamilyRequest", "Parent request " + to.label.toLowerCase(),
                    Type.valueOf(r.getType()).label + ", request #" + r.getId() + ".", UUID.fromString(me()), myName(), myTitle(), AuditLogCategory.AUDIT_TRAIL);
        }
        return detail(r);
    }

    private void emailParent(FamilyRequest r, Status to, String body) {
        // "Being handled" on its own shows in the app; it isn't worth an email
        if (body == null && to == Status.IN_REVIEW) return;
        if (!linked(r) || !settings.findById(r.getGuardianUserId()).map(GuardianSettings::wantsRequestEmails).orElse(true)) return;
        users.findById(r.getGuardianUserId()).filter(u -> u.getDeletedAt() == null && u.getEmail() != null && !u.getEmail().isBlank()).ifPresent(u -> {
            String what = "\"" + r.getTitle() + "\" (#" + r.getId() + ")";
            String headline = to == null || to == Status.IN_REVIEW ? "The school answered your request " + what + "." : "Your request " + what + " is now: " + to.label + ".";
            String school = schools.findById(r.getSchoolId()).map(s -> s.getName().trim()).orElse("The school");
            mail.toParent(r, u.getEmail(), u.getFirstName(), school, headline, body, myName() + ", " + myTitle());
        });
    }

    private void add(FamilyRequest r, boolean note, Status status, String body, Instant now) {
        entries.save(FamilyRequestEntry.builder().requestId(r.getId()).happenedAt(now).fromSchool(true).note(note)
                .status(status == null ? null : status.name()).authorName(myName()).authorTitle(myTitle()).body(body).build());
    }

    private SchoolRequestDetail detail(FamilyRequest r) {
        Student s = students.findById(r.getStudentId()).orElse(null);
        // A parent no longer linked to the child is no longer this school's contact
        Optional<User> parent = linked(r) ? users.findById(r.getGuardianUserId()) : Optional.empty();
        return new SchoolRequestDetail(view(List.of(r)).get(0), r.getDetails(), r.getPickupTime(), storage.presignedUrl(r.getImageKey()),
                s == null ? null : s.getAdmissionNumber(), parent.isPresent(), parent.map(User::getPhone).orElse(null), parent.map(User::getEmail).orElse(null),
                RequestRules.next(r).stream().sorted().toList(),
                entries.findByRequestIdOrderByHappenedAtAsc(r.getId()).stream().map(FamilyRequestService::toEntry).toList());
    }

    private boolean linked(FamilyRequest r) {
        return links.findActiveByStudentId(r.getStudentId()).stream().anyMatch(l -> l.getGuardianUserId().equals(r.getGuardianUserId()));
    }

    private List<SchoolRequest> view(List<FamilyRequest> rows) {
        if (rows.isEmpty()) return List.of();
        Map<UUID, Student> kids = byId(students.findAllById(rows.stream().map(FamilyRequest::getStudentId).collect(Collectors.toSet())), Student::getId);
        Map<UUID, User> parents = byId(users.findAllById(rows.stream().map(FamilyRequest::getGuardianUserId).collect(Collectors.toSet())), User::getId);
        Map<UUID, String> arms = classArms.findBySchoolIdAndDeletedAtIsNull(rows.get(0).getSchoolId()).stream().collect(Collectors.toMap(ClassArm::getId, ClassArm::getFullName));
        LocalDate today = SchoolDays.today();
        return rows.stream().map(r -> {
            Student s = kids.get(r.getStudentId());
            User p = parents.get(r.getGuardianUserId());
            boolean open = RequestRules.open(r, today);
            return new SchoolRequest(r.getId(), Type.valueOf(r.getType()), r.getTitle(), Status.valueOf(r.getStatus()), open, open && !r.isSchoolActedLast(),
                    r.getFromDate(), r.getToDate(), r.getCreatedAt(), r.getLastActivityAt(), r.getStudentId(), s == null ? "A learner" : s.getFullName(),
                    s == null || s.getSchoolSection() == null ? null : s.getSchoolSection().name(),
                    s == null || s.getClassArmId() == null ? null : arms.get(s.getClassArmId()), p == null ? "A parent" : FamilyRequestService.name(p));
        }).toList();
    }

    private static <T> Map<UUID, T> byId(List<T> rows, Function<T, UUID> id) {
        return rows.stream().collect(Collectors.toMap(id, Function.identity()));
    }

    private FamilyRequest own(Long id) {
        return requests.findByIdAndSchoolId(id, school()).orElseThrow(() -> new ResourceNotFoundException("Request not found"));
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
        return context.hasRole("PRINCIPAL") ? "Principal" : context.hasRole("HEAD_TEACHER") ? "Head Teacher" : "School Admin";
    }
}
