package com.school.attendance.user.service;

import com.school.attendance.common.util.PhoneNumberValidator;
import com.school.attendance.codeset.service.CodeSetLookupService;
import com.school.attendance.common.exception.DuplicateResourceException;
import com.school.attendance.common.exception.ResourceNotFoundException;
import com.school.attendance.common.util.PasswordGenerator;
import com.school.attendance.email.service.EmailService;
import com.school.attendance.keycloak.KeycloakUserService;
import com.school.attendance.school.entity.School;
import com.school.attendance.school.repository.SchoolRepository;
import com.school.attendance.user.dto.CreateStaffRequest;
import com.school.attendance.user.dto.StaffResponse;
import com.school.attendance.user.dto.StaffLoginStatus;
import com.school.attendance.user.dto.UpdateStaffRequest;
import com.school.attendance.user.entity.SchoolSection;
import com.school.attendance.user.entity.Staff;
import com.school.attendance.user.entity.StaffRole;
import com.school.attendance.user.entity.User;
import com.school.attendance.user.repository.StaffRepository;
import com.school.attendance.user.repository.UserRepository;
import com.school.attendance.user.util.StaffRoleMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.user.entity.AccessRole;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class StaffService {

    private final StaffRepository staffRepository;
    private final UserContactRules contactRules;
    private final UserRepository userRepository;
    private final SchoolRepository schoolRepository;
    private final CodeSetLookupService codeSetLookupService;
    private final EmailService emailService;
    private final KeycloakUserService keycloakUserService;
    private final com.school.attendance.teaching.service.TeacherSubjectService teacherSubjects;
    private final org.springframework.beans.factory.ObjectProvider<com.school.attendance.classmanagement.service.ClassArmService> classArms;

    @Value("${app.mail.app-url:http://localhost:3000}")
    private String appUrl;

    @Transactional
    public StaffResponse createStaff(UUID schoolId, UUID tenantId, UUID createdBy, CreateStaffRequest request) {
        return createStaff(schoolId, tenantId, createdBy, request, true);
    }

    /** {@code byAdmin}: the School Admin, or the Tenant Admin appointing a leader, is adding. Only they give School Admin, Principal or Head Teacher access. */
    @Transactional
    public StaffResponse createStaff(UUID schoolId, UUID tenantId, UUID createdBy, CreateStaffRequest request, boolean byAdmin) {
        // Phones are stored as +234XXXXXXXXXX
        request.setPhone(PhoneNumberValidator.formatOptional(request.getPhone()));
        if (request.getNextOfKin() != null) {
            request.getNextOfKin().setPhone(PhoneNumberValidator.formatOptional(request.getNextOfKin().getPhone()));
        }
        log.info("Creating staff member: {} {} for school: {}", request.getFirstName(), request.getLastName(), schoolId);

        if (staffRepository.existsByEmailAndDeletedAtIsNull(request.getEmail())) {
            throw new DuplicateResourceException("Staff member with email already exists: " + request.getEmail());
        }
        // The staff login gets this phone: check before anything is created in Keycloak
        contactRules.requirePhoneFree(request.getPhone(), null, "The phone number");

        if (!request.getPrimaryRole().isApplicableForTier(request.getSchoolSection().getTierName())) {
            throw new IllegalArgumentException(
                String.format("Role %s is not applicable for section %s",
                    request.getPrimaryRole().getDisplayName(),
                    request.getSchoolSection().getDisplayName())
            );
        }

        AccessRole access = request.getAccessRole() != null ? request.getAccessRole() : AccessRole.defaultFor(request.getPrimaryRole());
        if (!byAdmin && AccessRole.ADMIN_GRANTS.contains(access)) {
            throw new BusinessException("Only the School Admin can give " + access.label() + " access.");
        }

        validateCodeSetFields(schoolId, request.getGender(), request.getDepartment(),
                request.getHighestQualification(), request.getEmploymentType(),
                request.getNextOfKin() != null ? request.getNextOfKin().getRelationship() : null);

        String staffNumber = generateStaffNumber(schoolId, request.getSchoolSection());

        Staff staff = Staff.builder()
                .schoolId(schoolId)
                .tenantId(tenantId)
                .staffNumber(staffNumber)
                .email(request.getEmail())
                .firstName(request.getFirstName())
                .lastName(request.getLastName())
                .phone(request.getPhone())
                .schoolSection(request.getSchoolSection())
                .primaryRole(request.getPrimaryRole())
                .accessRole(access.name())
                .department(request.getDepartment())
                .highestQualification(request.getHighestQualification())
                .trcnLicenseNumber(request.getTrcnLicenseNumber())
                .trcnVerified(false)
                .dateOfBirth(request.getDateOfBirth())
                .dateOfEmployment(request.getDateOfEmployment())
                .gender(request.getGender())
                .nextOfKin(request.getNextOfKin())
                .employmentType(request.getEmploymentType())
                .employmentStatus(request.getEmploymentStatus())
                .accountProvisioned(false)
                .createdBy(createdBy)
                .build();

        Staff savedStaff = staffRepository.save(staff);
        log.info("Created staff: {} - {} {}", savedStaff.getStaffNumber(), savedStaff.getFirstName(), savedStaff.getLastName());
        // "Subjects I can teach" starts with what the job title suggests; leaders adjust it on the profile
        teacherSubjects.prefill(savedStaff, createdBy == null ? null : createdBy.toString());

        String tempPassword = null;
        try {
            tempPassword = PasswordGenerator.generatePassword();
            String keycloakRole = access.keycloakRole();

            String keycloakUserId = keycloakUserService.createUserWithTenantAndSchool(
                    request.getEmail(),
                    request.getFirstName(),
                    request.getLastName(),
                    tempPassword,
                    keycloakRole,
                    tenantId,
                    schoolId
            );

            // A login without its role sees nothing: make sure the role exists and is on the login
            keycloakUserService.assignRealmRoleStrict(keycloakUserId, keycloakRole);

            savedStaff.setUserId(UUID.fromString(keycloakUserId));
            savedStaff.setAccountProvisioned(true);
            savedStaff = staffRepository.save(savedStaff);

            User user = User.builder()
                    .email(request.getEmail())
                    .firstName(request.getFirstName())
                    .lastName(request.getLastName())
                    .phone(request.getPhone())
                    .keycloakId(keycloakUserId)
                    .emailVerified(false)
                    .tenantId(tenantId)
                    .isPlatformAdmin(false)
                    .createdBy(createdBy)
                    .build();
            userRepository.save(user);

            log.info("Created Keycloak user and User record for staff: {} with role: {}", savedStaff.getEmail(), keycloakRole);
        } catch (Exception e) {
            log.error("Failed to create Keycloak user for staff: {} - {}", request.getEmail(), e.getMessage(), e);
            throw new RuntimeException("Failed to provision staff account in Keycloak", e);
        }

        if (Boolean.TRUE.equals(request.getSendInvitationEmail())) {
            sendStaffInvitation(savedStaff, tempPassword);
        }

        return toStaffResponse(savedStaff);
    }

    @Transactional(readOnly = true)
    public List<StaffResponse> getAllStaffBySchool(UUID schoolId) {
        return staffRepository.findBySchoolIdAndDeletedAtIsNull(schoolId).stream()
                .map(this::toStaffResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<StaffResponse> getStaffBySchoolAndSection(UUID schoolId, SchoolSection section) {
        return staffRepository.findBySchoolIdAndSchoolSectionAndDeletedAtIsNull(schoolId, section).stream()
                .map(this::toStaffResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<StaffResponse> getStaffBySchoolAndRole(UUID schoolId, StaffRole role) {
        return staffRepository.findBySchoolIdAndPrimaryRoleAndDeletedAtIsNull(schoolId, role).stream()
                .map(this::toStaffResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<StaffResponse> getActiveStaffBySchool(UUID schoolId) {
        return staffRepository.findBySchoolIdAndEmploymentStatusAndDeletedAtIsNull(schoolId, "ACTIVE").stream()
                .map(this::toStaffResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public StaffResponse getStaffById(UUID id, UUID schoolId) {
        Staff staff = staffRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Staff not found with id: " + id));

        if (!staff.getSchoolId().equals(schoolId)) {
            throw new ResourceNotFoundException("Staff not found with id: " + id);
        }

        return toStaffResponse(staff);
    }

    @Transactional(readOnly = true)
    public StaffResponse getStaffByEmail(String email) {
        Staff staff = staffRepository.findByEmailAndDeletedAtIsNull(email)
                .orElseThrow(() -> new ResourceNotFoundException("Staff not found with email: " + email));

        return toStaffResponse(staff);
    }

    @Transactional(readOnly = true)
    public List<StaffResponse> searchStaff(UUID schoolId, String searchTerm) {
        return staffRepository.searchBySchoolId(schoolId, searchTerm).stream()
                .map(this::toStaffResponse)
                .toList();
    }

    @Transactional
    public StaffResponse updateStaff(UUID id, UUID schoolId, UUID updatedBy, UpdateStaffRequest request) {
        if (request.getPhone() != null) request.setPhone(PhoneNumberValidator.formatOptional(request.getPhone()));
        if (request.getNextOfKin() != null) {
            request.getNextOfKin().setPhone(PhoneNumberValidator.formatOptional(request.getNextOfKin().getPhone()));
        }
        Staff staff = staffRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Staff not found with id: " + id));

        if (!staff.getSchoolId().equals(schoolId)) {
            throw new ResourceNotFoundException("Staff not found with id: " + id);
        }

        if (request.getEmail() != null && !staff.getEmail().equals(request.getEmail())) {
            if (staffRepository.existsByEmailAndDeletedAtIsNull(request.getEmail())) {
                throw new DuplicateResourceException("Staff member with email already exists: " + request.getEmail());
            }
            staff.setEmail(request.getEmail());
        }

        if (request.getPrimaryRole() != null && request.getPrimaryRole() != staff.getPrimaryRole() && request.getPrimaryRole().isSeniorOffice()) {
            throw new BusinessException(request.getPrimaryRole().getDisplayName() + " " + StaffRole.SENIOR_OFFICE_NOTE);
        }
        if (request.getFirstName() != null) staff.setFirstName(request.getFirstName());
        if (request.getLastName() != null) staff.setLastName(request.getLastName());
        if (request.getPhone() != null) staff.setPhone(request.getPhone());

        if (request.getSchoolSection() != null && request.getPrimaryRole() != null) {
            if (!request.getPrimaryRole().isApplicableForTier(request.getSchoolSection().getTierName())) {
                throw new IllegalArgumentException(
                    String.format("Role %s is not applicable for section %s",
                        request.getPrimaryRole().getDisplayName(),
                        request.getSchoolSection().getDisplayName())
                );
            }
            staff.setSchoolSection(request.getSchoolSection());
            staff.setPrimaryRole(request.getPrimaryRole());
        } else {
            if (request.getSchoolSection() != null) staff.setSchoolSection(request.getSchoolSection());
            if (request.getPrimaryRole() != null) staff.setPrimaryRole(request.getPrimaryRole());
        }

        // Only re-validate code set fields that actually change, so records holding a
        // since-retired value can still be saved
        validateCodeSetFields(staff.getSchoolId(),
                changed(request.getGender(), staff.getGender()),
                changed(request.getDepartment(), staff.getDepartment()),
                changed(request.getHighestQualification(), staff.getHighestQualification()),
                changed(request.getEmploymentType(), staff.getEmploymentType()),
                request.getNextOfKin() == null ? null : changed(request.getNextOfKin().getRelationship(),
                        staff.getNextOfKin() == null ? null : staff.getNextOfKin().getRelationship()));

        if (request.getDepartment() != null) staff.setDepartment(request.getDepartment());
        if (request.getHighestQualification() != null) staff.setHighestQualification(request.getHighestQualification());
        if (request.getTrcnLicenseNumber() != null) {
            String number = request.getTrcnLicenseNumber().trim();
            // A tick belongs to the number that was checked, so a new number starts unchecked
            if (!number.equals(staff.getTrcnLicenseNumber())) staff.setTrcnVerified(false);
            staff.setTrcnLicenseNumber(number.isEmpty() ? null : number);
        }
        if (request.getTrcnVerified() != null) {
            if (request.getTrcnVerified() && (staff.getTrcnLicenseNumber() == null || staff.getTrcnLicenseNumber().isBlank())) {
                throw new BusinessException("Enter the TRCN number before marking it as verified.");
            }
            staff.setTrcnVerified(request.getTrcnVerified());
        }
        if (request.getDateOfBirth() != null) staff.setDateOfBirth(request.getDateOfBirth());
        if (request.getGender() != null) staff.setGender(request.getGender());
        if (request.getNextOfKin() != null) staff.setNextOfKin(request.getNextOfKin());
        if (request.getEmploymentType() != null) staff.setEmploymentType(request.getEmploymentType());

        if (request.getEmploymentStatus() != null) {
            String oldStatus = staff.getEmploymentStatus();
            String newStatus = request.getEmploymentStatus();

            if (staff.getUserId() != null && !newStatus.equals(oldStatus)
                    && keycloakUserService.userExists(staff.getUserId().toString())) {
                syncKeycloakAccountStatus(staff.getUserId(), newStatus);
            }
            staff.setEmploymentStatus(newStatus);
            // Someone who no longer works here stops leading their class
            if (!newStatus.equalsIgnoreCase(oldStatus) && !"ACTIVE".equalsIgnoreCase(newStatus) && !"ON_LEAVE".equalsIgnoreCase(newStatus)) {
                releaseClass(staff, newStatus.toLowerCase().replace('_', ' '), updatedBy);
            }
        }

        staff.setUpdatedBy(updatedBy);

        Staff updatedStaff = staffRepository.save(staff);
        log.info("Updated staff: {} - {} {}", updatedStaff.getStaffNumber(), updatedStaff.getFirstName(), updatedStaff.getLastName());

        return toStaffResponse(updatedStaff);
    }

    @Transactional
    public void deleteStaff(UUID id, UUID schoolId, UUID deletedBy) {
        Staff staff = staffRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Staff not found with id: " + id));

        if (!staff.getSchoolId().equals(schoolId)) {
            throw new ResourceNotFoundException("Staff not found with id: " + id);
        }

        if (staff.getUserId() != null) {
            try {
                keycloakUserService.disableUser(staff.getUserId().toString());
                log.info("Disabled Keycloak account for deleted staff: {}", staff.getEmail());
            } catch (Exception e) {
                log.error("Failed to disable Keycloak account for staff: {} - {}", staff.getEmail(), e.getMessage());
            }

            userRepository.findByKeycloakId(staff.getUserId().toString()).ifPresent(user -> {
                user.softDelete(deletedBy);
                userRepository.save(user);
                log.info("Soft deleted User record for staff: {}", staff.getEmail());
            });
        }

        releaseClass(staff, "removed from the staff list", deletedBy);
        staff.softDelete(deletedBy);
        staffRepository.save(staff);
        log.info("Soft deleted staff: {} - {} {}", staff.getStaffNumber(), staff.getFirstName(), staff.getLastName());
    }

    @Transactional(readOnly = true)
    public long countStaffBySchool(UUID schoolId) {
        return staffRepository.countBySchoolId(schoolId);
    }

    @Transactional(readOnly = true)
    public long countActiveStaffBySchool(UUID schoolId) {
        return staffRepository.countActiveStaffBySchoolId(schoolId);
    }

    @Transactional(readOnly = true)
    public List<StaffResponse> getPendingActivationStaff(UUID schoolId) {
        return staffRepository.findPendingActivationBySchoolId(schoolId).stream()
                .map(this::toStaffResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    /** The job titles a school can give. Senior offices are the tenant admin's (Staff & Appointees). */
    public List<StaffRole> getRolesForSection(SchoolSection section) {
        return StaffRole.getRolesForTier(section.getTierName()).stream().filter(r -> !r.isSeniorOffice()).toList();
    }

    @Transactional
    public StaffResponse activateStaffAccount(UUID userId) {
        Staff staff = staffRepository.findByUserIdAndDeletedAtIsNull(userId)
                .orElseThrow(() -> new ResourceNotFoundException("Staff not found for user: " + userId));

        if (staff.getAccountActivatedAt() != null) {
            log.info("Staff account already activated: {}", staff.getEmail());
            return toStaffResponse(staff);
        }

        staff.setAccountActivatedAt(LocalDateTime.now());
        if (staff.getInvitationAcceptedAt() == null) {
            staff.setInvitationAcceptedAt(LocalDateTime.now());
        }
        if (staff.getDateOfEmployment() == null) {
            // The day they were added, not the day they first signed in: staff attendance counts from then
            staff.setDateOfEmployment(staff.getCreatedAt() != null ? staff.getCreatedAt().toLocalDate() : LocalDateTime.now().toLocalDate());
        }

        Staff updatedStaff = staffRepository.save(staff);

        userRepository.findByKeycloakId(userId.toString()).ifPresent(user -> {
            user.setEmailVerified(true);
            userRepository.save(user);
            log.info("Set emailVerified=true for user: {}", user.getEmail());
        });

        log.info("Activated staff account: {} - {} {}",
                updatedStaff.getStaffNumber(), updatedStaff.getFirstName(), updatedStaff.getLastName());

        return toStaffResponse(updatedStaff);
    }

    private void syncKeycloakAccountStatus(UUID userId, String employmentStatus) {
        try {
            String keycloakUserId = userId.toString();

            switch (employmentStatus) {
                case "ACTIVE", "ON_LEAVE" -> {
                    keycloakUserService.enableUser(keycloakUserId);
                    log.info("Enabled Keycloak account for staff with status: {}", employmentStatus);
                }
                case "INACTIVE", "SUSPENDED", "TERMINATED" -> {
                    keycloakUserService.disableUser(keycloakUserId);
                    log.info("Disabled Keycloak account for staff with status: {}", employmentStatus);
                }
                default -> log.warn("Unknown employment status: {}", employmentStatus);
            }
        } catch (Exception e) {
            log.error("Failed to sync Keycloak account status: {}", e.getMessage(), e);
            throw new RuntimeException("Failed to sync staff account status with Keycloak", e);
        }
    }

    private String generateStaffNumber(UUID schoolId, SchoolSection section) {
        long count = staffRepository.countBySchoolId(schoolId);
        String sectionCode = section.getCode();
        String schoolCode = schoolId.toString().substring(0, 8).toUpperCase();
        // Someone deleted, or moved to another school, leaves the count lower than the last number given
        String number;
        do {
            number = String.format("%s-%s-%05d", schoolCode, sectionCode, ++count);
        } while (staffRepository.existsByStaffNumber(number));
        return number;
    }

    private void releaseClass(Staff staff, String why, UUID by) {
        var service = classArms.getIfAvailable();
        if (service == null) return;
        String name = by == null ? null : userRepository.findByKeycloakId(by.toString()).map(u -> u.getFirstName() + " " + u.getLastName()).orElse(null);
        var auth = org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication();
        java.util.Set<String> roles = auth == null ? java.util.Set.of()
                : auth.getAuthorities().stream().map(a -> a.getAuthority()).collect(java.util.stream.Collectors.toSet());
        String role = roles.contains("ROLE_SCHOOL_ADMIN") ? "SCHOOL_ADMIN" : roles.contains("ROLE_PRINCIPAL") ? "PRINCIPAL"
                : roles.contains("ROLE_HEAD_TEACHER") ? "HEAD_TEACHER" : roles.contains("ROLE_TENANT_ADMIN") ? "TENANT_ADMIN" : "SCHOOL_ADMIN";
        List<String> released = service.releaseLeader(staff, why, new com.school.attendance.classmanagement.dto.ArmActor(by, name, role));
        if (!released.isEmpty()) log.info("{} no longer leads {}", staff.getFullName(), released);
    }

    /**
     * The invitation reached the staff member's inbox (their temporary password is only there),
     * so their login does not also ask them to verify the email on first sign-in.
     */
    public void confirmEmail(Staff staff) {
        if (staff.getUserId() == null) return;
        try {
            keycloakUserService.confirmEmail(staff.getUserId().toString());
            userRepository.findByKeycloakId(staff.getUserId().toString()).ifPresent(u -> {
                if (!Boolean.TRUE.equals(u.getEmailVerified())) {
                    u.setEmailVerified(true);
                    userRepository.save(u);
                }
            });
        } catch (Exception e) {
            log.warn("Could not mark the email of staff {} as verified: {}", staff.getStaffNumber(), e.getMessage());
        }
    }

    private boolean sendStaffInvitation(Staff staff, String tempPassword) {
        try {
            School school = schoolRepository.findById(staff.getSchoolId())
                    .orElseThrow(() -> new ResourceNotFoundException("School not found with id: " + staff.getSchoolId()));

            String loginUrl = String.format("%s/login", appUrl);

            log.info("Attempting to send invitation email to: {}", staff.getEmail());

            emailService.sendStaffInvitationEmail(
                    staff.getEmail(),
                    staff.getFullName(),
                    school.getName(),
                    staff.getStaffNumber(),
                    tempPassword,
                    loginUrl
            );

            staff.setInvitationSentAt(LocalDateTime.now());
            staffRepository.save(staff);
            confirmEmail(staff);

            log.info("SUCCESS: Invitation email sent to staff: {} ({}) at {}",
                    staff.getStaffNumber(), staff.getFullName(), staff.getEmail());
            return true;
        } catch (Exception e) {
            log.error("FAILED: Could not send invitation email to staff: {} - Error: {}",
                    staff.getEmail(), e.getMessage(), e);
            log.warn("Staff account was created but invitation email was not sent. Please send credentials manually.");
            return false;
        }
    }

    // =========================================================================
    // Login and app access
    // =========================================================================

    private Staff staffAt(UUID id, UUID schoolId) {
        Staff staff = staffRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Staff not found with id: " + id));
        if (!staff.getSchoolId().equals(schoolId)) throw new ResourceNotFoundException("Staff not found with id: " + id);
        return staff;
    }

    @Transactional(readOnly = true)
    public StaffLoginStatus loginStatus(UUID id, UUID schoolId) {
        return loginStatus(staffAt(id, schoolId));
    }

    private StaffLoginStatus loginStatus(Staff staff) {
        String suggested = AccessRole.defaultFor(staff.getPrimaryRole()).name();
        AccessRole recorded = staff.getAccessRole() == null ? null : AccessRole.valueOf(staff.getAccessRole());
        String state = "NONE";
        AccessRole live = null;
        if (staff.getUserId() != null) {
            String kc = staff.getUserId().toString();
            if (!keycloakUserService.userExists(kc)) {
                state = "BROKEN";
            } else {
                state = keycloakUserService.isUserEnabled(kc) ? "ACTIVE" : "DISABLED";
                live = AccessRole.fromRealmRoles(keycloakUserService.realmRoleNames(kc));
            }
        }
        boolean hasLogin = state.equals("ACTIVE") || state.equals("DISABLED");
        AccessRole shown = hasLogin ? live : recorded;
        return new StaffLoginStatus(state,
                shown == null ? null : shown.name(),
                shown == null ? null : shown.label(),
                suggested,
                hasLogin && recorded != null && recorded != live,
                staff.getInvitationSentAt(), staff.getAccountActivatedAt(), null);
    }

    /**
     * Creates a login for a staff member who has none, or whose login no longer exists,
     * and emails them a temporary password.
     */
    @Transactional
    public StaffLoginStatus createLogin(UUID id, UUID schoolId, UUID by, AccessRole access, boolean byAdmin) {
        Staff staff = staffAt(id, schoolId);
        if (access == null) access = AccessRole.defaultFor(staff.getPrimaryRole());
        if (!byAdmin && AccessRole.ADMIN_GRANTS.contains(access)) {
            throw new BusinessException("Only the School Admin can give " + access.label() + " access.");
        }
        if (!"ACTIVE".equals(staff.getEmploymentStatus()) && !"ON_LEAVE".equals(staff.getEmploymentStatus())) {
            throw new BusinessException("Activate this staff member before creating their login.");
        }
        if (staff.getUserId() != null && keycloakUserService.userExists(staff.getUserId().toString())) {
            throw new BusinessException("This staff member already has a login.");
        }
        // Never take over a login someone already has: it may be another person's or carry other access
        if (keycloakUserService.getUserByEmail(staff.getEmail()).isPresent()) {
            throw new BusinessException("A login with " + staff.getEmail()
                    + " already exists but is not linked to this staff member. Use a different email, or ask the platform admin to link it.");
        }

        String tempPassword = PasswordGenerator.generatePassword();
        String keycloakId = keycloakUserService.createUserWithTenantAndSchool(staff.getEmail(), staff.getFirstName(),
                staff.getLastName(), tempPassword, access.keycloakRole(), staff.getTenantId(), staff.getSchoolId());
        try {
            keycloakUserService.assignRealmRoleStrict(keycloakId, access.keycloakRole());
        } catch (RuntimeException e) {
            keycloakUserService.deleteUser(keycloakId); // no login without its role
            throw new BusinessException("Could not give the login " + access.label() + " access. Nothing was created.");
        }

        staff.setUserId(UUID.fromString(keycloakId));
        staff.setAccountProvisioned(true);
        staff.setAccountActivatedAt(null);
        staff.setInvitationAcceptedAt(null);
        staff.setAccessRole(access.name());
        staff.setUpdatedBy(by);
        staffRepository.save(staff);

        User user = userRepository.findByEmail(staff.getEmail()).orElse(null);
        if (user == null) {
            boolean phoneFree = staff.getPhone() == null || !userRepository.existsByPhone(staff.getPhone());
            user = User.builder()
                    .email(staff.getEmail())
                    .firstName(staff.getFirstName())
                    .lastName(staff.getLastName())
                    .phone(phoneFree ? staff.getPhone() : null)
                    .emailVerified(false)
                    .tenantId(staff.getTenantId())
                    .isPlatformAdmin(false)
                    .createdBy(by)
                    .build();
        }
        user.setKeycloakId(keycloakId);
        userRepository.save(user);
        log.info("Created login for staff {} with access {}", staff.getStaffNumber(), access);

        boolean sent = sendStaffInvitation(staff, tempPassword);
        return loginStatus(staff).withInvitationSent(sent);
    }

    /** Gives a new temporary password and emails it. */
    @Transactional
    public StaffLoginStatus resendLogin(UUID id, UUID schoolId) {
        Staff staff = staffAt(id, schoolId);
        if (staff.getUserId() == null || !keycloakUserService.userExists(staff.getUserId().toString())) {
            throw new BusinessException("This staff member has no login yet. Create one first.");
        }
        String tempPassword = PasswordGenerator.generatePassword();
        keycloakUserService.setUserPassword(staff.getUserId().toString(), tempPassword, true);
        boolean sent = sendStaffInvitation(staff, tempPassword);
        return loginStatus(staff).withInvitationSent(sent);
    }

    /** Changes what a staff member can do in the app: their login's role, and the record. */
    @Transactional
    public StaffLoginStatus changeAccess(UUID id, UUID schoolId, UUID by, AccessRole access, boolean byAdmin) {
        if (access == null) throw new BusinessException("Choose the app access.");
        Staff staff = staffAt(id, schoolId);
        if (staff.getUserId() != null && staff.getUserId().equals(by)) {
            throw new BusinessException("You can't change your own access. Ask another School Admin.");
        }
        boolean hasLogin = staff.getUserId() != null && keycloakUserService.userExists(staff.getUserId().toString());
        AccessRole current = hasLogin
                ? AccessRole.fromRealmRoles(keycloakUserService.realmRoleNames(staff.getUserId().toString()))
                : (staff.getAccessRole() == null ? null : AccessRole.valueOf(staff.getAccessRole()));
        if (!byAdmin && (AccessRole.ADMIN_GRANTS.contains(access) || (current != null && AccessRole.ADMIN_GRANTS.contains(current)))) {
            throw new BusinessException("Only the School Admin can give, or change, School Admin, Principal or Head Teacher access.");
        }
        if (hasLogin) {
            keycloakUserService.replaceRealmRole(staff.getUserId().toString(), access.keycloakRole(), AccessRole.APP_ROLES);
        }
        staff.setAccessRole(access.name());
        staff.setUpdatedBy(by);
        staffRepository.save(staff);
        log.info("Changed access for staff {} from {} to {}", staff.getStaffNumber(), current, access);
        return loginStatus(staff);
    }

    private StaffResponse toStaffResponse(Staff staff) {
        return StaffResponse.builder()
                .id(staff.getId())
                .userId(staff.getUserId())
                .schoolId(staff.getSchoolId())
                .tenantId(staff.getTenantId())
                .staffNumber(staff.getStaffNumber())
                .email(staff.getEmail())
                .firstName(staff.getFirstName())
                .lastName(staff.getLastName())
                .fullName(staff.getFullName())
                .phone(staff.getPhone())
                .schoolSection(staff.getSchoolSection())
                .schoolSectionDisplay(staff.getSchoolSection() != null ? staff.getSchoolSection().getDisplayName() : null)
                .primaryRole(staff.getPrimaryRole())
                .primaryRoleDisplay(staff.getPrimaryRole() != null ? staff.getPrimaryRole().getDisplayName() : null)
                .accessRole(staff.getAccessRole())
                .accessRoleDisplay(staff.getAccessRole() == null ? null : AccessRole.valueOf(staff.getAccessRole()).label())
                .department(staff.getDepartment())
                .highestQualification(staff.getHighestQualification())
                .trcnLicenseNumber(staff.getTrcnLicenseNumber())
                .trcnVerified(staff.getTrcnVerified())
                .dateOfBirth(staff.getDateOfBirth())
                .gender(staff.getGender())
                .nextOfKin(staff.getNextOfKin())
                .employmentType(staff.getEmploymentType())
                .employmentStatus(staff.getEmploymentStatus())
                .dateOfEmployment(staff.getDateOfEmployment())
                .accountProvisioned(staff.getAccountProvisioned())
                .hasUserAccount(staff.hasUserAccount())
                .isPendingInvitation(staff.isPendingInvitation())
                .invitationSentAt(staff.getInvitationSentAt())
                .invitationAcceptedAt(staff.getInvitationAcceptedAt())
                .accountActivatedAt(staff.getAccountActivatedAt())
                .createdAt(staff.getCreatedAt())
                .updatedAt(staff.getUpdatedAt())
                .deletedAt(staff.getDeletedAt())
                .createdBy(staff.getCreatedBy())
                .updatedBy(staff.getUpdatedBy())
                .build();
    }

    // =========================================================================
    // Application code set validation
    // =========================================================================

    /** Validates code-set-backed staff fields against the tenant's published code sets. */
    private void validateCodeSetFields(UUID schoolId, String gender, String department, String qualification,
                                       String employmentType, String nokRelationship) {
        codeSetLookupService.requireValidCode("GENDER", gender, schoolId, "Gender");
        codeSetLookupService.requireValidCode("STAFF_DEPARTMENT", department, schoolId, "Department");
        codeSetLookupService.requireValidCode("QUALIFICATION", qualification, schoolId, "Qualification");
        codeSetLookupService.requireValidCode("EMPLOYMENT_TYPE", employmentType, schoolId, "Employment type");
        codeSetLookupService.requireValidCode("RELATIONSHIP", nokRelationship, schoolId, "Next of kin relationship");
    }

    private static String changed(String requested, String current) {
        return requested != null && !requested.equals(current) ? requested : null;
    }
}
