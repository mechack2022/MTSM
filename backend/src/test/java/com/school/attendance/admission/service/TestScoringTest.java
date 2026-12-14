package com.school.attendance.admission.service;

import com.school.attendance.admission.entity.AdmissionQuestion;
import com.school.attendance.admission.entity.CandidateSitting;
import com.school.attendance.admission.entity.EntranceTestPaper;
import com.school.attendance.admission.entity.TestSection;
import org.junit.jupiter.api.Test;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class TestScoringTest {

    private static AdmissionQuestion q(AdmissionQuestion.Type type, int marks, String... correct) {
        return AdmissionQuestion.builder().id(UUID.randomUUID()).type(type).marks(marks)
                .options(List.of(new AdmissionQuestion.Option("a", "A"), new AdmissionQuestion.Option("b", "B"), new AdmissionQuestion.Option("c", "C")))
                .correct(List.of(correct)).build();
    }

    @Test
    void multipleChoiceNeedsExactlyTheRightOptions() {
        AdmissionQuestion m = q(AdmissionQuestion.Type.MULTIPLE, 2, "a", "b");
        assertThat(TestScoring.isCorrect(m, List.of("b", "a"))).isTrue();
        assertThat(TestScoring.isCorrect(m, List.of("a"))).isFalse();
        assertThat(TestScoring.isCorrect(m, List.of("a", "b", "c"))).isFalse();
        assertThat(TestScoring.isCorrect(m, List.of())).isFalse();
        assertThat(TestScoring.isCorrect(m, null)).isFalse();
    }

    @Test
    void cbtScoreAddsFixedMarksAndRandomMarksEach() {
        AdmissionQuestion f1 = q(AdmissionQuestion.Type.SINGLE, 3, "a");
        AdmissionQuestion f2 = q(AdmissionQuestion.Type.TRUE_FALSE, 2, "b");
        AdmissionQuestion r1 = q(AdmissionQuestion.Type.SINGLE, 9, "c"); // own marks ignored in a random section
        AdmissionQuestion r2 = q(AdmissionQuestion.Type.SINGLE, 9, "a");
        Map<UUID, AdmissionQuestion> bank = Map.of(f1.getId(), f1, f2.getId(), f2, r1.getId(), r1, r2.getId(), r2);

        EntranceTestPaper paper = EntranceTestPaper.builder().mode(EntranceTestPaper.Mode.CBT).sections(List.of(
                new TestSection("eng", "ENG", TestSection.Selection.FIXED, List.of(f1.getId(), f2.getId()), 0, 0, 0),
                new TestSection("mth", "MTH", TestSection.Selection.RANDOM, List.of(), 2, 4, 0))).build();
        Map<String, List<String>> answers = new HashMap<>();
        answers.put(f1.getId().toString(), List.of("a"));   // right: 3
        answers.put(f2.getId().toString(), List.of("a"));   // wrong
        answers.put(r1.getId().toString(), List.of("c"));   // right: 4 (marks each)
        CandidateSitting s = CandidateSitting.builder()
                .questions(Map.of("eng", List.of(f1.getId(), f2.getId()), "mth", List.of(r1.getId(), r2.getId())))
                .answers(answers).build();

        TestScoring.Score score = TestScoring.score(paper, s, bank);
        assertThat(score.bySection()).extracting(TestScoring.SectionScore::score).containsExactly(3, 4);
        assertThat(score.bySection()).extracting(TestScoring.SectionScore::max).containsExactly(5, 8);
        assertThat(score.total()).isEqualTo(7);
        assertThat(score.max()).isEqualTo(13);
        assertThat(score.pct()).isEqualTo(54);
        assertThat(score.pending()).isFalse();
    }

    @Test
    void paperTestIsPendingUntilEverySubjectHasAScore() {
        EntranceTestPaper paper = EntranceTestPaper.builder().mode(EntranceTestPaper.Mode.PAPER).sections(List.of(
                new TestSection("eng", "ENG", TestSection.Selection.FIXED, List.of(), 0, 0, 40),
                new TestSection("mth", "MTH", TestSection.Selection.FIXED, List.of(), 0, 0, 60))).build();
        CandidateSitting s = CandidateSitting.builder().paperScores(new HashMap<>(Map.of("eng", 30))).build();
        TestScoring.Score partial = TestScoring.score(paper, s, Map.of());
        assertThat(partial.pending()).isTrue();
        s.getPaperScores().put("mth", 45);
        TestScoring.Score full = TestScoring.score(paper, s, Map.of());
        assertThat(full.pending()).isFalse();
        assertThat(full.total()).isEqualTo(75);
        assertThat(full.max()).isEqualTo(100);
        assertThat(full.pct()).isEqualTo(75);
    }
}
