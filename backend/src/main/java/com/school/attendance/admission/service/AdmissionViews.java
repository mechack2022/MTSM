package com.school.attendance.admission.service;

import com.school.attendance.admission.dto.AdmissionResponses;
import com.school.attendance.admission.entity.*;
import com.school.attendance.admission.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Builds API responses. Access codes appear only when {@code showCodes} is set (admissions managers). */
@Component
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AdmissionViews {

    private final AdmissionPipelineRepository pipelineRepository;
    private final CandidateSittingRepository sittingRepository;
    private final EntranceTestPaperRepository paperRepository;
    private final AdmissionEventRepository eventRepository;
    private final AdmissionMessageRepository messageRepository;
    private final AdmissionApplicationRepository applicationRepository;
    private final EntranceTestService tests;
    private final AdmissionSeats seats;
    private final AdmissionIntakeRepository intakeRepository;
    private final com.school.attendance.user.service.UserContactRules contactRules;

    public List<AdmissionResponses.Application> applications(List<AdmissionApplication> apps, boolean showCodes) {
        if (apps.isEmpty()) return List.of();
        Map<UUID, AdmissionPipeline> pipelines = pipelineRepository.findAllById(
                apps.stream().map(AdmissionApplication::getPipelineId).collect(Collectors.toSet())).stream()
                .collect(Collectors.toMap(AdmissionPipeline::getId, Function.identity()));
        Map<UUID, CandidateSitting> sittings = sittingRepository.findByApplicationIdIn(apps.stream().map(AdmissionApplication::getId).toList())
                .stream().collect(Collectors.toMap(CandidateSitting::getApplicationId, Function.identity()));
        Map<UUID, Integer> positions = seats.positions(apps);
        return apps.stream().map(a -> application(a, pipelines.get(a.getPipelineId()), sittings.get(a.getId()), null, showCodes, positions.get(a.getId()))).toList();
    }

    public AdmissionResponses.ApplicationDetail detail(AdmissionApplication a, boolean showCodes) {
        AdmissionPipeline pipeline = pipelineRepository.findById(a.getPipelineId()).orElse(null);
        CandidateSitting sitting = sittingRepository.findByApplicationId(a.getId()).orElse(null);
        AdmissionResponses.Score score = null;
        if (sitting != null && a.getResult() == null) {
            EntranceTestPaper paper = paperRepository.findById(sitting.getPaperId()).orElse(null);
            if (paper != null) score = AdmissionResponses.Score.of(tests.score(paper, sitting));
        }
        List<PipelineStage> stages = pipeline == null ? List.of() : pipeline.getStages();
        PipelineStage stage = PipelineRules.stage(stages, a.getStageId()).orElse(null);
        AdmissionIntake intake = intakeRepository.findById(a.getIntakeId()).orElse(null);
        AdmissionSeats.ClassSeats classSeats = intake == null ? null
                : seats.summary(intake).stream().filter(c -> c.level().equalsIgnoreCase(a.getLevel())).findFirst().orElse(null);
        Integer position = seats.positions(intakeApplications(a)).get(a.getId());
        return new AdmissionResponses.ApplicationDetail(
                application(a, pipeline, sitting, score, showCodes, position),
                stages,
                PipelineRules.advanceBlocker(a, stage),
                eventRepository.findByApplicationIdOrderByCreatedAtAsc(a.getId()).stream()
                        .map(e -> new AdmissionResponses.Event(e.getCreatedAt(), e.getActorName(), e.getIcon(), e.getText())).toList(),
                messageRepository.findByApplicationIdOrderByCreatedAtAsc(a.getId()).stream().map(AdmissionViews::message).toList(),
                classSeats,
                a.isClosed() ? null : contactRules.guardianProblem(a.getTenantId(), a.getGuardianEmail(), a.getGuardianPhone()).orElse(null));
    }

    /** Every application of the same intake, for the waiting-list position. */
    private List<AdmissionApplication> intakeApplications(AdmissionApplication a) {
        return applicationRepository.findByIntakeId(a.getIntakeId());
    }

    public List<AdmissionResponses.IntakeSeats> seats(List<AdmissionIntake> intakes) {
        return intakes.stream().map(i -> new AdmissionResponses.IntakeSeats(i.getId(), seats.summary(i))).toList();
    }

    public static AdmissionResponses.Message message(AdmissionMessage m) {
        return new AdmissionResponses.Message(m.getId(), m.getCreatedAt(), m.getSentByName(), m.getChannel(), m.getToAddress(),
                m.getSubject(), m.getBody(), m.getStatus());
    }

    /** {@code showPin}: the centre PIN is for admissions managers (invigilators), not markers. */
    public AdmissionResponses.Paper paper(EntranceTestPaper p, boolean showPin) {
        long candidates = sittingRepository.findByPaperId(p.getId()).size();
        List<String> problems = p.getStatus() == EntranceTestPaper.Status.DRAFT ? tests.problems(p) : List.of();
        return new AdmissionResponses.Paper(p.getId(), p.getIntakeId(), p.getName(), p.getLabel(), p.getSection(), p.getLevel(), p.getMode(), p.getVenue(),
                p.getTestDate(), p.getStartTime(), p.getDurationMinutes(), p.getInstructions(), p.getPassMark(), p.isShuffle(),
                p.getStatus(), showPin ? p.getInvigilatorPin() : null, p.getSections(), tests.maxMarks(p), candidates, problems,
                p.getResultsPublishedAt(), p.getResultsPublishedBy());
    }

    /** A paper's candidates with their provisional (or published) scores. */
    public List<AdmissionResponses.Candidate> candidates(EntranceTestPaper p, List<AdmissionApplication> apps, boolean showCodes) {
        Map<UUID, AdmissionApplication> byId = apps.stream().collect(Collectors.toMap(AdmissionApplication::getId, Function.identity()));
        List<CandidateSitting> sittings = tests.sittings(p.getId());
        Map<UUID, AdmissionQuestion> bank = tests.questionsOf(p, sittings);
        return sittings.stream()
                .filter(s -> byId.containsKey(s.getApplicationId()))
                .sorted(Comparator.comparing(CandidateSitting::getCandidateNo))
                .map(s -> {
                    AdmissionApplication a = byId.get(s.getApplicationId());
                    AdmissionResponses.Score score = AdmissionResponses.Score.of(TestScoring.score(p, s, bank));
                    return new AdmissionResponses.Candidate(a.getId(), a.getRef(), a.getFirstName(), a.getLastName(), a.getStatus(),
                            sitting(s, score, showCodes), a.getResult());
                }).toList();
    }

    private AdmissionResponses.Application application(AdmissionApplication a, AdmissionPipeline pipeline, CandidateSitting s,
                                                       AdmissionResponses.Score score, boolean showCodes, Integer waitlistPosition) {
        PipelineStage stage = pipeline == null ? null : PipelineRules.stage(pipeline.getStages(), a.getStageId()).orElse(null);
        return new AdmissionResponses.Application(a.getId(), a.getRef(), a.getIntakeId(), a.getSection(), a.getLevel(),
                a.getFirstName(), a.getLastName(), a.getDateOfBirth(), a.getGender(), a.getPriorSchool(), a.getAdmissionType(),
                new AdmissionResponses.Guardian(a.getGuardianFirstName(), a.getGuardianLastName(), a.getGuardianRelationship(),
                        a.getGuardianPhone(), a.getGuardianEmail()),
                a.getPipelineId(), a.getStageId(), stage == null ? null : stage.name(), stage == null ? null : stage.type(), a.getStatus(),
                new AdmissionResponses.Documents(a.isDocBirthCertificate(), a.isDocReportCard(), a.isDocPassportPhoto()),
                new AdmissionResponses.Payment(a.getPaymentStatus(), a.getPaymentBy(), a.getPaymentAt(), a.getPaymentNote()),
                a.getResult(), s == null ? null : sitting(s, score, showCodes), a.getStudentId(), a.getClosedReason(), a.getCreatedAt(),
                a.getOfferIssuedAt() == null && a.getOfferAnsweredAt() == null ? null
                        : new AdmissionResponses.Offer(a.getOfferIssuedAt(), a.getOfferRespondBy(), OfferPortalService.state(a).name(),
                        a.failedOfferChecks(), a.getOfferAnsweredAt(), a.getOfferAnsweredVia(), a.getOfferAnsweredBy(), a.getOfferAnswerNote(),
                        a.getOfferReminderSentAt(), a.getOfferLapsedAt()),
                a.isTestExempt() ? new AdmissionResponses.Exemption(a.getTestExemptKind(), TestExemption.of(a.getTestExemptKind()).label(),
                        a.getTestExemptReason(), a.getTestExemptBy(), a.getTestExemptAt()) : null,
                waitlistPosition);
    }

    private static AdmissionResponses.Sitting sitting(CandidateSitting s, AdmissionResponses.Score score, boolean showCodes) {
        return new AdmissionResponses.Sitting(s.getId(), s.getPaperId(), s.getCandidateNo(), showCodes ? s.getAccessCode() : null,
                s.getStatus(), s.getStartedAt(), s.getSubmittedAt(), s.isAutoSubmitted(), s.getTabSwitches(),
                Map.copyOf(s.getPaperScores()), score,
                s.attempts().stream().map(p -> new AdmissionResponses.Attempt(p.kind(), p.paperId(), p.paperName(), p.candidateNo(), p.status(),
                        p.submittedAt(), p.reason(), p.by(), p.at())).toList());
    }
}
