package com.school.attendance.admission.service;

import com.school.attendance.admission.entity.AdmissionPipeline;
import com.school.attendance.admission.entity.PipelineStage;
import com.school.attendance.admission.repository.AdmissionPipelineRepository;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.common.exception.ResourceNotFoundException;
import com.school.attendance.student.service.Actor;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * The tenant's admission pipeline, shared by all its schools. Publishing adds a new
 * version; applications already under way keep following the version they started on.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class AdmissionPipelineService {

    private final AdmissionPipelineRepository repository;

    /** The latest published version, creating version 1 from the defaults the first time. */
    public AdmissionPipeline current(UUID tenantId) {
        return repository.findFirstByTenantIdOrderByVersionDesc(tenantId)
                .orElseGet(() -> repository.saveAndFlush(AdmissionPipeline.builder()
                        .tenantId(tenantId)
                        .version(1)
                        .stages(PipelineStage.defaults())
                        .note("Default admission pipeline")
                        .publishedAt(LocalDateTime.now())
                        .publishedByName(AdmissionJournal.SYSTEM)
                        .build()));
    }

    @Transactional(readOnly = true)
    public List<AdmissionPipeline> versions(UUID tenantId) {
        return repository.findByTenantIdOrderByVersionDesc(tenantId);
    }

    @Transactional(readOnly = true)
    public AdmissionPipeline byId(UUID id, UUID tenantId) {
        return repository.findByIdAndTenantId(id, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Admission pipeline version not found"));
    }

    public AdmissionPipeline publish(UUID tenantId, List<PipelineStage> stages, String note, Actor actor) {
        List<PipelineStage> clean = stages.stream()
                .map(s -> new PipelineStage(trim(s.id()), trim(s.name()), s.type(), s.active(), s.notifyGuardian(),
                        s.message() == null ? "" : s.message().trim()))
                .toList();
        if (clean.stream().anyMatch(s -> s.name() != null && s.name().length() > 80)) {
            throw new BusinessException("Stage names must be 80 characters or fewer.");
        }
        if (clean.stream().anyMatch(s -> s.message().length() > 1000)) {
            throw new BusinessException("Guardian messages must be 1000 characters or fewer.");
        }
        List<String> problems = PipelineRules.problems(clean);
        if (!problems.isEmpty()) throw new BusinessException(String.join(" ", problems));

        int version = current(tenantId).getVersion() + 1;
        return repository.save(AdmissionPipeline.builder()
                .tenantId(tenantId)
                .version(version)
                .stages(clean)
                .note(note == null || note.isBlank() ? null : note.trim())
                .publishedAt(LocalDateTime.now())
                .publishedBy(actor.userId())
                .publishedByName(actor.name())
                .build());
    }

    private static String trim(String s) {
        return s == null ? null : s.trim();
    }
}
