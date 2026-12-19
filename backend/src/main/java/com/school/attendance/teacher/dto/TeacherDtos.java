package com.school.attendance.teacher.dto;

import com.school.attendance.attendance.dto.AttendanceDtos.DayInfo;
import com.school.attendance.attendance.entity.AttendanceStatus;
import com.school.attendance.user.entity.SchoolSection;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/** The teacher's own pages: home, profile, and the learners of the classes they lead. */
public final class TeacherDtos {

    private TeacherDtos() {}

    public record Profile(UUID staffId, String firstName, String lastName, String staffNumber, String email, String phone,
                          String role, SchoolSection section, String department, String qualification,
                          String trcnNumber, boolean trcnVerified, LocalDate dateOfBirth, String gender,
                          String employmentType, String employmentStatus, LocalDate dateOfEmployment, String school) {}

    /** A class arm the teacher is class teacher of. */
    public record MyClass(UUID armId, String name, SchoolSection section, int learners) {}

    /** Where the term is: school days left (today included), and the next day the school is closed. */
    public record TermInfo(String term, String session, LocalDate start, LocalDate end, int schoolDaysLeft,
                           LocalDate nextBreak, String nextBreakReason) {}

    /** {@code profile} is null when the login has no staff record at this school. */
    public record Home(Profile profile, List<MyClass> classes, DayInfo today, TermInfo term) {}

    public record LearnerRow(UUID studentId, String firstName, String lastName, String admissionNumber, String gender,
                             LocalDate dateOfBirth, AttendanceStatus today, Integer termRate, long absences,
                             String guardianName, String guardianRelationship, String guardianPhone, String guardianEmail,
                             boolean medicalNeeds) {}

    public record ClassLearners(UUID armId, String arm, SchoolSection section, String term, boolean registerTaken,
                                List<LearnerRow> learners) {}
}
