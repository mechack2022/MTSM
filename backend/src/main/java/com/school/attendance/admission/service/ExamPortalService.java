package com.school.attendance.admission.service;

import com.school.attendance.admission.dto.AdmissionRequests;
import com.school.attendance.admission.dto.AdmissionResponses;
import com.school.attendance.admission.entity.*;
import com.school.attendance.admission.repository.AdmissionApplicationRepository;
import com.school.attendance.admission.repository.CandidateSittingRepository;
import com.school.attendance.admission.repository.EntranceTestPaperRepository;
import com.school.attendance.common.exception.BusinessException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.*;

/**
 * The public exam portal. Candidates have no account: they sign in with the candidate
 * number and access code from the exam slip (plus the invigilator's centre PIN for a
 * supervised test) and get a session token for this one sitting.
 * The server keeps the clock and marks the answers; correct answers are never sent out.
 */
@Service
@RequiredArgsConstructor
// A refused answer must not undo what the request already saved (a late test is submitted, a wrong PIN is counted).
@Transactional(noRollbackFor = BusinessException.class)
public class ExamPortalService {

    /** Wrong centre PINs allowed before the sitting locks (staff re-send the slip to unlock). */
    static final int MAX_FAILED_PINS = 5;
    /** Allowance for network delay on the last autosave. */
    static final int GRACE_SECONDS = 30;

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final String BAD_LOGIN = "Candidate number or access code is not correct.";

    private final CandidateSittingRepository sittingRepository;
    private final EntranceTestPaperRepository paperRepository;
    private final AdmissionApplicationRepository applicationRepository;
    private final EntranceTestService tests;
    private final AdmissionJournal journal;

    /** Returns a session token. A new sign-in ends any earlier session for the same sitting. */
    public String login(AdmissionRequests.ExamLogin r) {
        CandidateSitting s = sittingRepository.lockByAccessCode(r.accessCode().trim().toUpperCase())
                .filter(x -> x.getCandidateNo().equalsIgnoreCase(r.candidateNo().trim()))
                .orElseThrow(() -> new BusinessException(BAD_LOGIN));
        EntranceTestPaper p = paperRepository.findById(s.getPaperId()).orElseThrow(() -> new BusinessException(BAD_LOGIN));
        if (p.getMode() != EntranceTestPaper.Mode.CBT) throw new BusinessException("This test is written on paper, not on the computer.");
        if (s.getStatus() == CandidateSitting.Status.SUBMITTED) throw new BusinessException("You have already submitted this test.");
        if (s.getStatus() == CandidateSitting.Status.ABSENT) throw new BusinessException("This sitting has been closed. Please see the invigilator.");
        if (p.getStatus() != EntranceTestPaper.Status.IN_PROGRESS) {
            throw new BusinessException(p.getStatus() == EntranceTestPaper.Status.PUBLISHED
                    ? "The test has not started yet. Please wait for the invigilator to open it." : "This test is not open.");
        }
        if (s.getFailedLogins() >= MAX_FAILED_PINS) throw new BusinessException("Too many wrong centre PINs. Please see the invigilator.");
        if (p.getVenue() == EntranceTestPaper.Venue.SCHOOL) {
            String pin = r.pin() == null ? "" : r.pin().trim();
            if (!MessageDigest.isEqual(pin.getBytes(StandardCharsets.UTF_8), p.getInvigilatorPin().getBytes(StandardCharsets.UTF_8))) {
                s.setFailedLogins(s.getFailedLogins() + 1);
                sittingRepository.save(s);
                throw new BusinessException(pin.isEmpty() ? "Ask the invigilator to enter the centre PIN." : "The centre PIN is not correct.");
            }
        }
        byte[] raw = new byte[32];
        RANDOM.nextBytes(raw);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
        s.setSessionTokenHash(sha256(token));
        s.setFailedLogins(0);
        sittingRepository.save(s);
        return token;
    }

    public AdmissionResponses.ExamSession session(String token) {
        CandidateSitting s = byToken(token);
        EntranceTestPaper p = paperOf(s);
        expireIfLate(s);
        return view(s, p);
    }

    /** Starts the clock. Calling it again after the start changes nothing. */
    public AdmissionResponses.ExamSession start(String token) {
        CandidateSitting s = byToken(token);
        EntranceTestPaper p = paperOf(s);
        requirePaperOpen(p);
        if (s.getStatus() == CandidateSitting.Status.SCHEDULED) {
            LocalDateTime now = LocalDateTime.now();
            s.setStatus(CandidateSitting.Status.IN_PROGRESS);
            s.setStartedAt(now);
            s.setDeadlineAt(now.plusMinutes(p.getDurationMinutes()));
            sittingRepository.save(s);
            applicationRepository.findById(s.getApplicationId())
                    .ifPresent(a -> journal.systemEvent(a, "play_circle", "Started the entrance test as candidate " + s.getCandidateNo()));
        }
        return view(s, p);
    }

    public void answer(String token, AdmissionRequests.ExamAnswer r) {
        CandidateSitting s = byToken(token);
        EntranceTestPaper p = paperOf(s);
        requireWriting(s, p);
        boolean onPaper = s.getQuestions().values().stream().anyMatch(ids -> ids.contains(r.questionId()));
        if (!onPaper) throw new BusinessException("This question is not on your paper.");
        AdmissionQuestion q = tests.questionsOf(p, List.of(s)).get(r.questionId());
        if (q == null) throw new BusinessException("This question is not on your paper.");
        Set<String> valid = new HashSet<>(q.getOptions().stream().map(AdmissionQuestion.Option::id).toList());
        List<String> chosen = r.optionIds().stream().distinct().toList();
        if (!valid.containsAll(chosen)) throw new BusinessException("Pick one of the options shown.");
        if (q.getType() != AdmissionQuestion.Type.MULTIPLE && chosen.size() > 1) throw new BusinessException("Pick only one option.");
        if (chosen.isEmpty()) s.getAnswers().remove(r.questionId().toString());
        else s.getAnswers().put(r.questionId().toString(), chosen);
        sittingRepository.save(s);
    }

    public void tabSwitch(String token) {
        CandidateSitting s = byToken(token);
        if (s.getStatus() != CandidateSitting.Status.IN_PROGRESS) return;
        s.setTabSwitches(s.getTabSwitches() + 1);
        sittingRepository.save(s);
    }

    public void submit(String token) {
        CandidateSitting s = byToken(token);
        if (expireIfLate(s)) return;
        if (s.getStatus() != CandidateSitting.Status.IN_PROGRESS) throw new BusinessException("This test is not in progress.");
        finish(s, false);
    }

    // ---- Helpers -----------------------------------------------------------------

    private CandidateSitting byToken(String token) {
        if (token == null || token.isBlank()) throw new BusinessException("Your exam session has ended. Sign in again.");
        return sittingRepository.lockBySessionTokenHash(sha256(token.trim()))
                .orElseThrow(() -> new BusinessException("Your exam session has ended. Sign in again."));
    }

    private EntranceTestPaper paperOf(CandidateSitting s) {
        return paperRepository.findById(s.getPaperId()).orElseThrow(() -> new BusinessException("This test is not open."));
    }

    private static void requirePaperOpen(EntranceTestPaper p) {
        if (p.getStatus() != EntranceTestPaper.Status.IN_PROGRESS) throw new BusinessException("This test is not open.");
    }

    private void requireWriting(CandidateSitting s, EntranceTestPaper p) {
        requirePaperOpen(p);
        if (expireIfLate(s)) throw new BusinessException("Time is up. Your test has been submitted.");
        if (s.getStatus() != CandidateSitting.Status.IN_PROGRESS) {
            throw new BusinessException(s.getStatus() == CandidateSitting.Status.SUBMITTED ? "You have already submitted this test." : "Start the test first.");
        }
    }

    /** Submits the test when its time ran out. Returns true when it did. */
    private boolean expireIfLate(CandidateSitting s) {
        if (s.getStatus() == CandidateSitting.Status.IN_PROGRESS && s.getDeadlineAt() != null
                && LocalDateTime.now().isAfter(s.getDeadlineAt().plusSeconds(GRACE_SECONDS))) {
            finish(s, true);
            return true;
        }
        return false;
    }

    private void finish(CandidateSitting s, boolean auto) {
        s.setStatus(CandidateSitting.Status.SUBMITTED);
        s.setSubmittedAt(LocalDateTime.now());
        s.setAutoSubmitted(auto);
        sittingRepository.save(s);
        applicationRepository.findById(s.getApplicationId()).ifPresent(a -> journal.systemEvent(a, "task_alt",
                auto ? "Test submitted automatically when time ran out" : "Test submitted by the candidate"));
    }

    private AdmissionResponses.ExamSession view(CandidateSitting s, EntranceTestPaper p) {
        String firstName = applicationRepository.findById(s.getApplicationId()).map(AdmissionApplication::getFirstName).orElse("");
        List<AdmissionResponses.ExamSection> sections = List.of();
        // Questions are shown only while the candidate is writing.
        if (s.getStatus() == CandidateSitting.Status.IN_PROGRESS) {
            Map<UUID, AdmissionQuestion> bank = tests.questionsOf(p, List.of(s));
            sections = p.getSections().stream().map(sec -> new AdmissionResponses.ExamSection(sec.id(), sec.subject(),
                    s.getQuestions().getOrDefault(sec.id(), List.of()).stream().map(bank::get).filter(Objects::nonNull)
                            .map(q -> new AdmissionResponses.ExamQuestion(q.getId(), q.getType(), q.getText(), q.getOptions(),
                                    sec.selection() == TestSection.Selection.RANDOM ? sec.marksEach() : q.getMarks()))
                            .toList())).toList();
        }
        return new AdmissionResponses.ExamSession(s.getCandidateNo(), firstName, p.getName(), p.getLevel(), p.getInstructions(),
                p.getDurationMinutes(), s.getStatus(), s.getStartedAt(), s.getDeadlineAt(), LocalDateTime.now(),
                p.getSections().stream().map(TestSection::subject).toList(),
                s.getQuestions().values().stream().mapToInt(List::size).sum(), sections,
                s.getStatus() == CandidateSitting.Status.IN_PROGRESS ? s.getAnswers() : Map.of());
    }

    static String sha256(String value) {
        try {
            byte[] d = MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(d);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
