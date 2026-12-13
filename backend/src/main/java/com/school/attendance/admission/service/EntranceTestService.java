package com.school.attendance.admission.service;

import com.school.attendance.admission.dto.AdmissionRequests;
import com.school.attendance.admission.entity.*;
import com.school.attendance.admission.entity.AdmissionApplication.Status;
import com.school.attendance.admission.entity.EntranceTestPaper.Mode;
import com.school.attendance.admission.entity.EntranceTestPaper.Venue;
import com.school.attendance.admission.entity.PipelineStage.Type;
import com.school.attendance.admission.repository.AdmissionApplicationRepository;
import com.school.attendance.admission.repository.AdmissionQuestionRepository;
import com.school.attendance.admission.repository.CandidateSittingRepository;
import com.school.attendance.admission.repository.EntranceTestPaperRepository;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.common.exception.ResourceNotFoundException;
import com.school.attendance.student.service.Actor;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Entrance test papers: building, scheduling candidates, the sitting window, marking
 * of paper tests, and publishing results. Published results are final.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class EntranceTestService {

    private static final String CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final SecureRandom RANDOM = new SecureRandom();

    private final EntranceTestPaperRepository paperRepository;
    private final CandidateSittingRepository sittingRepository;
    private final AdmissionQuestionRepository questionRepository;
    private final AdmissionApplicationRepository applicationRepository;
    private final AdmissionApplicationService applications;
    private final AdmissionIntakeService intakeService;
    private final AdmissionJournal journal;

    // ---- Papers --------------------------------------------------------------------

    @Transactional(readOnly = true)
    public List<EntranceTestPaper> list(UUID schoolId) {
        return paperRepository.findBySchoolIdOrderByTestDateDesc(schoolId);
    }

    @Transactional(readOnly = true)
    public EntranceTestPaper get(UUID id, UUID schoolId) {
        return paperRepository.findByIdAndSchoolId(id, schoolId).orElseThrow(() -> new ResourceNotFoundException("Test paper not found"));
    }

    public EntranceTestPaper create(UUID tenantId, UUID schoolId, AdmissionRequests.SavePaper r) {
        EntranceTestPaper p = EntranceTestPaper.builder()
                .tenantId(tenantId)
                .schoolId(schoolId)
                .status(EntranceTestPaper.Status.DRAFT)
                .invigilatorPin(String.valueOf(1000 + RANDOM.nextInt(9000)))
                .build();
        apply(p, r);
        return paperRepository.save(p);
    }

    public EntranceTestPaper update(UUID id, UUID schoolId, AdmissionRequests.SavePaper r) {
        EntranceTestPaper p = get(id, schoolId);
        if (p.getStatus() != EntranceTestPaper.Status.DRAFT) {
            throw new BusinessException("Only a draft paper can be changed. Move it back to draft first (possible until candidates are added).");
        }
        apply(p, r);
        return paperRepository.save(p);
    }

    private void apply(EntranceTestPaper p, AdmissionRequests.SavePaper r) {
        AdmissionIntake intake = intakeService.get(r.intakeId(), p.getSchoolId());
        if (!intake.getSections().contains(r.section())) {
            throw new BusinessException(intake.getName() + " does not admit into " + r.section().getDisplayName() + ".");
        }
        Set<String> ids = new HashSet<>();
        Set<String> subjects = new HashSet<>();
        for (TestSection s : r.sections()) {
            if (s.id() == null || s.id().isBlank() || !ids.add(s.id())) throw new BusinessException("Every subject needs its own id.");
            if (!QuestionBankService.SUBJECTS.contains(s.subject())) throw new BusinessException("Unknown subject " + s.subject() + ".");
            if (!subjects.add(s.subject())) throw new BusinessException("Each subject can appear only once on a paper.");
            if (s.selection() == null) throw new BusinessException("Pick fixed or random questions for every subject.");
            if (s.randomCount() < 0 || s.marksEach() < 0 || s.paperMaxMarks() < 0) throw new BusinessException("Counts and marks cannot be negative.");
        }
        p.setIntakeId(intake.getId());
        p.setName(r.name().trim());
        p.setSection(r.section());
        p.setLevel(AdmissionLevels.canonical(r.section(), r.level()));
        p.setMode(r.mode());
        p.setVenue(r.mode() == Mode.PAPER ? Venue.SCHOOL : r.venue());
        p.setTestDate(r.testDate());
        p.setStartTime(r.startTime());
        p.setDurationMinutes(r.durationMinutes());
        p.setInstructions(r.instructions() == null ? null : r.instructions().trim());
        p.setPassMark(r.passMark());
        p.setShuffle(r.shuffle());
        p.setSections(new ArrayList<>(r.sections().stream()
                .map(s -> new TestSection(s.id(), s.subject(), s.selection(), List.copyOf(s.questionIds()),
                        s.randomCount(), s.marksEach(), s.paperMaxMarks()))
                .toList()));
    }

    /** What still stops a draft paper from being scheduled; empty when it is ready. */
    @Transactional(readOnly = true)
    public List<String> problems(EntranceTestPaper p) {
        List<String> out = new ArrayList<>();
        if (p.getSections().isEmpty()) out.add("Add at least one subject.");
        Map<UUID, AdmissionQuestion> bank = questionsOf(p);
        for (TestSection s : p.getSections()) {
            String subject = s.subject();
            if (p.getMode() == Mode.PAPER) {
                if (s.paperMaxMarks() < 1) out.add(subject + ": enter the maximum marks.");
                continue;
            }
            if (s.selection() == TestSection.Selection.FIXED) {
                if (s.questionIds().isEmpty()) out.add(subject + ": pick at least one question.");
                for (UUID id : s.questionIds()) {
                    AdmissionQuestion q = bank.get(id);
                    if (q == null || q.getStatus() != AdmissionQuestion.Status.APPROVED) {
                        out.add(subject + ": a picked question is no longer approved in the bank.");
                        break;
                    }
                    if (!q.getSubject().equals(subject) || q.getSection() != p.getSection()) {
                        out.add(subject + ": a picked question belongs to another subject or tier.");
                        break;
                    }
                    if (!p.getLevel().equals(q.getLevel())) {
                        out.add(subject + ": a picked question is not set for " + p.getLevel() + ". Pick " + p.getLevel() + " questions only.");
                        break;
                    }
                }
            } else {
                if (s.randomCount() < 1) out.add(subject + ": say how many questions to draw.");
                if (s.marksEach() < 1) out.add(subject + ": set the marks for each question.");
                int available = questionRepository.findByTenantIdAndSectionAndLevelAndSubjectAndStatus(
                        p.getTenantId(), p.getSection(), p.getLevel(), subject, AdmissionQuestion.Status.APPROVED).size();
                if (available < s.randomCount()) {
                    out.add(subject + ": the bank has " + available + " approved " + p.getLevel() + " questions, fewer than the "
                            + s.randomCount() + " to draw.");
                }
            }
        }
        return out;
    }

    public EntranceTestPaper setStatus(UUID id, UUID schoolId, EntranceTestPaper.Status to, Actor actor) {
        EntranceTestPaper p = get(id, schoolId);
        EntranceTestPaper.Status from = p.getStatus();
        List<CandidateSitting> sittings = sittingRepository.findByPaperId(p.getId());
        switch (to) {
            case PUBLISHED -> {
                if (from != EntranceTestPaper.Status.DRAFT) throw illegal(from, to);
                List<String> problems = problems(p);
                if (!problems.isEmpty()) throw new BusinessException(String.join(" ", problems));
            }
            case DRAFT -> {
                if (from != EntranceTestPaper.Status.PUBLISHED) throw illegal(from, to);
                if (!sittings.isEmpty()) throw new BusinessException("Candidates are already scheduled for this paper, so it cannot go back to draft.");
            }
            case IN_PROGRESS -> {
                if (from != EntranceTestPaper.Status.PUBLISHED) throw illegal(from, to);
                if (p.getMode() != Mode.CBT) throw new BusinessException("Only computer-based tests are opened online. Close a paper test after it is written.");
                if (sittings.isEmpty()) throw new BusinessException("Add candidates before opening the sitting.");
            }
            case CLOSED -> {
                boolean ok = (p.getMode() == Mode.CBT && from == EntranceTestPaper.Status.IN_PROGRESS)
                        || (p.getMode() == Mode.PAPER && from == EntranceTestPaper.Status.PUBLISHED);
                if (!ok) throw illegal(from, to);
                if (p.getMode() == Mode.CBT) closeCbtSittings(p, sittings, actor);
            }
            case RESULTS_PUBLISHED -> throw new BusinessException("Use Publish results.");
        }
        p.setStatus(to);
        return paperRepository.save(p);
    }

    /** Time is up: tests still open are submitted as they stand; anyone who never started is absent. */
    private void closeCbtSittings(EntranceTestPaper p, List<CandidateSitting> sittings, Actor actor) {
        Map<UUID, AdmissionApplication> apps = appsOf(p.getSchoolId(), sittings);
        LocalDateTime now = LocalDateTime.now();
        for (CandidateSitting s : sittings) {
            AdmissionApplication a = apps.get(s.getApplicationId());
            if (s.getStatus() == CandidateSitting.Status.IN_PROGRESS) {
                s.setStatus(CandidateSitting.Status.SUBMITTED);
                s.setSubmittedAt(now);
                s.setAutoSubmitted(true);
                s.setSessionTokenHash(null);
                if (a != null) journal.event(a, "task_alt", "Test submitted automatically when the sitting closed", actor);
            } else if (s.getStatus() == CandidateSitting.Status.SCHEDULED) {
                s.setStatus(CandidateSitting.Status.ABSENT);
                if (a != null) journal.event(a, "person_off", "Did not start the entrance test. Marked absent.", actor);
            }
        }
        sittingRepository.saveAll(sittings);
    }

    // ---- Candidates ------------------------------------------------------------------

    @Transactional(readOnly = true)
    public List<CandidateSitting> sittings(UUID paperId) {
        return sittingRepository.findByPaperId(paperId);
    }

    /** Applicants who can be added to this paper. */
    @Transactional(readOnly = true)
    public List<AdmissionApplication> eligible(UUID paperId, UUID schoolId) {
        EntranceTestPaper p = get(paperId, schoolId);
        List<AdmissionApplication> candidates = applicationRepository.findBySchoolIdOrderByCreatedAtDesc(schoolId).stream()
                .filter(a -> a.getIntakeId().equals(p.getIntakeId()) && a.getSection() == p.getSection()
                        && a.getLevel().equalsIgnoreCase(p.getLevel()) && a.getStatus() == Status.IN_PROGRESS)
                .toList();
        Set<UUID> seated = sittingRepository.findByApplicationIdIn(candidates.stream().map(AdmissionApplication::getId).toList())
                .stream().map(CandidateSitting::getApplicationId).collect(Collectors.toSet());
        return candidates.stream()
                .filter(a -> !seated.contains(a.getId()))
                .filter(a -> {
                    PipelineStage st = applications.stageOf(a);
                    return st != null && st.type() == Type.ENTRANCE_TEST;
                })
                .toList();
    }

    /** Seats applicants, draws their questions and emails each guardian an exam slip. */
    public List<CandidateSitting> schedule(UUID paperId, UUID schoolId, List<UUID> applicationIds, Actor actor) {
        EntranceTestPaper p = get(paperId, schoolId);
        if (p.getStatus() != EntranceTestPaper.Status.PUBLISHED) {
            throw new BusinessException(p.getStatus() == EntranceTestPaper.Status.DRAFT
                    ? "Schedule the paper first, then add candidates." : "Candidates can only be added before the test starts.");
        }
        Set<UUID> allowed = eligible(paperId, schoolId).stream().map(AdmissionApplication::getId).collect(Collectors.toSet());
        List<AdmissionApplication> apps = applicationRepository.findBySchoolIdAndIdIn(schoolId, new LinkedHashSet<>(applicationIds));
        if (apps.size() != new HashSet<>(applicationIds).size()) throw new ResourceNotFoundException("Some applications were not found");
        for (AdmissionApplication a : apps) {
            if (!allowed.contains(a.getId())) {
                throw new BusinessException(a.getFirstName() + " " + a.getLastName() + " (" + a.getRef()
                        + ") cannot sit this paper: check the class, intake and stage, or whether they are already scheduled.");
            }
        }
        Map<String, List<UUID>> pools = randomPools(p);
        String school = applications.schoolName(schoolId);
        List<CandidateSitting> created = new ArrayList<>();
        for (AdmissionApplication a : apps) {
            CandidateSitting s = sittingRepository.save(CandidateSitting.builder()
                    .tenantId(p.getTenantId())
                    .schoolId(schoolId)
                    .paperId(p.getId())
                    .applicationId(a.getId())
                    .candidateNo(candidateNo(p, a))
                    .accessCode(newAccessCode())
                    .status(CandidateSitting.Status.SCHEDULED)
                    .questions(drawQuestions(p, pools))
                    .build());
            created.add(s);
            journal.event(a, "quiz", "Scheduled for " + p.getName() + " as candidate " + s.getCandidateNo(), actor);
            journal.message(a, "Entrance test exam slip", slip(p, a, s), school, null);
        }
        return created;
    }

    /** Emails the exam slip again with a new access code (the old one stops working). */
    public CandidateSitting resendSlip(UUID paperId, UUID schoolId, UUID applicationId, Actor actor) {
        EntranceTestPaper p = get(paperId, schoolId);
        CandidateSitting s = sittingOf(p, applicationId);
        if (s.getStatus() != CandidateSitting.Status.SCHEDULED && s.getStatus() != CandidateSitting.Status.IN_PROGRESS) {
            throw new BusinessException("This candidate has finished the test.");
        }
        AdmissionApplication a = applications.get(applicationId, schoolId);
        s.setAccessCode(newAccessCode());
        s.setFailedLogins(0);
        s.setSessionTokenHash(null);
        sittingRepository.save(s);
        journal.event(a, "mail", "Exam slip re-sent with a new access code", actor);
        journal.message(a, "Entrance test exam slip (new code)", slip(p, a, s), applications.schoolName(schoolId), actor);
        return s;
    }

    public CandidateSitting markAbsent(UUID paperId, UUID schoolId, UUID applicationId, Actor actor) {
        EntranceTestPaper p = get(paperId, schoolId);
        if (p.getStatus() == EntranceTestPaper.Status.RESULTS_PUBLISHED) throw new BusinessException("Results are published and final.");
        CandidateSitting s = sittingOf(p, applicationId);
        if (s.getStatus() != CandidateSitting.Status.SCHEDULED) throw new BusinessException("Only a candidate who has not started can be marked absent.");
        s.setStatus(CandidateSitting.Status.ABSENT);
        s.getPaperScores().clear();
        journal.event(applications.get(applicationId, schoolId), "person_off", "Marked absent from the entrance test", actor);
        return sittingRepository.save(s);
    }

    /** Paper tests: a teacher enters one subject's score once the paper is closed. */
    public CandidateSitting setPaperScore(UUID paperId, UUID schoolId, UUID applicationId, AdmissionRequests.PaperScore r) {
        EntranceTestPaper p = get(paperId, schoolId);
        if (p.getMode() != Mode.PAPER) throw new BusinessException("Computer-based tests are marked automatically.");
        if (p.getStatus() != EntranceTestPaper.Status.CLOSED) {
            throw new BusinessException(p.getStatus() == EntranceTestPaper.Status.RESULTS_PUBLISHED
                    ? "Results are published and final." : "Close the paper after it is written, then enter scores.");
        }
        CandidateSitting s = sittingOf(p, applicationId);
        if (s.getStatus() == CandidateSitting.Status.ABSENT) throw new BusinessException("This candidate was absent.");
        TestSection section = p.getSections().stream().filter(x -> x.id().equals(r.sectionId())).findFirst()
                .orElseThrow(() -> new BusinessException("Unknown subject on this paper."));
        if (r.score() == null) s.getPaperScores().remove(section.id());
        else {
            if (r.score() > section.paperMaxMarks()) throw new BusinessException("The score cannot be more than " + section.paperMaxMarks() + ".");
            s.getPaperScores().put(section.id(), r.score());
        }
        boolean complete = p.getSections().stream().allMatch(x -> s.getPaperScores().containsKey(x.id()));
        s.setStatus(complete ? CandidateSitting.Status.SUBMITTED : CandidateSitting.Status.SCHEDULED);
        return sittingRepository.save(s);
    }

    @Transactional(readOnly = true)
    public TestScoring.Score score(EntranceTestPaper p, CandidateSitting s) {
        return TestScoring.score(p, s, questionsOf(p, List.of(s)));
    }

    @Transactional(readOnly = true)
    public int maxMarks(EntranceTestPaper p) {
        return TestScoring.paperMax(p, questionsOf(p));
    }

    // ---- Results ---------------------------------------------------------------------

    /**
     * Final. Decides pass or fail on the total, stores each result, moves passed
     * applicants to the next stage and emails every guardian.
     */
    public EntranceTestPaper publishResults(UUID paperId, UUID schoolId, String confirm, Actor actor) {
        if (!actor.schoolAdmin()) throw new BusinessException("Only the School Admin can publish results.");
        if (!"PUBLISH".equals(confirm)) throw new BusinessException("Type PUBLISH to confirm. Published results cannot be changed.");
        EntranceTestPaper p = get(paperId, schoolId);
        if (p.getStatus() != EntranceTestPaper.Status.CLOSED) {
            throw new BusinessException(p.getStatus() == EntranceTestPaper.Status.RESULTS_PUBLISHED
                    ? "Results are already published." : "Close the sitting before publishing results.");
        }
        List<CandidateSitting> sittings = sittingRepository.findByPaperId(p.getId());
        long unmarked = sittings.stream().filter(s -> s.getStatus() != CandidateSitting.Status.SUBMITTED
                && s.getStatus() != CandidateSitting.Status.ABSENT).count();
        if (unmarked > 0) {
            throw new BusinessException(unmarked + " candidate(s) have no complete score yet. Enter every subject score or mark them absent.");
        }
        Map<UUID, AdmissionQuestion> bank = questionsOf(p, sittings);
        Map<UUID, AdmissionApplication> apps = appsOf(schoolId, sittings);
        String school = applications.schoolName(schoolId);
        LocalDateTime at = LocalDateTime.now();

        for (CandidateSitting s : sittings) {
            AdmissionApplication a = apps.get(s.getApplicationId());
            if (a == null || a.getResult() != null) continue;
            if (s.getStatus() == CandidateSitting.Status.ABSENT) {
                if (!a.isClosed()) {
                    a.setStatus(Status.NOT_ADMITTED);
                    a.setClosedReason("Absent from the entrance test");
                    journal.event(a, "person_off", "Absent from the entrance test. Not admitted.", actor);
                    journal.message(a, "Entrance test result", a.getFirstName()
                            + " did not sit the entrance test, so we are unable to offer admission this time.", school, null);
                }
                continue;
            }
            TestScoring.Score sc = TestScoring.score(p, s, bank);
            boolean passed = sc.pct() >= p.getPassMark();
            a.setResult(new TestResult(p.getId(), sc.total(), sc.max(), sc.pct(), p.getPassMark(), passed,
                    sc.bySection().stream().map(b -> new TestResult.SubjectScore(b.subject(), b.score(), b.max())).toList(),
                    at, actor.name()));
            if (a.isClosed()) continue; // e.g. withdrawn after sitting: keep the result, change nothing else
            journal.event(a, passed ? "verified" : "gpp_bad", "Result published: " + sc.total() + " / " + sc.max() + " (" + sc.pct() + "%). "
                    + (passed ? "Passed (pass mark " + p.getPassMark() + "%)." : "Below the pass mark of " + p.getPassMark() + "%. Not admitted."), actor);
            journal.message(a, "Entrance test result", passed
                    ? "Congratulations! " + a.getFirstName() + " passed the entrance test with " + sc.pct() + "%. We will contact you about the next step."
                    : "Thank you for applying. " + a.getFirstName() + " scored " + sc.pct() + "% in the entrance test, below the pass mark of "
                    + p.getPassMark() + "%, so we are unable to offer admission this time.", school, null);
            if (!passed) {
                a.setStatus(Status.NOT_ADMITTED);
                a.setClosedReason("Below the entrance test pass mark");
                continue;
            }
            AdmissionPipeline pipeline = applications.pipelineOf(a);
            PipelineStage current = PipelineRules.stage(pipeline.getStages(), a.getStageId()).orElse(null);
            if (current != null && current.type() == Type.ENTRANCE_TEST) {
                PipelineRules.next(pipeline.getStages(), a.getStageId()).ifPresent(next -> {
                    a.setStageId(next.id());
                    journal.systemEvent(a, AdmissionApplicationService.icon(next.type()), "Moved to " + next.name());
                    applications.enterStage(a, next);
                });
            }
        }
        applicationRepository.saveAll(apps.values());
        p.setStatus(EntranceTestPaper.Status.RESULTS_PUBLISHED);
        p.setResultsPublishedAt(at);
        p.setResultsPublishedBy(actor.name());
        return paperRepository.save(p);
    }

    // ---- Helpers ---------------------------------------------------------------------

    private CandidateSitting sittingOf(EntranceTestPaper p, UUID applicationId) {
        return sittingRepository.findByApplicationId(applicationId)
                .filter(s -> s.getPaperId().equals(p.getId()))
                .orElseThrow(() -> new ResourceNotFoundException("This applicant is not a candidate for " + p.getName()));
    }

    private Map<UUID, AdmissionApplication> appsOf(UUID schoolId, List<CandidateSitting> sittings) {
        return applicationRepository.findBySchoolIdAndIdIn(schoolId, sittings.stream().map(CandidateSitting::getApplicationId).toList())
                .stream().collect(Collectors.toMap(AdmissionApplication::getId, Function.identity()));
    }

    /** The paper's fixed questions. */
    private Map<UUID, AdmissionQuestion> questionsOf(EntranceTestPaper p) {
        return questionsOf(p, List.of());
    }

    /** The paper's fixed questions plus everything drawn for the given sittings. */
    Map<UUID, AdmissionQuestion> questionsOf(EntranceTestPaper p, List<CandidateSitting> sittings) {
        Set<UUID> ids = new HashSet<>();
        p.getSections().forEach(s -> ids.addAll(s.questionIds()));
        sittings.forEach(s -> s.getQuestions().values().forEach(ids::addAll));
        if (ids.isEmpty()) return Map.of();
        return questionRepository.findByTenantIdAndIdIn(p.getTenantId(), ids).stream()
                .collect(Collectors.toMap(AdmissionQuestion::getId, Function.identity()));
    }

    private Map<String, List<UUID>> randomPools(EntranceTestPaper p) {
        Map<String, List<UUID>> pools = new HashMap<>();
        if (p.getMode() != Mode.CBT) return pools;
        for (TestSection s : p.getSections()) {
            if (s.selection() != TestSection.Selection.RANDOM) continue;
            pools.put(s.id(), questionRepository.findByTenantIdAndSectionAndLevelAndSubjectAndStatus(
                    p.getTenantId(), p.getSection(), p.getLevel(), s.subject(), AdmissionQuestion.Status.APPROVED).stream().map(AdmissionQuestion::getId).toList());
        }
        return pools;
    }

    private Map<String, List<UUID>> drawQuestions(EntranceTestPaper p, Map<String, List<UUID>> pools) {
        Map<String, List<UUID>> picked = new HashMap<>();
        for (TestSection s : p.getSections()) {
            if (p.getMode() == Mode.PAPER) {
                picked.put(s.id(), List.of());
            } else if (s.selection() == TestSection.Selection.FIXED) {
                List<UUID> ids = new ArrayList<>(s.questionIds());
                if (p.isShuffle()) Collections.shuffle(ids, RANDOM);
                picked.put(s.id(), ids);
            } else {
                List<UUID> pool = new ArrayList<>(pools.getOrDefault(s.id(), List.of()));
                if (pool.size() < s.randomCount()) {
                    throw new BusinessException(s.subject() + ": the bank no longer has enough approved questions to draw " + s.randomCount() + ".");
                }
                Collections.shuffle(pool, RANDOM);
                picked.put(s.id(), new ArrayList<>(pool.subList(0, s.randomCount())));
            }
        }
        return picked;
    }

    private String candidateNo(EntranceTestPaper p, AdmissionApplication a) {
        String base = p.getLevel().replaceAll("[^A-Za-z0-9]", "").toUpperCase() + "-" + a.getRef().substring(a.getRef().length() - 4);
        String no = base;
        for (int i = 2; sittingRepository.existsByPaperIdAndCandidateNo(p.getId(), no); i++) no = base + "-" + i;
        return no;
    }

    private String newAccessCode() {
        for (int attempt = 0; attempt < 20; attempt++) {
            StringBuilder sb = new StringBuilder(8);
            for (int i = 0; i < 8; i++) sb.append(CODE_ALPHABET.charAt(RANDOM.nextInt(CODE_ALPHABET.length())));
            String code = sb.toString();
            if (!sittingRepository.existsByAccessCode(code)) return code;
        }
        throw new IllegalStateException("Could not generate a unique access code");
    }

    private static String slip(EntranceTestPaper p, AdmissionApplication a, CandidateSitting s) {
        String where = p.getMode() == Mode.PAPER || p.getVenue() == Venue.SCHOOL
                ? "at the school. Please arrive 30 minutes early with this slip"
                : "online from home on the exam page";
        return a.getFirstName() + " is scheduled for " + p.getName() + " on " + p.getTestDate() + " at " + p.getStartTime() + ", " + where + ".\n\n"
                + "Candidate number: " + s.getCandidateNo() + "\n"
                + (p.getMode() == Mode.CBT ? "Access code: " + s.getAccessCode() + "\n" : "")
                + "Duration: " + p.getDurationMinutes() + " minutes";
    }

    private static BusinessException illegal(EntranceTestPaper.Status from, EntranceTestPaper.Status to) {
        return new BusinessException("A " + from.name().toLowerCase().replace('_', ' ') + " paper cannot be moved to "
                + to.name().toLowerCase().replace('_', ' ') + ".");
    }
}
