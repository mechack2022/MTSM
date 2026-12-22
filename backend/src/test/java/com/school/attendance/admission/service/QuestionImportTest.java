package com.school.attendance.admission.service;

import com.school.attendance.admission.dto.AdmissionRequests;
import com.school.attendance.admission.dto.QuestionImportResult;
import com.school.attendance.admission.entity.AdmissionQuestion;
import com.school.attendance.admission.repository.AdmissionQuestionRepository;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.school.repository.SchoolRepository;
import com.school.attendance.student.service.Actor;
import com.school.attendance.user.entity.SchoolSection;
import org.junit.jupiter.api.Test;

import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.*;

class QuestionImportTest {

    private static QuestionWorkbook.Row row(String... cells) {
        List<String> c = new ArrayList<>(Arrays.asList(cells));
        while (c.size() < QuestionWorkbook.HEADERS.size()) c.add("");
        return new QuestionWorkbook.Row(2, c);
    }

    @Test
    void templateExamplesAllParse() {
        List<QuestionWorkbook.Row> rows = QuestionWorkbook.read(new ByteArrayInputStream(QuestionWorkbook.template()), "t.xlsx");
        assertThat(rows).hasSize(5);
        List<AdmissionRequests.SaveQuestion> parsed = rows.stream().map(r -> QuestionImportService.parse(r, false)).toList();
        assertThat(parsed).extracting(AdmissionRequests.SaveQuestion::type).containsExactly(
                AdmissionQuestion.Type.SINGLE, AdmissionQuestion.Type.SINGLE, AdmissionQuestion.Type.MULTIPLE,
                AdmissionQuestion.Type.TRUE_FALSE, AdmissionQuestion.Type.SINGLE);
        assertThat(parsed.get(2).correct()).containsExactly("a", "c");
        assertThat(parsed.get(3).section()).isEqualTo(SchoolSection.PRIMARY);
        assertThat(parsed.get(3).correct()).containsExactly("a");
        assertThat(parsed.get(4).marks()).isEqualTo(1);
        assertThat(parsed.get(4).difficulty()).isEqualTo(AdmissionQuestion.Difficulty.MEDIUM);
    }

    @Test
    void csvWithNamesAndAliasesWorks() {
        String csv = "Subject;Tier;Class;Question;A;B;C;Answer\nMathematics;JSS;jss2;2 + 3 = ?;4;5;6;b\nEnglish;SSS;SS1;Sky is green;;;;False\n";
        List<QuestionWorkbook.Row> rows = QuestionWorkbook.read(new ByteArrayInputStream(csv.getBytes(StandardCharsets.UTF_8)), "q.csv");
        AdmissionRequests.SaveQuestion m = QuestionImportService.parse(rows.get(0), false);
        assertThat(m.subject()).isEqualTo("MTH");
        assertThat(m.section()).isEqualTo(SchoolSection.JUNIOR_SECONDARY);
        assertThat(m.level()).isEqualTo("JSS 2");
        assertThat(m.correct()).containsExactly("b");
        AdmissionRequests.SaveQuestion tf = QuestionImportService.parse(rows.get(1), false);
        assertThat(tf.type()).isEqualTo(AdmissionQuestion.Type.TRUE_FALSE);
        assertThat(tf.level()).isEqualTo("SSS 1");
        assertThat(tf.options()).extracting(AdmissionRequests.Option::text).containsExactly("True", "False");
        assertThat(tf.correct()).containsExactly("b");
    }

    @Test
    void clearRowErrors() {
        assertThatThrownBy(() -> QuestionImportService.parse(row("XYZ", "Primary", "Primary 2", "", "Q", "a", "b", "", "", "", "", "A"), false))
                .hasMessageContaining("Unknown subject");
        assertThatThrownBy(() -> QuestionImportService.parse(row("ENG", "Primary", "Primary 2", "", "Q", "a", "b", "", "", "", "", "D"), false))
                .hasMessage("Correct Answer D has no option text.");
        assertThatThrownBy(() -> QuestionImportService.parse(row("ENG", "Primary", "Primary 2", "", "Q", "a", "", "c", "", "", "", "A"), false))
                .hasMessageContaining("earlier option is empty");
        assertThatThrownBy(() -> QuestionImportService.parse(row("ENG", "Primary", "Primary 2", "", "Q", "a", "b", "", "", "", "", "Ab"), false))
                .hasMessageContaining("option letters");
        assertThatThrownBy(() -> QuestionImportService.parse(row("ENG", "Primary", "Primary 2", "", "Q", "a", "b", "", "", "", "", "A", "50"), false))
                .hasMessage("Marks must be between 1 and 20.");
        assertThatThrownBy(() -> QuestionImportService.parse(row("ENG", "Mars", "Primary 2", "", "Q", "a", "b", "", "", "", "", "A"), false))
                .isInstanceOf(BusinessException.class);
    }

    @Test
    void classMustBeGivenAndBelongToTheTier() {
        assertThatThrownBy(() -> QuestionImportService.parse(row("ENG", "Primary", "", "", "Q", "a", "b", "", "", "", "", "A"), false))
                .hasMessage("Class is required.");
        assertThatThrownBy(() -> QuestionImportService.parse(row("ENG", "Primary", "JSS 1", "", "Q", "a", "b", "", "", "", "", "A"), false))
                .hasMessageContaining("JSS 1 is not a Primary class");
        assertThat(AdmissionLevels.canonical(SchoolSection.PRIMARY, "pry 4")).isEqualTo("Primary 4");
        assertThat(AdmissionLevels.canonical(SchoolSection.PRIMARY, "P6")).isEqualTo("Primary 6");
        assertThat(AdmissionLevels.canonical(SchoolSection.SENIOR_SECONDARY, "ss 3")).isEqualTo("SSS 3");
        assertThat(AdmissionLevels.canonical(SchoolSection.JUNIOR_SECONDARY, "JSS_2")).isEqualTo("JSS 2");
        assertThat(AdmissionLevels.canonical(SchoolSection.EARLY_YEARS, "KG")).isEqualTo("Reception");
        assertThat(AdmissionLevels.canonical(SchoolSection.EARLY_YEARS, "creche")).isEqualTo("Crèche");
        assertThatThrownBy(() -> AdmissionLevels.canonical(SchoolSection.PRIMARY, "Primary 9")).hasMessageContaining("Unknown class");
    }

    @Test
    void previewSavesNothingAndDuplicatesAreSkipped() {
        AdmissionQuestionRepository repo = mock(AdmissionQuestionRepository.class);
        UUID tenant = UUID.randomUUID();
        AdmissionQuestion existing = AdmissionQuestion.builder().section(SchoolSection.PRIMARY).level("Primary 2").subject("ENG").text("Already  here").build();
        when(repo.findByTenantIdOrderByCreatedAtDesc(tenant)).thenReturn(List.of(existing));
        SchoolRepository schoolRepo = mock(SchoolRepository.class);
        QuestionImportService service = new QuestionImportService(repo, schoolRepo, new com.school.attendance.school.service.SchoolTiers(schoolRepo));
        Actor actor = new Actor(UUID.randomUUID(), "Tenant", false);
        List<QuestionWorkbook.Row> rows = List.of(
                row("ENG", "Primary", "Primary 2", "", "already here", "a", "b", "", "", "", "", "A"),
                row("ENG", "Primary", "Primary 2", "", "New one", "a", "b", "", "", "", "", "B"),
                row("ENG", "Primary", "Primary 2", "", "New one", "a", "b", "", "", "", "", "B"),
                row("ENG", "Primary", "Primary 2", "", "Broken", "a", "", "", "", "", "", "A"),
                // Same wording for another class is a different question
                row("ENG", "Primary", "Primary 3", "", "New one", "a", "b", "", "", "", "", "B"));

        QuestionImportResult preview = service.importRows(tenant, null, rows, true, false, actor);
        assertThat(preview.ready()).isEqualTo(2);
        assertThat(preview.skipped()).isEqualTo(2);
        assertThat(preview.errors()).isEqualTo(1);
        verify(repo, never()).saveAll(anyList());

        QuestionImportResult done = service.importRows(tenant, null, rows, false, false, actor);
        assertThat(done.created()).isEqualTo(2);
        verify(repo).saveAll(argThat(list -> {
            List<AdmissionQuestion> l = new ArrayList<>();
            list.forEach(l::add);
            return l.size() == 2 && l.stream().allMatch(q -> q.getStatus() == AdmissionQuestion.Status.APPROVED);
        }));
    }

    @Test
    void aSchoolImportsOnlyForTheTiersItOffers() {
        AdmissionQuestionRepository repo = mock(AdmissionQuestionRepository.class);
        SchoolRepository schoolRepo = mock(SchoolRepository.class);
        UUID tenant = UUID.randomUUID(), schoolId = UUID.randomUUID();
        com.school.attendance.school.entity.School school = new com.school.attendance.school.entity.School();
        school.setName("Secondary Only");
        school.setEducationalTiers(new java.util.HashSet<>(java.util.Set.of(
                com.school.attendance.school.enums.EducationalTier.JUNIOR_SECONDARY,
                com.school.attendance.school.enums.EducationalTier.SENIOR_SECONDARY)));
        when(schoolRepo.findById(schoolId)).thenReturn(java.util.Optional.of(school));
        QuestionImportService service = new QuestionImportService(repo, schoolRepo, new com.school.attendance.school.service.SchoolTiers(schoolRepo));
        var result = service.importRows(tenant, schoolId, List.of(
                row("ENG", "Junior Secondary", "JSS 1", "", "Junior question", "a", "b", "", "", "", "", "A"),
                row("ENG", "Primary", "Primary 2", "", "Primary question", "a", "b", "", "", "", "", "A")),
                true, false, new Actor(UUID.randomUUID(), "Registrar", false));
        assertThat(result.rows()).extracting(r -> r.action().name()).containsExactly("READY", "ERROR");
        assertThat(result.rows().get(1).message()).contains("Secondary Only does not offer the Primary tier");
    }
}
