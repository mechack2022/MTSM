package com.school.attendance.admission.service;

import com.school.attendance.admission.entity.AdmissionQuestion;
import com.school.attendance.admission.entity.CandidateSitting;
import com.school.attendance.admission.entity.EntranceTestPaper;
import com.school.attendance.admission.entity.TestSection;

import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Marking. Objective questions only: full marks for exactly the right option(s), no part marks. */
public final class TestScoring {

    private TestScoring() {}

    public record SectionScore(String sectionId, String subject, int score, int max, boolean pending) {}

    public record Score(List<SectionScore> bySection, int total, int max, int pct, boolean pending) {}

    public static int sectionMax(EntranceTestPaper paper, TestSection s, Map<UUID, AdmissionQuestion> questions) {
        if (paper.getMode() == EntranceTestPaper.Mode.PAPER) return s.paperMaxMarks();
        if (s.selection() == TestSection.Selection.RANDOM) return s.randomCount() * s.marksEach();
        return s.questionIds().stream().mapToInt(id -> questions.containsKey(id) ? questions.get(id).getMarks() : 0).sum();
    }

    public static int paperMax(EntranceTestPaper paper, Map<UUID, AdmissionQuestion> questions) {
        return paper.getSections().stream().mapToInt(s -> sectionMax(paper, s, questions)).sum();
    }

    public static boolean isCorrect(AdmissionQuestion q, List<String> answer) {
        if (answer == null || answer.isEmpty()) return false;
        return new HashSet<>(answer).equals(new HashSet<>(q.getCorrect())) && answer.size() == q.getCorrect().size();
    }

    public static Score score(EntranceTestPaper paper, CandidateSitting sitting, Map<UUID, AdmissionQuestion> questions) {
        List<SectionScore> bySection = paper.getSections().stream().map(s -> {
            int max = sectionMax(paper, s, questions);
            if (paper.getMode() == EntranceTestPaper.Mode.PAPER) {
                Integer v = sitting.getPaperScores().get(s.id());
                return new SectionScore(s.id(), s.subject(), v == null ? 0 : v, max, v == null);
            }
            int score = 0;
            for (UUID id : sitting.getQuestions().getOrDefault(s.id(), List.of())) {
                AdmissionQuestion q = questions.get(id);
                if (q == null || !isCorrect(q, sitting.getAnswers().get(id.toString()))) continue;
                score += s.selection() == TestSection.Selection.RANDOM ? s.marksEach() : q.getMarks();
            }
            return new SectionScore(s.id(), s.subject(), score, max, false);
        }).toList();
        int total = bySection.stream().mapToInt(SectionScore::score).sum();
        int max = bySection.stream().mapToInt(SectionScore::max).sum();
        int pct = max == 0 ? 0 : Math.round(total * 100f / max);
        return new Score(bySection, total, max, pct, bySection.stream().anyMatch(SectionScore::pending));
    }
}
