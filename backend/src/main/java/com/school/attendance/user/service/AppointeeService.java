package com.school.attendance.user.service;

import com.school.attendance.academiccalendar.entity.AcademicTerm;
import com.school.attendance.academiccalendar.repository.AcademicTermRepository;
import com.school.attendance.audit.dto.CreateAuditLogRequest;
import com.school.attendance.audit.enums.AuditLogCategory;
import com.school.attendance.audit.service.AuditLogService;
import com.school.attendance.classmanagement.entity.ClassArm;
import com.school.attendance.classmanagement.repository.ClassArmRepository;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.common.exception.DuplicateResourceException;
import com.school.attendance.common.exception.ResourceNotFoundException;
import com.school.attendance.common.util.PhoneNumberValidator;
import com.school.attendance.email.entity.EmailVerification;
import com.school.attendance.email.service.EmailService;
import com.school.attendance.email.service.EmailVerificationService;
import com.school.attendance.keycloak.KeycloakUserService;
import com.school.attendance.meeting.repository.ParentMeetingRepository;
import com.school.attendance.school.entity.School;
import com.school.attendance.school.repository.SchoolRepository;
import com.school.attendance.school.service.SchoolTiers;
import com.school.attendance.security.TenantContext;
import com.school.attendance.teaching.entity.TeachingAssignment;
import com.school.attendance.teaching.repository.TeacherSubjectRepository;
import com.school.attendance.teaching.repository.TeachingAssignmentRepository;
import com.school.attendance.user.dto.AppointeeDtos.*;
import com.school.attendance.user.dto.CreateStaffRequest;
import com.school.attendance.user.dto.StaffResponse;
import com.school.attendance.user.dto.UpdateStaffRequest;
import com.school.attendance.user.entity.AccessRole;
import com.school.attendance.user.entity.SchoolSection;
import com.school.attendance.user.entity.Staff;
import com.school.attendance.user.entity.StaffRole;
import com.school.attendance.user.entity.User;
import com.school.attendance.user.repository.StaffRepository;
import com.school.attendance.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * The tenant admin appoints, moves and suspends the leaders of the tenant's schools. The work on the record
 * and the login is done by {@link StaffService}, the same as at the school. Other staff are listed but
 * belong to their school: only the school changes them.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AppointeeService {

    /** The offices a tenant admin fills, in the order the page shows them. */
    static final List<StaffRole> OFFICES = StaffRole.SENIOR_OFFICES;

    private final TenantContext context;
    private final StaffService staffService;
    private final StaffRepository staffRepository;
    private final SchoolRepository schools;
    private final SchoolTiers tiers;
    private final UserRepository users;
    private final UserContactRules contactRules;
    private final KeycloakUserService keycloak;
    private final EmailVerificationService verification;
    private final EmailService email;
    private final AuditLogService audit;
    private final ClassArmRepository classArms;
    private final TeachingAssignmentRepository assignments;
    private final TeacherSubjectRepository teacherSubjects;
    private final AcademicTermRepository terms;
    private final ParentMeetingRepository meetings;

    // ---- Reading -------------------------------------------------------------

    @Transactional(readOnly = true)
    public Overview overview() {
        UUID tenant = tenant();
        List<School> all = schools.findAllByTenantId(tenant);
        Map<UUID, School> byId = all.stream().collect(Collectors.toMap(School::getId, s -> s));
        List<Staff> staff = staffRepository.findByTenantIdAndDeletedAtIsNull(tenant).stream()
                .filter(s -> byId.containsKey(s.getSchoolId())).toList();

        List<Person> people = new ArrayList<>();
        for (School s : all) {
            users.findById(s.getSchoolHeadUserId()).filter(u -> !u.isDeleted()).ifPresent(u -> people.add(schoolAdmin(s, u)));
        }
        staff.forEach(s -> people.add(person(s, byId.get(s.getSchoolId()))));
        people.sort(Comparator.comparing(Person::appointee).reversed()
                .thenComparing(Person::school, String.CASE_INSENSITIVE_ORDER)
                .thenComparing(p -> rank(p.job()))
                .thenComparing(Person::name, String.CASE_INSENSITIVE_ORDER));

        Set<UUID> led = staff.stream().filter(AppointeeService::works).filter(AppointeeService::headsSchool)
                .map(Staff::getSchoolId).collect(Collectors.toSet());
        List<Campus> campuses = all.stream().map(s -> new Campus(s.getId(), s.getName(), led.contains(s.getId()),
                OFFICES.stream().filter(j -> sectionFor(s.getId(), j, null) != null).map(Enum::name).toList())).toList();
        return new Overview(people, campuses, OFFICES.stream()
                .map(j -> new Job(j.name(), title(j), AccessRole.defaultFor(j).label())).toList());
    }

    /** The short name of an office ("Principal", not "School Head / Principal"), as it reads in a sentence. */
    static String title(StaffRole job) {
        return switch (job) {
            case PRINCIPAL -> "Principal";
            case VICE_PRINCIPAL -> "Vice Principal";
            case HEAD_TEACHER -> "Head Teacher";
            case BURSAR -> "Bursar";
            case REGISTRAR -> "Registrar";
            default -> job.getDisplayName();
        };
    }

    private static int rank(String job) {
        if (job == null) return -1; // the School Admin first
        int i = OFFICES.indexOf(StaffRole.valueOf(job));
        return i < 0 ? OFFICES.size() : i;
    }

    private static boolean works(Staff s) {
        return "ACTIVE".equals(s.getEmploymentStatus()) || "ON_LEAVE".equals(s.getEmploymentStatus());
    }

    private static boolean headsSchool(Staff s) {
        return s.getPrimaryRole() == StaffRole.PRINCIPAL || s.getPrimaryRole() == StaffRole.HEAD_TEACHER
                || AccessRole.PRINCIPAL.name().equals(s.getAccessRole());
    }

    /** A leadership post by title, or someone the school gave a leader's access. */
    static boolean isAppointee(Staff s) {
        return OFFICES.contains(s.getPrimaryRole())
                || (s.getAccessRole() != null && AccessRole.ADMIN_GRANTS.contains(AccessRole.valueOf(s.getAccessRole())));
    }

    private static Person person(Staff s, School school) {
        String status = s.getEmploymentStatus() == null ? "ACTIVE" : s.getEmploymentStatus();
        // The app never records a School Admin's first sign-in on their staff record
        boolean signedIn = s.getAccountActivatedAt() != null || AccessRole.SCHOOL_ADMIN.name().equals(s.getAccessRole());
        if ("ACTIVE".equals(status) && !signedIn) status = "PENDING";
        AccessRole access = s.getAccessRole() != null ? AccessRole.valueOf(s.getAccessRole()) : AccessRole.defaultFor(s.getPrimaryRole());
        return new Person(s.getId(), "STAFF", isAppointee(s), s.getFullName(), s.getEmail(), s.getPhone(),
                s.getPrimaryRole().name(), title(s.getPrimaryRole()), access.label(), school.getId(), school.getName(),
                s.getStaffNumber(), status, s.getInvitationSentAt());
    }

    private static Person schoolAdmin(School s, User u) {
        String name = ((u.getFirstName() == null ? "" : u.getFirstName()) + " " + (u.getLastName() == null ? "" : u.getLastName())).trim();
        return new Person(u.getId(), "SCHOOL_ADMIN", true, name.isEmpty() ? u.getEmail() : name, u.getEmail(), u.getPhone(), null,
                "School Admin", AccessRole.SCHOOL_ADMIN.label(), s.getId(), s.getName(), null,
                Boolean.TRUE.equals(u.getEmailVerified()) ? "ACTIVE" : "PENDING", null);
    }

    // ---- Changes -------------------------------------------------------------

    @Transactional
    public Result appoint(Appoint r) {
        School school = school(r.schoolId());
        SchoolSection section = requireOffice(school, r.job());
        String[] name = splitName(r.fullName());
        String address = clean(r.email());
        requireEmailFree(address, null);
        StaffResponse made = staffService.createStaff(school.getId(), school.getTenantId(), caller(), CreateStaffRequest.builder()
                .firstName(name[0]).lastName(name[1]).email(address).phone(r.phone())
                .schoolSection(section).primaryRole(r.job()).accessRole(AccessRole.defaultFor(r.job()))
                .employmentStatus("ACTIVE").sendInvitationEmail(true).build(), true);
        Staff staff = staffRepository.findByIdAndDeletedAtIsNull(made.getId()).orElseThrow();
        record(staff, school, "Leader appointed", staff.getFullName() + " is now " + title(r.job()) + " of " + school.getName() + ".",
                null, title(r.job()), null);
        return new Result(person(staff, school), staff.getInvitationSentAt() != null);
    }

    /** Someone already on the staff of a school of the tenant: they keep their record, email and password. */
    @Transactional
    public Result appointExisting(UUID id, AppointExisting r) {
        Staff staff = mine(id);
        return change(staff, r.schoolId(), r.job(), null, true, isAppointee(staff) ? "Leader reassigned" : "Leader appointed");
    }

    @Transactional
    public Result edit(UUID id, Edit r) {
        Staff staff = appointee(id);
        School school = school(staff.getSchoolId());
        String before = summary(staff);
        boolean renamed = !staff.getFullName().trim().equalsIgnoreCase(r.fullName().trim().replaceAll("\\s+", " "));
        String[] name = renamed ? splitName(r.fullName()) : new String[]{staff.getFirstName(), staff.getLastName()};
        String phone = PhoneNumberValidator.formatOptional(r.phone());
        String address = clean(r.email());
        User user = userOf(staff);
        boolean newEmail = !address.equalsIgnoreCase(staff.getEmail());
        boolean newPhone = phone != null && !phone.equals(staff.getPhone());
        if (newEmail) {
            if (signedIn(staff)) throw new BusinessException(staff.getFullName() + " already signs in with " + staff.getEmail() + ", so it can't be changed here.");
            requireEmailFree(address, user);
        }
        if (newPhone) contactRules.requirePhoneFree(phone, user == null ? null : user.getId(), "The phone number");

        StaffRole oldJob = staff.getPrimaryRole();
        staffService.updateStaff(id, school.getId(), caller(), UpdateStaffRequest.builder().firstName(name[0]).lastName(name[1])
                .phone(phone).email(newEmail ? address : null).build());
        if (r.job() != oldJob) giveOffice(staff, school, r.job());

        if (user != null && (renamed || newEmail || newPhone)) {
            user.setFirstName(name[0]);
            user.setLastName(name[1]);
            if (newPhone) user.setPhone(phone);
            if (newEmail) user.setEmail(address);
            users.save(user);
        }
        String after = summary(staff);
        if (!after.equals(before)) {
            record(staff, school, "Leader's details changed", staff.getFullName() + " at " + school.getName() + ".", before, after, null);
        }
        staffRepository.flush(); // a clash shows before the login is touched
        if ((renamed || newEmail) && hasLogin(staff)) {
            keycloak.updateUserProfile(staff.getUserId().toString(), newEmail ? address : null, name[0], name[1]);
        }
        // The first login email went to the wrong address: send it to the right one
        Boolean sent = newEmail && hasLogin(staff) ? staffService.resendLogin(id, school.getId()).invitationSent() : null;
        return new Result(person(staff, school), sent);
    }

    /** Another campus, another office, or both. It happens at once: the login opens the new school from the next sign-in. */
    @Transactional
    public Result reassign(UUID id, Reassign r) {
        return change(appointee(id), r.schoolId(), r.job(), r.note(), r.emailThem(), "Leader reassigned");
    }

    private Result change(Staff staff, UUID toSchool, StaffRole job, String typedNote, boolean emailThem, String title) {
        UUID id = staff.getId();
        School from = school(staff.getSchoolId());
        School to = school(toSchool);
        boolean moves = !from.getId().equals(to.getId());
        StaffRole oldJob = staff.getPrimaryRole();
        if (!moves && oldJob == job) throw new BusinessException("Choose a different campus or a different office.");
        if (!works(staff)) throw new BusinessException("Restore " + staff.getFullName() + "'s access first.");
        requireOffice(to, job);
        if (moves) {
            requireNothingLeft(staff, from, "they can move");
            staff.setSchoolId(to.getId());
            // Today may already be on the old school's staff register, so the new one starts tomorrow
            staff.setDateOfEmployment(LocalDate.now().plusDays(1));
            // The list holds the old school's subjects
            teacherSubjects.findByStaffIdAndDeletedAtIsNull(id).forEach(s -> {
                s.setDeletedAt(LocalDateTime.now());
                teacherSubjects.save(s);
            });
        }
        giveOffice(staff, to, job);
        String note = typedNote == null || typedNote.isBlank() ? null : typedNote.trim();
        record(staff, to, title, staff.getFullName() + " is now " + title(job) + " of " + to.getName() + ".",
                title(oldJob) + ", " + from.getName(), title(job) + ", " + to.getName(), note);
        staffRepository.flush();
        if (moves && hasLogin(staff)) keycloak.setUserAttribute(staff.getUserId().toString(), "school_id", to.getId().toString());
        // Some staff records were added without a login
        Boolean sent = hasLogin(staff) ? null
                : staffService.createLogin(id, to.getId(), caller(), AccessRole.valueOf(staff.getAccessRole()), true).invitationSent();
        if (emailThem) tellThem(staff, to, job, moves, note);
        return new Result(person(staff, to), sent);
    }

    @Transactional
    public Result setSuspended(UUID id, boolean suspend) {
        Staff staff = appointee(id);
        School school = school(staff.getSchoolId());
        if (suspend == works(staff)) {
            staffService.updateStaff(id, school.getId(), caller(), UpdateStaffRequest.builder().employmentStatus(suspend ? "SUSPENDED" : "ACTIVE").build());
            record(staff, school, suspend ? "Leader suspended" : "Leader restored", staff.getFullName() + ", " + title(staff.getPrimaryRole())
                    + " of " + school.getName() + (suspend ? ", can no longer sign in." : ", can sign in again."), null, null, null);
        }
        return new Result(person(staff, school), null);
    }

    @Transactional
    public Result resend(UUID id) {
        UUID tenant = tenant();
        for (School s : schools.findBySchoolHeadUserId(id)) {
            if (!s.getTenantId().equals(tenant)) continue;
            User u = users.findById(id).orElseThrow(() -> new ResourceNotFoundException("Person not found"));
            if (Boolean.TRUE.equals(u.getEmailVerified())) throw new BusinessException("They have already opened their email link.");
            verification.resendVerificationEmail(u.getEmail(), EmailVerification.VerificationType.SCHOOL_ADMIN);
            return new Result(schoolAdmin(s, u), true);
        }
        Staff staff = appointee(id);
        School school = school(staff.getSchoolId());
        if (!works(staff)) throw new BusinessException("Restore " + staff.getFullName() + "'s access first.");
        // A new temporary password would lock out someone who already chose their own
        if (signedIn(staff)) {
            if (staff.getAccountActivatedAt() == null) staff.setAccountActivatedAt(LocalDateTime.now());
            return new Result(person(staff, school), false);
        }
        boolean sent = Boolean.TRUE.equals(hasLogin(staff)
                ? staffService.resendLogin(id, school.getId()).invitationSent()
                : staffService.createLogin(id, school.getId(), caller(), null, true).invitationSent());
        if (!sent) throw new BusinessException("The email could not be sent. Try again in a few minutes.");
        return new Result(person(staff, school), true);
    }

    // ---- Parts ---------------------------------------------------------------

    /** The new title, a section it fits, and the app access that goes with it (School Admin access is kept). */
    private void giveOffice(Staff staff, School school, StaffRole job) {
        boolean newJob = staff.getPrimaryRole() != job;
        SchoolSection section = sectionFor(school.getId(), job, staff.getSchoolSection());
        if (section == null) requireOffice(school, job);
        AccessRole access = AccessRole.defaultFor(job);
        // These logins have no class register, teaching or meetings pages, so nothing may be left on them
        if (newJob && (access == AccessRole.STAFF || access == AccessRole.REGISTRAR)
                && !AccessRole.SCHOOL_ADMIN.name().equals(staff.getAccessRole())) {
            requireNothingLeft(staff, school, "they become " + title(job));
        }
        staff.setSchoolSection(section);
        staff.setPrimaryRole(job);
        staff.setUpdatedBy(caller());
        staffRepository.save(staff);
        if (newJob && !AccessRole.SCHOOL_ADMIN.name().equals(staff.getAccessRole())) {
            staffService.changeAccess(staff.getId(), school.getId(), caller(), access, true);
        }
    }

    /** Classes, lessons and meetings stay at the old school, so someone there has to take them over first. */
    private void requireNothingLeft(Staff staff, School from, String before) {
        List<String> left = new ArrayList<>();
        List<String> arms = classArms.findBySchoolIdAndLeadCaregiver(from.getId(), staff.getId()).stream().map(ClassArm::getFullName).toList();
        if (!arms.isEmpty()) left.add("class teacher of " + String.join(", ", arms));
        List<TeachingAssignment> taught = assignments.findBySchoolIdAndStaffId(from.getId(), staff.getId());
        Map<UUID, LocalDate> ends = new HashMap<>();
        terms.findAllById(taught.stream().map(TeachingAssignment::getTermId).collect(Collectors.toSet()))
                .forEach((AcademicTerm t) -> ends.put(t.getId(), t.getEndDate()));
        LocalDate today = LocalDate.now();
        long lessons = taught.stream().filter(a -> ends.get(a.getTermId()) != null && !ends.get(a.getTermId()).isBefore(today)).count();
        if (lessons > 0) left.add("teaching " + lessons + (lessons == 1 ? " subject" : " subjects") + " there");
        Set<String> open = new HashSet<>(List.of("REQUESTED", "PROPOSED", "CONFIRMED"));
        long booked = meetings.findBySchoolIdAndStaffIdAndDateGreaterThanEqualOrderByDateAscTimeAsc(from.getId(), staff.getId(), today)
                .stream().filter(m -> open.contains(m.getStatus())).count();
        if (booked > 0) left.add("due to meet parents (" + booked + ")");
        if (!left.isEmpty()) {
            throw new BusinessException(staff.getFullName() + " is still " + String.join(" and ", left) + ". "
                    + from.getName() + " must hand this over before " + before + ".");
        }
    }

    private void tellThem(Staff staff, School to, StaffRole job, boolean moves, String note) {
        String line = staff.getFullName() + " is now " + title(job) + " of " + to.getName() + ".";
        String why = note == null ? "" : "\n\nNote: " + note;
        String own = "Dear " + staff.getFirstName() + ",\n\nYou are now " + title(job) + " of " + to.getName() + "."
                + (moves ? " Sign out and in again to open your new school." : " Sign out and in again to see your new menu.")
                + " Your email and password stay the same." + why;
        String admin = users.findById(to.getSchoolHeadUserId()).map(User::getEmail).orElse(null);
        Runnable job2 = () -> {
            mail(staff.getEmail(), "Your new appointment: " + to.getName(), own);
            if (admin != null && !admin.equalsIgnoreCase(staff.getEmail())) mail(admin, "New appointment: " + staff.getFullName(), line + why);
        };
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            job2.run();
            return;
        }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                job2.run();
            }
        });
    }

    private void mail(String to, String subject, String body) {
        try {
            email.sendTextEmail(to, subject.replaceAll("[\\r\\n]+", " "), body);
        } catch (Exception e) {
            log.warn("An appointment email could not be sent: {}", e.getMessage());
        }
    }

    private void record(Staff staff, School school, String title, String text, String from, String to, String reason) {
        UUID by = caller();
        String name = users.findByKeycloakId(by.toString()).map(u -> (u.getFirstName() + " " + u.getLastName()).trim()).orElse("Tenant Admin");
        audit.createAuditLog(CreateAuditLogRequest.builder().tenantId(school.getTenantId()).schoolId(school.getId())
                .userId(by).userName(name).userRole("TENANT_ADMIN").severity("INFO").category(AuditLogCategory.STAFF_APPOINTMENT)
                .affectedEntity(staff.getFullName()).affectedEntityType("Staff").affectedEntityId(staff.getId())
                .eventTitle(title).eventDescription(text).changeFrom(from).changeTo(to).changeReason(reason).isSystemGenerated(false).build());
    }

    private static String summary(Staff s) {
        return s.getFullName() + ", " + title(s.getPrimaryRole()) + ", " + s.getEmail() + ", " + (s.getPhone() == null ? "no phone" : s.getPhone());
    }

    private boolean hasLogin(Staff s) {
        return s.getUserId() != null && keycloak.userExists(s.getUserId().toString());
    }

    /** They chose their own password, whether or not the app recorded the sign-in. */
    private boolean signedIn(Staff s) {
        return hasLogin(s) && (s.getAccountActivatedAt() != null || !keycloak.isWaitingForFirstPassword(s.getUserId().toString()));
    }

    private User userOf(Staff s) {
        return s.getUserId() == null ? null : users.findByKeycloakId(s.getUserId().toString()).orElse(null);
    }

    /** Never takes over a login that already exists: it may be another person's. */
    private void requireEmailFree(String address, User except) {
        boolean used = staffRepository.existsByEmailAndDeletedAtIsNull(address)
                || users.findByEmail(address).filter(u -> except == null || !u.getId().equals(except.getId())).isPresent()
                || keycloak.getUserByEmail(address).isPresent();
        if (used) throw new DuplicateResourceException("The email " + address + " is already used by another account.");
    }

    private SchoolSection requireOffice(School school, StaffRole job) {
        if (!OFFICES.contains(job)) throw new BusinessException("Teachers and other staff are added by the school itself.");
        SchoolSection section = sectionFor(school.getId(), job, null);
        if (section == null) throw new BusinessException(school.getName() + " has no section for a " + title(job) + ".");
        return section;
    }

    /** The section they are in now if it still fits, else the school's highest section the title goes with. */
    private SchoolSection sectionFor(UUID schoolId, StaffRole job, SchoolSection now) {
        List<SchoolSection> fits = tiers.offered(schoolId).stream().filter(s -> job.isApplicableForTier(s.getTierName())).toList();
        if (fits.isEmpty()) return null;
        return now != null && fits.contains(now) ? now : fits.get(fits.size() - 1);
    }

    private static String[] splitName(String full) {
        String n = full.trim().replaceAll("\\s+", " ");
        int cut = n.lastIndexOf(' ');
        if (cut < 0) throw new BusinessException("Enter the first name and the last name.");
        if (cut > 100 || n.length() - cut - 1 > 100) throw new BusinessException("The name is too long.");
        return new String[]{n.substring(0, cut), n.substring(cut + 1)};
    }

    private static String clean(String address) {
        return address.trim().toLowerCase(Locale.ROOT);
    }

    /** Someone else's staff are "not found"; a school's own staff are not the tenant admin's to change. */
    private Staff appointee(UUID id) {
        Staff s = mine(id);
        if (!isAppointee(s)) throw new BusinessException(s.getFullName() + " is managed by their school.");
        return s;
    }

    private Staff mine(UUID id) {
        return staffRepository.findByIdAndDeletedAtIsNull(id).filter(x -> x.getTenantId().equals(tenant()))
                .orElseThrow(() -> new ResourceNotFoundException("Person not found"));
    }

    private School school(UUID id) {
        return schools.findById(id).filter(s -> s.getTenantId().equals(tenant()))
                .orElseThrow(() -> new ResourceNotFoundException("School not found"));
    }

    private UUID tenant() {
        return context.getCurrentTenantId().orElseThrow(() -> new BusinessException("Your login is not linked to a tenant."));
    }

    private UUID caller() {
        return UUID.fromString(context.getCurrentUserId().orElseThrow(() -> new BusinessException("Sign in again.")));
    }
}
