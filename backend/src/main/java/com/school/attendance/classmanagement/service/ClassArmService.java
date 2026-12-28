package com.school.attendance.classmanagement.service;

import com.school.attendance.classmanagement.dto.ClassArmResponse;
import com.school.attendance.classmanagement.dto.CreateClassArmRequest;
import com.school.attendance.classmanagement.dto.UpdateClassArmRequest;
import com.school.attendance.classmanagement.entity.ClassArm;
import com.school.attendance.classmanagement.repository.ClassArmRepository;
import com.school.attendance.common.exception.DuplicateResourceException;
import com.school.attendance.common.exception.ResourceNotFoundException;
import com.school.attendance.user.entity.SchoolSection;
import com.school.attendance.user.entity.Staff;
import com.school.attendance.user.entity.User;
import com.school.attendance.user.repository.StaffRepository;
import com.school.attendance.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class ClassArmService {

    private final ClassArmRepository classArmRepository;
    private final StaffRepository staffRepository;
    private final UserRepository userRepository;
    private final com.school.attendance.school.service.SchoolTiers schoolTiers;
    private final org.springframework.beans.factory.ObjectProvider<com.school.attendance.audit.service.AuditLogService> audit;

    private static final java.util.Set<String> CAN_LEAD = java.util.Set.of("ACTIVE", "ON_LEAVE");

    @Transactional
    public ClassArmResponse createClassArm(UUID schoolId, UUID tenantId, UUID createdBy,
                                           CreateClassArmRequest request) {
        return createClassArm(schoolId, tenantId, createdBy, request, new com.school.attendance.classmanagement.dto.ArmActor(createdBy, null, null));
    }

    public ClassArmResponse createClassArm(UUID schoolId, UUID tenantId, UUID createdBy,
                                           CreateClassArmRequest request, com.school.attendance.classmanagement.dto.ArmActor actor) {
        log.info("Creating class arm: {} {} for school: {}", request.getClassName(), request.getArmName(), schoolId);
        // Only classes of the tiers this school offers
        schoolTiers.require(schoolId, request.getSchoolSection());

        // Check for duplicate class arm (class name + arm name must be unique within school and academic year)
        boolean exists;
        if (request.getAcademicYearId() != null) {
            exists = classArmRepository.existsBySchoolIdAndClassNameAndArmNameAndAcademicYearIdAndDeletedAtIsNull(
                    schoolId, request.getClassName(), request.getArmName(), request.getAcademicYearId());
        } else {
            // When no academic year specified, check for duplicates without academic year
            exists = classArmRepository.existsBySchoolIdAndClassNameAndArmNameAndAcademicYearIdIsNullAndDeletedAtIsNull(
                    schoolId, request.getClassName(), request.getArmName());
        }

        if (exists) {
            throw new DuplicateResourceException(
                    "Class arm '" + request.getClassName().getDisplayName() + " " + request.getArmName().getDisplayName() +
                            "' already exists" + (request.getAcademicYearId() != null ? " for this academic year" : ""));
        }

        // Validate lead caregiver if provided
        if (request.getLeadCaregiverId() != null) {
            validateLeadCaregiver(request.getLeadCaregiverId(), request.getSchoolSection(), schoolId, null);
        }

        // Create class arm
        ClassArm classArm = ClassArm.builder()
                .tenantId(tenantId)
                .schoolId(schoolId)
                .schoolSection(request.getSchoolSection())
                .className(request.getClassName())
                .armName(request.getArmName())
                .capacity(request.getCapacity())
                .currentEnrollment(0)
                .leadCaregiverId(request.getLeadCaregiverId())
                .room(blankToNull(request.getRoom()))
                .academicYearId(request.getAcademicYearId())
                .isActive(request.getIsActive())
                .createdBy(createdBy)
                .build();

        ClassArm savedClassArm = classArmRepository.save(classArm);
        log.info("Created class arm: {} with ID: {}", savedClassArm.getFullName(), savedClassArm.getId());
        if (savedClassArm.getLeadCaregiverId() != null) leadChanged(savedClassArm, null, savedClassArm.getLeadCaregiverId(), actor, null);

        return toClassArmResponse(savedClassArm);
    }

    @Transactional(readOnly = true)
    public List<ClassArmResponse> getAllClassArmsBySchool(UUID schoolId) {
        return classArmRepository.findBySchoolIdAndDeletedAtIsNull(schoolId).stream()
                .map(this::toClassArmResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ClassArmResponse> getClassArmsBySchoolAndSection(UUID schoolId, SchoolSection section) {
        return classArmRepository.findBySchoolIdAndSchoolSectionAndDeletedAtIsNull(schoolId, section).stream()
                .map(this::toClassArmResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ClassArmResponse> getClassArmsBySchoolAndAcademicYear(UUID schoolId, UUID academicYearId) {
        return classArmRepository.findBySchoolIdAndAcademicYearIdAndDeletedAtIsNull(schoolId, academicYearId).stream()
                .map(this::toClassArmResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public ClassArmResponse getClassArmById(UUID id, UUID schoolId) {
        ClassArm classArm = classArmRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Class arm not found with id: " + id));

        if (!classArm.getSchoolId().equals(schoolId)) {
            throw new ResourceNotFoundException("Class arm not found with id: " + id);
        }

        return toClassArmResponse(classArm);
    }

    @Transactional
    public ClassArmResponse updateClassArm(UUID id, UUID schoolId, UUID updatedBy,
                                           UpdateClassArmRequest request) {
        return updateClassArm(id, schoolId, updatedBy, request, new com.school.attendance.classmanagement.dto.ArmActor(updatedBy, null, null));
    }

    public ClassArmResponse updateClassArm(UUID id, UUID schoolId, UUID updatedBy,
                                           UpdateClassArmRequest request, com.school.attendance.classmanagement.dto.ArmActor actor) {
        ClassArm classArm = classArmRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Class arm not found with id: " + id));

        if (!classArm.getSchoolId().equals(schoolId)) {
            throw new ResourceNotFoundException("Class arm not found with id: " + id);
        }

        // Check for duplicate if class name or arm name is being changed
        boolean classNameChanged = request.getClassName() != null && !request.getClassName().equals(classArm.getClassName());
        boolean armNameChanged = request.getArmName() != null && !request.getArmName().equals(classArm.getArmName());

        if (classNameChanged || armNameChanged) {
            var newClassName = request.getClassName() != null ? request.getClassName() : classArm.getClassName();
            var newArmName = request.getArmName() != null ? request.getArmName() : classArm.getArmName();

            boolean exists;
            if (classArm.getAcademicYearId() != null) {
                exists = classArmRepository.existsBySchoolIdAndClassNameAndArmNameAndAcademicYearIdAndDeletedAtIsNull(
                        schoolId, newClassName, newArmName, classArm.getAcademicYearId());
            } else {
                exists = classArmRepository.existsBySchoolIdAndClassNameAndArmNameAndAcademicYearIdIsNullAndDeletedAtIsNull(
                        schoolId, newClassName, newArmName);
            }

            if (exists) {
                throw new DuplicateResourceException(
                        "Class arm '" + newClassName.getDisplayName() + " " + newArmName.getDisplayName() +
                                "' already exists" + (classArm.getAcademicYearId() != null ? " for this academic year" : ""));
            }
        }

        // Update fields if provided
        if (request.getClassName() != null) {
            classArm.setClassName(request.getClassName());
        }

        if (request.getArmName() != null) {
            classArm.setArmName(request.getArmName());
        }

        if (request.getCapacity() != null) {
            // Validate new capacity is not less than current enrollment
            if (request.getCapacity() < classArm.getCurrentEnrollment()) {
                throw new IllegalArgumentException(
                        "Cannot set capacity (" + request.getCapacity() +
                                ") lower than current enrollment (" + classArm.getCurrentEnrollment() + ")");
            }
            classArm.setCapacity(request.getCapacity());
        }

        UUID previousLead = classArm.getLeadCaregiverId();
        if (Boolean.TRUE.equals(request.getRemoveLeadCaregiver())) {
            classArm.setLeadCaregiverId(null);
        } else if (request.getLeadCaregiverId() != null && !request.getLeadCaregiverId().equals(previousLead)) {
            validateLeadCaregiver(request.getLeadCaregiverId(), classArm.getSchoolSection(), schoolId, classArm.getId());
            classArm.setLeadCaregiverId(request.getLeadCaregiverId());
        }

        if (request.getRoom() != null) {
            classArm.setRoom(blankToNull(request.getRoom()));
        }

        if (request.getIsActive() != null) {
            // An inactive class takes no new learners and has no register: only an empty class can be closed
            if (!request.getIsActive() && Boolean.TRUE.equals(classArm.getIsActive())
                    && classArm.getCurrentEnrollment() != null && classArm.getCurrentEnrollment() > 0) {
                throw new IllegalArgumentException(classArm.getFullName() + " has " + classArm.getCurrentEnrollment()
                        + " learner(s). Move them to another class before deactivating it.");
            }
            classArm.setIsActive(request.getIsActive());
        }

        classArm.setUpdatedBy(updatedBy);

        ClassArm updatedClassArm = classArmRepository.save(classArm);
        log.info("Updated class arm: {} - {}", updatedClassArm.getId(), updatedClassArm.getFullName());
        if (!java.util.Objects.equals(previousLead, updatedClassArm.getLeadCaregiverId())) {
            leadChanged(updatedClassArm, previousLead, updatedClassArm.getLeadCaregiverId(), actor, null);
        }

        return toClassArmResponse(updatedClassArm);
    }

    @Transactional
    public void deleteClassArm(UUID id, UUID schoolId, UUID deletedBy) {
        ClassArm classArm = classArmRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException("Class arm not found with id: " + id));

        if (!classArm.getSchoolId().equals(schoolId)) {
            throw new ResourceNotFoundException("Class arm not found with id: " + id);
        }

        // Check if class arm has students enrolled
        if (classArm.getCurrentEnrollment() > 0) {
            throw new IllegalStateException(
                    "Cannot delete class arm with enrolled learners. Please reassign learners first.");
        }

        classArm.softDelete(deletedBy);
        classArmRepository.save(classArm);
        log.info("Soft deleted class arm: {} - {}", classArm.getId(), classArm.getFullName());
    }

    @Transactional(readOnly = true)
    public long countClassArmsBySchool(UUID schoolId) {
        return classArmRepository.countBySchoolId(schoolId);
    }

    @Transactional(readOnly = true)
    public long countClassArmsBySchoolAndSection(UUID schoolId, SchoolSection section) {
        return classArmRepository.countBySchoolIdAndSection(schoolId, section);
    }

    @Transactional(readOnly = true)
    public List<ClassArmResponse> searchClassArms(UUID schoolId, String searchTerm) {
        return classArmRepository.searchBySchoolId(schoolId, searchTerm).stream()
                .map(this::toClassArmResponse)
                .toList();
    }

    /**
     * Get eligible staff for a specific school section
     * Staff must be:
     * - From the same school section
     * - Account activated (accountActivatedAt is not null)
     * - Email verified (via User entity)
     * - Employment status is ACTIVE or ON_LEAVE
     */
    @Transactional(readOnly = true)
    /**
     * Every staff member of the section who still works at the school (active or on leave), with
     * whether they have signed in yet and the class they already lead, if any.
     */
    public List<com.school.attendance.classmanagement.dto.EligibleLead> getEligibleStaffForSection(UUID schoolId, SchoolSection section) {
        java.util.Map<UUID, ClassArm> led = new java.util.HashMap<>();
        for (ClassArm a : classArmRepository.findBySchoolIdAndDeletedAtIsNull(schoolId)) {
            if (a.getLeadCaregiverId() != null) led.put(a.getLeadCaregiverId(), a);
        }
        return staffRepository.findBySchoolIdAndSchoolSectionAndDeletedAtIsNull(schoolId, section).stream()
                .filter(st -> st.getEmploymentStatus() == null || CAN_LEAD.contains(st.getEmploymentStatus().toUpperCase()))
                .sorted(java.util.Comparator.comparing((Staff st) -> st.getLastName().toLowerCase()).thenComparing(st -> st.getFirstName().toLowerCase()))
                .map(st -> {
                    ClassArm a = led.get(st.getId());
                    return new com.school.attendance.classmanagement.dto.EligibleLead(st.getId(), st.getFullName(), st.getStaffNumber(),
                            st.getPrimaryRole() == null ? null : st.getPrimaryRole().getDisplayName(),
                            st.getAccountActivatedAt() != null, "ON_LEAVE".equalsIgnoreCase(st.getEmploymentStatus()),
                            a == null ? null : a.getId(), a == null ? null : a.getFullName());
                })
                .toList();
    }

    /**
     * A staff member left (suspended, inactive, terminated or deleted): they stop leading their
     * class, which then shows "Pending allocation". Audited. Returns the classes released.
     */
    @Transactional
    public List<String> releaseLeader(Staff staff, String why, com.school.attendance.classmanagement.dto.ArmActor actor) {
        List<String> names = new java.util.ArrayList<>();
        for (ClassArm a : classArmRepository.findBySchoolIdAndLeadCaregiver(staff.getSchoolId(), staff.getId())) {
            a.setLeadCaregiverId(null);
            a.setUpdatedBy(actor.userId());
            classArmRepository.save(a);
            names.add(a.getFullName());
            leadChanged(a, staff.getId(), null, actor, why);
        }
        return names;
    }

    /** One audit entry per change of a class's lead teacher. */
    private void leadChanged(ClassArm arm, UUID from, UUID to, com.school.attendance.classmanagement.dto.ArmActor actor, String why) {
        String fromName = from == null ? null : staffRepository.findById(from).map(Staff::getFullName).orElse("a former staff member");
        String toName = to == null ? null : staffRepository.findById(to).map(Staff::getFullName).orElse("a staff member");
        String role = arm.getSchoolSection() == SchoolSection.EARLY_YEARS ? "lead caregiver" : "class teacher";
        String title = to == null ? "Class teacher removed" : from == null ? "Class teacher assigned" : "Class teacher changed";
        String text = to == null
                ? fromName + " is no longer " + role + " of " + arm.getFullName() + (why != null ? " (" + why + ")" : "") + ". The class needs a new " + role + "."
                : from == null ? toName + " is now " + role + " of " + arm.getFullName() + "."
                : arm.getFullName() + ": " + role + " changed from " + fromName + " to " + toName + ".";
        try {
            var service = audit.getIfAvailable();
            if (service == null) return;
            service.createAuditLog(com.school.attendance.audit.dto.CreateAuditLogRequest.builder()
                    .tenantId(arm.getTenantId()).schoolId(arm.getSchoolId())
                    .userId(actor.userId()).userName(actor.name() == null ? "School staff" : actor.name())
                    .userRole(actor.role() == null ? "SCHOOL_ADMIN" : actor.role()).severity("INFO")
                    .category(com.school.attendance.audit.enums.AuditLogCategory.STAFF_APPOINTMENT)
                    .affectedEntity(arm.getFullName()).affectedEntityType("Class").affectedEntityId(arm.getId())
                    .eventTitle(title).eventDescription(text).isSystemGenerated(actor.userId() == null)
                    .build());
        } catch (RuntimeException e) {
            log.warn("Could not audit the class teacher change for {}: {}", arm.getFullName(), e.getMessage());
        }
    }

    private static String blankToNull(String v) {
        return v == null || v.isBlank() ? null : v.trim();
    }

    /**
     * Validate that the staff member is eligible to be a lead caregiver for the given section
     * @param staffId The ID of the staff member to validate
     * @param section The school section for the class arm
     * @param schoolId The school ID
     * @param excludeClassArmId Class arm ID to exclude from assignment check (used when updating)
     */
    private void validateLeadCaregiver(UUID staffId, SchoolSection section, UUID schoolId, UUID excludeClassArmId) {
        Staff staff = staffRepository.findByIdAndDeletedAtIsNull(staffId)
                .orElseThrow(() -> new ResourceNotFoundException("Staff not found with id: " + staffId));

        // Must be from same school
        if (!staff.getSchoolId().equals(schoolId)) {
            throw new IllegalArgumentException("Staff must be from the same school");
        }

        // Must be from same section
        if (!staff.getSchoolSection().equals(section)) {
            throw new IllegalArgumentException(
                    "Staff must be from the same school section. Expected: " + section +
                            ", but staff is in: " + staff.getSchoolSection());
        }

        // A teacher who hasn't signed in yet can still be given the class: they take its register once they do
        // Must be active or on leave
        if (staff.getEmploymentStatus() != null && !CAN_LEAD.contains(staff.getEmploymentStatus().toUpperCase())) {
            throw new IllegalArgumentException(staff.getFullName() + " is " + staff.getEmploymentStatus().toLowerCase().replace('_', ' ')
                    + ", so can't lead a class. Pick someone who is active or on leave.");
        }

        // Check if staff is already assigned to another class arm
        List<ClassArm> assignedClassArms = classArmRepository.findBySchoolIdAndLeadCaregiver(schoolId, staffId);

        // Filter out the class arm being updated (if any)
        List<ClassArm> otherAssignments = assignedClassArms.stream()
                .filter(ca -> excludeClassArmId == null || !ca.getId().equals(excludeClassArmId))
                .toList();

        if (!otherAssignments.isEmpty()) {
            ClassArm existingAssignment = otherAssignments.get(0);
            throw new IllegalArgumentException(
                    staff.getFullName() + " is already assigned as lead " +
                            (section == SchoolSection.EARLY_YEARS ? "caregiver" : "form teacher") +
                            " for '" + existingAssignment.getFullName() + "'. " +
                            "A teacher can only lead one class at a time.");
        }
    }

    private ClassArmResponse toClassArmResponse(ClassArm classArm) {
        ClassArmResponse.ClassArmResponseBuilder builder = ClassArmResponse.builder()
                .id(classArm.getId())
                .tenantId(classArm.getTenantId())
                .schoolId(classArm.getSchoolId())
                .schoolSection(classArm.getSchoolSection())
                .schoolSectionDisplay(classArm.getSchoolSection() != null ?
                        classArm.getSchoolSection().getDisplayName() : null)
                .className(classArm.getClassName())
                .classNameDisplay(classArm.getClassName() != null ?
                        classArm.getClassName().getDisplayName() : null)
                .armName(classArm.getArmName())
                .armNameDisplay(classArm.getArmName() != null ?
                        classArm.getArmName().getDisplayName() : null)
                .fullName(classArm.getFullName())
                .capacity(classArm.getCapacity())
                .currentEnrollment(classArm.getCurrentEnrollment())
                .availableCapacity(classArm.getAvailableCapacity())
                .isFull(classArm.isFull())
                .academicYearId(classArm.getAcademicYearId())
                .room(classArm.getRoom())
                .isActive(classArm.getIsActive())
                .createdAt(classArm.getCreatedAt())
                .updatedAt(classArm.getUpdatedAt())
                .deletedAt(classArm.getDeletedAt())
                .createdBy(classArm.getCreatedBy())
                .updatedBy(classArm.getUpdatedBy());

        // Add lead caregiver info if assigned
        if (classArm.getLeadCaregiverId() != null) {
            staffRepository.findByIdAndDeletedAtIsNull(classArm.getLeadCaregiverId())
                    .ifPresent(staff -> {
                        builder.leadCaregiverId(staff.getId());
                        builder.leadCaregiverName(staff.getFullName());
                        builder.leadCaregiverEmail(staff.getEmail());
                        builder.leadCaregiverSignedIn(staff.getAccountActivatedAt() != null);
                        builder.leadCaregiverOnLeave("ON_LEAVE".equalsIgnoreCase(staff.getEmploymentStatus()));
                    });
        }

        return builder.build();
    }
}
