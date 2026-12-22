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
import com.school.attendance.audit.enums.AuditLogCategory;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.common.exception.ResourceNotFoundException;
import com.school.attendance.student.service.Actor;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.LocalDate;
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
    private final AdmissionAudit audit;
    private final com.school.attendance.academiccalendar.repository.AcademicTermRepository termRepository;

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
        AdmissionIntakeService.requireNotLegacy(intake, "entrance test papers");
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
        String level = AdmissionLevels.canonical(r.section(), r.level());
        var term = intake.getTermId() == null ? null : termRepository.findById(intake.getTermId()).orElse(null);
        Map<String, String> errors = new LinkedHashMap<>();

        // ---- Name: built from the class and intake; the label only tells papers apart
        String label = r.label() == null || r.label().isBlank() ? null : r.label().trim().replaceAll("\\s+", " ");
        if (label != null) {
            String l = label.toLowerCase(Locale.ROOT);
            if (label.matches(".*\\d{4}\\s*/\\s*\\d{4}.*")) {
                errors.put("label", "Leave the session out of the label: it's added from the intake.");
            } else if (l.replace(" ", "").contains(level.toLowerCase(Locale.ROOT).replace(" ", ""))) {
                errors.put("label", "Leave the class out of the label: it's added from the class you pick.");
            } else if (term != null && l.contains(term.getName().toLowerCase(Locale.ROOT))) {
                errors.put("label", "Leave the term out of the label: it's added from the intake.");
            }
        }
        String name = paperName(level, intake, term == null ? null : term.getName(), label);
        boolean taken = paperRepository.findBySchoolIdOrderByTestDateDesc(p.getSchoolId()).stream()
                .anyMatch(o -> !o.getId().equals(p.getId()) && intake.getId().equals(o.getIntakeId()) && o.getName().equalsIgnoreCase(name));
        if (taken) {
            errors.put("label", "\"" + name + "\" already exists in this intake. Add a label, e.g. Resit or Saturday sitting.");
        }

        // ---- Test date: from today and from when the intake opens, to the end of the joining term
        LocalDate date = r.testDate();
        LocalDate today = com.school.attendance.academiccalendar.service.CalendarMath.today();
        if (date.isBefore(today)) {
            errors.put("testDate", "The test date can't be in the past.");
        } else if (intake.getOpensOn() != null && date.isBefore(intake.getOpensOn())) {
            errors.put("testDate", "The test can't be before " + intake.getName() + " opens on " + day(intake.getOpensOn())
                    + ": no applicant can be registered before then.");
        } else if (term != null && date.isAfter(term.getEndDate())) {
            errors.put("testDate", "The test must be by the end of " + term.getName() + " (" + day(term.getEndDate())
                    + "), the term these applicants join.");
        }
        if (!errors.isEmpty()) throw new com.school.attendance.common.exception.FieldValidationException(errors);

        p.setIntakeId(intake.getId());
        p.setName(name);
        p.setLabel(label);
        p.setSection(r.section());
        p.setLevel(level);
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

    /**
     * "JSS 1 Entrance Test – 2026/2027 First Term" (+ " – label"). An intake not linked to the
     * calendar has no term: "JSS 1 Entrance Test – {intake name}".
     */
    public static String paperName(String level, AdmissionIntake intake, String termName, String label) {
        String base = level + " Entrance Test – " + (termName == null ? intake.getName() : intake.getSession() + " " + termName);
        return label == null ? base : base + " – " + label;
    }

    private static String day(LocalDate d) {
        return d.format(java.time.format.DateTimeFormatter.ofPattern("d MMM yyyy", Locale.ENGLISH));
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
                        && a.getLevel().equalsIgnoreCase(p.getLevel()) && a.getStatus() == Status.IN_PROGRESS && !a.isTestExempt())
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
        AdmissionApplication a = applications.get(applicationId, schoolId);
        journal.event(a, "person_off", "Marked absent from the entrance test", actor);
        audit.application(a, AuditLogCategory.ENTRANCE_TEST, "Marked absent from the entrance test", a.getRef() + " on " + p.getName(), AdmissionAudit.By.of(actor));
        return sittingRepository.save(s);
    }

    /**
     * Moves a candidate to another scheduled paper of the same intake and class, with a reason.
     * <ul>
     *   <li>Not yet written (scheduled or absent): a new date. Registrar or School Admin.</li>
     *   <li>Written but not yet published (e.g. a power failure): a resit. School Admin only.</li>
     *   <li>Absent and already closed as "not admitted" when results were published: reopened for a
     *       new date. School Admin only.</li>
     * </ul>
     * A published result is final and cannot be resat. The earlier attempt (paper, status, answers,
     * scores) is kept on the sitting with the reason; a new candidate number, access code and question
     * draw are made, and the guardian is emailed the new exam slip.
     */
    public CandidateSitting reschedule(UUID paperId, UUID schoolId, UUID applicationId, UUID newPaperId, String reason, Actor actor) {
        String why = reason == null ? "" : reason.trim();
        if (why.isEmpty()) throw new BusinessException("Give the reason for the new test date.");
        EntranceTestPaper from = get(paperId, schoolId);
        CandidateSitting s = sittingOf(from, applicationId);
        AdmissionApplication a = applications.get(applicationId, schoolId);
        if (a.getResult() != null) throw new BusinessException("The entrance test result is published and final, so it cannot be resat.");
        if (a.isTestExempt()) throw new BusinessException(a.getFirstName() + " is exempt from the entrance test.");
        if (s.getStatus() == CandidateSitting.Status.IN_PROGRESS) {
            throw new BusinessException(a.getFirstName() + " is writing the test now. They can sign in again to continue; close the sitting first to arrange a resit.");
        }
        boolean resit = s.getStatus() == CandidateSitting.Status.SUBMITTED;
        boolean reopen = a.getStatus() == Status.NOT_ADMITTED && s.getStatus() == CandidateSitting.Status.ABSENT;
        if ((resit || reopen) && !actor.schoolAdmin()) {
            throw new BusinessException(resit ? "Only the School Admin can allow a resit." : "Only the School Admin can reopen an application closed for absence.");
        }
        if (a.isClosed() && !reopen) throw new BusinessException("This application is " + a.getStatus().name().toLowerCase().replace('_', ' ') + ".");
        if (!reopen) {
            PipelineStage stage = applications.stageOf(a);
            if (stage == null || stage.type() != Type.ENTRANCE_TEST) throw new BusinessException(a.getFirstName() + " is no longer at the entrance test stage.");
        }

        EntranceTestPaper to = get(newPaperId, schoolId);
        if (to.getId().equals(from.getId())) throw new BusinessException("Pick a different test paper (another date).");
        if (to.getStatus() != EntranceTestPaper.Status.PUBLISHED) throw new BusinessException(to.getName() + " is not open for new candidates. Pick a scheduled paper that has not started.");
        if (!to.getIntakeId().equals(a.getIntakeId()) || to.getSection() != a.getSection() || !to.getLevel().equalsIgnoreCase(a.getLevel())) {
            throw new BusinessException(to.getName() + " is for another intake or class. Pick a " + a.getLevel() + " paper of the same intake.");
        }

        String kind = resit ? "RESIT" : "RESCHEDULE";
        List<CandidateSitting.PreviousAttempt> history = new ArrayList<>(s.attempts());
        history.add(new CandidateSitting.PreviousAttempt(kind, from.getId(), from.getName(), s.getCandidateNo(), s.getStatus(),
                s.getStartedAt(), s.getSubmittedAt(), s.isAutoSubmitted(), s.getTabSwitches(),
                Map.copyOf(s.getAnswers()), Map.copyOf(s.getPaperScores()), why, actor.name(), LocalDateTime.now()));
        s.setPreviousAttempts(history);
        s.setPaperId(to.getId());
        s.setCandidateNo(candidateNo(to, a));
        s.setAccessCode(newAccessCode());
        s.setStatus(CandidateSitting.Status.SCHEDULED);
        s.setQuestions(drawQuestions(to, randomPools(to)));
        s.setAnswers(new HashMap<>());
        s.setPaperScores(new HashMap<>());
        s.setStartedAt(null);
        s.setDeadlineAt(null);
        s.setSubmittedAt(null);
        s.setAutoSubmitted(false);
        s.setTabSwitches(0);
        s.setFailedLogins(0);
        s.setSessionTokenHash(null);
        sittingRepository.save(s);

        if (reopen) {
            a.setStatus(Status.IN_PROGRESS);
            a.setClosedReason(null);
            journal.event(a, "restart_alt", "Application reopened for a new entrance test date: " + why, actor);
        }
        String label = resit ? "Resit allowed" : "Moved to a new test date";
        journal.event(a, resit ? "replay" : "event_repeat", label + ": " + to.getName() + " on " + to.getTestDate() + " as candidate "
                + s.getCandidateNo() + " (was " + from.getName() + "). Reason: " + why, actor);
        audit.application(a, AuditLogCategory.ENTRANCE_TEST, resit ? "Entrance test resit allowed" : reopen ? "Reopened for a new entrance test date" : "Entrance test rescheduled",
                a.getRef() + ": from " + from.getName() + " to " + to.getName() + " (" + to.getTestDate() + "). Reason: " + why, AdmissionAudit.By.of(actor));
        applicationRepository.save(a);
        journal.message(a, resit ? "Entrance test resit: new exam slip" : "Entrance test: new date and exam slip",
                (resit ? "The school has arranged for " + a.getFirstName() + " to write the entrance test again. "
                        : "The entrance test for " + a.getFirstName() + " has a new date. ") + "Any earlier exam slip no longer works.\n\n"
                        + slip(to, a, s), applications.schoolName(schoolId), actor);
        return s;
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
            if (a == null || a.getResult() != null || a.isTestExempt()) continue;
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
        long passedCount = apps.values().stream().filter(x -> x.getResult() != null && x.getResult().passed() && p.getId().equals(x.getResult().paperId())).count();
        long failedCount = apps.values().stream().filter(x -> x.getResult() != null && !x.getResult().passed() && p.getId().equals(x.getResult().paperId())).count();
        long absentCount = sittings.stream().filter(x -> x.getStatus() == CandidateSitting.Status.ABSENT).count();
        audit.paper(p.getTenantId(), schoolId, p.getId(), p.getName(), AuditLogCategory.ENTRANCE_TEST, "Entrance test results published",
                p.getName() + " (" + p.getLevel() + "): " + passedCount + " passed, " + failedCount + " below the pass mark of " + p.getPassMark()
                        + "%, " + absentCount + " absent. Results are final.", AdmissionAudit.By.of(actor));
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
