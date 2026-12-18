package com.school.attendance.admission.service;

import com.school.attendance.admission.dto.AdmissionRequests;
import com.school.attendance.admission.entity.AdmissionIntake;
import com.school.attendance.admission.repository.AdmissionIntakeRepository;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.common.exception.ResourceNotFoundException;
import com.school.attendance.student.service.Actor;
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
    private final AdmissionAudit audit;

    @Transactional(readOnly = true)
    public List<AdmissionIntake> list(UUID schoolId) {
        return repository.findBySchoolIdOrderByOpensOnDesc(schoolId);
    }

    @Transactional(readOnly = true)
    public AdmissionIntake get(UUID id, UUID schoolId) {
        return repository.findByIdAndSchoolId(id, schoolId).orElseThrow(() -> new ResourceNotFoundException("Intake not found"));
    }

    public AdmissionIntake create(UUID tenantId, UUID schoolId, AdmissionRequests.SaveIntake r, Actor actor) {
        AdmissionIntake intake = AdmissionIntake.builder().tenantId(tenantId).schoolId(schoolId).build();
        apply(intake, r);
        AdmissionIntake saved = repository.save(intake);
        if (!saved.getSeats().isEmpty()) {
            audit.intake(tenantId, schoolId, saved.getId(), saved.getName(), "Admission seats set", seatText(saved), AdmissionAudit.By.of(actor));
        }
        return saved;
    }

    public AdmissionIntake update(UUID id, UUID schoolId, AdmissionRequests.SaveIntake r, Actor actor) {
        AdmissionIntake intake = get(id, schoolId);
        String before = seatText(intake);
        apply(intake, r);
        AdmissionIntake saved = repository.save(intake);
        String after = seatText(saved);
        if (!before.equals(after)) {
            audit.intake(saved.getTenantId(), schoolId, saved.getId(), saved.getName(), "Admission seats changed",
                    "Was: " + before + ". Now: " + after, AdmissionAudit.By.of(actor));
        }
        return saved;
    }

    private static String seatText(AdmissionIntake i) {
        String seats = i.getSeats() == null || i.getSeats().isEmpty() ? "no seat limits"
                : new java.util.TreeMap<>(i.getSeats()).entrySet().stream().map(e -> e.getKey() + " " + e.getValue()).collect(java.util.stream.Collectors.joining(", "));
        return seats + (i.isAutoOffer() ? "; freed seats offered automatically" : "");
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
        java.util.Map<String, Integer> seats = new java.util.HashMap<>();
        if (r.seats() != null) {
            r.seats().forEach((level, n) -> {
                if (n == null) return;
                String canonical = AdmissionLevels.canonical(null, level);
                SchoolSection section = AdmissionLevels.sectionOf(canonical);
                if (section == null || !intake.getSections().contains(section)) {
                    throw new BusinessException(canonical + " is not in a tier this intake accepts.");
                }
                seats.put(canonical, n);
            });
        }
        intake.setSeats(seats);
        intake.setAutoOffer(Boolean.TRUE.equals(r.autoOffer()));
    }
}
