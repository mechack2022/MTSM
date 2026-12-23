package com.school.attendance.student.service;

import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.common.exception.ResourceNotFoundException;
import com.school.attendance.classmanagement.entity.ClassArm;
import com.school.attendance.classmanagement.repository.ClassArmRepository;
import com.school.attendance.student.entity.LeavingNotice;
import com.school.attendance.student.entity.Student;
import com.school.attendance.student.repository.LeavingNoticeRepository;
import com.school.attendance.student.repository.StudentRepository;
import com.school.attendance.user.entity.User;
import com.school.attendance.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * "My child has left this school", sent by a parent from the family portal. The school only
 * learns the learner, the parent and their note: never where the child went. One open notice
 * per learner. Archiving the learner closes it; the school may also dismiss it with a note.
 */
@Service
@RequiredArgsConstructor
public class LeavingNoticeService {

    public record Notice(UUID id, UUID studentId, String learnerName, String admissionNumber, String className,
                         String reportedBy, String note, LocalDateTime reportedAt) {}

    private final LeavingNoticeRepository notices;
    private final StudentRepository students;
    private final ClassArmRepository arms;
    private final UserRepository users;

    /** From the family portal; the caller has checked the guardian is linked to this active learner. */
    @Transactional
    public LeavingNotice report(Student s, User guardian, String note) {
        Optional<LeavingNotice> open = notices.findFirstByStudentIdAndStatus(s.getId(), LeavingNotice.OPEN);
        if (open.isPresent()) return open.get();
        String clean = note == null || note.isBlank() ? null : note.trim();
        return notices.save(LeavingNotice.builder().tenantId(s.getTenantId()).schoolId(s.getSchoolId()).studentId(s.getId())
                .guardianUserId(guardian.getId()).note(clean == null ? null : clean.substring(0, Math.min(500, clean.length())))
                .reportedAt(LocalDateTime.now()).status(LeavingNotice.OPEN).build());
    }

    @Transactional(readOnly = true)
    public Optional<LeavingNotice> openFor(UUID studentId) {
        return notices.findFirstByStudentIdAndStatus(studentId, LeavingNotice.OPEN);
    }

    /** Open notices of the school, newest first (learner directory and profile). */
    @Transactional(readOnly = true)
    public List<Notice> open(UUID schoolId) {
        List<LeavingNotice> list = notices.findBySchoolIdAndStatusOrderByReportedAtDesc(schoolId, LeavingNotice.OPEN);
        if (list.isEmpty()) return List.of();
        Map<UUID, Student> kids = students.findAllById(list.stream().map(LeavingNotice::getStudentId).collect(Collectors.toSet()))
                .stream().collect(Collectors.toMap(Student::getId, Function.identity()));
        Map<UUID, User> parents = users.findAllById(list.stream().map(LeavingNotice::getGuardianUserId).collect(Collectors.toSet()))
                .stream().collect(Collectors.toMap(User::getId, Function.identity()));
        Map<UUID, ClassArm> classes = arms.findAllById(kids.values().stream().map(Student::getClassArmId).filter(Objects::nonNull).collect(Collectors.toSet()))
                .stream().collect(Collectors.toMap(ClassArm::getId, Function.identity()));
        return list.stream().filter(n -> kids.containsKey(n.getStudentId())).map(n -> {
            Student s = kids.get(n.getStudentId());
            User p = parents.get(n.getGuardianUserId());
            ClassArm a = s.getClassArmId() == null ? null : classes.get(s.getClassArmId());
            return new Notice(n.getId(), s.getId(), s.getFullName(), s.getAdmissionNumber(), a == null ? null : a.getFullName(),
                    p == null ? null : p.getFullName(), n.getNote(), n.getReportedAt());
        }).toList();
    }

    /** The learner was archived: their open notice is done. */
    @Transactional
    public void closeOnArchive(UUID studentId, UUID by) {
        for (LeavingNotice n : notices.findByStudentIdAndStatus(studentId, LeavingNotice.OPEN)) {
            n.setStatus(LeavingNotice.ARCHIVED);
            n.setClosedAt(LocalDateTime.now());
            n.setClosedBy(by);
            notices.save(n);
        }
    }

    /** The school says the learner hasn't left. A note is required, so the parent's report isn't just ignored. */
    @Transactional
    public void dismiss(UUID id, UUID schoolId, String note, UUID by) {
        LeavingNotice n = notices.findById(id).filter(x -> x.getSchoolId().equals(schoolId))
                .orElseThrow(() -> new ResourceNotFoundException("Notice not found"));
        if (!LeavingNotice.OPEN.equals(n.getStatus())) throw new BusinessException("This notice is already closed.");
        if (note == null || note.isBlank()) throw new BusinessException("Say why the learner hasn't left (for example: the parent confirmed by phone).");
        n.setStatus(LeavingNotice.DISMISSED);
        n.setClosedAt(LocalDateTime.now());
        n.setClosedBy(by);
        n.setCloseNote(note.trim().substring(0, Math.min(500, note.trim().length())));
        notices.save(n);
    }
}
