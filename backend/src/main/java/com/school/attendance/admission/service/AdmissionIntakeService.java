package com.school.attendance.admission.service;

import com.school.attendance.admission.dto.AdmissionRequests;
import com.school.attendance.admission.entity.AdmissionIntake;
import com.school.attendance.admission.repository.AdmissionIntakeRepository;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.common.exception.ResourceNotFoundException;
import com.school.attendance.school.entity.School;
import com.school.attendance.school.enums.EducationalTier;
import com.school.attendance.school.repository.SchoolRepository;
import com.school.attendance.user.entity.SchoolSection;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Transactional
public class AdmissionIntakeService {

    private final AdmissionIntakeRepository repository;
    private final SchoolRepository schoolRepository;

    @Transactional(readOnly = true)
    public List<AdmissionIntake> list(UUID schoolId) {
        return repository.findBySchoolIdOrderByOpensOnDesc(schoolId);
    }

    @Transactional(readOnly = true)
    public AdmissionIntake get(UUID id, UUID schoolId) {
        return repository.findByIdAndSchoolId(id, schoolId).orElseThrow(() -> new ResourceNotFoundException("Intake not found"));
    }

    public AdmissionIntake create(UUID tenantId, UUID schoolId, AdmissionRequests.SaveIntake r) {
        AdmissionIntake intake = AdmissionIntake.builder().tenantId(tenantId).schoolId(schoolId).build();
        apply(intake, r);
        return repository.save(intake);
    }

    public AdmissionIntake update(UUID id, UUID schoolId, AdmissionRequests.SaveIntake r) {
        AdmissionIntake intake = get(id, schoolId);
        apply(intake, r);
        return repository.save(intake);
    }

    private void apply(AdmissionIntake intake, AdmissionRequests.SaveIntake r) {
        if (r.closesOn().isBefore(r.opensOn())) throw new BusinessException("The closing date must be on or after the opening date.");
        String[] years = r.session().split("/");
        if (Integer.parseInt(years[1]) != Integer.parseInt(years[0]) + 1) {
            throw new BusinessException("Session must be two consecutive years, e.g. 2027/2028.");
        }
        School school = schoolRepository.findById(intake.getSchoolId()).orElseThrow(() -> new ResourceNotFoundException("School not found"));
        for (SchoolSection s : r.sections()) {
            if (!school.getEducationalTiers().contains(EducationalTier.valueOf(s.name()))) {
                throw new BusinessException(school.getName() + " does not offer the " + s.getDisplayName() + " tier.");
            }
        }
        intake.setName(r.name().trim());
        intake.setSession(r.session());
        intake.setSections(r.sections().stream().distinct().toList());
        intake.setOpensOn(r.opensOn());
        intake.setClosesOn(r.closesOn());
        intake.setStatus(r.status());
    }
}
