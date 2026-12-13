package com.school.attendance.admission.service;

import com.school.attendance.common.exception.BusinessException;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.ss.util.CellRangeAddressList;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.*;

/**
 * The Excel / CSV format for importing entrance-test questions. One row per question:
 *
 * <pre>
 * Subject | Tier | Type | Question | Option A | Option B | Option C | Option D | Option E | Option F |
 * Correct Answer | Marks | Difficulty
 * </pre>
 *
 * Type, Marks and Difficulty may be left empty (inferred / 1 / Medium). Correct Answer is
 * the option letter(s): "B", or "A, C" for multiple choice; "True"/"False" also work for
 * true/false questions.
 */
public final class QuestionWorkbook {

    public static final String SHEET = "Questions";
    public static final int MAX_ROWS = 2000;

    public static final List<String> HEADERS = List.of(
            "Subject", "Tier", "Class", "Type", "Question", "Option A", "Option B", "Option C", "Option D", "Option E", "Option F",
            "Correct Answer", "Marks", "Difficulty");

    static final int SUBJECT = 0, TIER = 1, CLASS = 2, TYPE = 3, QUESTION = 4, OPTION_A = 5, CORRECT = 11, MARKS = 12, DIFFICULTY = 13;

    private static final Map<String, Integer> HEADER_ALIASES = new HashMap<>();

    static {
        String[][] aliases = {
                {"subject", "subject code"},
                {"tier", "section", "school section"},
                {"class", "level", "class level", "class applying for", "applying for", "grade"},
                {"type", "question type"},
                {"question", "question text", "text", "stem"},
                {"option a", "a"}, {"option b", "b"}, {"option c", "c"}, {"option d", "d"}, {"option e", "e"}, {"option f", "f"},
                {"correct answer", "correct", "answer", "answers", "key", "answer key"},
                {"marks", "mark", "score", "points"},
                {"difficulty", "level of difficulty"},
        };
        for (int i = 0; i < aliases.length; i++) for (String a : aliases[i]) HEADER_ALIASES.put(a, i);
    }

    /** One spreadsheet row; {@code rowNumber} is 1-based as shown in Excel. */
    public record Row(int rowNumber, List<String> cells) {
        public String get(int column) {
            return column < cells.size() ? cells.get(column) : "";
        }

        public List<String> options() {
            return cells.subList(OPTION_A, OPTION_A + 6);
        }

        boolean isBlank() {
            return cells.stream().allMatch(String::isEmpty);
        }
    }

    private QuestionWorkbook() {}

    // ---- Reading -------------------------------------------------------------------

    public static List<Row> read(InputStream in, String filename) {
        String name = filename == null ? "" : filename.toLowerCase(Locale.ROOT);
        List<List<String>> grid = name.endsWith(".csv") ? csv(in) : excel(in);
        return toRows(grid);
    }

    private static List<List<String>> excel(InputStream in) {
        try (Workbook wb = WorkbookFactory.create(in)) {
            Sheet sheet = wb.getSheet(SHEET);
            if (sheet == null) sheet = wb.getSheetAt(0);
            DataFormatter fmt = new DataFormatter(Locale.ROOT);
            FormulaEvaluator eval = wb.getCreationHelper().createFormulaEvaluator();
            List<List<String>> grid = new ArrayList<>();
            for (int r = 0; r <= sheet.getLastRowNum(); r++) {
                org.apache.poi.ss.usermodel.Row xr = sheet.getRow(r);
                List<String> cells = new ArrayList<>();
                if (xr != null) {
                    for (int c = 0; c < Math.max(xr.getLastCellNum(), 0); c++) {
                        Cell cell = xr.getCell(c, org.apache.poi.ss.usermodel.Row.MissingCellPolicy.RETURN_BLANK_AS_NULL);
                        cells.add(cell == null ? "" : clean(fmt.formatCellValue(cell, eval)));
                    }
                }
                grid.add(cells);
                if (grid.size() > MAX_ROWS + 50) break;
            }
            return grid;
        } catch (IOException | RuntimeException e) {
            throw new BusinessException("Could not read the file. Please upload an Excel workbook (.xlsx) or a CSV file.");
        }
    }

    private static List<List<String>> csv(InputStream in) {
        try {
            String text = new String(in.readAllBytes(), StandardCharsets.UTF_8);
            if (text.startsWith("﻿")) text = text.substring(1);
            String first = text.lines().findFirst().orElse("");
            char sep = first.indexOf(';') >= 0 && first.indexOf(',') < 0 ? ';' : ',';
            List<List<String>> grid = new ArrayList<>();
            try (com.opencsv.CSVReader reader = new com.opencsv.CSVReaderBuilder(new java.io.StringReader(text))
                    .withCSVParser(new com.opencsv.CSVParserBuilder().withSeparator(sep).build()).build()) {
                String[] line;
                while ((line = reader.readNext()) != null) {
                    List<String> cells = new ArrayList<>();
                    for (String c : line) cells.add(clean(c));
                    grid.add(cells);
                    if (grid.size() > MAX_ROWS + 50) break;
                }
            }
            return grid;
        } catch (IOException | com.opencsv.exceptions.CsvValidationException | RuntimeException e) {
            throw new BusinessException("Could not read the CSV file. Save it as 'CSV UTF-8' and try again.");
        }
    }

    private static List<Row> toRows(List<List<String>> grid) {
        int headerIdx = 0;
        while (headerIdx < grid.size() && grid.get(headerIdx).stream().allMatch(String::isEmpty)) headerIdx++;
        if (headerIdx >= grid.size()) throw new BusinessException("The file is empty.");
        List<String> header = grid.get(headerIdx);
        int[] columnOf = new int[HEADERS.size()];
        Arrays.fill(columnOf, -1);
        for (int c = 0; c < header.size(); c++) {
            Integer idx = HEADER_ALIASES.get(header.get(c).toLowerCase(Locale.ROOT).replaceAll("[^a-z]+", " ").trim());
            if (idx != null && columnOf[idx] == -1) columnOf[idx] = c;
        }
        for (int required : new int[]{SUBJECT, TIER, CLASS, QUESTION, OPTION_A, CORRECT}) {
            if (columnOf[required] == -1) {
                throw new BusinessException("Missing a '" + HEADERS.get(required) + "' column. Download the template to see the expected format.");
            }
        }
        List<Row> rows = new ArrayList<>();
        for (int i = headerIdx + 1; i < grid.size(); i++) {
            List<String> g = grid.get(i);
            List<String> cells = new ArrayList<>(HEADERS.size());
            for (int k = 0; k < HEADERS.size(); k++) cells.add(columnOf[k] < 0 || columnOf[k] >= g.size() ? "" : g.get(columnOf[k]));
            Row row = new Row(i + 1, cells);
            if (row.isBlank()) continue;
            rows.add(row);
            if (rows.size() > MAX_ROWS) throw new BusinessException("The file has more than " + MAX_ROWS + " questions. Split it into smaller files.");
        }
        if (rows.isEmpty()) throw new BusinessException("The file has no questions under the header row.");
        return rows;
    }

    private static String clean(String s) {
        return s == null ? "" : s.replace(' ', ' ').trim();
    }

    // ---- Template ------------------------------------------------------------------

    public static byte[] template() {
        try (XSSFWorkbook wb = new XSSFWorkbook()) {
            Sheet sheet = wb.createSheet(SHEET);
            CellStyle headerStyle = wb.createCellStyle();
            Font bold = wb.createFont();
            bold.setBold(true);
            headerStyle.setFont(bold);
            headerStyle.setFillForegroundColor(IndexedColors.GREY_25_PERCENT.getIndex());
            headerStyle.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            org.apache.poi.ss.usermodel.Row header = sheet.createRow(0);
            int[] widths = {12, 18, 13, 16, 60, 22, 22, 22, 22, 18, 18, 16, 8, 12};
            for (int i = 0; i < HEADERS.size(); i++) {
                Cell c = header.createCell(i);
                c.setCellValue(HEADERS.get(i));
                c.setCellStyle(headerStyle);
                sheet.setColumnWidth(i, widths[i] * 256);
            }
            sheet.createFreezePane(0, 1);
            String[][] examples = {
                    {"ENG", "Junior Secondary", "JSS 1", "Single choice", "Choose the word that is a noun.", "Quickly", "Happiness", "Run", "Blue", "", "", "B", "2", "Easy"},
                    {"MTH", "Junior Secondary", "JSS 1", "Single choice", "What is 15% of 200?", "15", "20", "30", "35", "", "", "C", "2", "Medium"},
                    {"MTH", "Junior Secondary", "JSS 2", "Multiple choice", "Which of these are prime numbers?", "2", "9", "11", "15", "", "", "A, C", "3", "Hard"},
                    {"GK", "Primary", "Primary 3", "True / False", "Abuja is the capital of Nigeria.", "True", "False", "", "", "", "", "True", "1", "Easy"},
                    {"VR", "Junior Secondary", "JSS 1", "", "Book is to Library as Painting is to ___", "Gallery", "Brush", "Artist", "Frame", "", "", "A", "", ""},
            };
            for (int i = 0; i < examples.length; i++) {
                org.apache.poi.ss.usermodel.Row row = sheet.createRow(i + 1);
                for (int c = 0; c < examples[i].length; c++) row.createCell(c).setCellValue(examples[i][c]);
            }
            DataValidationHelper dv = sheet.getDataValidationHelper();
            list(sheet, dv, SUBJECT, new String[]{"ENG", "MTH", "VR", "QR", "BSC", "GK", "RDY"});
            list(sheet, dv, TIER, new String[]{"Early Years", "Primary", "Junior Secondary", "Senior Secondary"});
            list(sheet, dv, CLASS, java.util.Arrays.stream(com.school.attendance.classmanagement.entity.ClassName.values())
                    .map(com.school.attendance.classmanagement.entity.ClassName::getDisplayName).toArray(String[]::new));
            list(sheet, dv, TYPE, new String[]{"Single choice", "Multiple choice", "True / False"});
            list(sheet, dv, DIFFICULTY, new String[]{"Easy", "Medium", "Hard"});

            Sheet help = wb.createSheet("Instructions");
            String[] lines = {
                    "HOW TO FILL IN THE 'Questions' SHEET (one row per question)",
                    "",
                    "Subject: ENG English Language · MTH Mathematics · VR Verbal Reasoning · QR Quantitative Reasoning ·",
                    "         BSC Basic Science · GK General Knowledge · RDY School Readiness (the full name also works)",
                    "Tier: Early Years · Primary · Junior Secondary · Senior Secondary (JSS / SSS also work)",
                    "Class: the class the child is applying for, e.g. Primary 3, JSS 2, SSS 1 (JSS2, SS1, P3 also work).",
                    "       It must be a class of the tier on the same row. A JSS 2 test paper only uses JSS 2 questions.",
                    "Type: Single choice (one right answer) · Multiple choice (more than one right answer) · True / False",
                    "      Leave it empty and it is worked out: two letters in Correct Answer = Multiple choice, True/False options = True / False.",
                    "Options: two to six options in Option A to Option F. For True / False you may leave A and B empty.",
                    "Correct Answer: the letter of the right option, e.g. B. For multiple choice list them all, e.g. A, C.",
                    "                For True / False you can also write True or False.",
                    "Marks: whole number from 1 to 20 (empty = 1). Difficulty: Easy · Medium · Hard (empty = Medium).",
                    "",
                    "Only objective questions are supported: every answer is marked automatically.",
                    "Upload first to preview: nothing is saved until you confirm. Rows with problems are listed with the reason.",
                    "Re-uploading is safe: a question already in the bank (same subject, class and wording) is skipped.",
                    "Delete the example rows before you upload.",
            };
            for (int i = 0; i < lines.length; i++) help.createRow(i).createCell(0).setCellValue(lines[i]);
            help.setColumnWidth(0, 140 * 256);

            ByteArrayOutputStream out = new ByteArrayOutputStream();
            wb.write(out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new IllegalStateException("Could not build the Excel template", e);
        }
    }

    private static void list(Sheet sheet, DataValidationHelper dv, int col, String[] values) {
        DataValidation v = dv.createValidation(dv.createExplicitListConstraint(values), new CellRangeAddressList(1, MAX_ROWS, col, col));
        v.setShowErrorBox(false);
        sheet.addValidationData(v);
    }
}
