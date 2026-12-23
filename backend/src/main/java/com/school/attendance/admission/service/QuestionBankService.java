package com.school.attendance.admission.service;

import com.school.attendance.admission.dto.AdmissionRequests;
import com.school.attendance.admission.dto.AdmissionResponses;
import com.school.attendance.admission.entity.AdmissionQuestion;
import com.school.attendance.admission.entity.AdmissionQuestion.Status;
import com.school.attendance.admission.entity.AdmissionQuestion.Type;
import com.school.attendance.admission.repository.AdmissionQuestionRepository;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.common.exception.ResourceNotFoundException;
import com.school.attendance.school.repository.SchoolRepository;
import com.school.attendance.student.service.Actor;
import com.school.attendance.user.entity.SchoolSection;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/**
 * The tenant-shared entrance-test question bank.
 * <ul>
 *   <li>Tenant Admin: writes questions (live at once unless saved as draft), approves,
 *       returns or retires school submissions.</li>
 *   <li>School staff: see approved questions plus their own school's submissions, and
 *       submit new questions for approval. They can change a submission until it is approved.</li>
 * </ul>
 */
@Service
@RequiredArgsConstructor
@Transactional
public class QuestionBankService {

    public static final Set<String> SUBJECTS = Set.of("ENG", "MTH", "VR", "QR", "BSC", "GK", "RDY");

    private final AdmissionQuestionRepository repository;
    private final SchoolRepository schoolRepository;
    private final com.school.attendance.school.service.SchoolTiers schoolTiers;

    @Transactional(readOnly = true)
    public List<AdmissionQuestion> listForTenant(UUID tenantId) {
        return repository.findByTenantIdOrderByCreatedAtDesc(tenantId);
    }

    @Transactional(readOnly = true)
    public List<AdmissionQuestion> listForSchool(UUID tenantId, UUID schoolId) {
        // The bank is shared by the tenant; a school sees the questions for the tiers it offers
        List<com.school.attendance.user.entity.SchoolSection> offered = schoolTiers.offered(schoolId);
        return repository.findVisibleToSchool(tenantId, schoolId).stream().filter(q -> offered.contains(q.getSection())).toList();
    }

    /** {@code schoolId} null means the tenant is writing the question. */
    public AdmissionQuestion create(UUID tenantId, UUID schoolId, AdmissionRequests.SaveQuestion r, Actor actor) {
        AdmissionQuestion q = AdmissionQuestion.builder()
                .tenantId(tenantId)
                .authorId(actor.userId())
                .authorName(actor.name())
                .build();
        if (schoolId != null) {
            q.setAuthorSchoolId(schoolId);
            q.setAuthorSchoolName(schoolRepository.findById(schoolId).map(s -> s.getName()).orElse(null));
            schoolTiers.require(schoolId, r.section());
        }
        apply(q, r);
        q.setStatus(statusOnSave(schoolId, r.draft()));
        return repository.save(q);
    }

    public AdmissionQuestion update(UUID id, UUID tenantId, UUID schoolId, AdmissionRequests.SaveQuestion r) {
        AdmissionQuestion q = repository.findByIdAndTenantId(id, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Question not found"));
        if (q.getStatus() == Status.RETIRED) throw new BusinessException("Retired questions cannot be edited. Restore it first.");
        if (schoolId != null) {
            if (!schoolId.equals(q.getAuthorSchoolId())) throw new BusinessException("Only the tenant can edit questions your school did not write.");
            if (q.getStatus() == Status.APPROVED) throw new BusinessException("This question is approved. Ask the tenant to change it.");
            schoolTiers.require(schoolId, r.section());
        }
        apply(q, r);
        q.setStatus(statusOnSave(schoolId, r.draft()));
        q.setReviewNote(null);
        return repository.save(q);
    }

    /** Tenant only: approve, return (DRAFT with a note) or retire; RETIRED → APPROVED restores. */
    public AdmissionQuestion review(UUID id, UUID tenantId, AdmissionRequests.ReviewQuestion r) {
        AdmissionQuestion q = repository.findByIdAndTenantId(id, tenantId)
                .orElseThrow(() -> new ResourceNotFoundException("Question not found"));
        Status from = q.getStatus();
        Status to = r.status();
        boolean allowed = switch (to) {
            case APPROVED -> from == Status.PENDING || from == Status.DRAFT || from == Status.RETIRED;
            case DRAFT -> from == Status.PENDING;
            case RETIRED -> from == Status.APPROVED;
            case PENDING -> false;
        };
        if (!allowed) throw new BusinessException("A " + from.name().toLowerCase() + " question cannot be set to " + to.name().toLowerCase() + ".");
        if (to == Status.DRAFT && (r.note() == null || r.note().isBlank())) {
            throw new BusinessException("Say what the author should change.");
        }
        q.setStatus(to);
        q.setReviewNote(r.note() == null || r.note().isBlank() ? null : r.note().trim());
        return repository.save(q);
    }

    /**
     * Tenant only: approves every PENDING question, in one tier or (section null) all.
     * Questions with no class are left pending: no paper could use them, and the
     * author has to pick a class first.
     */
    public AdmissionResponses.ApproveAllResult approveAll(UUID tenantId, SchoolSection section) {
        int approved = 0, noClass = 0;
        for (AdmissionQuestion q : repository.findByTenantIdOrderByCreatedAtDesc(tenantId)) {
            if (q.getStatus() != Status.PENDING || (section != null && q.getSection() != section)) continue;
            if (q.getLevel() == null || q.getLevel().isBlank()) {
                noClass++;
                continue;
            }
            q.setStatus(Status.APPROVED);
            q.setReviewNote(null);
            approved++;
        }
        return new AdmissionResponses.ApproveAllResult(approved, noClass);
    }

    static Status statusOnSave(UUID schoolId, boolean draft) {
        if (draft) return Status.DRAFT;
        return schoolId == null ? Status.APPROVED : Status.PENDING;
    }

    /** Validates and copies a question; shared by the editor and the Excel import. */
    static void apply(AdmissionQuestion q, AdmissionRequests.SaveQuestion r) {
        if (!SUBJECTS.contains(r.subject())) throw new BusinessException("Unknown subject " + r.subject() + ".");
        List<AdmissionQuestion.Option> options = r.options().stream()
                .map(o -> new AdmissionQuestion.Option(o.id().trim(), o.text().trim())).toList();
        Set<String> ids = new HashSet<>();
        for (AdmissionQuestion.Option o : options) {
            if (!ids.add(o.id())) throw new BusinessException("Two options have the same id.");
        }
        if (options.size() < 2) throw new BusinessException("Add at least two options.");
        if (options.size() > 6) throw new BusinessException("A question can have at most six options.");
        if (r.type() == Type.TRUE_FALSE && options.size() != 2) throw new BusinessException("A true/false question has exactly two options.");
        List<String> correct = r.correct().stream().distinct().toList();
        if (!ids.containsAll(correct)) throw new BusinessException("The correct answer must be one of the options.");
        if (r.type() != Type.MULTIPLE && correct.size() != 1) throw new BusinessException("Pick exactly one correct option.");
        if (r.type() == Type.MULTIPLE && correct.size() == options.size()) {
            throw new BusinessException("At least one option must be wrong.");
        }
        q.setSubject(r.subject());
        q.setSection(r.section());
        q.setLevel(AdmissionLevels.canonical(r.section(), r.level()));
        q.setType(r.type());
        q.setText(r.text().trim());
        q.setOptions(options);
        q.setCorrect(correct);
        q.setMarks(r.marks());
        q.setDifficulty(r.difficulty());
    }
}
