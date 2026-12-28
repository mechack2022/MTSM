package com.school.attendance.student.service;

import com.school.attendance.student.entity.JoiningRoute;
import com.school.attendance.academiccalendar.entity.AcademicSession;
import com.school.attendance.academiccalendar.entity.AcademicTerm;
import com.school.attendance.academiccalendar.entity.SessionStatus;
import com.school.attendance.academiccalendar.repository.AcademicSessionRepository;
import com.school.attendance.academiccalendar.repository.AcademicTermRepository;
import com.school.attendance.classmanagement.entity.ClassArm;
import com.school.attendance.classmanagement.repository.ClassArmRepository;
import com.school.attendance.admission.entity.AdmissionApplication;
import com.school.attendance.admission.service.AdmissionApplicationService;
import com.school.attendance.codeset.service.CodeSetLookupService;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.common.exception.DuplicateResourceException;
import com.school.attendance.common.exception.ResourceNotFoundException;
import com.school.attendance.common.util.PhoneNumberValidator;
import com.school.attendance.school.entity.School;
import com.school.attendance.school.enums.EducationalTier;
import com.school.attendance.school.repository.SchoolRepository;
import com.school.attendance.storage.service.ImageCategory;
import com.school.attendance.storage.service.StorageService;
import com.school.attendance.student.dto.EnrollStudentRequest;
import com.school.attendance.student.dto.StudentActionRequests;
import com.school.attendance.student.dto.StudentHistoryResponse;
import com.school.attendance.student.dto.StudentResponse.GuardianSummary;
import com.school.attendance.student.dto.UpdateStudentRequest;
import com.school.attendance.student.entity.StudentGuardian;
import com.school.attendance.student.entity.StudentHistory;
import com.school.attendance.student.repository.StudentGuardianRepository;
import com.school.attendance.student.repository.StudentHistoryRepository;
import com.school.attendance.student.service.StudentHistoryRecorder.Changes;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.security.access.AccessDeniedException;
import com.school.attendance.student.dto.StudentResponse;
import com.school.attendance.student.entity.Student;
import com.school.attendance.student.repository.StudentRepository;
import com.school.attendance.user.entity.SchoolSection;
import com.school.attendance.user.entity.User;
import com.school.attendance.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import com.school.attendance.attendance.service.SchoolDays;
import java.time.Year;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class StudentService {

    private final StudentRepository studentRepository;
    private final SchoolRepository schoolRepository;
    private final ClassArmRepository classArmRepository;
    private final AcademicSessionRepository sessionRepository;
    private final AcademicTermRepository termRepository;
    private final CodeSetLookupService codeSetLookupService;
    private final GuardianAccountService guardianAccountService;
    private final UserRepository userRepository;
    private final StorageService storageService;
    private final StudentGuardianRepository linkRepository;
    private final StudentGuardianService guardianService;
    private final LeavingNoticeService leavingNotices;
    private final GuardianAccessService guardianAccessService;
    private final StudentHistoryRecorder history;
    private final LearnerPlacements placements;
    private final StudentHistoryRepository historyRepository;
    private final ObjectProvider<StudentDependencyCheck> dependencyChecks;
    private final AdmissionApplicationService admissionApplications;

    /**
     * What an admitted applicant's enrolment changes from their application. The child, the
     * class admitted into and the primary guardian are fixed by the accepted offer.
     */
    static List<String> changedFromApplication(AdmissionApplication a, EnrollStudentRequest r, ClassArm arm) {
        List<String> out = new java.util.ArrayList<>();
        if (!same(a.getFirstName(), r.getFirstName())) out.add("first name");
        if (!same(a.getLastName(), r.getLastName())) out.add("surname");
        if (!a.getDateOfBirth().equals(r.getDateOfBirth())) out.add("date of birth");
        if (!same(a.getGender(), r.getGender())) out.add("gender");
        if (!same(a.getAdmissionType(), r.getAdmissionType())) out.add("admission type");
        if (arm.getClassName() != null && !same(a.getLevel(), arm.getClassName().getDisplayName())) out.add("class (admitted into " + a.getLevel() + ")");
        EnrollStudentRequest.GuardianDetails g = r.getGuardian();
        if (g == null) {
            out.add("primary guardian");
            return out;
        }
        if (!same(a.getGuardianFirstName(), g.getFirstName()) || !same(a.getGuardianLastName(), g.getLastName())) out.add("guardian name");
        if (!same(a.getGuardianEmail(), g.getEmail())) out.add("guardian email");
        if (!same(a.getGuardianRelationship(), g.getRelationship())) out.add("guardian relationship");
        if (!samePhone(a.getGuardianPhone(), g.getPhone())) out.add("guardian phone");
        return out;
    }

    private static boolean same(String a, String b) {
        return (a == null ? "" : a.trim()).equalsIgnoreCase(b == null ? "" : b.trim());
    }

    private static boolean samePhone(String stored, String given) {
        try {
            return com.school.attendance.common.util.PhoneNumberValidator.validateAndFormat(given).equals(stored);
        } catch (RuntimeException e) {
            return same(stored, given);
        }
    }

    /**
     * Enrolment fields that are required only in some cases. The always-required ones are
     * enforced by Bean Validation on {@link EnrollStudentRequest}.
     */
    static void requireConditionalFields(SchoolSection section, EnrollStudentRequest r) {
        java.util.List<String> missing = new java.util.ArrayList<>();
        boolean early = section == SchoolSection.EARLY_YEARS;
        if (!early && blankToNull(r.getResidencyStatus()) == null) missing.add("residency status");
        if (!early && "DAY".equals(r.getResidencyStatus()) && blankToNull(r.getTransportMode()) == null) missing.add("transport mode (day learner)");
        if (section == SchoolSection.SENIOR_SECONDARY && blankToNull(r.getSssDepartment()) == null) missing.add("department track");
        if (early && blankToNull(r.getAttendanceSchedule()) == null) missing.add("attendance schedule");
        if ("NG".equals(r.getNationality())) {
            if (blankToNull(r.getStateOfOriginId()) == null) missing.add("state of origin");
            if (blankToNull(r.getLgaId()) == null) missing.add("LGA");
        }
        if (blankToNull(r.getEmergencyContactPhone()) != null && blankToNull(r.getEmergencyContactRelationship()) == null) {
            missing.add("emergency contact relationship");
        }
        if (!missing.isEmpty()) {
            throw new BusinessException("Missing required information: " + String.join(", ", missing) + ".");
        }
    }

    /**
     * Enrolls a learner into a class arm and links (or creates) the primary guardian's
     * login account. Everything is validated before any account is created.
     */
    @Transactional
    public StudentResponse enroll(UUID schoolId, UUID tenantId, Actor actor, EnrollStudentRequest request) {
        return enroll(schoolId, tenantId, actor, request, true);
    }

    /** {@code sendGuardianLogin} false (learner import): a new guardian login is made but not emailed. */
    @Transactional
    public StudentResponse enroll(UUID schoolId, UUID tenantId, Actor actor, EnrollStudentRequest request, boolean sendGuardianLogin) {
        UUID createdBy = actor.userId();
        School school = schoolRepository.findById(schoolId)
                .filter(s -> tenantId.equals(s.getTenantId()))
                .orElseThrow(() -> new ResourceNotFoundException("School not found"));
        // A blank guardian name or phone comes from the parent account the email already has
        guardianAccountService.complete(tenantId, request.getGuardian());

        SchoolSection section = request.getSchoolSection();
        if (!school.getEducationalTiers().contains(EducationalTier.valueOf(section.name()))) {
            throw new BusinessException(school.getName() + " does not offer the " + section.getDisplayName() + " tier.");
        }

        // ---- Academic placement
        AcademicSession session = sessionRepository.findByIdAndTenantId(request.getAcademicSessionId(), tenantId)
                .filter(s -> s.getSchoolId() == null || s.getSchoolId().equals(schoolId))
                .orElseThrow(() -> new BusinessException("Selected academic session was not found."));
        if (session.getStatus() == SessionStatus.ARCHIVED) {
            throw new BusinessException("Session " + session.getName() + " is archived. Pick the current or an upcoming session.");
        }
        AcademicTerm term = termRepository.findById(request.getAcademicTermId())
                .filter(t -> t.getSessionId().equals(session.getId()))
                .orElseThrow(() -> new BusinessException("Selected term does not belong to session " + session.getName() + "."));

        ClassArm arm = classArmRepository.findByIdForUpdate(request.getClassArmId())
                .filter(a -> a.getSchoolId().equals(schoolId))
                .orElseThrow(() -> new BusinessException("Selected classroom arm was not found."));
        if (!Boolean.TRUE.equals(arm.getIsActive())) {
            throw new BusinessException(arm.getFullName() + " is not active.");
        }
        if (arm.getSchoolSection() != section) {
            throw new BusinessException(arm.getFullName() + " is not a " + section.getDisplayName() + " arm.");
        }
        if (arm.getAcademicYearId() != null && !arm.getAcademicYearId().equals(session.getId())) {
            throw new BusinessException(arm.getFullName() + " belongs to a different academic session.");
        }
        if (arm.isFull()) {
            throw new BusinessException(arm.getFullName() + " is full (" + arm.getCapacity() + "/" + arm.getCapacity() + "). Pick another arm.");
        }

        // ---- Required information that depends on other answers
        requireConditionalFields(section, request);

        // ---- Identity
        StudentAgePolicy.requireAllowed(section, request.getDateOfBirth());
        String nin = blankToNull(request.getNin());
        if (nin != null && studentRepository.existsBySchoolIdAndNinAndDeletedAtIsNull(schoolId, nin)) {
            throw new DuplicateResourceException("A learner with NIN " + nin + " is already enrolled in this school.");
        }

        String emergencyPhone = blankToNull(request.getEmergencyContactPhone());
        if (emergencyPhone != null) {
            emergencyPhone = PhoneNumberValidator.validateAndFormat(emergencyPhone);
        }
        guardianAccountService.normalizePhone(request.getGuardian().getPhone());

        validateCodeSets(schoolId, request);

        String photoKey = blankToNull(request.getPhotoKey());
        if (photoKey != null) {
            storageService.requireOwnedObject(photoKey, tenantId, schoolId, ImageCategory.STUDENT_PHOTO);
        }

        // ---- Admitted applicant: must be at placement with an accepted offer (School Admin only)
        AdmissionApplication application = request.getAdmissionApplicationId() == null ? null
                : admissionApplications.requireReadyForEnrolment(request.getAdmissionApplicationId(), schoolId, section, session.getId(), actor);
        // ---- How the learner joins: admissions, or a direct enrolment that says why
        JoiningRoute route = application != null ? JoiningRoute.ADMISSIONS : request.getJoiningRoute();
        String joiningNote = blankToNull(request.getJoiningNote());
        if (application == null) {
            if (route == null || route == JoiningRoute.ADMISSIONS) {
                throw new com.school.attendance.common.exception.FieldValidationException(Map.of("joiningRoute",
                        "Say how this learner is joining: existing learner, transfer, government placement, returning or special placement. "
                                + "New applicants are enrolled from Admissions."));
            }
            if (route == JoiningRoute.SPECIAL_PLACEMENT && joiningNote == null) {
                throw new com.school.attendance.common.exception.FieldValidationException(Map.of("joiningNote",
                        "Give the reason for a special placement (for example a staff child or a scholarship)."));
            }
        }
        // ---- The admission number: kept for an existing or returning learner, else generated
        String keptNumber = (route == JoiningRoute.MIGRATED || route == JoiningRoute.RETURNING)
                ? blankToNull(request.getExistingAdmissionNumber()) : null;
        if (route == JoiningRoute.MIGRATED && keptNumber == null) {
            throw new com.school.attendance.common.exception.FieldValidationException(Map.of("existingAdmissionNumber",
                    "Enter the admission number the school already gave this learner (on their file or report card)."));
        }
        if (keptNumber != null) {
            keptNumber = keptNumber.trim().replaceAll("\\s+", " ");
            if (studentRepository.existsBySchoolIdAndAdmissionNumberIgnoreCase(schoolId, keptNumber)) {
                throw new com.school.attendance.common.exception.FieldValidationException(Map.of("existingAdmissionNumber",
                        "Another learner in this school already has admission number " + keptNumber + ". "
                                + "If it is this learner coming back, open their record and restore it instead."));
            }
        }

        // ---- In class since: an existing learner may have started before today, within this term
        LocalDate since = request.getClassStartDate();
        if (since != null) {
            if (route != JoiningRoute.MIGRATED) {
                throw new com.school.attendance.common.exception.FieldValidationException(Map.of("classStartDate",
                        "Only an existing learner (already in the school before it joined the system) can start before today. "
                                + "Other learners start on the day they are enrolled."));
            }
            if (since.isBefore(SchoolDays.today())) LearnerPlacements.requireSince(since, term.getStartDate(), term.getEndDate(), SchoolDays.today());
            else since = null; // today (or later): the usual start
        }

        // ---- The same child twice? (Twins and namesakes happen, so the school may confirm.)
        if (!request.isConfirmNotDuplicate()) {
            List<Student> same = studentRepository.findPossibleMatches(schoolId, request.getFirstName().trim(),
                    request.getLastName().trim(), request.getDateOfBirth(), "");
            if (!same.isEmpty()) {
                Student m = same.get(0);
                throw new com.school.attendance.common.exception.FieldValidationException(Map.of("duplicate",
                        m.getFullName() + " (" + m.getAdmissionNumber() + ", " + (Student.STATUS_ACTIVE.equals(m.getStatus()) ? "active" : "archived")
                                + ") has the same name and date of birth. "
                                + (Student.STATUS_ACTIVE.equals(m.getStatus()) ? "Check it isn't the same child."
                                : "If this is them coming back, restore that record instead.")
                                + " If it is a different child, confirm and enrol again."));
            }
        }

        if (application != null) {
            List<String> changed = changedFromApplication(application, request, arm);
            if (!changed.isEmpty()) {
                throw new BusinessException("These details must match admission application " + application.getRef() + ": "
                        + String.join(", ", changed) + ". They are what the guardian applied with and accepted.");
            }
        }

        // ---- Guardian account (created last, once everything else is valid)
        GuardianAccountService.GuardianAccount guardian = guardianAccountService.findOrCreate(
                tenantId, schoolId, createdBy, request.getGuardian(), sendGuardianLogin);

        Student student = studentRepository.save(Student.builder()
                .tenantId(tenantId)
                .schoolId(schoolId)
                .admissionNumber(keptNumber != null ? keptNumber : nextAdmissionNumber(school))
                .schoolSection(section)
                .classArmId(arm.getId())
                .academicSessionId(session.getId())
                .academicTermId(term.getId())
                .residencyStatus(blankToNull(request.getResidencyStatus()))
                .transportMode("DAY".equals(request.getResidencyStatus()) ? blankToNull(request.getTransportMode()) : null)
                .sssDepartment(section == SchoolSection.SENIOR_SECONDARY ? blankToNull(request.getSssDepartment()) : null)
                .mealPlan(section == SchoolSection.EARLY_YEARS ? blankToNull(request.getMealPlan()) : null)
                .napSchedule(section == SchoolSection.EARLY_YEARS ? blankToNull(request.getNapSchedule()) : null)
                .attendanceSchedule(section == SchoolSection.EARLY_YEARS ? blankToNull(request.getAttendanceSchedule()) : null)
                .firstName(request.getFirstName().trim())
                .lastName(request.getLastName().trim())
                .gender(request.getGender())
                .dateOfBirth(request.getDateOfBirth())
                .nin(nin)
                .photoKey(photoKey)
                .stateOfOriginId(blankToNull(request.getStateOfOriginId()))
                .lgaId(blankToNull(request.getLgaId()))
                .bloodGroup(blankToNull(request.getBloodGroup()))
                .genotype(blankToNull(request.getGenotype()))
                .religion(blankToNull(request.getReligion()))
                .nationality(blankToNull(request.getNationality()))
                .admissionType(blankToNull(request.getAdmissionType()))
                .joiningRoute(route)
                .joiningNote(application != null ? null : joiningNote)
                .guardianUserId(guardian.user().getId())
                .guardianRelationship(request.getGuardian().getRelationship())
                .emergencyContactPhone(emergencyPhone)
                .emergencyContactRelationship(blankToNull(request.getEmergencyContactRelationship()))
                .residentialAddress(blankToNull(request.getResidentialAddress()))
                .medicalConditions(listOrEmpty(request.getMedicalConditions()))
                .allergies(listOrEmpty(request.getAllergies()))
                .immunizations(section == SchoolSection.EARLY_YEARS ? listOrEmpty(request.getImmunizations()) : new ArrayList<>())
                .medicalNotes(blankToNull(request.getMedicalNotes()))
                .createdBy(createdBy)
                .build());

        arm.setCurrentEnrollment(arm.getCurrentEnrollment() + 1);
        arm.setUpdatedBy(createdBy);
        classArmRepository.save(arm);

        school.setCurrentStudents((school.getCurrentStudents() == null ? 0 : school.getCurrentStudents()) + 1);
        schoolRepository.save(school);

        placements.enrolled(student, term.getStartDate(), since, actor.userId());
        guardianService.linkOnEnroll(student, guardian.user(), request.getGuardian().getRelationship(), actor);
        history.record(student, StudentHistory.Action.ENROLLED,
                "Enrolled into " + arm.getFullName() + " (" + session.getName() + ", " + term.getName() + ") · " + route.label()
                        + (application == null && joiningNote != null ? ": " + joiningNote : "")
                        + (since != null ? " · in class since " + since.format(java.time.format.DateTimeFormatter.ofPattern("d MMM yyyy", Locale.ENGLISH)) : ""),
                List.of(), null, actor);
        if (application != null) {
            admissionApplications.markEnrolled(application, student.getId(), student.getAdmissionNumber(), actor);
        }

        log.info("Enrolled {} ({}) into {} for school {}", student.getAdmissionNumber(), student.getId(), arm.getFullName(), schoolId);
        return toResponse(student, arm, guardianService.list(student.getId(), schoolId).stream()
                .peek(g -> g.setAccountCreated(guardian.created() && g.getUserId().equals(guardian.user().getId())))
                .filter(g -> g.getUnlinkedAt() == null).toList());
    }

    public record PossibleMatch(UUID id, String name, String admissionNumber, String status, String className,
                                java.time.LocalDate dateOfBirth, LocalDateTime archivedAt, String reason) {}

    /**
     * Learners of this school who may be the one being enrolled: same name and date of birth,
     * or the typed admission number. Used by the enrolment form to offer Restore instead of a
     * second record. Only this school's learners, which the caller can already see.
     */
    @Transactional(readOnly = true)
    public List<PossibleMatch> possibleMatches(UUID schoolId, String firstName, String lastName, java.time.LocalDate dob, String admissionNumber) {
        String number = blankToNull(admissionNumber);
        boolean byName = firstName != null && !firstName.isBlank() && lastName != null && !lastName.isBlank() && dob != null;
        if (!byName && number == null) return List.of();
        List<Student> found = studentRepository.findPossibleMatches(schoolId, byName ? firstName.trim() : "", byName ? lastName.trim() : "",
                byName ? dob : java.time.LocalDate.of(1, 1, 1), number == null ? "" : number.trim());
        Map<UUID, ClassArm> arms = classArmRepository.findAllById(found.stream().map(Student::getClassArmId).filter(Objects::nonNull).collect(Collectors.toSet()))
                .stream().collect(Collectors.toMap(ClassArm::getId, Function.identity()));
        return found.stream().limit(5).map(m -> {
            boolean sameNumber = number != null && number.trim().equalsIgnoreCase(m.getAdmissionNumber());
            ClassArm a = m.getClassArmId() == null ? null : arms.get(m.getClassArmId());
            return new PossibleMatch(m.getId(), m.getFullName(), m.getAdmissionNumber(), m.getStatus(), a == null ? null : a.getFullName(),
                    m.getDateOfBirth(), m.getArchivedAt(), sameNumber ? "Same admission number" : "Same name and date of birth");
        }).toList();
    }

    /** Learners of the school, newest first. Archived learners only when asked for. */
    @Transactional(readOnly = true)
    public List<StudentResponse> list(UUID schoolId, boolean includeArchived) {
        List<Student> students = includeArchived
                ? studentRepository.findBySchoolIdAndDeletedAtIsNullOrderByCreatedAtDesc(schoolId)
                : studentRepository.findBySchoolIdAndStatusAndDeletedAtIsNullOrderByCreatedAtDesc(schoolId, Student.STATUS_ACTIVE);
        if (students.isEmpty()) return List.of();
        Set<UUID> ids = students.stream().map(Student::getId).collect(Collectors.toSet());
        Map<UUID, ClassArm> arms = classArmRepository.findAllById(
                        students.stream().map(Student::getClassArmId).collect(Collectors.toSet()))
                .stream().collect(Collectors.toMap(ClassArm::getId, Function.identity()));
        List<StudentGuardian> links = linkRepository.findActiveByStudentIds(ids);
        Map<UUID, User> users = userRepository.findAllById(
                        links.stream().map(StudentGuardian::getGuardianUserId).collect(Collectors.toSet()))
                .stream().collect(Collectors.toMap(User::getId, Function.identity()));
        Map<UUID, List<GuardianSummary>> byStudent = links.stream().collect(Collectors.groupingBy(
                StudentGuardian::getStudentId, LinkedHashMap::new,
                Collectors.mapping(l -> StudentGuardianService.toSummary(l, users.get(l.getGuardianUserId()), false), Collectors.toList())));
        return students.stream()
                .map(s -> toResponse(s, arms.get(s.getClassArmId()), byStudent.getOrDefault(s.getId(), List.of())))
                .toList();
    }

    @Transactional(readOnly = true)
    public StudentResponse get(UUID id, UUID schoolId) {
        Student s = studentRepository.findByIdAndSchoolIdAndDeletedAtIsNull(id, schoolId)
                .orElseThrow(() -> new ResourceNotFoundException("Learner not found with id: " + id));
        return toResponse(s);
    }

    @Transactional(readOnly = true)
    public List<StudentHistoryResponse> history(UUID id, UUID schoolId) {
        studentRepository.findByIdAndSchoolIdAndDeletedAtIsNull(id, schoolId)
                .orElseThrow(() -> new ResourceNotFoundException("Learner not found with id: " + id));
        return historyRepository.findByStudentIdOrderByCreatedAtDesc(id).stream().map(StudentHistoryResponse::of).toList();
    }

    /**
     * Edits the learner profile. Identity fields (names, date of birth, gender, and
     * changing or removing an existing NIN) need a School Admin and a reason; everything
     * locked at admission is not part of the request at all.
     */
    @Transactional
    public StudentResponse update(UUID id, UUID schoolId, UpdateStudentRequest r, Actor actor) {
        Student s = lockStudent(id, schoolId);
        requireActive(s, "editing the profile");

        String nin = blankToNull(r.getNin());
        Changes identity = new Changes()
                .add("firstName", "First name", s.getFirstName(), r.getFirstName().trim())
                .add("lastName", "Surname", s.getLastName(), r.getLastName().trim())
                .add("gender", "Gender", s.getGender(), r.getGender(), "GENDER")
                .add("dateOfBirth", "Date of birth", s.getDateOfBirth(), r.getDateOfBirth());
        if (s.getNin() != null && !Objects.equals(s.getNin(), nin)) {
            identity.add("nin", "NIN", s.getNin(), nin);
        }
        if (!identity.isEmpty()) {
            if (!actor.schoolAdmin()) {
                throw new AccessDeniedException("Only a School Admin can correct a learner's "
                        + String.join(", ", identity.labels()).toLowerCase(Locale.ROOT) + ".");
            }
            if (blankToNull(r.getReason()) == null) {
                throw new BusinessException("A reason is required to correct " + String.join(", ", identity.labels()) + ".");
            }
        }
        if (!r.getDateOfBirth().equals(s.getDateOfBirth())) {
            // Only a changed date is checked, so older records outside the band can still be edited
            StudentAgePolicy.requireAllowed(s.getSchoolSection(), r.getDateOfBirth());
        }
        if (nin != null && !nin.equals(s.getNin())
                && studentRepository.existsBySchoolIdAndNinAndDeletedAtIsNullAndIdNot(schoolId, nin, s.getId())) {
            throw new DuplicateResourceException("A learner with NIN " + nin + " is already enrolled in this school.");
        }

        String emergencyPhone = blankToNull(r.getEmergencyContactPhone());
        if (emergencyPhone != null) emergencyPhone = PhoneNumberValidator.validateAndFormat(emergencyPhone);

        SchoolSection section = s.getSchoolSection();
        boolean ey = section == SchoolSection.EARLY_YEARS;
        String residency = blankToNull(r.getResidencyStatus());
        String transport = "DAY".equals(residency) ? blankToNull(r.getTransportMode()) : null;
        String sssDept = section == SchoolSection.SENIOR_SECONDARY ? blankToNull(r.getSssDepartment()) : null;
        String meal = ey ? blankToNull(r.getMealPlan()) : null;
        String nap = ey ? blankToNull(r.getNapSchedule()) : null;
        String schedule = ey ? blankToNull(r.getAttendanceSchedule()) : null;
        List<String> immunizations = ey ? listOrEmpty(r.getImmunizations()) : new ArrayList<>();

        // Only values that change are checked, so a code the tenant has since retired can stay on the record
        requireChanged("GENDER", s.getGender(), r.getGender(), schoolId, "Gender");
        requireChanged("BLOOD_GROUP", s.getBloodGroup(), blankToNull(r.getBloodGroup()), schoolId, "Blood group");
        requireChanged("GENOTYPE", s.getGenotype(), blankToNull(r.getGenotype()), schoolId, "Genotype");
        requireChanged("RELIGION", s.getReligion(), blankToNull(r.getReligion()), schoolId, "Religion");
        requireChanged("NATIONALITY", s.getNationality(), blankToNull(r.getNationality()), schoolId, "Nationality");
        requireChanged("RESIDENCY_STATUS", s.getResidencyStatus(), residency, schoolId, "Residency status");
        requireChanged("TRANSPORT_MODE", s.getTransportMode(), transport, schoolId, "Transport mode");
        requireChanged("SSS_DEPARTMENT", s.getSssDepartment(), sssDept, schoolId, "SSS department");
        requireChanged("MEAL_PLAN", s.getMealPlan(), meal, schoolId, "Meal plan");
        requireChanged("NAP_SCHEDULE", s.getNapSchedule(), nap, schoolId, "Nap schedule");
        requireChanged("ATTENDANCE_SCHEDULE", s.getAttendanceSchedule(), schedule, schoolId, "Attendance schedule");
        requireChanged("RELATIONSHIP", s.getEmergencyContactRelationship(), blankToNull(r.getEmergencyContactRelationship()),
                schoolId, "Emergency contact relationship");
        listOrEmpty(r.getMedicalConditions()).stream().filter(c -> !listOrEmpty(s.getMedicalConditions()).contains(c))
                .forEach(c -> require("MEDICAL_CONDITION", c, schoolId, "Medical condition"));
        listOrEmpty(r.getAllergies()).stream().filter(c -> !listOrEmpty(s.getAllergies()).contains(c))
                .forEach(c -> require("ALLERGY", c, schoolId, "Allergy"));
        immunizations.stream().filter(c -> !listOrEmpty(s.getImmunizations()).contains(c))
                .forEach(c -> require("IMMUNIZATION", c, schoolId, "Immunization"));

        String photoKey = blankToNull(r.getPhotoKey());
        if (photoKey != null && !photoKey.equals(s.getPhotoKey())) {
            storageService.requireOwnedObject(photoKey, s.getTenantId(), schoolId, ImageCategory.STUDENT_PHOTO);
        }

        Changes profile = new Changes()
                .add("photo", "Photo", s.getPhotoKey() == null ? null : "photo", photoKey == null ? null
                        : (photoKey.equals(s.getPhotoKey()) ? "photo" : "new photo"))
                .add("stateOfOriginId", "State of origin", s.getStateOfOriginId(), blankToNull(r.getStateOfOriginId()))
                .add("lgaId", "LGA", s.getLgaId(), blankToNull(r.getLgaId()))
                .add("nationality", "Nationality", s.getNationality(), blankToNull(r.getNationality()), "NATIONALITY")
                .add("religion", "Religion", s.getReligion(), blankToNull(r.getReligion()), "RELIGION")
                .add("bloodGroup", "Blood group", s.getBloodGroup(), blankToNull(r.getBloodGroup()), "BLOOD_GROUP")
                .add("genotype", "Genotype", s.getGenotype(), blankToNull(r.getGenotype()), "GENOTYPE")
                .add("residencyStatus", "Residency", s.getResidencyStatus(), residency, "RESIDENCY_STATUS")
                .add("transportMode", "Transport", s.getTransportMode(), transport, "TRANSPORT_MODE")
                .add("sssDepartment", "SSS department", s.getSssDepartment(), sssDept, "SSS_DEPARTMENT")
                .add("mealPlan", "Meal plan", s.getMealPlan(), meal, "MEAL_PLAN")
                .add("napSchedule", "Nap schedule", s.getNapSchedule(), nap, "NAP_SCHEDULE")
                .add("attendanceSchedule", "Attendance schedule", s.getAttendanceSchedule(), schedule, "ATTENDANCE_SCHEDULE")
                .add("emergencyContactPhone", "Emergency phone", s.getEmergencyContactPhone(), emergencyPhone)
                .add("emergencyContactRelationship", "Emergency contact relationship", s.getEmergencyContactRelationship(),
                        blankToNull(r.getEmergencyContactRelationship()), "RELATIONSHIP")
                .add("residentialAddress", "Residential address", s.getResidentialAddress(), blankToNull(r.getResidentialAddress()))
                .add("medicalConditions", "Medical conditions", s.getMedicalConditions(), listOrEmpty(r.getMedicalConditions()), "MEDICAL_CONDITION")
                .add("allergies", "Allergies", s.getAllergies(), listOrEmpty(r.getAllergies()), "ALLERGY")
                .add("immunizations", "Immunizations", s.getImmunizations(), immunizations, "IMMUNIZATION")
                .add("medicalNotes", "Medical notes", s.getMedicalNotes(), blankToNull(r.getMedicalNotes()));
        if (s.getNin() == null && nin != null) profile.add("nin", "NIN", null, nin);

        if (identity.isEmpty() && profile.isEmpty()) return toResponse(s);

        s.setFirstName(r.getFirstName().trim());
        s.setLastName(r.getLastName().trim());
        s.setGender(r.getGender());
        s.setDateOfBirth(r.getDateOfBirth());
        s.setNin(nin);
        s.setPhotoKey(photoKey);
        s.setStateOfOriginId(blankToNull(r.getStateOfOriginId()));
        s.setLgaId(blankToNull(r.getLgaId()));
        s.setNationality(blankToNull(r.getNationality()));
        s.setReligion(blankToNull(r.getReligion()));
        s.setBloodGroup(blankToNull(r.getBloodGroup()));
        s.setGenotype(blankToNull(r.getGenotype()));
        s.setResidencyStatus(residency);
        s.setTransportMode(transport);
        s.setSssDepartment(sssDept);
        s.setMealPlan(meal);
        s.setNapSchedule(nap);
        s.setAttendanceSchedule(schedule);
        s.setEmergencyContactPhone(emergencyPhone);
        s.setEmergencyContactRelationship(blankToNull(r.getEmergencyContactRelationship()));
        s.setResidentialAddress(blankToNull(r.getResidentialAddress()));
        s.setMedicalConditions(listOrEmpty(r.getMedicalConditions()));
        s.setAllergies(listOrEmpty(r.getAllergies()));
        s.setImmunizations(immunizations);
        s.setMedicalNotes(blankToNull(r.getMedicalNotes()));
        s.setUpdatedBy(actor.userId());
        studentRepository.save(s);

        if (!identity.isEmpty()) {
            history.record(s, StudentHistory.Action.IDENTITY_CORRECTED,
                    "Corrected " + String.join(", ", identity.labels()), identity.list(), r.getReason().trim(), actor);
        }
        if (!profile.isEmpty()) {
            history.record(s, StudentHistory.Action.PROFILE_UPDATED,
                    "Updated " + String.join(", ", profile.labels()), profile.list(), null, actor);
        }
        return toResponse(s);
    }

    /** Moves an active learner to another arm of the same tier and session, keeping seat counts right. */
    @Transactional
    public StudentResponse changeClassArm(UUID id, UUID schoolId, StudentActionRequests.ChangeClassArm r, Actor actor) {
        Student s = lockStudent(id, schoolId);
        requireActive(s, "changing class");
        if (r.getClassArmId().equals(s.getClassArmId())) {
            throw new BusinessException(s.getFullName() + " is already in that arm.");
        }
        Map<UUID, ClassArm> locked = lockArms(s.getClassArmId(), r.getClassArmId());
        ClassArm from = locked.get(s.getClassArmId());
        ClassArm to = Optional.ofNullable(locked.get(r.getClassArmId()))
                .filter(a -> a.getSchoolId().equals(schoolId))
                .orElseThrow(() -> new BusinessException("Selected classroom arm was not found."));
        requireArmAccepts(to, s.getSchoolSection());
        if (from != null && from.getAcademicYearId() != null && to.getAcademicYearId() != null
                && !from.getAcademicYearId().equals(to.getAcademicYearId())) {
            throw new BusinessException(to.getFullName() + " belongs to a different academic session. Moving between sessions is a promotion.");
        }

        adjustEnrollment(from, -1, actor);
        adjustEnrollment(to, +1, actor);
        s.setClassArmId(to.getId());
        s.setUpdatedBy(actor.userId());
        studentRepository.save(s);
        placements.moveToday(s, com.school.attendance.student.entity.LearnerPlacement.Reason.CLASS_CHANGED, actor.userId());

        String fromName = from == null ? null : from.getFullName();
        history.record(s, StudentHistory.Action.CLASS_CHANGED,
                "Moved from " + (fromName == null ? "previous arm" : fromName) + " to " + to.getFullName(),
                new Changes().add("classArm", "Class arm", fromName, to.getFullName()).list(),
                blankToNull(r.getReason()), actor);
        return toResponse(s);
    }

    /**
     * Archives a learner who has left (graduated, transferred, withdrawn ...). The record and
     * all history are kept; the arm seat is freed and guardians lose portal access unless
     * they have other active learners in the school.
     */
    @Transactional
    public StudentResponse archive(UUID id, UUID schoolId, StudentActionRequests.Archive r, Actor actor) {
        Student s = lockStudent(id, schoolId);
        requireActive(s, "archiving");
        codeSetLookupService.requireValidCode("EXIT_REASON", r.getReason(), schoolId, "Archive reason");

        adjustEnrollment(lockArms(s.getClassArmId()).get(s.getClassArmId()), -1, actor);
        adjustSchoolCount(schoolId, -1);

        s.setStatus(Student.STATUS_ARCHIVED);
        s.setArchiveReason(r.getReason());
        s.setArchiveNote(blankToNull(r.getNote()));
        s.setArchivedAt(LocalDateTime.now());
        s.setArchivedBy(actor.userId());
        s.setUpdatedBy(actor.userId());
        studentRepository.save(s);
        placements.leaveToday(s.getId());

        leavingNotices.closeOnArchive(s.getId(), actor.userId());
        history.record(s, StudentHistory.Action.ARCHIVED, "Archived",
                new Changes().add("status", "Status", Student.STATUS_ACTIVE, Student.STATUS_ARCHIVED)
                        .add("archiveReason", "Reason", null, r.getReason(), "EXIT_REASON").list(),
                blankToNull(r.getNote()), actor);
        syncGuardians(s, actor);
        return toResponse(s);
    }

    /** Brings an archived learner back, into the original arm or another one with space. */
    @Transactional
    public StudentResponse restore(UUID id, UUID schoolId, StudentActionRequests.Restore r, Actor actor) {
        Student s = lockStudent(id, schoolId);
        if (!Student.STATUS_ARCHIVED.equals(s.getStatus())) {
            throw new BusinessException(s.getFullName() + " is not archived.");
        }
        UUID armId = r.getClassArmId() != null ? r.getClassArmId() : s.getClassArmId();
        ClassArm arm = Optional.ofNullable(lockArms(armId).get(armId))
                .filter(a -> a.getSchoolId().equals(schoolId))
                .orElseThrow(() -> new BusinessException("The learner's class arm no longer exists. Choose another arm."));
        requireArmAccepts(arm, s.getSchoolSection());

        String previousArm = classArmRepository.findById(s.getClassArmId()).map(ClassArm::getFullName).orElse(null);
        adjustEnrollment(arm, +1, actor);
        adjustSchoolCount(schoolId, +1);

        s.setStatus(Student.STATUS_ACTIVE);
        s.setClassArmId(arm.getId());
        s.setArchiveReason(null);
        s.setArchiveNote(null);
        s.setArchivedAt(null);
        s.setArchivedBy(null);
        s.setUpdatedBy(actor.userId());
        studentRepository.save(s);
        placements.moveToday(s, com.school.attendance.student.entity.LearnerPlacement.Reason.RESTORED, actor.userId());

        history.record(s, StudentHistory.Action.RESTORED, "Restored into " + arm.getFullName(),
                new Changes().add("status", "Status", Student.STATUS_ARCHIVED, Student.STATUS_ACTIVE)
                        .add("classArm", "Class arm", previousArm, arm.getFullName()).list(),
                blankToNull(r.getNote()), actor);
        syncGuardians(s, actor);
        return toResponse(s);
    }

    /**
     * Removes a learner enrolled by mistake (soft delete). Refused once any module holds
     * records about the learner: archive them instead.
     */
    @Transactional
    public void delete(UUID id, UUID schoolId, StudentActionRequests.Delete r, Actor actor) {
        Student s = lockStudent(id, schoolId);
        List<String> records = dependencyChecks.orderedStream()
                .map(c -> c.existingRecords(s)).flatMap(Optional::stream).toList();
        if (!records.isEmpty()) {
            throw new BusinessException(s.getFullName() + " already has " + String.join(", ", records)
                    + ". Archive the learner instead of deleting.");
        }

        if (Student.STATUS_ACTIVE.equals(s.getStatus())) {
            adjustEnrollment(lockArms(s.getClassArmId()).get(s.getClassArmId()), -1, actor);
            adjustSchoolCount(schoolId, -1);
        }
        List<StudentGuardian> links = linkRepository.findActiveByStudentId(s.getId());
        LocalDateTime now = LocalDateTime.now();
        links.forEach(l -> {
            l.setUnlinkedAt(now);
            l.setUnlinkedBy(actor.userId());
            l.setUnlinkReason("Learner record deleted");
        });
        linkRepository.saveAll(links);

        s.setDeletedAt(now);
        s.setDeletedBy(actor.userId());
        s.setDeleteReason(r.getReason().trim());
        s.setUpdatedBy(actor.userId());
        studentRepository.save(s);
        placements.leaveToday(s.getId());

        history.record(s, StudentHistory.Action.DELETED, "Deleted learner record " + s.getAdmissionNumber(),
                List.of(), r.getReason().trim(), actor);
        guardianAccessService.sync(links.stream().map(StudentGuardian::getGuardianUserId).toList(),
                s.getTenantId(), schoolId, actor.userId());
        log.info("Deleted learner {} ({}) from school {}", s.getAdmissionNumber(), s.getId(), schoolId);
    }

    // =========================================================================

    private void validateCodeSets(UUID schoolId, EnrollStudentRequest r) {
        require("GENDER", r.getGender(), schoolId, "Gender");
        require("BLOOD_GROUP", r.getBloodGroup(), schoolId, "Blood group");
        require("GENOTYPE", r.getGenotype(), schoolId, "Genotype");
        require("RELIGION", r.getReligion(), schoolId, "Religion");
        require("NATIONALITY", r.getNationality(), schoolId, "Nationality");
        require("ADMISSION_TYPE", r.getAdmissionType(), schoolId, "Admission type");
        require("RESIDENCY_STATUS", r.getResidencyStatus(), schoolId, "Residency status");
        require("TRANSPORT_MODE", r.getTransportMode(), schoolId, "Transport mode");
        require("SSS_DEPARTMENT", r.getSssDepartment(), schoolId, "SSS department");
        require("MEAL_PLAN", r.getMealPlan(), schoolId, "Meal plan");
        require("NAP_SCHEDULE", r.getNapSchedule(), schoolId, "Nap schedule");
        require("ATTENDANCE_SCHEDULE", r.getAttendanceSchedule(), schoolId, "Attendance schedule");
        require("RELATIONSHIP", r.getGuardian().getRelationship(), schoolId, "Guardian relationship");
        require("RELATIONSHIP", r.getEmergencyContactRelationship(), schoolId, "Emergency contact relationship");
        listOrEmpty(r.getMedicalConditions()).forEach(c -> require("MEDICAL_CONDITION", c, schoolId, "Medical condition"));
        listOrEmpty(r.getAllergies()).forEach(c -> require("ALLERGY", c, schoolId, "Allergy"));
        listOrEmpty(r.getImmunizations()).forEach(c -> require("IMMUNIZATION", c, schoolId, "Immunization"));
    }

    private void requireChanged(String codeSet, String current, String next, UUID schoolId, String label) {
        if (!Objects.equals(current, next)) require(codeSet, next, schoolId, label);
    }

    private void require(String codeSet, String code, UUID schoolId, String label) {
        codeSetLookupService.requireValidCode(codeSet, code, schoolId, label);
    }

    /** e.g. "LAG-001/2026/0007". Counts deleted learners too so numbers are never reused. */
    private String nextAdmissionNumber(School school) {
        String prefix = school.getCampusCode() != null ? school.getCampusCode()
                : school.getId().toString().substring(0, 8).toUpperCase(Locale.ROOT);
        long n = studentRepository.countBySchoolId(school.getId()) + 1;
        // Kept (typed) numbers may already use the next one: skip until free
        String number = String.format("%s/%d/%04d", prefix, Year.now().getValue(), n);
        while (studentRepository.existsBySchoolIdAndAdmissionNumberIgnoreCase(school.getId(), number)) {
            number = String.format("%s/%d/%04d", prefix, Year.now().getValue(), ++n);
        }
        return number;
    }

    private StudentResponse toResponse(Student s) {
        List<GuardianSummary> guardians = guardianService.list(s.getId(), s.getSchoolId()).stream()
                .filter(g -> g.getUnlinkedAt() == null).toList();
        StudentResponse r = toResponse(s, classArmRepository.findById(s.getClassArmId()).orElse(null), guardians);
        var mine = placements.of(s.getSchoolId(), s.getId());
        if (!mine.isEmpty()) r.setInClassSince(mine.get(0).getStartDate());
        sinceWindow(s, mine).ifPresent(w -> {
            r.setInClassSinceEarliest(w[0]);
            r.setInClassSinceLatest(w[1]);
        });
        return r;
    }

    /**
     * When an existing learner's start may still be moved, the [earliest, latest] dates: they are
     * active, never changed class (one placement) and their term has begun. Earliest: the term's
     * first day; latest: the day they were enrolled (or the term's last day / today, if earlier).
     */
    private Optional<LocalDate[]> sinceWindow(Student s, List<com.school.attendance.student.entity.LearnerPlacement> mine) {
        if (s.getJoiningRoute() != JoiningRoute.MIGRATED || !Student.STATUS_ACTIVE.equals(s.getStatus()) || mine.size() != 1
                || mine.get(0).getEndDate() != null || s.getAcademicTermId() == null) return Optional.empty();
        AcademicTerm term = termRepository.findById(s.getAcademicTermId()).orElse(null);
        if (term == null || term.getStartDate() == null) return Optional.empty();
        LocalDate today = SchoolDays.today();
        LocalDate latest = s.getCreatedAt() == null ? today : s.getCreatedAt().toLocalDate();
        if (latest.isAfter(today)) latest = today;
        if (term.getEndDate() != null && latest.isAfter(term.getEndDate())) latest = term.getEndDate();
        if (latest.isBefore(term.getStartDate())) return Optional.empty();
        return Optional.of(new LocalDate[]{term.getStartDate(), latest});
    }

    /**
     * Corrects an existing learner's "in class since": the day their registers and figures count
     * from, within the term they joined and no later than the day they were enrolled. Only while
     * they are still in the class they joined.
     */
    @Transactional
    public StudentResponse changeClassStart(UUID id, UUID schoolId, LocalDate since, String reason, Actor actor) {
        if (since == null) throw new BusinessException("Pick the date they started in the class.");
        Student s = lockStudent(id, schoolId);
        if (s.getJoiningRoute() != JoiningRoute.MIGRATED) {
            throw new BusinessException("Only an existing learner (in the school before it joined the system) can start before the day they were enrolled.");
        }
        requireActive(s, "change their start date");
        var mine = placements.of(schoolId, s.getId());
        LocalDate[] w = sinceWindow(s, mine).orElseThrow(() -> new BusinessException(
                mine.size() != 1 ? s.getFirstName() + " has changed class since joining, so their start date can't be moved."
                        : "The start date can only be set within the term " + s.getFirstName() + " joined."));
        AcademicTerm term = termRepository.findById(s.getAcademicTermId()).orElseThrow();
        LearnerPlacements.requireSince(since, w[0], term.getEndDate(), w[1]);
        var p = mine.get(0);
        LocalDate was = p.getStartDate();
        if (!was.equals(since)) {
            placements.moveStart(p, since);
            java.time.format.DateTimeFormatter d = java.time.format.DateTimeFormatter.ofPattern("d MMM yyyy", Locale.ENGLISH);
            history.record(s, StudentHistory.Action.PROFILE_UPDATED,
                    "In class since changed from " + was.format(d) + " to " + since.format(d) + " (attendance counts from then)",
                    List.of(), blankToNull(reason), actor);
        }
        return toResponse(s);
    }

    private StudentResponse toResponse(Student s, ClassArm arm, List<GuardianSummary> guardians) {
        GuardianSummary primary = guardians.stream().filter(g -> Boolean.TRUE.equals(g.getPrimary())).findFirst()
                .orElse(guardians.isEmpty() ? null : guardians.get(0));
        return StudentResponse.builder()
                .id(s.getId())
                .tenantId(s.getTenantId())
                .schoolId(s.getSchoolId())
                .admissionNumber(s.getAdmissionNumber())
                .schoolSection(s.getSchoolSection())
                .classArmId(s.getClassArmId())
                .classArmName(arm != null ? arm.getFullName() : null)
                .academicSessionId(s.getAcademicSessionId())
                .academicTermId(s.getAcademicTermId())
                .residencyStatus(s.getResidencyStatus())
                .transportMode(s.getTransportMode())
                .sssDepartment(s.getSssDepartment())
                .mealPlan(s.getMealPlan())
                .napSchedule(s.getNapSchedule())
                .attendanceSchedule(s.getAttendanceSchedule())
                .firstName(s.getFirstName())
                .lastName(s.getLastName())
                .fullName(s.getFullName())
                .gender(s.getGender())
                .dateOfBirth(s.getDateOfBirth())
                .nin(s.getNin())
                .photoKey(s.getPhotoKey())
                .photoUrl(storageService.presignedUrl(s.getPhotoKey()))
                .stateOfOriginId(s.getStateOfOriginId())
                .lgaId(s.getLgaId())
                .bloodGroup(s.getBloodGroup())
                .genotype(s.getGenotype())
                .religion(s.getReligion())
                .nationality(s.getNationality())
                .admissionType(s.getAdmissionType())
                .joiningRoute(s.getJoiningRoute() == null ? null : s.getJoiningRoute().name())
                .joiningRouteLabel(s.getJoiningRoute() == null ? null : s.getJoiningRoute().label())
                .joiningNote(s.getJoiningNote())
                .guardian(primary)
                .guardians(guardians)
                .emergencyContactPhone(s.getEmergencyContactPhone())
                .emergencyContactRelationship(s.getEmergencyContactRelationship())
                .residentialAddress(s.getResidentialAddress())
                .medicalConditions(s.getMedicalConditions())
                .allergies(s.getAllergies())
                .immunizations(s.getImmunizations())
                .medicalNotes(s.getMedicalNotes())
                .status(s.getStatus())
                .archiveReason(s.getArchiveReason())
                .archiveNote(s.getArchiveNote())
                .archivedAt(s.getArchivedAt())
                .createdAt(s.getCreatedAt())
                .updatedAt(s.getUpdatedAt())
                .build();
    }

    private Student lockStudent(UUID id, UUID schoolId) {
        return studentRepository.findForUpdate(id, schoolId)
                .orElseThrow(() -> new ResourceNotFoundException("Learner not found with id: " + id));
    }

    private static void requireActive(Student s, String action) {
        if (!Student.STATUS_ACTIVE.equals(s.getStatus())) {
            throw new BusinessException(s.getFullName() + " is archived. Restore the learner before " + action + ".");
        }
    }

    /** Locks arms in id order so two concurrent moves can't deadlock. */
    private Map<UUID, ClassArm> lockArms(UUID... ids) {
        Map<UUID, ClassArm> out = new HashMap<>();
        Arrays.stream(ids).filter(Objects::nonNull).distinct().sorted()
                .forEach(armId -> classArmRepository.findByIdForUpdate(armId).ifPresent(a -> out.put(armId, a)));
        return out;
    }

    private static void requireArmAccepts(ClassArm arm, SchoolSection section) {
        if (!Boolean.TRUE.equals(arm.getIsActive())) throw new BusinessException(arm.getFullName() + " is not active.");
        if (arm.getSchoolSection() != section) {
            throw new BusinessException(arm.getFullName() + " is not a " + section.getDisplayName()
                    + " arm. Moving to another tier is a promotion.");
        }
        if (arm.isFull()) throw new BusinessException(arm.getFullName() + " is full (" + arm.getCapacity() + "/" + arm.getCapacity() + ").");
    }

    private void adjustEnrollment(ClassArm arm, int delta, Actor actor) {
        if (arm == null) return;
        arm.setCurrentEnrollment(Math.max(0, (arm.getCurrentEnrollment() == null ? 0 : arm.getCurrentEnrollment()) + delta));
        arm.setUpdatedBy(actor.userId());
        classArmRepository.save(arm);
    }

    private void adjustSchoolCount(UUID schoolId, int delta) {
        schoolRepository.findById(schoolId).ifPresent(school -> {
            int current = school.getCurrentStudents() == null ? 0 : school.getCurrentStudents();
            school.setCurrentStudents(Math.max(0, current + delta));
            schoolRepository.save(school);
        });
    }

    private void syncGuardians(Student s, Actor actor) {
        guardianAccessService.sync(linkRepository.findActiveByStudentId(s.getId()).stream()
                .map(StudentGuardian::getGuardianUserId).toList(), s.getTenantId(), s.getSchoolId(), actor.userId());
    }

    private static String blankToNull(String v) {
        return v == null || v.isBlank() ? null : v.trim();
    }

    private static List<String> listOrEmpty(List<String> v) {
        return v == null ? new ArrayList<>() : new ArrayList<>(v.stream().filter(x -> x != null && !x.isBlank()).distinct().toList());
    }
}
