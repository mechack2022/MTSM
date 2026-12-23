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

    /** A new learner: counted in their class from the start of the term they join (late registration still counts). */
    public void enrolled(Student s, LocalDate termStart, UUID actorId) {
        LocalDate today = SchoolDays.today();
        LocalDate start = termStart != null && termStart.isBefore(today) ? termStart : today;
        repo.save(LearnerPlacement.builder().tenantId(s.getTenantId()).schoolId(s.getSchoolId()).studentId(s.getId())
                .sessionId(s.getAcademicSessionId()).classArmId(s.getClassArmId()).startDate(start).reason(Reason.ENROLLED)
                .createdBy(actorId).build());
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
