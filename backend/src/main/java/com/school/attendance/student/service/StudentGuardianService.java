package com.school.attendance.student.service;

import com.school.attendance.codeset.service.CodeSetLookupService;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.common.exception.ResourceNotFoundException;
import com.school.attendance.email.service.EmailService;
import com.school.attendance.school.repository.SchoolRepository;
import com.school.attendance.student.dto.StudentActionRequests;
import com.school.attendance.student.dto.StudentResponse.GuardianSummary;
import com.school.attendance.student.entity.Student;
import com.school.attendance.student.entity.StudentGuardian;
import com.school.attendance.student.entity.StudentHistory.Action;
import com.school.attendance.student.repository.StudentGuardianRepository;
import com.school.attendance.student.repository.StudentRepository;
import com.school.attendance.student.service.StudentHistoryRecorder.Changes;
import com.school.attendance.user.entity.User;
import com.school.attendance.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.LocalDateTime;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * A learner's guardians. Guardians are user accounts; this service only moves the
 * learner-guardian links, never deletes an account, and hands access changes to
 * {@link GuardianAccessService}.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class StudentGuardianService {

    static final int MAX_GUARDIANS = 4;

    private final StudentRepository studentRepository;
    private final StudentGuardianRepository linkRepository;
    private final UserRepository userRepository;
    private final SchoolRepository schoolRepository;
    private final GuardianAccountService guardianAccountService;
    private final GuardianAccessService guardianAccessService;
    private final StudentHistoryRecorder history;
    private final CodeSetLookupService codeSetLookupService;
    private final EmailService emailService;

    /** Primary link created at enrollment. */
    void linkOnEnroll(Student s, User guardian, String relationship, Actor actor) {
        linkRepository.save(StudentGuardian.builder()
                .tenantId(s.getTenantId())
                .schoolId(s.getSchoolId())
                .studentId(s.getId())
                .guardianUserId(guardian.getId())
                .relationship(relationship)
                .isPrimary(true)
                .linkedAt(LocalDateTime.now())
                .linkedBy(actor.userId())
                .build());
    }

    /** All links, current first then removed ones (guardian history). */
    @Transactional(readOnly = true)
    public List<GuardianSummary> list(UUID studentId, UUID schoolId) {
        requireStudent(studentId, schoolId, false);
        List<StudentGuardian> links = linkRepository.findByStudentIdOrderByLinkedAtAsc(studentId);
        Map<UUID, User> users = users(links);
        return links.stream()
                .sorted(Comparator.comparing((StudentGuardian l) -> !l.isActive())
                        .thenComparing(l -> !Boolean.TRUE.equals(l.getIsPrimary()))
                        .thenComparing(StudentGuardian::getLinkedAt))
                .map(l -> toSummary(l, users.get(l.getGuardianUserId()), false))
                .toList();
    }

    @Transactional
    public GuardianSummary add(UUID studentId, UUID schoolId, StudentActionRequests.AddGuardian req, Actor actor) {
        return add(studentId, schoolId, req, actor, true);
    }

    /** {@code sendEmail} false: a new login is made but not emailed (learner import). */
    @Transactional
    public GuardianSummary add(UUID studentId, UUID schoolId, StudentActionRequests.AddGuardian req, Actor actor, boolean sendEmail) {
        Student s = requireStudent(studentId, schoolId, true);
        requireRelationship(req.getGuardian().getRelationship(), schoolId);
        List<StudentGuardian> active = linkRepository.findActiveByStudentId(studentId);
        if (active.size() >= MAX_GUARDIANS) {
            throw new BusinessException("A learner can have at most " + MAX_GUARDIANS + " guardians. Remove one first.");
        }

        var account = guardianAccountService.findOrCreate(s.getTenantId(), schoolId, actor.userId(), req.getGuardian(), sendEmail);
        if (active.stream().anyMatch(l -> l.getGuardianUserId().equals(account.user().getId()))) {
            throw new BusinessException(account.user().getFullName() + " is already a guardian of " + s.getFullName() + ".");
        }

        boolean primary = req.isPrimary() || active.isEmpty();
        if (primary) active.forEach(l -> l.setIsPrimary(false));
        StudentGuardian link = linkRepository.save(StudentGuardian.builder()
                .tenantId(s.getTenantId())
                .schoolId(schoolId)
                .studentId(studentId)
                .guardianUserId(account.user().getId())
                .relationship(req.getGuardian().getRelationship())
                .isPrimary(primary)
                .linkedAt(LocalDateTime.now())
                .linkedBy(actor.userId())
                .build());
        if (primary) setPrimaryPointer(s, link, actor);

        history.record(s, Action.GUARDIAN_LINKED,
                "Added " + account.user().getFullName() + " as " + (primary ? "primary " : "") + "guardian"
                        + (account.created() ? (sendEmail ? " (new account, verification email sent)" : " (new account, login not emailed yet)") : ""),
                new Changes().add("relationship", "Relationship", null, link.getRelationship(), "RELATIONSHIP").list(),
                blankToNull(req.getReason()), actor);
        guardianAccessService.sync(List.of(account.user().getId()), s.getTenantId(), schoolId, actor.userId());
        return toSummary(link, account.user(), account.created());
    }

    /** Swaps one guardian for another in one step; the new one takes over the primary flag. */
    @Transactional
    public GuardianSummary replace(UUID studentId, UUID linkId, UUID schoolId,
                                   StudentActionRequests.ReplaceGuardian req, Actor actor) {
        Student s = requireStudent(studentId, schoolId, true);
        StudentGuardian old = requireActiveLink(linkId, studentId);
        requireRelationship(req.getGuardian().getRelationship(), schoolId);

        var account = guardianAccountService.findOrCreate(s.getTenantId(), schoolId, actor.userId(), req.getGuardian());
        UUID newUserId = account.user().getId();
        if (newUserId.equals(old.getGuardianUserId())) {
            throw new BusinessException("That is the same guardian. Use Edit to correct their details instead.");
        }
        if (linkRepository.findActiveByStudentId(studentId).stream().anyMatch(l -> l.getGuardianUserId().equals(newUserId))) {
            throw new BusinessException(account.user().getFullName()
                    + " is already a guardian of this learner. Make them primary and remove the other guardian instead.");
        }

        unlink(old, req.getReason(), actor);
        StudentGuardian link = linkRepository.save(StudentGuardian.builder()
                .tenantId(s.getTenantId())
                .schoolId(schoolId)
                .studentId(studentId)
                .guardianUserId(newUserId)
                .relationship(req.getGuardian().getRelationship())
                .isPrimary(old.getIsPrimary())
                .linkedAt(LocalDateTime.now())
                .linkedBy(actor.userId())
                .build());
        if (Boolean.TRUE.equals(link.getIsPrimary())) setPrimaryPointer(s, link, actor);

        User oldUser = userRepository.findById(old.getGuardianUserId()).orElse(null);
        String oldName = oldUser == null ? "previous guardian" : oldUser.getFullName();
        history.record(s, Action.GUARDIAN_REPLACED,
                "Replaced " + oldName + " with " + account.user().getFullName()
                        + (account.created() ? " (new account, verification email sent)" : ""),
                new Changes()
                        .add("guardian", "Guardian", oldName, account.user().getFullName())
                        .add("relationship", "Relationship", old.getRelationship(), link.getRelationship(), "RELATIONSHIP")
                        .list(),
                req.getReason().trim(), actor);

        guardianAccessService.sync(List.of(old.getGuardianUserId(), newUserId), s.getTenantId(), schoolId, actor.userId());
        if (req.isNotifyRemovedGuardian()) notifyRemoved(oldUser, s);
        return toSummary(link, account.user(), account.created());
    }

    @Transactional
    public void remove(UUID studentId, UUID linkId, UUID schoolId, StudentActionRequests.UnlinkGuardian req, Actor actor) {
        Student s = requireStudent(studentId, schoolId, true);
        StudentGuardian link = requireActiveLink(linkId, studentId);
        if (linkRepository.findActiveByStudentId(studentId).size() <= 1) {
            throw new BusinessException("A learner must have at least one guardian. Use Replace to change this guardian.");
        }
        if (Boolean.TRUE.equals(link.getIsPrimary())) {
            throw new BusinessException("This is the primary guardian. Make another guardian primary first.");
        }
        unlink(link, req.getReason(), actor);

        User user = userRepository.findById(link.getGuardianUserId()).orElse(null);
        history.record(s, Action.GUARDIAN_UNLINKED,
                "Removed " + (user == null ? "a guardian" : user.getFullName()) + " as guardian",
                List.of(), req.getReason().trim(), actor);
        guardianAccessService.sync(List.of(link.getGuardianUserId()), s.getTenantId(), schoolId, actor.userId());
        if (req.isNotifyRemovedGuardian()) notifyRemoved(user, s);
    }

    @Transactional
    public void makePrimary(UUID studentId, UUID linkId, UUID schoolId, Actor actor) {
        Student s = requireStudent(studentId, schoolId, true);
        StudentGuardian link = requireActiveLink(linkId, studentId);
        if (Boolean.TRUE.equals(link.getIsPrimary())) return;

        List<StudentGuardian> active = linkRepository.findActiveByStudentId(studentId);
        UUID previous = active.stream().filter(l -> Boolean.TRUE.equals(l.getIsPrimary()))
                .map(StudentGuardian::getGuardianUserId).findFirst().orElse(null);
        active.forEach(l -> l.setIsPrimary(l.getId().equals(linkId)));
        linkRepository.saveAll(active);
        setPrimaryPointer(s, link, actor);

        Map<UUID, User> users = users(active);
        String from = previous == null || users.get(previous) == null ? null : users.get(previous).getFullName();
        String to = users.get(link.getGuardianUserId()) == null ? null : users.get(link.getGuardianUserId()).getFullName();
        history.record(s, Action.GUARDIAN_PRIMARY_CHANGED, "Made " + to + " the primary guardian",
                new Changes().add("primaryGuardian", "Primary guardian", from, to).list(), null, actor);
    }

    @Transactional
    public GuardianSummary updateRelationship(UUID studentId, UUID linkId, UUID schoolId,
                                              StudentActionRequests.UpdateGuardianLink req, Actor actor) {
        Student s = requireStudent(studentId, schoolId, true);
        StudentGuardian link = requireActiveLink(linkId, studentId);
        requireRelationship(req.getRelationship(), schoolId);
        String before = link.getRelationship();
        link.setRelationship(req.getRelationship());
        linkRepository.save(link);
        if (Boolean.TRUE.equals(link.getIsPrimary())) setPrimaryPointer(s, link, actor);

        User user = userRepository.findById(link.getGuardianUserId()).orElse(null);
        Changes changes = new Changes().add("relationship", "Relationship", before, link.getRelationship(), "RELATIONSHIP");
        if (!changes.isEmpty()) {
            history.record(s, Action.GUARDIAN_UPDATED,
                    "Updated relationship of " + (user == null ? "guardian" : user.getFullName()), changes.list(), null, actor);
        }
        return toSummary(link, user, false);
    }

    /** Corrects the guardian's account details (name, phone, email). */
    @Transactional
    public GuardianSummary updateContact(UUID studentId, UUID linkId, UUID schoolId,
                                         StudentActionRequests.UpdateGuardianContact req, Actor actor) {
        Student s = requireStudent(studentId, schoolId, true);
        StudentGuardian link = requireActiveLink(linkId, studentId);
        User user = userRepository.findById(link.getGuardianUserId())
                .orElseThrow(() -> new ResourceNotFoundException("Guardian account not found"));

        Changes changes = new Changes()
                .add("firstName", "First name", user.getFirstName(), req.getFirstName().trim())
                .add("lastName", "Surname", user.getLastName(), req.getLastName().trim())
                .add("email", "Email (login)", user.getEmail(), req.getEmail().trim().toLowerCase(Locale.ROOT))
                .add("phone", "Phone", user.getPhone(), guardianAccountService.normalizePhone(req.getPhone()));
        if (changes.isEmpty()) return toSummary(link, user, false);
        // One login for all their schools: once the parent has signed in, only they change their details
        if (guardianAccountService.hasSignedIn(user)) {
            throw new BusinessException(user.getFullName() + " has signed in to the parent pages, so their name, phone and email "
                    + "are now theirs to change. Ask them to update their details on their account page.");
        }
        boolean emailChange = changes.list().stream().anyMatch(c -> c.field().equals("email"));
        if (emailChange && blankToNull(req.getReason()) == null) {
            throw new BusinessException("A reason is required to change a guardian's login email.");
        }

        guardianAccountService.updateContact(user, s.getTenantId(), schoolId,
                req.getFirstName(), req.getLastName(), req.getEmail(), req.getPhone());
        history.record(s, Action.GUARDIAN_UPDATED,
                "Updated guardian " + user.getFullName() + ": " + String.join(", ", changes.labels())
                        + (emailChange ? " (verification sent to the new email)" : ""),
                changes.list(), blankToNull(req.getReason()), actor);
        return toSummary(link, user, false);
    }

    // =========================================================================

    private void unlink(StudentGuardian link, String reason, Actor actor) {
        link.setUnlinkedAt(LocalDateTime.now());
        link.setUnlinkedBy(actor.userId());
        link.setUnlinkReason(reason == null ? null : reason.trim());
        link.setIsPrimary(false);
        linkRepository.save(link);
    }

    private void setPrimaryPointer(Student s, StudentGuardian link, Actor actor) {
        s.setGuardianUserId(link.getGuardianUserId());
        s.setGuardianRelationship(link.getRelationship());
        s.setUpdatedBy(actor.userId());
        studentRepository.save(s);
    }

    private Student requireStudent(UUID studentId, UUID schoolId, boolean mustBeActive) {
        Student s = studentRepository.findByIdAndSchoolIdAndDeletedAtIsNull(studentId, schoolId)
                .orElseThrow(() -> new ResourceNotFoundException("Learner not found with id: " + studentId));
        if (mustBeActive && !Student.STATUS_ACTIVE.equals(s.getStatus())) {
            throw new BusinessException(s.getFullName() + " is archived. Restore the learner before changing guardians.");
        }
        return s;
    }

    private StudentGuardian requireActiveLink(UUID linkId, UUID studentId) {
        return linkRepository.findByIdAndStudentId(linkId, studentId)
                .filter(StudentGuardian::isActive)
                .orElseThrow(() -> new ResourceNotFoundException("Guardian link not found for this learner."));
    }

    private void requireRelationship(String code, UUID schoolId) {
        codeSetLookupService.requireValidCode("RELATIONSHIP", code, schoolId, "Guardian relationship");
    }

    private Map<UUID, User> users(Collection<StudentGuardian> links) {
        return userRepository.findAllById(links.stream().map(StudentGuardian::getGuardianUserId).collect(Collectors.toSet()))
                .stream().collect(Collectors.toMap(User::getId, Function.identity()));
    }

    /** Short notice only: no learner details beyond the first name (custody situations). */
    private void notifyRemoved(User user, Student s) {
        if (user == null || user.getEmail() == null) return;
        String school = schoolRepository.findById(s.getSchoolId()).map(x -> x.getName()).orElse("the school");
        String to = user.getEmail();
        String body = "Dear " + user.getFullName() + ",\n\n"
                + "You are no longer listed as a guardian for " + s.getFirstName() + " at " + school + ".\n"
                + "If you believe this is a mistake, please contact the school office.\n\n" + school;
        Runnable send = () -> emailService.sendTextEmail(to, "Guardian access update - " + school, body);
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    send.run();
                }
            });
        } else {
            send.run();
        }
    }

    /** What "Send guardian logins" did: logins emailed, parents who already had theirs, and failures. */
    public record LoginsSent(int sent, int alreadyHad, List<String> failed) {}

    /**
     * Emails the held-back logins (learner import) of these learners' current guardians. A parent
     * linked to several of them gets one email. Parents whose login was already sent are skipped.
     * Each parent is sent on their own, so one failure doesn't stop the others.
     */
    public LoginsSent sendPendingLogins(Collection<UUID> studentIds, UUID schoolId, Actor actor) {
        if (studentIds == null || studentIds.isEmpty()) throw new BusinessException("Choose at least one learner.");
        if (studentIds.size() > 1000) throw new BusinessException("At most 1000 learners at a time.");
        List<Student> students = studentRepository.findAllById(new HashSet<>(studentIds)).stream()
                .filter(st -> schoolId.equals(st.getSchoolId()) && st.getDeletedAt() == null).toList();
        if (students.isEmpty()) throw new ResourceNotFoundException("Learner not found");
        Map<UUID, Student> byId = students.stream().collect(Collectors.toMap(Student::getId, Function.identity()));
        List<StudentGuardian> links = linkRepository.findActiveByStudentIds(byId.keySet());
        Map<UUID, User> users = users(links);
        Map<UUID, List<Student>> childrenOf = new LinkedHashMap<>();
        for (StudentGuardian l : links) childrenOf.computeIfAbsent(l.getGuardianUserId(), k -> new ArrayList<>()).add(byId.get(l.getStudentId()));

        int sent = 0, had = 0;
        List<String> failed = new ArrayList<>();
        for (var e : childrenOf.entrySet()) {
            User u = users.get(e.getKey());
            if (u == null) continue;
            if (!Boolean.TRUE.equals(u.getLoginEmailPending())) { had++; continue; }
            Student first = e.getValue().get(0);
            try {
                guardianAccountService.sendLogin(u, first.getTenantId(), schoolId);
                sent++;
                for (Student child : e.getValue()) {
                    history.record(child, Action.GUARDIAN_UPDATED, "Login emailed to guardian " + u.getFullName() + " (" + u.getEmail() + ")",
                            List.of(), null, actor);
                }
            } catch (RuntimeException ex) {
                log.warn("Could not send the login of guardian {}: {}", u.getId(), ex.getMessage());
                failed.add(u.getFullName() + " (" + u.getEmail() + "): " + (ex.getMessage() == null ? "could not be sent" : ex.getMessage()));
            }
        }
        return new LoginsSent(sent, had, failed);
    }

    public static GuardianSummary toSummary(StudentGuardian l, User u, boolean created) {
        return GuardianSummary.builder()
                .linkId(l.getId())
                .userId(l.getGuardianUserId())
                .primary(Boolean.TRUE.equals(l.getIsPrimary()))
                .linkedAt(l.getLinkedAt())
                .unlinkedAt(l.getUnlinkedAt())
                .unlinkReason(l.getUnlinkReason())
                .fullName(u == null ? null : u.getFullName())
                .email(u == null ? null : u.getEmail())
                .phone(u == null ? null : u.getPhone())
                .relationship(l.getRelationship())
                .emailVerified(u != null && Boolean.TRUE.equals(u.getEmailVerified()))
                .accountCreated(created)
                .managesOwnDetails(u != null && u.getFirstSignedInAt() != null)
                .loginPending(u != null && Boolean.TRUE.equals(u.getLoginEmailPending()))
                .build();
    }

    private static String blankToNull(String v) {
        return v == null || v.isBlank() ? null : v.trim();
    }
}
