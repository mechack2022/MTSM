package com.school.attendance.activity.service;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * What each endpoint is called in the activity log. An endpoint missing here is still recorded, under a
 * plain name made from its address; ActivityCatalogTest fails so that it gets a proper one.
 */
public final class ActivityCatalog {

    public enum Area {
        TENANTS("Tenants & schools"), LEARNERS("Learners"), STAFF("Staff"), ATTENDANCE("Attendance"), RESULTS("Scores & results"),
        LESSON_NOTES("Lesson notes"), CLASSES("Classes & subjects"), TEACHING("Teaching"), TIMETABLE("Timetable"),
        CALENDAR("Academic calendar"), ADMISSIONS("Admissions"), FAMILY("Family portal"), CODE_SETS("Code sets"),
        ACCOUNTS("Accounts"), ANNOUNCEMENTS("Announcements"), REQUESTS("Parent requests"), MEETINGS("Parent meetings"), SUPPORT("Help desk"), FILES("Files"), OTHER("Other");

        public final String label;

        Area(String label) {
            this.label = label;
        }

        public static String labelOf(String name) {
            for (Area a : values()) if (a.name().equals(name)) return a.label;
            return name;
        }
    }

    public record Entry(String key, Area area, String label, boolean important) {}

    /** Saved every few seconds during a test, or by just opening a notice: recording them would bury everything else. */
    static final Set<String> SKIPPED = Set.of("PUT /exam/answers", "POST /exam/tab-switch", "POST /family/announcements/read",
            "POST /family/requests/{id}/seen");

    private static final String SCHEME = "/lesson-notes/schemes/terms/{termId}/levels/{className}/subjects/{subjectId}";
    private static final String MY_NOTE = "/lesson-notes/mine/terms/{termId}/levels/{className}/subjects/{subjectId}/weeks/{week}";
    private static final String CARDS = "/report-cards/terms/{termId}/arms/{armId}";
    private static final String SHEET = "/score-sheets/terms/{termId}/arms/{armId}/subjects/{subjectId}";
    private static final String CANDIDATE = "/admissions/papers/{id}/candidates/{applicationId}";

    private static final List<Entry> ENTRIES = List.of(
            // Tenants and schools
            key("POST /tenants", Area.TENANTS, "Created a tenant"),
            on("PUT /tenants/{id}", Area.TENANTS, "Changed a tenant's details"),
            key("DELETE /tenants/{id}", Area.TENANTS, "Deleted a tenant"),
            key("POST /tenants/{id}/activate", Area.TENANTS, "Activated a tenant"),
            key("POST /tenants/{id}/suspend", Area.TENANTS, "Suspended a tenant"),
            key("POST /schools", Area.TENANTS, "Created a school"),
            on("PUT /schools/{id}", Area.TENANTS, "Changed a school's details"),
            key("DELETE /schools/{id}", Area.TENANTS, "Deleted a school"),
            key("POST /schools/{id}/activate", Area.TENANTS, "Activated a school"),
            key("POST /schools/{id}/deactivate", Area.TENANTS, "Deactivated a school"),
            // Learners
            on("POST /students", Area.LEARNERS, "Enrolled a learner"),
            on("POST /students/import", Area.LEARNERS, "Imported learners from a file"),
            on("POST /students/guardian-logins/send", Area.LEARNERS, "Sent login emails to guardians"),
            on("PUT /students/{id}", Area.LEARNERS, "Changed a learner's details"),
            on("POST /students/{id}/class-arm", Area.LEARNERS, "Moved a learner to another class"),
            on("PUT /students/{id}/class-start", Area.LEARNERS, "Changed a learner's class start date"),
            key("POST /students/{id}/archive", Area.LEARNERS, "Archived a learner"),
            on("POST /students/{id}/restore", Area.LEARNERS, "Restored a learner"),
            key("DELETE /students/{id}", Area.LEARNERS, "Deleted a learner"),
            on("POST /students/{id}/guardians", Area.LEARNERS, "Added a guardian"),
            key("POST /students/{id}/guardians/{linkId}/replace", Area.LEARNERS, "Replaced a guardian"),
            on("POST /students/{id}/guardians/{linkId}/primary", Area.LEARNERS, "Changed the primary guardian"),
            on("PUT /students/{id}/guardians/{linkId}", Area.LEARNERS, "Changed a guardian's link to a learner"),
            on("PUT /students/{id}/guardians/{linkId}/contact", Area.LEARNERS, "Changed a guardian's contact details"),
            key("DELETE /students/{id}/guardians/{linkId}", Area.LEARNERS, "Removed a guardian"),
            on("POST /students/leaving-notices/{id}/dismiss", Area.LEARNERS, "Dismissed a leaving notice"),
            // Staff
            on("POST /staff", Area.STAFF, "Added a staff member"),
            on("POST /staff/import", Area.STAFF, "Imported staff from a file"),
            on("PUT /staff/{id}", Area.STAFF, "Changed a staff member's details"),
            key("DELETE /staff/{id}", Area.STAFF, "Deleted a staff member"),
            on("POST /staff/{id}/login", Area.STAFF, "Created a staff login"),
            on("POST /staff/{id}/login/resend", Area.STAFF, "Sent a staff login email again"),
            key("PUT /staff/{id}/access", Area.STAFF, "Changed what a staff member can do"),
            key("POST /appointees", Area.STAFF, "Appointed a school leader"),
            key("POST /appointees/{id}/appoint", Area.STAFF, "Appointed a staff member as a school leader"),
            on("PUT /appointees/{id}", Area.STAFF, "Changed a school leader's details"),
            key("POST /appointees/{id}/reassign", Area.STAFF, "Reassigned a school leader"),
            key("POST /appointees/{id}/suspend", Area.STAFF, "Suspended a school leader"),
            key("POST /appointees/{id}/restore", Area.STAFF, "Restored a school leader"),
            on("POST /appointees/{id}/resend", Area.STAFF, "Sent a school leader's login email again"),
            on("POST /staff/activate-account", Area.STAFF, "Activated their account"),
            // Attendance
            on("PUT /attendance/students/arms/{armId}/register", Area.ATTENDANCE, "Saved a class register"),
            on("PUT /attendance/students/settings", Area.ATTENDANCE, "Changed learner attendance settings"),
            on("POST /attendance/staff/me/sign-in", Area.ATTENDANCE, "Signed in for work"),
            on("POST /attendance/staff/me/sign-out", Area.ATTENDANCE, "Signed out of work"),
            on("POST /attendance/staff/me/requests", Area.ATTENDANCE, "Asked for an attendance correction"),
            on("POST /attendance/staff/me/requests/{id}/withdraw", Area.ATTENDANCE, "Withdrew an attendance request"),
            on("POST /attendance/staff/requests/{id}/approve", Area.ATTENDANCE, "Approved an attendance correction"),
            on("POST /attendance/staff/requests/{id}/reject", Area.ATTENDANCE, "Declined an attendance correction"),
            on("PUT /attendance/staff/register", Area.ATTENDANCE, "Saved the staff register"),
            on("POST /attendance/staff/register/close", Area.ATTENDANCE, "Closed the staff attendance day"),
            on("PUT /attendance/staff/settings", Area.ATTENDANCE, "Changed staff attendance settings"),
            // Scores and results
            on("PUT " + SHEET, Area.RESULTS, "Saved scores"),
            on("POST " + SHEET + "/submit", Area.RESULTS, "Submitted a score sheet"),
            on("POST " + SHEET + "/send-back", Area.RESULTS, "Sent a score sheet back"),
            on("PUT /results/terms/{termId}/arms/{armId}/remarks", Area.RESULTS, "Saved remarks and ratings"),
            key("POST /results/terms/{termId}/arms/{armId}/publish", Area.RESULTS, "Published class results"),
            key("POST /results/terms/{termId}/arms/{armId}/unpublish", Area.RESULTS, "Unpublished class results"),
            on("POST " + CARDS + "/email", Area.RESULTS, "Emailed report cards to guardians"),
            on("GET " + CARDS + "/pdf", Area.RESULTS, "Opened report cards (PDF)"),
            on("POST /students/{studentId}/outside-results", Area.RESULTS, "Added a previous-school result"),
            on("PUT /students/{studentId}/outside-results/{id}", Area.RESULTS, "Changed a previous-school result"),
            key("DELETE /students/{studentId}/outside-results/{id}", Area.RESULTS, "Deleted a previous-school result"),
            on("POST /outside-results/import", Area.RESULTS, "Imported previous-school results"),
            on("PUT /result-settings", Area.RESULTS, "Changed result settings"),
            key("PUT /assessment-schemes/tenant/{section}", Area.RESULTS, "Changed the group's scoring rules"),
            key("PUT /assessment-schemes/school/{section}", Area.RESULTS, "Changed the school's scoring rules"),
            on("POST /assessment-schemes/school/{section}/use-group", Area.RESULTS, "Went back to the group's scoring rules"),
            // Lesson notes
            on("PUT /lesson-notes/settings", Area.LESSON_NOTES, "Changed lesson note settings"),
            on("PUT " + SCHEME, Area.LESSON_NOTES, "Saved a scheme of work"),
            on("POST " + SCHEME + "/confirm", Area.LESSON_NOTES, "Confirmed a scheme of work"),
            on("POST " + SCHEME + "/copy", Area.LESSON_NOTES, "Copied a scheme of work"),
            on("PUT " + MY_NOTE, Area.LESSON_NOTES, "Saved a lesson note"),
            on("POST " + MY_NOTE + "/submit", Area.LESSON_NOTES, "Submitted a lesson note"),
            on("POST " + MY_NOTE + "/withdraw", Area.LESSON_NOTES, "Withdrew a lesson note"),
            on("POST /lesson-notes/{id}/approve", Area.LESSON_NOTES, "Approved a lesson note"),
            on("POST /lesson-notes/{id}/return", Area.LESSON_NOTES, "Returned a lesson note"),
            // Classes and subjects
            on("POST /class-arms", Area.CLASSES, "Added a class"),
            on("PUT /class-arms/{id}", Area.CLASSES, "Changed a class"),
            key("DELETE /class-arms/{id}", Area.CLASSES, "Deleted a class"),
            on("POST /subjects/tenant", Area.CLASSES, "Added a group subject"),
            on("PUT /subjects/tenant/{id}", Area.CLASSES, "Changed a group subject"),
            on("PUT /subjects/tenant/{id}/active", Area.CLASSES, "Switched a group subject on or off"),
            on("PUT /subjects/school/{id}/setting", Area.CLASSES, "Changed a subject's school setting"),
            on("POST /subjects/school", Area.CLASSES, "Added a school subject"),
            on("PUT /subjects/school/{id}", Area.CLASSES, "Changed a school subject"),
            on("PUT /subjects/school/{id}/active", Area.CLASSES, "Switched a school subject on or off"),
            on("PUT /class-subjects/{className}", Area.CLASSES, "Set the subjects a class takes"),
            on("PUT /class-subjects/arms/{armId}/stream", Area.CLASSES, "Set a class's department"),
            // Teaching
            on("PUT /teaching-assignments/terms/{termId}/arms/{armId}/subjects/{subjectId}", Area.TEACHING, "Assigned a teacher to a subject"),
            on("POST /teaching-assignments/terms/{termId}/copy-previous", Area.TEACHING, "Copied last term's assignments"),
            on("PUT /teaching-assignments/limits/school", Area.TEACHING, "Changed the school's teaching limit"),
            on("PUT /teaching-assignments/limits/staff/{staffId}", Area.TEACHING, "Changed a teacher's teaching limit"),
            on("PUT /teacher-subjects/staff/{staffId}", Area.TEACHING, "Changed the subjects a teacher can teach"),
            on("POST /teacher-subjects/proposals/{id}/approve", Area.TEACHING, "Approved a subject request"),
            on("POST /teacher-subjects/proposals/{id}/decline", Area.TEACHING, "Declined a subject request"),
            on("PUT /teacher-subjects/policy", Area.TEACHING, "Changed the teaching subject policy"),
            on("POST /teacher-subjects/mine/proposals", Area.TEACHING, "Asked to teach another subject"),
            on("DELETE /teacher-subjects/mine/proposals/{id}", Area.TEACHING, "Withdrew a subject request"),
            // Timetable
            on("PUT /timetable/school-day/days", Area.TIMETABLE, "Changed the school's open days"),
            on("PUT /timetable/school-day/{section}", Area.TIMETABLE, "Changed the school day"),
            on("PUT /timetable/school-day/{section}/days/{day}", Area.TIMETABLE, "Changed one day's periods"),
            on("DELETE /timetable/school-day/{section}/days/{day}", Area.TIMETABLE, "Removed a day's own periods"),
            on("POST /timetable/terms/{termId}/generate", Area.TIMETABLE, "Built the timetable"),
            on("POST /timetable/terms/{termId}/publish", Area.TIMETABLE, "Published or hid the timetable"),
            key("DELETE /timetable/terms/{termId}/lessons", Area.TIMETABLE, "Cleared the timetable"),
            on("PUT /timetable/lessons/{id}/move", Area.TIMETABLE, "Moved a lesson"),
            on("PUT /timetable/lessons/{id}/lock", Area.TIMETABLE, "Locked or unlocked a lesson"),
            // Academic calendar
            on("POST /academic-calendar/school/sessions", Area.CALENDAR, "Added a school session"),
            on("POST /academic-calendar/school/return-to-tenant", Area.CALENDAR, "Went back to the group calendar"),
            key("PUT /academic-calendar/policy", Area.CALENDAR, "Changed the calendar policy"),
            on("POST /academic-calendar/sessions", Area.CALENDAR, "Added a session"),
            on("PUT /academic-calendar/sessions/{id}", Area.CALENDAR, "Changed a session"),
            key("POST /academic-calendar/sessions/{id}/activate", Area.CALENDAR, "Made a session current"),
            key("POST /academic-calendar/sessions/{id}/archive", Area.CALENDAR, "Archived a session"),
            key("DELETE /academic-calendar/sessions/{id}", Area.CALENDAR, "Deleted a session"),
            on("POST /academic-calendar/sessions/{id}/holidays", Area.CALENDAR, "Added a holiday or event"),
            on("PUT /academic-calendar/sessions/{id}/holidays/{holidayId}", Area.CALENDAR, "Changed a holiday or event"),
            on("DELETE /academic-calendar/sessions/{id}/holidays/{holidayId}", Area.CALENDAR, "Deleted a holiday or event"),
            on("POST /academic-calendar/sessions/{id}/holidays/statutory", Area.CALENDAR, "Added the public holidays"),
            // Admissions
            on("POST /admissions/intakes", Area.ADMISSIONS, "Opened an admission intake"),
            on("PUT /admissions/intakes/{id}", Area.ADMISSIONS, "Changed an admission intake"),
            on("POST /admissions/applications", Area.ADMISSIONS, "Registered an applicant"),
            on("PUT /admissions/applications/{id}", Area.ADMISSIONS, "Changed an applicant's details"),
            on("PUT /admissions/applications/{id}/documents", Area.ADMISSIONS, "Updated an applicant's documents"),
            on("POST /admissions/applications/{id}/advance", Area.ADMISSIONS, "Moved an applicant to the next stage"),
            on("POST /admissions/applications/{id}/offer", Area.ADMISSIONS, "Made an admission offer"),
            on("POST /admissions/applications/{id}/offer-link", Area.ADMISSIONS, "Sent an offer link again"),
            on("POST /admissions/applications/{id}/offer-answer", Area.ADMISSIONS, "Recorded a guardian's answer to an offer"),
            on("PUT /admissions/applications/{id}/payment", Area.ADMISSIONS, "Recorded an admission payment"),
            key("POST /admissions/applications/{id}/exempt", Area.ADMISSIONS, "Exempted an applicant from the test"),
            on("POST /admissions/applications/{id}/withdraw", Area.ADMISSIONS, "Withdrew an application"),
            on("POST /admissions/applications/{id}/messages", Area.ADMISSIONS, "Sent a message to an applicant's guardian"),
            on("POST /admissions/papers", Area.ADMISSIONS, "Created an entrance test"),
            on("PUT /admissions/papers/{id}", Area.ADMISSIONS, "Changed an entrance test"),
            on("POST /admissions/papers/{id}/status", Area.ADMISSIONS, "Opened or closed an entrance test"),
            key("POST /admissions/papers/{id}/publish-results", Area.ADMISSIONS, "Published entrance test results"),
            on("POST /admissions/papers/{id}/candidates", Area.ADMISSIONS, "Added candidates to a test"),
            on("POST " + CANDIDATE + "/resend-slip", Area.ADMISSIONS, "Sent a test slip again"),
            on("POST " + CANDIDATE + "/absent", Area.ADMISSIONS, "Marked a candidate absent"),
            on("POST " + CANDIDATE + "/reschedule", Area.ADMISSIONS, "Rescheduled a candidate"),
            on("PUT " + CANDIDATE + "/score", Area.ADMISSIONS, "Entered a candidate's test score"),
            on("POST /admission-questions", Area.ADMISSIONS, "Added a test question"),
            on("PUT /admission-questions/{id}", Area.ADMISSIONS, "Changed a test question"),
            on("POST /admission-questions/{id}/review", Area.ADMISSIONS, "Reviewed a test question"),
            on("POST /admission-questions/approve-all", Area.ADMISSIONS, "Approved all waiting test questions"),
            on("POST /admission-questions/import", Area.ADMISSIONS, "Imported test questions"),
            on("POST /admission-pipeline", Area.ADMISSIONS, "Changed the admission stages"),
            on("POST /admission-offer/{token}/respond", Area.ADMISSIONS, "Answered an admission offer"),
            on("POST /exam/login", Area.ADMISSIONS, "Signed in to an entrance test"),
            on("POST /exam/start", Area.ADMISSIONS, "Started an entrance test"),
            on("POST /exam/submit", Area.ADMISSIONS, "Submitted an entrance test"),
            // Family portal
            on("POST /family/children/{studentId}/leaving", Area.FAMILY, "Told the school a child is leaving"),
            on("GET /family/children/{studentId}/transfer-pack", Area.FAMILY, "Downloaded a child's transfer pack"),
            on("GET /family/children/{studentId}/results/{termId}/report-card", Area.FAMILY, "Downloaded a child's report card"),
            on("PUT /family/me", Area.FAMILY, "Changed their own contact details"),
            on("PUT /family/settings", Area.FAMILY, "Chose which emails they get"),
            // Announcements
            key("POST /announcements", Area.ANNOUNCEMENTS, "Sent an announcement to parents"),
            on("PUT /announcements/{id}", Area.ANNOUNCEMENTS, "Changed an announcement"),
            key("POST /announcements/{id}/withdraw", Area.ANNOUNCEMENTS, "Withdrew an announcement"),

            // Parents' requests to the school
            on("POST /family/requests", Area.REQUESTS, "Sent the school a request"),
            on("POST /family/requests/{id}/messages", Area.REQUESTS, "Wrote on a request to the school"),
            on("POST /family/requests/{id}/cancel", Area.REQUESTS, "Cancelled a request to the school"),
            on("POST /parent-requests/{id}/answer", Area.REQUESTS, "Answered a parent's request"),
            // Meetings with parents
            on("POST /family/meetings", Area.MEETINGS, "Asked the school for a meeting"),
            on("POST /family/meetings/{id}/change", Area.MEETINGS, "Asked for another meeting time"),
            on("POST /family/meetings/{id}/accept", Area.MEETINGS, "Accepted a meeting time"),
            on("POST /family/meetings/{id}/cancel", Area.MEETINGS, "Cancelled a meeting"),
            on("POST /meetings/{id}/answer", Area.MEETINGS, "Answered a parent's meeting request"),
            // Code sets
            on("POST /application-code-sets", Area.CODE_SETS, "Added a code set"),
            on("PUT /application-code-sets/{id}", Area.CODE_SETS, "Changed a code set"),
            on("POST /application-code-sets/{id}/publish", Area.CODE_SETS, "Published a code set"),
            on("POST /application-code-sets/{id}/archive", Area.CODE_SETS, "Archived a code set"),
            on("POST /application-code-sets/{id}/restore", Area.CODE_SETS, "Restored a code set"),
            on("POST /application-code-sets/{id}/duplicate", Area.CODE_SETS, "Copied a code set"),
            key("DELETE /application-code-sets/{id}", Area.CODE_SETS, "Deleted a code set"),
            on("POST /application-code-sets/import", Area.CODE_SETS, "Imported code sets"),
            on("POST /application-code-sets/{id}/values", Area.CODE_SETS, "Added an option to a code set"),
            on("POST /application-code-sets/{id}/values/bulk", Area.CODE_SETS, "Added several options to a code set"),
            on("POST /application-code-sets/{id}/school-values", Area.CODE_SETS, "Added a school's own option"),
            on("PUT /application-code-sets/{id}/values/order", Area.CODE_SETS, "Reordered a code set"),
            on("PUT /application-code-sets/{id}/values/{valueId}", Area.CODE_SETS, "Changed an option in a code set"),
            on("POST /application-code-sets/{id}/values/{valueId}/retire", Area.CODE_SETS, "Retired an option in a code set"),
            on("POST /application-code-sets/{id}/values/{valueId}/restore", Area.CODE_SETS, "Restored an option in a code set"),
            on("DELETE /application-code-sets/{id}/values/{valueId}", Area.CODE_SETS, "Deleted an option in a code set"),
            // Help desk
            on("POST /support/tickets", Area.SUPPORT, "Asked platform support for help"),
            on("POST /support/tickets/{id}/messages", Area.SUPPORT, "Wrote on a help request"),
            on("POST /support/tickets/{id}/solved", Area.SUPPORT, "Marked their help request solved"),
            on("POST /platform/support/tickets/{id}/messages", Area.SUPPORT, "Answered a help request"),
            on("PUT /platform/support/tickets/{id}", Area.SUPPORT, "Changed a help request's status or urgency"),
            // The rest
            on("POST /email-verification/resend", Area.ACCOUNTS, "Asked for the verification email again"),
            on("POST /files/images", Area.FILES, "Uploaded a picture"),
            key("POST /audit-logs", Area.OTHER, "Wrote an audit entry by hand")
    );

    private static final Map<String, Entry> BY_KEY = ENTRIES.stream().collect(Collectors.toMap(Entry::key, Function.identity()));

    private ActivityCatalog() {}

    private static Entry on(String key, Area area, String label) {
        return new Entry(key, area, label, false);
    }

    /** One the platform admin may want to look at twice. */
    private static Entry key(String key, Area area, String label) {
        return new Entry(key, area, label, true);
    }

    static boolean knows(String key) {
        return BY_KEY.containsKey(key);
    }

    static Set<String> keys() {
        return BY_KEY.keySet();
    }

    /** The endpoint's name, or a plain one made from its address. */
    static Entry of(String method, String route) {
        Entry known = BY_KEY.get(method + " " + route);
        if (known != null) return known;
        String first = route.replaceFirst("^/", "").split("/")[0];
        Entry same = BY_KEY.get("POST /" + first);
        Area area = same != null ? same.area() : ENTRIES.stream().filter(e -> e.key().contains(" /" + first + "/"))
                .map(Entry::area).findFirst().orElse(Area.OTHER);
        String verb = switch (method) {
            case "POST" -> "Added or ran";
            case "PUT", "PATCH" -> "Changed";
            case "DELETE" -> "Deleted";
            default -> "Opened";
        };
        return new Entry(method + " " + route, area, verb + ": " + first.replace('-', ' '), "DELETE".equals(method));
    }
}
