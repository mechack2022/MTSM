package com.school.attendance.student.service;

import com.school.attendance.attendance.service.SchoolDays;
import com.school.attendance.student.entity.LearnerPlacement;
import com.school.attendance.student.entity.LearnerPlacement.Reason;
import com.school.attendance.student.entity.Student;
import com.school.attendance.student.repository.LearnerPlacementRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/** Keeps each learner's class-by-date record, and answers "who was in this class on that day". */
@Service
@RequiredArgsConstructor
public class LearnerPlacements {

    private final LearnerPlacementRepository repo;

    /** Closes any open placement today and opens one in the learner's current arm. */
    public void moveToday(Student s, Reason reason, UUID actorId) {
        LocalDate today = SchoolDays.today();
        close(s.getId(), today);
        repo.save(LearnerPlacement.builder().tenantId(s.getTenantId()).schoolId(s.getSchoolId()).studentId(s.getId())
                .sessionId(s.getAcademicSessionId()).classArmId(s.getClassArmId()).startDate(today).reason(reason)
                .createdBy(actorId).build());
    }

    /**
     * A new learner: in their class from the day they are enrolled (or the term's first day, when
     * enrolled before it starts). Never earlier: registers, rates and "not recorded" days count a
     * learner only from the day they joined.
     */
    public void enrolled(Student s, LocalDate termStart, UUID actorId) {
        enrolled(s, termStart, null, actorId);
    }

    /** {@code since}: an existing learner's day in class, already checked ({@link #requireSince}); null = the usual start. */
    public void enrolled(Student s, LocalDate termStart, LocalDate since, UUID actorId) {
        LocalDate start = since != null ? since : startFor(termStart, SchoolDays.today());
        repo.save(LearnerPlacement.builder().tenantId(s.getTenantId()).schoolId(s.getSchoolId()).studentId(s.getId())
                .sessionId(s.getAcademicSessionId()).classArmId(s.getClassArmId()).startDate(start).reason(Reason.ENROLLED)
                .createdBy(actorId).build());
    }

    /** The first day a new learner is in their class: the enrolment day, or the term's first day if that is later. */
    static LocalDate startFor(LocalDate termStart, LocalDate today) {
        return termStart != null && termStart.isAfter(today) ? termStart : today;
    }

    /**
     * The "in class since" rules for an existing learner: in the term they join, from its first day,
     * and not after {@code latest} (today at enrolment; the enrolment day when corrected later).
     */
    public static void requireSince(LocalDate since, LocalDate termStart, LocalDate termEnd, LocalDate latest) {
        java.time.format.DateTimeFormatter d = java.time.format.DateTimeFormatter.ofPattern("d MMM yyyy", java.util.Locale.ENGLISH);
        if (termStart != null && since.isBefore(termStart)) {
            throw new com.school.attendance.common.exception.FieldValidationException(java.util.Map.of("classStartDate",
                    "The start date can't be before the term began (" + termStart.format(d) + "). Earlier attendance stays in the school's old records."));
        }
        if (since.isAfter(latest) || (termEnd != null && since.isAfter(termEnd))) {
            throw new com.school.attendance.common.exception.FieldValidationException(java.util.Map.of("classStartDate",
                    "The start date can't be after " + (termEnd != null && termEnd.isBefore(latest) ? termEnd : latest).format(d) + "."));
        }
    }

    /** All of a learner's placements, earliest first. */
    public List<com.school.attendance.student.entity.LearnerPlacement> of(UUID schoolId, UUID studentId) {
        return repo.findBySchoolIdAndStudentId(schoolId, studentId).stream()
                .sorted(java.util.Comparator.comparing(com.school.attendance.student.entity.LearnerPlacement::getStartDate)).toList();
    }

    /** Moves the start of a learner's only placement (an existing learner's "in class since"). */
    public void moveStart(com.school.attendance.student.entity.LearnerPlacement p, LocalDate start) {
        p.setStartDate(start);
        repo.save(p);
    }

    /** The learner leaves their class today (archived or deleted). */
    public void leaveToday(UUID studentId) {
        close(studentId, SchoolDays.today());
    }

    /** The learners in an arm on a date. */
    public List<Student> learnersOn(UUID schoolId, UUID armId, LocalDate on) {
        return repo.learnersOn(schoolId, armId, on);
    }

    /**
     * The day a term's class lists are read on: today while the term runs, its last day once it
     * has ended, and its first day before it starts.
     */
    public static LocalDate listDate(LocalDate termStart, LocalDate termEnd) {
        LocalDate today = SchoolDays.today();
        if (today.isBefore(termStart)) return termStart;
        return today.isAfter(termEnd) ? termEnd : today;
    }

    private void close(UUID studentId, LocalDate on) {
        for (LearnerPlacement p : repo.findOpen(studentId)) {
            p.setEndDate(on.isBefore(p.getStartDate()) ? p.getStartDate() : on);
            repo.save(p);
        }
    }
}
