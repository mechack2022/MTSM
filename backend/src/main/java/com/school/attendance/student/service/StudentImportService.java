package com.school.attendance.student.service;

import com.school.attendance.academiccalendar.entity.AcademicSession;
import com.school.attendance.academiccalendar.entity.AcademicTerm;
import com.school.attendance.academiccalendar.repository.AcademicTermRepository;
import com.school.attendance.academiccalendar.service.CalendarScope;
import com.school.attendance.audit.dto.CreateAuditLogRequest;
import com.school.attendance.audit.enums.AuditLogCategory;
import com.school.attendance.audit.service.AuditLogService;
import com.school.attendance.classmanagement.entity.ClassArm;
import com.school.attendance.classmanagement.repository.ClassArmRepository;
import com.school.attendance.codeset.service.CodeSetLookupService;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.common.util.CsvReader;
import com.school.attendance.common.util.PhoneNumberValidator;
import com.school.attendance.location.entity.LocalGovernment;
import com.school.attendance.location.entity.State;
import com.school.attendance.location.repository.LocalGovernmentRepository;
import com.school.attendance.location.repository.StateRepository;
import com.school.attendance.student.dto.EnrollStudentRequest;
import com.school.attendance.student.dto.EnrollStudentRequest.GuardianDetails;
import com.school.attendance.student.dto.StudentActionRequests;
import com.school.attendance.student.dto.StudentResponse;
import com.school.attendance.student.entity.JoiningRoute;
import com.school.attendance.student.entity.Student;
import com.school.attendance.student.repository.StudentRepository;
import com.school.attendance.user.entity.SchoolSection;
import com.school.attendance.user.repository.UserRepository;
import com.school.attendance.user.service.UserContactRules;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.*;
import java.util.regex.Pattern;

/**
 * Learner Directory › Import learners: many learners, in any of the school's classes, from one CSV
 * file. A check run reads every row and says what is wrong without saving anything; the import
 * then enrols every good row, one at a time through {@link StudentService#enroll} (so the same
 * rules, admission numbers, placements and guardian accounts apply), and reports the rest.
 *
 * <p>Learners join the current session, in its current term. By default nobody is emailed: guardian
 * logins are made but held back ({@code users.login_email_pending}) until the school sends them
 * ("Send guardian logins"). With {@code sendGuardianLogins} they are emailed as each row is added.</p>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class StudentImportService {

    public static final int MAX_ROWS = 500;
    private static final Pattern EMAIL = Pattern.compile("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$");
    private static final List<DateTimeFormatter> DATES = List.of(
            DateTimeFormatter.ISO_LOCAL_DATE, DateTimeFormatter.ofPattern("d/M/yyyy"), DateTimeFormatter.ofPattern("d-M-yyyy"));
    private static final List<String> LISTS = List.of("GENDER", "NATIONALITY", "ADMISSION_TYPE", "RELIGION", "BLOOD_GROUP",
            "GENOTYPE", "RESIDENCY_STATUS", "TRANSPORT_MODE", "SSS_DEPARTMENT", "ATTENDANCE_SCHEDULE", "MEAL_PLAN",
            "NAP_SCHEDULE", "RELATIONSHIP");

    /** READY / ERROR on a check; ADDED / FAILED / ERROR after an import. warnings: added, but something beside it failed. */
    public record Row(int line, String name, String className, String admissionNumber, String guardianEmail,
                      String status, List<String> problems, List<String> warnings) {}

    public record Result(boolean imported, String session, String term, int total, int ready, int added, int failed,
                         boolean guardianLoginsSent, List<Row> rows) {}

    private final StudentService studentService;
    private final StudentGuardianService guardianService;
    private final StudentRepository studentRepository;
    private final ClassArmRepository classArmRepository;
    private final AcademicTermRepository termRepository;
    private final CalendarScope calendarScope;
    private final CodeSetLookupService codeSets;
    private final UserRepository userRepository;
    private final UserContactRules contactRules;
    private final StateRepository stateRepository;
    private final LocalGovernmentRepository lgaRepository;
    private final ObjectProvider<AuditLogService> auditLogs;

    /** The term new learners join: the one running today, else the last one started, else the first. */
    static AcademicTerm termFor(List<AcademicTerm> terms, LocalDate today) {
        AcademicTerm started = null;
        for (AcademicTerm t : terms) {
            if (t.getStartDate() != null && !t.getStartDate().isAfter(today)) {
                started = t;
                if (t.getEndDate() == null || !t.getEndDate().isBefore(today)) return t;
            }
        }
        return started != null ? started : terms.isEmpty() ? null : terms.get(0);
    }

    public Result run(UUID schoolId, UUID tenantId, Actor actor, String userRole, byte[] file,
                      boolean doImport, boolean sendGuardianLogins) {
        List<List<String>> rows = CsvReader.parse(new String(file, StandardCharsets.UTF_8));
        rows.removeIf(r -> r.stream().allMatch(c -> c == null || c.isBlank()));
        if (rows.isEmpty()) throw new BusinessException("The file is empty. Download the sample file to see the columns.");
        Map<String, Integer> col = header(rows.get(0));
        for (String need : REQUIRED_COLUMNS) {
            if (!col.containsKey(need)) {
                throw new BusinessException("The file has no '" + LABELS.get(need) + "' column. Download the sample file to see the columns.");
            }
        }
        List<List<String>> data = rows.subList(1, rows.size());
        if (data.isEmpty()) throw new BusinessException("The file has a header row but no learners.");
        if (data.size() > MAX_ROWS) throw new BusinessException("At most " + MAX_ROWS + " learners in one file; this one has " + data.size() + ". Split it.");

        AcademicSession session = calendarScope.requireCurrent(tenantId, schoolId);
        AcademicTerm term = termFor(termRepository.findBySessionIdOrderBySequenceAsc(session.getId()), LocalDate.now());
        if (term == null) throw new BusinessException("Session " + session.getName() + " has no terms yet. Add them in the academic calendar first.");

        // The school's classes this session, by their name ("JSS 1 Gold")
        Map<String, ClassArm> arms = new HashMap<>();
        for (ClassArm a : classArmRepository.findBySchoolIdAndDeletedAtIsNull(schoolId)) {
            if (a.getAcademicYearId() != null && !a.getAcademicYearId().equals(session.getId())) continue;
            if (a.getFullName() != null) arms.putIfAbsent(norm(a.getFullName()), a);
        }
        Map<UUID, Integer> seatsTaken = new HashMap<>();

        Map<String, Map<String, String>> lists = codeSets.labels(tenantId, schoolId, LISTS);
        Map<String, State> states = new HashMap<>();
        for (State s : stateRepository.findAll()) {
            states.put(norm(s.getName()), s);
            if (s.getCode() != null) states.putIfAbsent(norm(s.getCode()), s);
        }

        Set<String> numbersInFile = new HashSet<>();
        Set<String> ninsInFile = new HashSet<>();
        Set<String> childrenInFile = new HashSet<>();
        Map<String, String> phoneOwner = new HashMap<>();   // guardian phone -> email, in this file
        List<Row> out = new ArrayList<>();
        int ready = 0, added = 0, failed = 0;

        for (int i = 0; i < data.size(); i++) {
            List<String> r = data.get(i);
            int line = i + 2; // the header is line 1
            List<String> problems = new ArrayList<>();
            EnrollStudentRequest req = new EnrollStudentRequest();
            req.setAcademicSessionId(session.getId());
            req.setAcademicTermId(term.getId());

            req.setFirstName(required(r, col, "firstname", problems));
            req.setLastName(required(r, col, "lastname", problems));
            req.setGender(code(lists, "GENDER", required(r, col, "gender", problems), "Gender", problems));
            LocalDate dob = null;
            String dobText = required(r, col, "dateofbirth", problems);
            if (dobText != null) {
                dob = date(dobText);
                if (dob == null) problems.add("Date of birth '" + dobText + "' isn't a date. Use 2014-03-21 or 21/03/2014.");
                else if (!dob.isBefore(LocalDate.now())) problems.add("Date of birth " + dob + " isn't in the past.");
            }
            req.setDateOfBirth(dob);

            // ---- Class
            ClassArm arm = null;
            String classText = required(r, col, "class", problems);
            if (classText != null) {
                arm = arms.get(norm(classText));
                if (arm == null) {
                    problems.add("The school has no class '" + classText + "' this session. Use the class names on Configure Streams, e.g. 'JSS 1 Gold'.");
                } else if (!Boolean.TRUE.equals(arm.getIsActive())) {
                    problems.add(arm.getFullName() + " is not active.");
                    arm = null;
                } else {
                    int taken = (arm.getCurrentEnrollment() == null ? 0 : arm.getCurrentEnrollment()) + seatsTaken.getOrDefault(arm.getId(), 0);
                    if (arm.getCapacity() != null && taken >= arm.getCapacity()) {
                        problems.add(arm.getFullName() + " is full (" + arm.getCapacity() + " places, counting earlier rows of this file). Raise its capacity or use another arm.");
                    }
                }
            }
            SchoolSection section = arm == null ? null : arm.getSchoolSection();
            if (arm != null) {
                req.setClassArmId(arm.getId());
                req.setSchoolSection(section);
                if (dob != null) {
                    try {
                        StudentAgePolicy.requireAllowed(section, dob);
                    } catch (RuntimeException e) {
                        problems.add(e.getMessage());
                    }
                }
            }

            // ---- How they join, and their number
            String routeText = cell(r, col, "joiningroute");
            JoiningRoute route = routeText == null ? JoiningRoute.MIGRATED : route(routeText);
            if (route == null) {
                problems.add("Unknown joining route '" + routeText + "'. Use Existing learner, Transfer, Government placement, Returning or Special placement.");
            } else if (route == JoiningRoute.ADMISSIONS) {
                problems.add("Applicants are enrolled from Admissions, not imported.");
                route = null;
            }
            req.setJoiningRoute(route);
            req.setJoiningNote(cell(r, col, "joiningnote"));
            if (route == JoiningRoute.SPECIAL_PLACEMENT && req.getJoiningNote() == null) {
                problems.add("Give the reason for a special placement in 'Joining note'.");
            }
            if (req.getJoiningNote() != null && req.getJoiningNote().length() > 300) problems.add("Keep the joining note under 300 characters.");
            String number = cell(r, col, "admissionnumber");
            if (number != null) number = number.replaceAll("\\s+", " ");
            if (route == JoiningRoute.MIGRATED && number == null) {
                problems.add("Admission number is missing: an existing learner keeps the number the school gave them. "
                        + "(Leave it empty only with another joining route, and one is generated.)");
            }
            boolean keepsNumber = route == JoiningRoute.MIGRATED || route == JoiningRoute.RETURNING;
            if (number != null && keepsNumber) {
                if (number.length() > 40) problems.add("Keep the admission number under 40 characters.");
                else if (!numbersInFile.add(number.toLowerCase(Locale.ROOT))) problems.add("Admission number " + number + " is on an earlier row of the file.");
                else if (studentRepository.existsBySchoolIdAndAdmissionNumberIgnoreCase(schoolId, number)) {
                    problems.add("Another learner in this school already has admission number " + number + ".");
                }
            }
            req.setExistingAdmissionNumber(keepsNumber ? number : null);

            // ---- In class since (existing learners, within this term)
            String sinceText = cell(r, col, "startdate");
            if (sinceText != null) {
                LocalDate since = date(sinceText);
                if (since == null) problems.add("Start date '" + sinceText + "' isn't a date. Use 2026-09-14 or 14/09/2026.");
                else if (route != JoiningRoute.MIGRATED) problems.add("Only an existing learner can have a start date: others start on the day they are enrolled. Clear it, or use the Existing learner route.");
                else if (since.isBefore(LocalDate.now())) {
                    try {
                        LearnerPlacements.requireSince(since, term.getStartDate(), term.getEndDate(), LocalDate.now());
                        req.setClassStartDate(since);
                    } catch (BusinessException e) {
                        problems.add(e.getMessage());
                    }
                }
            }

            // ---- The same child twice?
            req.setConfirmNotDuplicate(yes(cell(r, col, "differentchild")));
            if (req.getFirstName() != null && req.getLastName() != null && dob != null) {
                String key = norm(req.getFirstName()) + "|" + norm(req.getLastName()) + "|" + dob;
                if (!childrenInFile.add(key) && !req.isConfirmNotDuplicate()) {
                    problems.add("A learner with this name and date of birth is on an earlier row. If they are twins or namesakes, put Yes in 'Different child'.");
                } else if (!req.isConfirmNotDuplicate()) {
                    List<Student> same = studentRepository.findPossibleMatches(schoolId, req.getFirstName().trim(), req.getLastName().trim(), dob, "");
                    if (!same.isEmpty()) {
                        Student m = same.get(0);
                        problems.add(m.getFullName() + " (" + m.getAdmissionNumber() + ", " + (Student.STATUS_ACTIVE.equals(m.getStatus()) ? "active" : "archived")
                                + ") is already in the school with this date of birth. Remove the row, or put Yes in 'Different child' if it is another child.");
                    }
                }
            }

            // ---- Bio-data
            req.setAdmissionType(code(lists, "ADMISSION_TYPE", required(r, col, "admissiontype", problems), "Admission type", problems));
            req.setNationality(code(lists, "NATIONALITY", required(r, col, "nationality", problems), "Nationality", problems));
            if ("NG".equals(req.getNationality())) {
                String stateText = cell(r, col, "state");
                String lgaText = cell(r, col, "lga");
                if (stateText == null) problems.add("State of origin is missing (needed for a Nigerian learner).");
                else {
                    State st = states.get(norm(stateText.replaceAll("(?i)\\s+state$", "")));
                    if (st == null) st = states.get(norm(stateText));
                    if (st == null) problems.add("Unknown state of origin '" + stateText + "'.");
                    else {
                        req.setStateOfOriginId(st.getId().toString());
                        if (lgaText == null) problems.add("LGA is missing (needed for a Nigerian learner).");
                        else {
                            LocalGovernment lga = lgaRepository.findByStateId(st.getId()).stream()
                                    .filter(l -> norm(l.getName()).equals(norm(lgaText))).findFirst().orElse(null);
                            if (lga == null) problems.add("'" + lgaText + "' is not an LGA of " + st.getName() + ".");
                            else req.setLgaId(lga.getId().toString());
                        }
                    }
                }
            }
            String nin = cell(r, col, "nin");
            if (nin != null) {
                nin = nin.replaceAll("\\s+", "");
                if (!nin.matches("\\d{11}")) problems.add("NIN must be 11 digits.");
                else if (!ninsInFile.add(nin)) problems.add("NIN " + nin + " is on an earlier row of the file.");
                else if (studentRepository.existsBySchoolIdAndNinAndDeletedAtIsNull(schoolId, nin)) problems.add("A learner with NIN " + nin + " is already in this school.");
                req.setNin(nin);
            }
            req.setReligion(code(lists, "RELIGION", cell(r, col, "religion"), "Religion", problems));
            req.setBloodGroup(code(lists, "BLOOD_GROUP", cell(r, col, "bloodgroup"), "Blood group", problems));
            req.setGenotype(code(lists, "GENOTYPE", cell(r, col, "genotype"), "Genotype", problems));
            req.setResidentialAddress(required(r, col, "address", problems));
            if (req.getResidentialAddress() != null && req.getResidentialAddress().length() > 500) problems.add("Keep the address under 500 characters.");
            req.setMedicalNotes(cell(r, col, "medicalnotes"));
            if (req.getMedicalNotes() != null && req.getMedicalNotes().length() > 1000) problems.add("Keep the medical notes under 1000 characters.");

            // ---- Section details (only kept where they apply)
            req.setResidencyStatus(code(lists, "RESIDENCY_STATUS", cell(r, col, "residency"), "Residency", problems));
            req.setTransportMode(code(lists, "TRANSPORT_MODE", cell(r, col, "transport"), "Transport", problems));
            req.setSssDepartment(code(lists, "SSS_DEPARTMENT", cell(r, col, "department"), "Department", problems));
            req.setAttendanceSchedule(code(lists, "ATTENDANCE_SCHEDULE", cell(r, col, "attendanceschedule"), "Attendance schedule", problems));
            req.setMealPlan(code(lists, "MEAL_PLAN", cell(r, col, "mealplan"), "Meal plan", problems));
            req.setNapSchedule(code(lists, "NAP_SCHEDULE", cell(r, col, "napschedule"), "Nap schedule", problems));

            // ---- Emergency contact
            String emergency = cell(r, col, "emergencyphone");
            if (emergency != null) {
                try {
                    req.setEmergencyContactPhone(PhoneNumberValidator.validateAndFormat(emergency));
                } catch (RuntimeException e) {
                    problems.add("Emergency phone: " + e.getMessage());
                }
            }
            req.setEmergencyContactRelationship(code(lists, "RELATIONSHIP", cell(r, col, "emergencyrelationship"), "Emergency contact relationship", problems));

            // ---- Guardians
            req.setGuardian(guardian(r, col, "", tenantId, lists, phoneOwner, problems, true));
            GuardianDetails second = guardian(r, col, "2", tenantId, lists, phoneOwner, problems, false);
            if (second != null && req.getGuardian() != null && req.getGuardian().getEmail() != null
                    && req.getGuardian().getEmail().equalsIgnoreCase(second.getEmail())) {
                problems.add("The second guardian has the same email as the first.");
                second = null;
            }

            if (section != null) {
                try {
                    StudentService.requireConditionalFields(section, req);
                } catch (BusinessException e) {
                    problems.add(e.getMessage().replace("Missing required information: ", "Missing for " + section.getDisplayName() + ": "));
                }
            }

            String name = ((req.getFirstName() == null ? "" : req.getFirstName()) + " " + (req.getLastName() == null ? "" : req.getLastName())).trim();
            String className = arm == null ? classText : arm.getFullName();
            String guardianEmail = req.getGuardian() == null ? null : req.getGuardian().getEmail();

            if (!problems.isEmpty()) {
                out.add(new Row(line, name, className, number, guardianEmail, "ERROR", problems, List.of()));
                continue;
            }
            ready++;
            seatsTaken.merge(arm.getId(), 1, Integer::sum);
            if (!doImport) {
                out.add(new Row(line, name, className, keepsNumber ? number : "(generated)", guardianEmail, "READY", List.of(), List.of()));
                continue;
            }
            try {
                StudentResponse s = studentService.enroll(schoolId, tenantId, actor, req, sendGuardianLogins);
                List<String> warnings = new ArrayList<>();
                if (second != null) {
                    StudentActionRequests.AddGuardian add = new StudentActionRequests.AddGuardian();
                    add.setGuardian(second);
                    add.setReason("Learner import");
                    try {
                        guardianService.add(s.getId(), schoolId, add, actor, sendGuardianLogins);
                    } catch (RuntimeException e) {
                        warnings.add("The second guardian (" + second.getEmail() + ") wasn't added: " + e.getMessage() + " Add them on the learner's profile.");
                    }
                }
                added++;
                out.add(new Row(line, name, className, s.getAdmissionNumber(), guardianEmail, "ADDED", List.of(), warnings));
            } catch (RuntimeException e) {
                failed++;
                seatsTaken.merge(arm.getId(), -1, Integer::sum);
                log.warn("Learner import line {} ({}) failed: {}", line, name, e.getMessage());
                out.add(new Row(line, name, className, number, guardianEmail, "FAILED",
                        List.of(e.getMessage() == null ? "Could not be added." : e.getMessage()), List.of()));
            }
        }

        if (doImport && added > 0) audit(schoolId, tenantId, actor, userRole, added, failed, out.size() - ready, sendGuardianLogins, session, term);
        return new Result(doImport, session.getName(), term.getName(), out.size(), ready, added, failed, sendGuardianLogins, out);
    }

    /**
     * One guardian's columns (prefix "" for the primary guardian, "2" for the second). The
     * primary guardian is required; the second only when any of its columns is filled. A new
     * parent needs a name and phone; for an email that already has a parent account they may
     * be blank (they come from the account).
     */
    private GuardianDetails guardian(List<String> r, Map<String, Integer> col, String p, UUID tenantId,
                                     Map<String, Map<String, String>> lists, Map<String, String> phoneOwner,
                                     List<String> problems, boolean primary) {
        String first = cell(r, col, "guardian" + p + "firstname");
        String last = cell(r, col, "guardian" + p + "lastname");
        String email = cell(r, col, "guardian" + p + "email");
        String phone = cell(r, col, "guardian" + p + "phone");
        String relation = cell(r, col, "guardian" + p + "relationship");
        if (!primary && first == null && last == null && email == null && phone == null && relation == null) return null;
        String who = primary ? "Guardian" : "Second guardian";
        int before = problems.size();
        if (email == null) problems.add(who + " email is missing.");
        else {
            email = email.toLowerCase(Locale.ROOT);
            if (!EMAIL.matcher(email).matches()) problems.add(who + ": '" + email + "' is not an email address.");
        }
        if (relation == null) problems.add(who + " relationship is missing.");
        String rel = code(lists, "RELATIONSHIP", relation, who + " relationship", problems);
        if (phone != null) {
            try {
                phone = PhoneNumberValidator.validateAndFormat(phone);
            } catch (RuntimeException e) {
                problems.add(who + " phone: " + e.getMessage());
                phone = null;
            }
        }
        if (problems.size() > before) return null;

        boolean hasAccount = contactRules.reusableGuardian(tenantId, email).isPresent();
        if (!hasAccount) {
            List<String> missing = new ArrayList<>();
            if (first == null) missing.add("first name");
            if (last == null) missing.add("surname");
            if (phone == null) missing.add("phone");
            if (!missing.isEmpty()) {
                problems.add(who + " " + String.join(", ", missing) + (missing.size() == 1 ? " is" : " are") + " missing (" + email + " is a new parent).");
                return null;
            }
        }
        if (phone != null) {
            String owner = phoneOwner.putIfAbsent(phone, email);
            if (owner != null && !owner.equals(email)) {
                problems.add(who + " phone " + phone + " is given for " + owner + " on an earlier row.");
                return null;
            }
        }
        try {
            contactRules.requireGuardianUsable(tenantId, email, hasAccount ? null : phone);
        } catch (RuntimeException e) {
            problems.add(who + " (" + email + "): " + e.getMessage());
            return null;
        }
        GuardianDetails d = new GuardianDetails();
        d.setFirstName(first);
        d.setLastName(last);
        d.setEmail(email);
        d.setPhone(phone);
        d.setRelationship(rel);
        return d;
    }

    private void audit(UUID schoolId, UUID tenantId, Actor actor, String userRole, int added, int failed, int mistakes,
                       boolean sent, AcademicSession session, AcademicTerm term) {
        var audit = auditLogs.getIfAvailable();
        if (audit == null) return;
        try {
            audit.createAuditLog(CreateAuditLogRequest.builder()
                    .tenantId(tenantId).schoolId(schoolId).userId(actor.userId())
                    .userName(actor.name() == null ? "School staff" : actor.name())
                    .userRole(userRole == null ? "SCHOOL_ADMIN" : userRole).severity("INFO")
                    .category(AuditLogCategory.AUDIT_TRAIL)
                    .eventTitle("Learners imported from a file")
                    .eventDescription(added + " learner(s) enrolled from a CSV file into " + session.getName() + ", " + term.getName()
                            + (failed > 0 ? "; " + failed + " failed" : "")
                            + (mistakes > 0 ? "; " + mistakes + " row(s) had mistakes" : "")
                            + (sent ? "; guardian logins emailed." : "; guardian logins held back (not emailed)."))
                    .build());
        } catch (RuntimeException e) {
            log.warn("Could not audit the learner import: {}", e.getMessage());
        }
    }

    // ---------------------------------------------------------------- columns

    private static final List<String> REQUIRED_COLUMNS = List.of("firstname", "lastname", "gender", "dateofbirth", "class",
            "admissiontype", "nationality", "address", "guardianemail", "guardianrelationship");

    private static final Map<String, String> LABELS = Map.ofEntries(
            Map.entry("firstname", "First name"), Map.entry("lastname", "Surname"), Map.entry("gender", "Gender"),
            Map.entry("dateofbirth", "Date of birth"), Map.entry("class", "Class"), Map.entry("admissiontype", "Admission type"),
            Map.entry("nationality", "Nationality"), Map.entry("address", "Residential address"),
            Map.entry("guardianemail", "Guardian email"), Map.entry("guardianrelationship", "Guardian relationship"));

    private static final Map<String, String> ALIASES = buildAliases();

    private static Map<String, String> buildAliases() {
        Map<String, String> m = new HashMap<>();
        BiAdd a = (key, names) -> { for (String n : names) m.put(n, key); };
        a.add("firstname", "firstname", "first", "givenname");
        a.add("lastname", "lastname", "surname", "familyname");
        a.add("gender", "gender", "sex");
        a.add("dateofbirth", "dateofbirth", "dob", "birthdate");
        a.add("class", "class", "classarm", "arm", "classname", "stream");
        a.add("admissionnumber", "admissionnumber", "admissionno", "admno", "existingadmissionnumber", "regno");
        a.add("joiningroute", "joiningroute", "route", "howjoining");
        a.add("joiningnote", "joiningnote", "note", "previousschool");
        a.add("startdate", "startdate", "inclasssince", "classstartdate", "startedon", "attendancefrom");
        a.add("differentchild", "differentchild", "notaduplicate", "confirmnotduplicate");
        a.add("admissiontype", "admissiontype");
        a.add("nationality", "nationality");
        a.add("state", "state", "stateoforigin");
        a.add("lga", "lga", "localgovernment", "localgovernmentarea");
        a.add("nin", "nin", "ninnumber");
        a.add("religion", "religion");
        a.add("bloodgroup", "bloodgroup");
        a.add("genotype", "genotype");
        a.add("address", "address", "residentialaddress", "homeaddress");
        a.add("residency", "residency", "residencystatus", "dayorboarding");
        a.add("transport", "transport", "transportmode");
        a.add("department", "department", "ssdepartment", "sssdepartment", "track");
        a.add("attendanceschedule", "attendanceschedule", "schedule");
        a.add("mealplan", "mealplan");
        a.add("napschedule", "napschedule");
        a.add("medicalnotes", "medicalnotes", "medical");
        a.add("emergencyphone", "emergencyphone", "emergencycontactphone");
        a.add("emergencyrelationship", "emergencyrelationship", "emergencycontactrelationship");
        for (String p : List.of("", "2")) {
            String g = "guardian" + p;
            a.add(g + "firstname", g + "firstname");
            a.add(g + "lastname", g + "lastname", g + "surname");
            a.add(g + "email", g + "email");
            a.add(g + "phone", g + "phone");
            a.add(g + "relationship", g + "relationship");
        }
        for (String n : List.of("firstname", "lastname", "surname", "email", "phone", "relationship")) {
            m.put("secondguardian" + n, m.get("guardian2" + (n.equals("surname") ? "lastname" : n)));
        }
        return Map.copyOf(m);
    }

    private interface BiAdd { void add(String key, String... names); }

    private static Map<String, Integer> header(List<String> row) {
        Map<String, Integer> col = new HashMap<>();
        for (int i = 0; i < row.size(); i++) {
            String key = ALIASES.get(norm(row.get(i)));
            if (key != null) col.putIfAbsent(key, i);
        }
        return col;
    }

    private static String cell(List<String> r, Map<String, Integer> col, String key) {
        Integer i = col.get(key);
        if (i == null || i >= r.size() || r.get(i) == null) return null;
        String v = r.get(i).trim();
        return v.isEmpty() ? null : v;
    }

    private static String required(List<String> r, Map<String, Integer> col, String key, List<String> problems) {
        String v = cell(r, col, key);
        if (v == null) problems.add(LABELS.get(key) + " is missing.");
        return v;
    }

    // ---------------------------------------------------------------- values

    static String norm(String s) {
        return s == null ? "" : s.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]", "");
    }

    static boolean yes(String s) {
        return s != null && Set.of("yes", "y", "true", "1").contains(norm(s));
    }

    static JoiningRoute route(String text) {
        String n = norm(text);
        for (JoiningRoute j : JoiningRoute.values()) {
            if (n.equals(norm(j.name())) || n.equals(norm(j.label()))) return j;
        }
        return switch (n) {
            case "existing", "existinglearner", "migrated", "migration" -> JoiningRoute.MIGRATED;
            case "transfer", "transferred" -> JoiningRoute.TRANSFER;
            case "government", "governmentplacement", "placement" -> JoiningRoute.GOVERNMENT_PLACEMENT;
            case "returning", "returned" -> JoiningRoute.RETURNING;
            case "special", "specialplacement" -> JoiningRoute.SPECIAL_PLACEMENT;
            case "admission", "admissions" -> JoiningRoute.ADMISSIONS;
            default -> null;
        };
    }

    /** A code-set value given as its code ("DAY") or its label ("Day"). */
    private static String code(Map<String, Map<String, String>> lists, String set, String text, String label, List<String> problems) {
        if (text == null) return null;
        Map<String, String> values = lists.getOrDefault(set, Map.of());
        String n = norm(text);
        for (var e : values.entrySet()) {
            if (n.equals(norm(e.getKey())) || n.equals(norm(e.getValue()))) return e.getKey();
        }
        problems.add(label + " '" + text + "' isn't on the list" + (values.isEmpty() ? "." : ". Use one of: " + String.join(", ", new TreeSet<>(values.values())) + "."));
        return null;
    }

    static LocalDate date(String text) {
        for (DateTimeFormatter f : DATES) {
            try { return LocalDate.parse(text.trim(), f); } catch (DateTimeParseException ignored) { }
        }
        return null;
    }
}
