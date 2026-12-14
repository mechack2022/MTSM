package com.school.attendance.codeset.service;

import com.school.attendance.codeset.entity.CodeSetCategory;
import com.school.attendance.codeset.entity.CodeSetPolicy;
import org.junit.jupiter.api.Test;

import java.io.ByteArrayInputStream;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;

/** Pure unit tests: no Spring context, no database. */
class CodeSetWorkbookTest {

    @Test
    void templateReadsBackAsRows() {
        List<CodeSetWorkbook.Row> rows = CodeSetWorkbook.read(new ByteArrayInputStream(CodeSetWorkbook.template()));

        assertEquals(5, rows.size());
        CodeSetWorkbook.Row first = rows.get(0);
        assertEquals(2, first.rowNumber());
        assertEquals("CCA Clubs", first.setName());
        assertEquals("JETS Club", first.valueLabel());
        assertEquals("Pastoral Care & Discipline", first.category());
        assertEquals("discountPercent: 50", rows.get(3).attributes());
    }

    @Test
    void parsesCategoryAndPolicyLabelsAndEnumNames() {
        assertEquals(CodeSetCategory.STAFF, CodeSetWorkbook.parseCategory("Staff & HR").orElseThrow());
        assertEquals(CodeSetCategory.HEALTH, CodeSetWorkbook.parseCategory("Early Years & Child Health").orElseThrow());
        assertEquals(CodeSetCategory.ACADEMIC, CodeSetWorkbook.parseCategory("ACADEMIC").orElseThrow());
        assertEquals(CodeSetCategory.GENERAL, CodeSetWorkbook.parseCategory("").orElseThrow());
        assertTrue(CodeSetWorkbook.parseCategory("Banana").isEmpty());

        assertEquals(CodeSetPolicy.APPEND, CodeSetWorkbook.parsePolicy("Schools may add").orElseThrow());
        assertEquals(CodeSetPolicy.ENFORCED, CodeSetWorkbook.parsePolicy("Enforced").orElseThrow());
        assertEquals(CodeSetPolicy.ENFORCED, CodeSetWorkbook.parsePolicy(null).orElseThrow());
    }

    @Test
    void parsesTypedAttributes() {
        Map<String, Object> a = CodeSetWorkbook.parseAttributes("points: 50; start: 07:30; alert: true; weight: 0.5");
        assertEquals(50L, a.get("points"));
        assertEquals("07:30", a.get("start"));
        assertEquals(true, a.get("alert"));
        assertEquals(0.5, a.get("weight"));
        assertNull(CodeSetWorkbook.parseAttributes("  "));
    }

    @Test
    void generatesCodesFromLabels() {
        assertEquals("O_POS", CodeGenerator.fromLabel("O+"));
        assertEquals("O_NEG", CodeGenerator.fromLabel("O-"));
        assertEquals("AB_NEG", CodeGenerator.fromLabel("AB−"));
        assertEquals("LITERARY_AND_DRAMA", CodeGenerator.fromLabel("Literary & Drama"));
        assertEquals("LEKKI_AJAH", CodeGenerator.fromLabel("Lekki – Ajah"));
        assertEquals("N_1ST_TERM", CodeGenerator.fromLabel("1st Term"));
        assertEquals("CAFE", CodeGenerator.fromLabel("Café"));
        assertEquals("", CodeGenerator.fromLabel("!!!"));
        assertEquals("BUS_LINES_2", CodeGenerator.unique("BUS_LINES", Set.of("BUS_LINES")));
        assertTrue(CodeGenerator.fromLabel("x".repeat(60)).length() <= CodeGenerator.MAX_LENGTH);
    }

    @Test
    void readsCsvWithCommasQuotesAndBom() {
        String csv = "\uFEFFCode Set Name,Category,Value Label,Attributes\n"
                + "CCA Clubs,Pastoral Care & Discipline,JETS Club,\n"
                + "CCA Clubs,,\"Literary, Debate & Drama\",\n"
                + ",,,\n"
                + "Merit Type,,Community Service,points: 15\n";
        List<CodeSetWorkbook.Row> rows = CodeSetWorkbook.read(
                new ByteArrayInputStream(csv.getBytes(java.nio.charset.StandardCharsets.UTF_8)), "seed.csv");

        assertEquals(3, rows.size());
        assertEquals("CCA Clubs", rows.get(0).setName());
        assertEquals("Literary, Debate & Drama", rows.get(1).valueLabel());
        assertEquals(5, rows.get(2).rowNumber());
        assertEquals("points: 15", rows.get(2).attributes());
    }

    @Test
    void readsSemicolonCsv() {
        String csv = "Code Set Name;Value Label\nBus Lines;Lekki - Ajah\n";
        List<CodeSetWorkbook.Row> rows = CodeSetWorkbook.read(
                new ByteArrayInputStream(csv.getBytes(java.nio.charset.StandardCharsets.UTF_8)), "lines.CSV");
        assertEquals(1, rows.size());
        assertEquals("Lekki - Ajah", rows.get(0).valueLabel());
    }

    @Test
    void exportRoundTripsThroughImportFormat() {
        byte[] bytes = CodeSetWorkbook.write(List.of(), Map.of());
        assertTrue(CodeSetWorkbook.read(new ByteArrayInputStream(bytes)).isEmpty());
    }
}
