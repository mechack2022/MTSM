package com.school.attendance.family.dto;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/**
 * What the parent and guardian pages read. Values are ready to show: code-set codes are
 * turned into the school's labels, state and LGA ids into names. Fields the school has
 * not filled in are null (lists are empty).
 */
public final class FamilyDtos {

    private FamilyDtos() {}

    /** One of the signed-in guardian's children: enough for the child switcher and banners. */
    public record ChildSummary(
            UUID id,
            String firstName,
            String lastName,
            String fullName,
            String gender,
            LocalDate dateOfBirth,
            String photoUrl,
            String admissionNumber,
            UUID schoolId,
            String schoolName,
            /** Early Years, Primary, Junior Secondary, Senior Secondary */
            String section,
            UUID classArmId,
            /** e.g. "JSS 2 Gold" */
            String classArm,
            /** How the signed-in guardian is related to this child, e.g. Mother */
            String relationship,
            /** True when the signed-in guardian is this child's main contact */
            boolean primaryContact,
            /** When the guardian told this school the child has left (still open), else null */
            java.time.LocalDateTime leavingReportedAt,
            /**
             * Other children of this guardian, at another school, with the same name and date of
             * birth: maybe the same child enrolled twice after a move. Only the parent sees this.
             */
            List<UUID> possiblySameAs) {}

    /** What the parent takes to a new school: the child's details from this school, at the parent's request. */
    public record TransferPack(
            ChildSummary child,
            About about,
            SchoolDetails school,
            Health health,
            TermGlance term,
            /** Report cards this school emailed to the family (the parent attaches them) */
            List<ReportCardSent> reportCards,
            java.time.LocalDateTime generatedAt) {}

    public record ReportCardSent(String term, String session, String classArm, java.time.LocalDateTime sentAt, String sentTo) {}

    public record LeavingRequest(@jakarta.validation.constraints.Size(max = 500) String note) {}

    /** Everything the Child Profile page shows, for one child. */
    public record ChildProfile(
            ChildSummary child,
            About about,
            SchoolDetails school,
            Health health,
            Family family,
            TermGlance term) {}

    public record About(
            String fullName,
            LocalDate dateOfBirth,
            String gender,
            String nationality,
            String stateOfOrigin,
            String lga,
            String religion,
            String homeAddress) {}

    public record SchoolDetails(
            String schoolName,
            String section,
            String classArm,
            String admissionNumber,
            String admissionType,
            ClassTeacher classTeacher,
            /** First day at this school: the start of the learner's first class placement */
            LocalDate enrolledOn,
            String residency,
            String transport,
            String mealPlan,
            /** Early Years only */
            String napSchedule,
            String attendanceSchedule,
            /** Senior Secondary only, e.g. Science */
            String sssDepartment) {}

    /** The class teacher of the child's class; null when none is assigned. */
    public record ClassTeacher(String name, String phone, String email) {}

    public record Health(
            String bloodGroup,
            String genotype,
            List<String> allergies,
            List<String> conditions,
            List<String> immunizations,
            String medicalNotes) {}

    public record Family(List<Guardian> guardians, EmergencyContact emergencyContact) {}

    /** A guardian on file for the child. {@code you} marks the signed-in guardian. */
    public record Guardian(String name, String relationship, String phone, String email, boolean primary, boolean you) {}

    public record EmergencyContact(String phone, String relationship) {}

    /** The current (or last) term's attendance so far; rate is null when no register has been marked. */
    public record TermGlance(String term, String session, Attendance attendance) {}

    public record Attendance(long present, long late, long absent, long excused, long marked, Integer rate) {}

    // ---- Timetable & Calendar page

    /** kind LESSON or BREAK; times "08:00:00". */
    public record TimetablePeriodRef(UUID id, String label, java.time.LocalTime start, java.time.LocalTime end, String kind) {}

    /** A weekday with periods of its own (e.g. a short Friday). */
    public record OwnDay(int day, List<TimetablePeriodRef> periods) {}

    public record ChildLesson(int day, UUID periodId, String subject, String code, String teacher) {}

    /** kind TERM, HOLIDAY, EXAM or EVENT; end null for a one-day date. */
    public record CalendarEvent(LocalDate date, LocalDate end, String title, String kind, String detail) {}

    /**
     * The child's class week for a term (the one in progress, else the next), once the school has
     * published its timetable (published false: lessons empty), and the school's calendar dates.
     */
    public record ChildTimetable(UUID childId, String arm, String section, String term, String session, LocalDate termStart,
                                 LocalDate termEnd, boolean published, List<Integer> days, List<TimetablePeriodRef> periods, List<OwnDay> ownDays,
                                 List<ChildLesson> lessons, List<CalendarEvent> events) {}

    // ---- Attendance page

    /** status PRESENT, LATE, ABSENT or EXCUSED; reason as the teacher wrote it. */
    public record DayMark(LocalDate date, String status, String reason) {}

    /** A weekday of the term with no school (holiday, mid-term break), with its name. */
    public record ClosedDay(LocalDate date, String reason) {}

    /** A brother's or sister's rate this term, for the side list. */
    public record SiblingRate(UUID childId, String firstName, String lastName, Integer rate) {}

    /**
     * One child's attendance this term (or the last one). since: their first day in class this
     * term (days before it don't count). notRecorded: school days since then, up to yesterday,
     * when the class's register wasn't taken (nothing is assumed about those days).
     */
    public record ChildAttendance(UUID childId, String term, String session, LocalDate termStart, LocalDate termEnd,
                                  LocalDate since, LocalDate upTo, Attendance counts, List<DayMark> marks,
                                  List<ClosedDay> closed, List<LocalDate> notRecorded, List<SiblingRate> family) {}

    // ---- Results & Report Cards

    /** Published terms only, newest first. */
    public record ChildResults(UUID childId, List<TermResult> terms) {}

    /** ratingLevels: the ratings from lowest to highest. mode: SCORES or RATINGS (Early Years). classAverage is the only figure about the class; there are no positions. */
    public record TermResult(UUID termId, String term, String session, String arm, java.time.LocalDateTime publishedAt, String mode,
                             List<ScorePart> parts, List<SubjectLine> subjects, java.math.BigDecimal total, java.math.BigDecimal average,
                             java.math.BigDecimal classAverage, int passed, int taken, int passMark, Attendance attendance,
                             List<TraitLine> traits, String classTeacher, String classTeacherRemark, String headTitle, String headRemark,
                             LocalDate nextTermStarts, List<String> ratingLevels) {}

    /** CA 1 /20, Examination /60 … */
    public record ScorePart(String code, String name, int max) {}

    /** scores: part code to score; absent: parts they missed (counted as 0); exempt: doesn't take the subject. */
    public record SubjectLine(String name, String icon, java.util.Map<String, java.math.BigDecimal> scores, List<String> absent, boolean exempt,
                              java.math.BigDecimal total, String grade, String remark, Boolean passed, java.math.BigDecimal classAverage,
                              String rating, String comment, String teacher) {}

    /** value: 1 (poor) to 5 (excellent) */
    public record TraitLine(String name, String group, int value) {}

    /** The signed-in guardian's own details (one account for all their schools). */
    /** linkedSince: when a school first linked them to one of their children (open links only). */
    public record MyAccount(String firstName, String lastName, String fullName, String email, String phone, boolean emailVerified,
                            LocalDate linkedSince) {}

    /** Settings: the emails a guardian gets. Important announcements come whatever they choose. */
    public record EmailChoices(boolean absence, boolean results, boolean announcements, boolean requests) {}

    public record UpdateMyAccount(
            @jakarta.validation.constraints.NotBlank(message = "First name is required") String firstName,
            @jakarta.validation.constraints.NotBlank(message = "Surname is required") String lastName,
            @jakarta.validation.constraints.NotBlank(message = "Email is required") @jakarta.validation.constraints.Email(message = "Enter a valid email") String email,
            @jakarta.validation.constraints.NotBlank(message = "Phone number is required") String phone) {}
}
