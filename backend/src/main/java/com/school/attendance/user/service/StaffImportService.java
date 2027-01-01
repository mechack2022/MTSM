package com.school.attendance.user.service;

import com.school.attendance.audit.dto.CreateAuditLogRequest;
import com.school.attendance.audit.enums.AuditLogCategory;
import com.school.attendance.audit.service.AuditLogService;
import com.school.attendance.codeset.service.CodeSetLookupService;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.common.util.CsvReader;
import com.school.attendance.common.util.PhoneNumberValidator;
import com.school.attendance.school.service.SchoolTiers;
import com.school.attendance.user.dto.CreateStaffRequest;
import com.school.attendance.user.dto.StaffResponse;
import com.school.attendance.teaching.dto.TeacherSubjectDtos.SubjectRef;
import com.school.attendance.user.entity.AccessRole;
import com.school.attendance.user.entity.SchoolSection;
import com.school.attendance.user.entity.StaffRole;
import com.school.attendance.user.repository.StaffRepository;
import com.school.attendance.user.repository.UserRepository;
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
 * Staff Directory › Import staff: many staff members from one CSV file. A check run reads every
 * row and says what is wrong without saving anything; the import then adds every good row,
 * one at a time through {@link StaffService#createStaff} (so the same rules, staff number and
 * login apply), and reports the rest. A row that fails never stops the others.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class StaffImportService {

    public static final int MAX_ROWS = 300;
    private static final Pattern EMAIL = Pattern.compile("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$");
    private static final List<DateTimeFormatter> DATES = List.of(
            DateTimeFormatter.ISO_LOCAL_DATE, DateTimeFormatter.ofPattern("d/M/yyyy"), DateTimeFormatter.ofPattern("d-M-yyyy"));

    /** READY / ERROR on a check; ADDED / FAILED / ERROR after an import. */
    /** subjects: the "subjects I can teach" from the file, or those the job title suggests when the column is empty. */
    public record Row(int line, String name, String email, String section, String jobTitle, String access,
                      String status, List<String> problems, String staffNumber, String subjects) {}

    public record Result(boolean imported, int total, int ready, int added, int failed, List<Row> rows) {}

    private final StaffService staffService;
    private final StaffRepository staffRepository;
    private final UserRepository userRepository;
    private final UserContactRules contactRules;
    private final SchoolTiers schoolTiers;
    private final CodeSetLookupService codeSets;
    private final ObjectProvider<AuditLogService> auditLogs;
    private final com.school.attendance.teaching.service.TeacherSubjectService teacherSubjects;

    public Result run(UUID schoolId, UUID tenantId, UUID userId, String userName, byte[] file,
                      boolean doImport, boolean sendInvitations, boolean byAdmin) {
        return run(schoolId, tenantId, userId, userName, byAdmin ? "SCHOOL_ADMIN" : "STAFF", file, doImport, sendInvitations, byAdmin);
    }

    /** {@code userRole}: the importer's role as the audit log records it (SCHOOL_ADMIN, PRINCIPAL, HEAD_TEACHER). */
    public Result run(UUID schoolId, UUID tenantId, UUID userId, String userName, String userRole, byte[] file,
                      boolean doImport, boolean sendInvitations, boolean byAdmin) {
        List<List<String>> rows = CsvReader.parse(new String(file, StandardCharsets.UTF_8));
        rows.removeIf(r -> r.stream().allMatch(c -> c == null || c.isBlank()));
        if (rows.isEmpty()) throw new BusinessException("The file is empty. Download the sample file to see the columns.");
        Map<String, Integer> col = header(rows.get(0));
        for (String need : List.of("firstname", "lastname", "email", "section", "jobtitle")) {
            if (!col.containsKey(need)) {
                throw new BusinessException("The file has no '" + LABELS.get(need) + "' column. Download the sample file to see the columns.");
            }
        }
        List<List<String>> data = rows.subList(1, rows.size());
        if (data.isEmpty()) throw new BusinessException("The file has a header row but no staff.");
        if (data.size() > MAX_ROWS) throw new BusinessException("At most " + MAX_ROWS + " staff in one file; this one has " + data.size() + ". Split it.");

        Map<String, Map<String, String>> lists = codeSets.labels(tenantId, schoolId,
                List.of("GENDER", "STAFF_DEPARTMENT", "QUALIFICATION", "EMPLOYMENT_TYPE"));
        List<SubjectRef> offered = teacherSubjects.offered(tenantId, schoolId);
        Set<String> emailsInFile = new HashSet<>();
        Set<String> phonesInFile = new HashSet<>();
        List<Row> out = new ArrayList<>();
        int ready = 0, added = 0, failed = 0;

        for (int i = 0; i < data.size(); i++) {
            List<String> r = data.get(i);
            int line = i + 2; // the header is line 1
            List<String> problems = new ArrayList<>();
            CreateStaffRequest req = new CreateStaffRequest();
            req.setFirstName(required(r, col, "firstname", problems));
            req.setLastName(required(r, col, "lastname", problems));
            String email = required(r, col, "email", problems);
            if (email != null) {
                email = email.toLowerCase(Locale.ROOT);
                if (!EMAIL.matcher(email).matches()) problems.add("'" + email + "' is not an email address.");
                else if (!emailsInFile.add(email)) problems.add("This email is on an earlier row of the file.");
                else if (staffRepository.existsByEmailAndDeletedAtIsNull(email)) problems.add("A staff member with this email already exists.");
                else if (userRepository.existsByEmail(email)) problems.add("This email already has a login in the system (a parent, or staff of another school).");
            }
            req.setEmail(email);

            String phone = cell(r, col, "phone");
            if (phone != null) {
                try {
                    phone = PhoneNumberValidator.formatOptional(phone);
                    if (!phonesInFile.add(phone)) problems.add("This phone number is on an earlier row of the file.");
                    else contactRules.requirePhoneFree(phone, null, "The phone number");
                } catch (RuntimeException e) {
                    problems.add(e.getMessage());
                }
            }
            req.setPhone(phone);

            SchoolSection section = null;
            String sectionText = required(r, col, "section", problems);
            if (sectionText != null) {
                section = section(sectionText);
                if (section == null) problems.add("Unknown section '" + sectionText + "'. Use Early Years, Primary, Junior Secondary or Senior Secondary.");
                else if (!schoolTiers.offers(schoolId, section)) problems.add("This school doesn't offer " + section.getDisplayName() + ".");
            }
            req.setSchoolSection(section);

            StaffRole job = null;
            String jobText = required(r, col, "jobtitle", problems);
            if (jobText != null) {
                job = jobTitle(jobText);
                if (job == null) problems.add("Unknown job title '" + jobText + "'. See the job titles in the sample file.");
                else if (job.isSeniorOffice()) problems.add(job.getDisplayName() + " " + StaffRole.SENIOR_OFFICE_NOTE);
                else if (section != null && !job.isApplicableForTier(section.getTierName())) {
                    problems.add(job.getDisplayName() + " isn't a job title in " + section.getDisplayName() + ".");
                }
            }
            req.setPrimaryRole(job);

            AccessRole access = null;
            String accessText = cell(r, col, "access");
            if (accessText != null) {
                access = accessRole(accessText);
                if (access == null) problems.add("Unknown app access '" + accessText + "'. Use Teacher, Non-teaching staff, Registrar, Head Teacher, Principal or School Admin, or leave it empty.");
            }
            AccessRole effective = access != null ? access : AccessRole.defaultFor(job);
            if (!byAdmin && AccessRole.ADMIN_GRANTS.contains(effective)) problems.add("Only the School Admin can give " + effective.label() + " access.");
            req.setAccessRole(access);

            req.setGender(code(lists, "GENDER", cell(r, col, "gender"), "Gender", problems));
            req.setDepartment(code(lists, "STAFF_DEPARTMENT", cell(r, col, "department"), "Department", problems));
            req.setHighestQualification(code(lists, "QUALIFICATION", cell(r, col, "qualification"), "Qualification", problems));
            String type = cell(r, col, "employmenttype");
            req.setEmploymentType(type == null ? "FULL_TIME" : code(lists, "EMPLOYMENT_TYPE", type, "Employment type", problems));
            String status = cell(r, col, "employmentstatus");
            String st = status == null ? "ACTIVE" : status.trim().toUpperCase(Locale.ROOT).replaceAll("[^A-Z]+", "_");
            if (!Set.of("ACTIVE", "INACTIVE", "SUSPENDED", "TERMINATED", "ON_LEAVE").contains(st)) {
                problems.add("Unknown employment status '" + status + "'. Use Active, On leave, Inactive, Suspended or Terminated.");
            }
            req.setEmploymentStatus(st);
            req.setTrcnLicenseNumber(cell(r, col, "trcn"));
            String dob = cell(r, col, "dateofbirth");
            if (dob != null) {
                LocalDate d = date(dob);
                if (d == null) problems.add("Date of birth '" + dob + "' isn't a date. Use 1985-03-21 or 21/03/1985.");
                else if (d.isAfter(LocalDate.now().minusYears(16))) problems.add("Date of birth " + d + " is too recent for a staff member.");
                req.setDateOfBirth(d);
            }
            req.setSendInvitationEmail(sendInvitations);
            String started = cell(r, col, "startdate");
            if (started != null) {
                LocalDate d = date(started);
                if (d == null) problems.add("Start date '" + started + "' isn't a date. Use 2024-09-09 or 09/09/2024.");
                else if (d.isAfter(LocalDate.now().plusYears(1))) problems.add("Start date " + d + " is more than a year away.");
                else if (req.getDateOfBirth() != null && !d.isAfter(req.getDateOfBirth().plusYears(15))) problems.add("Start date " + d + " is too close to the date of birth.");
                req.setDateOfEmployment(d);
            }

            // Subjects I can teach: names or codes, separated by ; (empty = what the job title suggests)
            List<SubjectRef> subjectList = new ArrayList<>();
            String subjectsText = cell(r, col, "subjects");
            if (subjectsText != null) {
                for (String part : subjectsText.split("[;|\n]")) {
                    if (part.isBlank()) continue;
                    SubjectMatch m = subject(part.trim(), section, offered);
                    if (m.problem() != null) problems.add(m.problem());
                    else if (!subjectList.contains(m.subject())) subjectList.add(m.subject());
                }
            }

            String name = ((req.getFirstName() == null ? "" : req.getFirstName()) + " " + (req.getLastName() == null ? "" : req.getLastName())).trim();
            String sectionLabel = section == null ? sectionText : section.getDisplayName();
            String jobLabel = job == null ? jobText : job.getDisplayName();
            String accessLabel = job == null && access == null ? null : effective.label();
            String subjectsLabel;
            if (!subjectList.isEmpty()) {
                subjectsLabel = subjectList.stream().map(x -> x.name() + " (" + x.sectionLabel() + ")").collect(java.util.stream.Collectors.joining(", "));
            } else if (job != null && section != null) {
                com.school.attendance.user.entity.Staff probe = new com.school.attendance.user.entity.Staff();
                probe.setPrimaryRole(job);
                probe.setSchoolSection(section);
                List<SubjectRef> sug = com.school.attendance.teaching.service.TeacherSubjectService.suggestions(probe, offered);
                subjectsLabel = sug.isEmpty() ? null : "Suggested: " + sug.stream().map(SubjectRef::name).collect(java.util.stream.Collectors.joining(", "));
            } else subjectsLabel = null;

            if (!problems.isEmpty()) {
                out.add(new Row(line, name, email, sectionLabel, jobLabel, accessLabel, "ERROR", problems, null, subjectsLabel));
                continue;
            }
            ready++;
            if (!doImport) {
                out.add(new Row(line, name, email, sectionLabel, jobLabel, accessLabel, "READY", List.of(), null, subjectsLabel));
                continue;
            }
            try {
                StaffResponse s = staffService.createStaff(schoolId, tenantId, userId, req, byAdmin);
                if (!subjectList.isEmpty() && s.getId() != null) {
                    teacherSubjects.setFromImport(s.getId(), subjectList.stream().map(SubjectRef::subjectId).toList(), userId.toString());
                }
                added++;
                out.add(new Row(line, name, email, sectionLabel, jobLabel, accessLabel, "ADDED", List.of(), s.getStaffNumber(), subjectsLabel));
            } catch (RuntimeException e) {
                failed++;
                String why = e.getCause() != null && e.getMessage() != null && e.getMessage().startsWith("Failed to provision")
                        ? "The login couldn't be created: " + e.getCause().getMessage()
                        : e.getMessage();
                log.warn("Staff import line {} ({}) failed: {}", line, email, why);
                out.add(new Row(line, name, email, sectionLabel, jobLabel, accessLabel, "FAILED", List.of(why == null ? "Could not be added." : why), null, subjectsLabel));
            }
        }

        if (doImport && added > 0) {
            var audit = auditLogs.getIfAvailable();
            if (audit != null) {
                try {
                    audit.createAuditLog(CreateAuditLogRequest.builder()
                            .tenantId(tenantId).schoolId(schoolId).userId(userId).userName(userName == null ? "School staff" : userName)
                            .userRole(userRole == null ? "SCHOOL_ADMIN" : userRole).severity("INFO")
                            .category(AuditLogCategory.AUDIT_TRAIL)
                            .eventTitle("Staff imported from a file")
                            .eventDescription(added + " staff member(s) added from a CSV file" + (failed > 0 ? "; " + failed + " failed" : "")
                                    + (out.size() - ready > 0 ? "; " + (out.size() - ready) + " row(s) had mistakes" : "")
                                    + (sendInvitations ? "; invitation emails sent." : "; no invitation emails."))
                            .build());
                } catch (RuntimeException e) {
                    log.warn("Could not audit the staff import: {}", e.getMessage());
                }
            }
        }
        return new Result(doImport, out.size(), ready, added, failed, out);
    }

    // ---------------------------------------------------------------- columns

    private static final Map<String, String> LABELS = Map.of("firstname", "First name", "lastname", "Last name",
            "email", "Email", "section", "Section", "jobtitle", "Job title");

    private static final Map<String, String> ALIASES = Map.ofEntries(
            Map.entry("firstname", "firstname"), Map.entry("first", "firstname"), Map.entry("givenname", "firstname"),
            Map.entry("lastname", "lastname"), Map.entry("surname", "lastname"), Map.entry("familyname", "lastname"),
            Map.entry("email", "email"), Map.entry("emailaddress", "email"),
            Map.entry("phone", "phone"), Map.entry("phonenumber", "phone"), Map.entry("mobile", "phone"),
            Map.entry("section", "section"), Map.entry("schoolsection", "section"), Map.entry("tier", "section"),
            Map.entry("jobtitle", "jobtitle"), Map.entry("role", "jobtitle"), Map.entry("primaryrole", "jobtitle"), Map.entry("position", "jobtitle"),
            Map.entry("access", "access"), Map.entry("appaccess", "access"), Map.entry("accessrole", "access"),
            Map.entry("department", "department"),
            Map.entry("qualification", "qualification"), Map.entry("highestqualification", "qualification"),
            Map.entry("trcn", "trcn"), Map.entry("trcnnumber", "trcn"), Map.entry("trcnlicensenumber", "trcn"),
            Map.entry("dateofbirth", "dateofbirth"), Map.entry("dob", "dateofbirth"), Map.entry("birthdate", "dateofbirth"),
            Map.entry("gender", "gender"), Map.entry("sex", "gender"),
            Map.entry("employmenttype", "employmenttype"), Map.entry("type", "employmenttype"),
            Map.entry("employmentstatus", "employmentstatus"), Map.entry("status", "employmentstatus"),
            Map.entry("startdate", "startdate"), Map.entry("dateofemployment", "startdate"), Map.entry("employmentdate", "startdate"),
            Map.entry("datejoined", "startdate"), Map.entry("started", "startdate"),
            Map.entry("subjects", "subjects"), Map.entry("subjectsicanteach", "subjects"), Map.entry("canteach", "subjects"),
            Map.entry("subjectscanteach", "subjects"), Map.entry("teaches", "subjects"));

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

    static SchoolSection section(String text) {
        String n = norm(text);
        for (SchoolSection s : SchoolSection.values()) {
            if (n.equals(norm(s.name())) || n.equals(norm(s.getDisplayName())) || n.equals(norm(s.getCode()))) return s;
        }
        return switch (n) {
            case "ey", "earlyyears", "nursery", "creche", "kindergarten" -> SchoolSection.EARLY_YEARS;
            case "primary", "basic", "pry" -> SchoolSection.PRIMARY;
            case "jss", "junior", "juniorsecondary", "js" -> SchoolSection.JUNIOR_SECONDARY;
            case "sss", "senior", "seniorsecondary", "ss" -> SchoolSection.SENIOR_SECONDARY;
            default -> null;
        };
    }

    static StaffRole jobTitle(String text) {
        String n = norm(text);
        for (StaffRole r : StaffRole.values()) {
            if (n.equals(norm(r.name())) || n.equals(norm(r.getDisplayName()))) return r;
        }
        return null;
    }

    static AccessRole accessRole(String text) {
        String n = norm(text);
        for (AccessRole a : AccessRole.values()) {
            if (n.equals(norm(a.name())) || n.equals(norm(a.label())) || n.equals(norm(a.keycloakRole()))) return a;
        }
        return n.equals("nonteaching") ? AccessRole.STAFF : null;
    }

    /** A code-set value given as its code ("FULL_TIME") or its label ("Full Time"). */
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

    record SubjectMatch(SubjectRef subject, String problem) {}

    /**
     * A subject written as its name or code. Looked for in the teacher's section first ("Mathematics"
     * for an SSS teacher is SSS Mathematics), then in any section; "JSS Mathematics" names the section.
     */
    static SubjectMatch subject(String text, SchoolSection section, List<SubjectRef> offered) {
        String n = norm(text);
        // A code names one subject exactly (SSS_FMATH)
        for (SubjectRef s : offered) if (n.equals(norm(s.code()))) return new SubjectMatch(s, null);
        String sectionHint = null;
        for (SchoolSection sec : SchoolSection.values()) {
            for (String p : List.of(norm(sec.getDisplayName()), sec == SchoolSection.JUNIOR_SECONDARY ? "jss" : sec == SchoolSection.SENIOR_SECONDARY ? "sss" : sec == SchoolSection.PRIMARY ? "primary" : "earlyyears")) {
                if (n.startsWith(p) && n.length() > p.length()) { sectionHint = sec.name(); n = n.substring(p.length()); break; }
            }
            if (sectionHint != null) break;
        }
        String hint = sectionHint != null ? sectionHint : section == null ? null : section.name();
        String key = n;
        List<List<SubjectRef>> tiers = new ArrayList<>();
        tiers.add(offered.stream().filter(s -> hint == null || hint.equals(s.section())).toList());
        if (sectionHint == null) tiers.add(offered);
        for (List<SubjectRef> pool : tiers) {
            List<SubjectRef> exact = pool.stream().filter(s -> key.equals(norm(s.name())) || key.equals(norm(s.code()))).toList();
            if (exact.size() == 1) return new SubjectMatch(exact.get(0), null);
            if (exact.size() > 1 && pool != offered) return new SubjectMatch(exact.get(0), null);
            List<SubjectRef> near = pool.stream().filter(s -> norm(s.name()).contains(key)).toList();
            if (near.size() == 1) return new SubjectMatch(near.get(0), null);
            if (near.size() > 1) {
                return new SubjectMatch(null, "'" + text + "' could be " + near.stream().limit(4).map(x -> x.name() + " (" + x.sectionLabel() + ")").distinct()
                        .collect(java.util.stream.Collectors.joining(" or ")) + ". Write the full name, e.g. 'JSS " + near.get(0).name() + "'.");
            }
        }
        return new SubjectMatch(null, "The school doesn't offer a subject called '" + text + "'.");
    }

    static LocalDate date(String text) {
        for (DateTimeFormatter f : DATES) {
            try { return LocalDate.parse(text.trim(), f); } catch (DateTimeParseException ignored) { }
        }
        return null;
    }
}
