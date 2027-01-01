package com.school.attendance.familyrequest.service;

import com.school.attendance.attendance.service.SchoolDays;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.common.exception.ResourceNotFoundException;
import com.school.attendance.family.service.FamilyService;
import com.school.attendance.familyrequest.dto.RequestDtos.Entry;
import com.school.attendance.familyrequest.dto.RequestDtos.MyRequest;
import com.school.attendance.familyrequest.dto.RequestDtos.NewRequest;
import com.school.attendance.familyrequest.entity.FamilyRequest;
import com.school.attendance.familyrequest.entity.FamilyRequestEntry;
import com.school.attendance.familyrequest.repository.FamilyRequestEntryRepository;
import com.school.attendance.familyrequest.repository.FamilyRequestRepository;
import com.school.attendance.familyrequest.service.RequestRules.Status;
import com.school.attendance.familyrequest.service.RequestRules.Type;
import com.school.attendance.security.TenantContext;
import com.school.attendance.storage.service.ImageCategory;
import com.school.attendance.storage.service.StorageService;
import com.school.attendance.student.entity.Student;
import com.school.attendance.user.entity.User;
import com.school.attendance.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * The parent's Requests & Applications page. A parent sees only what they sent themselves (not the other
 * parent's), about a child still linked to them; anything else is "not found".
 */
@Service
@RequiredArgsConstructor
@Transactional
public class FamilyRequestService {

    private final FamilyService family;
    private final FamilyRequestRepository requests;
    private final FamilyRequestEntryRepository entries;
    private final UserRepository users;
    private final TenantContext context;
    private final StorageService storage;
    private final RequestMail mail;

    @Transactional(readOnly = true)
    public List<MyRequest> list() {
        List<UUID> kids = family.myChildren().stream().map(Student::getId).toList();
        if (kids.isEmpty()) return List.of();
        return view(requests.findByGuardianUserIdAndStudentIdInOrderByLastActivityAtDesc(family.myUserId(), kids));
    }

    public MyRequest send(NewRequest n) {
        Student child = family.myChild(n.childId());
        User me = me();
        Instant now = Instant.now();
        if (requests.countByGuardianUserIdAndCreatedAtAfter(me.getId(), now.minus(Duration.ofDays(1))) >= RequestRules.NEW_A_DAY) {
            throw new BusinessException("You have sent " + RequestRules.NEW_A_DAY + " requests in the last day. Write on one you already sent, or call the school.");
        }
        Type type = n.type();
        RequestRules.checkDates(type, n.from(), n.to(), n.time(), SchoolDays.today());
        LocalDate from = type.dated() ? n.from() : null;
        LocalDate to = type == Type.ABSENCE ? n.to() : from;
        var time = type == Type.EARLY_PICKUP ? n.time() : null;
        FamilyRequest r = requests.save(FamilyRequest.builder()
                .tenantId(child.getTenantId()).schoolId(child.getSchoolId()).studentId(child.getId()).guardianUserId(me.getId())
                .type(type.name()).title(RequestRules.title(type, n.details(), from, to, time)).details(n.details().trim())
                .fromDate(from).toDate(to).pickupTime(time).imageKey(checkedImage(n.imageKey()))
                .status(Status.SUBMITTED.name()).createdAt(now).lastActivityAt(now).guardianSeenAt(now).build());
        add(r, me, Status.SUBMITTED, null, now);
        mail.toSchool(r, name(me), child.getFullName(), "New request");
        return view(List.of(r)).get(0);
    }

    public MyRequest write(Long id, String body) {
        FamilyRequest r = own(id);
        requireOpen(r);
        User me = me();
        act(r, me, null, body.trim());
        mail.toSchool(r, name(me), family.myChild(r.getStudentId()).getFullName(), "New message on request");
        return view(List.of(r)).get(0);
    }

    /** They no longer need it, or the trip is off. */
    public MyRequest cancel(Long id) {
        FamilyRequest r = own(id);
        requireOpen(r);
        User me = me();
        boolean schoolHadSeenIt = r.isSchoolActedLast() || !Status.SUBMITTED.name().equals(r.getStatus());
        r.setStatus(Status.CANCELLED.name());
        act(r, me, Status.CANCELLED, null);
        if (schoolHadSeenIt) mail.toSchool(r, name(me), family.myChild(r.getStudentId()).getFullName(), "Cancelled request");
        return view(List.of(r)).get(0);
    }

    public void seen(Long id) {
        requests.markSeen(own(id).getId(), family.myUserId(), Instant.now());
    }

    private void act(FamilyRequest r, User me, Status status, String body) {
        Instant now = Instant.now();
        add(r, me, status, body, now);
        r.setLastActivityAt(now);
        r.setSchoolActedLast(false);
        r.setGuardianSeenAt(now);
    }

    private void add(FamilyRequest r, User me, Status status, String body, Instant now) {
        entries.save(FamilyRequestEntry.builder().requestId(r.getId()).happenedAt(now).fromSchool(false).note(false)
                .status(status == null ? null : status.name()).authorName(name(me)).body(body).build());
    }

    private static void requireOpen(FamilyRequest r) {
        if (!RequestRules.open(r, SchoolDays.today())) throw new BusinessException("This request is finished. Send a new one, and mention #" + r.getId() + ".");
    }

    private FamilyRequest own(Long id) {
        FamilyRequest r = requests.findByIdAndGuardianUserId(id, family.myUserId()).orElseThrow(() -> new ResourceNotFoundException("Request not found"));
        if (family.myChildren().stream().noneMatch(k -> k.getId().equals(r.getStudentId()))) throw new ResourceNotFoundException("Request not found");
        return r;
    }

    /** It was uploaded under the guardian's own session, whichever school the child is in. */
    private String checkedImage(String key) {
        if (key == null || key.isBlank()) return null;
        UUID tenant = context.getCurrentTenantId().orElseThrow(() -> new BusinessException("Your session is not linked to a school. Sign in again."));
        storage.requireOwnedObject(key.trim(), tenant, context.getCurrentSchoolId().orElse(null), ImageCategory.FAMILY_REQUEST);
        return key.trim();
    }

    private List<MyRequest> view(List<FamilyRequest> rows) {
        if (rows.isEmpty()) return List.of();
        LocalDate today = SchoolDays.today();
        Map<Long, List<Entry>> steps = entries.findByRequestIdInAndNoteFalseOrderByHappenedAtAsc(rows.stream().map(FamilyRequest::getId).toList()).stream()
                .collect(Collectors.groupingBy(FamilyRequestEntry::getRequestId, Collectors.mapping(FamilyRequestService::toEntry, Collectors.toList())));
        return rows.stream().map(r -> new MyRequest(r.getId(), Type.valueOf(r.getType()), r.getStudentId(), r.getTitle(), r.getDetails(),
                r.getFromDate(), r.getToDate(), r.getPickupTime(), storage.presignedUrl(r.getImageKey()), Status.valueOf(r.getStatus()),
                RequestRules.open(r, today), r.getCreatedAt(), r.getLastActivityAt(),
                r.isSchoolActedLast() && r.getLastActivityAt().isAfter(r.getGuardianSeenAt()), steps.getOrDefault(r.getId(), List.of()))).toList();
    }

    static Entry toEntry(FamilyRequestEntry e) {
        return new Entry(e.getId(), e.getHappenedAt(), e.isFromSchool(), e.isNote(), e.getStatus() == null ? null : Status.valueOf(e.getStatus()),
                e.getAuthorName(), e.getAuthorTitle(), e.getBody());
    }

    static String name(User u) {
        String n = ((u.getFirstName() == null ? "" : u.getFirstName()) + " " + (u.getLastName() == null ? "" : u.getLastName())).trim();
        return n.isEmpty() ? "A parent" : n;
    }

    private User me() {
        return users.findById(family.myUserId()).orElseThrow();
    }
}
