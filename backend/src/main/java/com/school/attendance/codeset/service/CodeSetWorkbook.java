package com.school.attendance.codeset.service;

import com.school.attendance.codeset.entity.*;
import com.school.attendance.common.exception.BusinessException;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.ss.util.CellRangeAddressList;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.*;

/**
 * The Excel format for importing / exporting application code sets.
 *
 * <p>One sheet, one row per <b>value</b>. Set-level columns are repeated on each
 * row (only the first row of a set needs them filled in). A row with a code set
 * but no value label creates an empty set.</p>
 *
 * <pre>
 * Code Set Name | Code Set Code | Category | Policy | Code Set Description |
 * Value Label | Value Code | Value Description | Sort Order | Parent Code | Attributes
 * </pre>
 *
 * <p>Codes are optional: they're generated from names/labels. Attributes are
 * written {@code key: value; key: value}.</p>
 */
public final class CodeSetWorkbook {

    public static final String SHEET = "Code Sets";
    public static final int MAX_ROWS = 5000;

    public static final List<String> HEADERS = List.of(
            "Code Set Name", "Code Set Code", "Category", "Policy", "Code Set Description",
            "Value Label", "Value Code", "Value Description", "Sort Order", "Parent Code", "Attributes");

    /** Accepted header spellings (normalised) → canonical column index. */
    private static final Map<String, Integer> HEADER_ALIASES = new HashMap<>();

    static {
        String[][] aliases = {
                {"code set name", "code set", "codeset", "codeset name", "set name", "list name"},
                {"code set code", "codeset code", "set code", "list code"},
                {"category"},
                {"policy", "school policy"},
                {"code set description", "set description", "list description"},
                {"value label", "value", "label", "option", "value name"},
                {"value code", "option code"},
                {"value description", "option description"},
                {"sort order", "order", "sort"},
                {"parent code", "parent"},
                {"attributes", "attribute", "metadata"},
        };
        for (int i = 0; i < aliases.length; i++) {
            for (String a : aliases[i]) HEADER_ALIASES.put(a, i);
        }
    }

    /** One spreadsheet row. {@code rowNumber} is 1-based as shown in Excel. */
    public record Row(int rowNumber, String setName, String setCode, String category, String policy,
                      String setDescription, String valueLabel, String valueCode, String valueDescription,
                      String sortOrder, String parentCode, String attributes) {

        public boolean isBlank() {
            return setName.isEmpty() && setCode.isEmpty() && valueLabel.isEmpty() && valueCode.isEmpty();
        }
    }

    private CodeSetWorkbook() {
    }

    // =========================================================================
    // Reading
    // =========================================================================

    /** Reads an Excel workbook (.xlsx / .xls). */
    public static List<Row> read(InputStream in) {
        return read(in, "upload.xlsx");
    }

    /** Reads Excel or CSV, chosen by file name. Both produce the same rows. */
    public static List<Row> read(InputStream in, String filename) {
        String name = filename == null ? "" : filename.toLowerCase(Locale.ROOT);
        List<GridRow> grid = name.endsWith(".csv") ? readCsvGrid(in) : readExcelGrid(in);
        return toRows(grid);
    }

    /** A raw spreadsheet row: 1-based row number as shown in Excel, and its cell texts. */
    private record GridRow(int rowNumber, List<String> cells) {
        String get(int i) {
            return i >= 0 && i < cells.size() ? cells.get(i) : "";
        }
    }

    private static List<GridRow> readExcelGrid(InputStream in) {
        try (Workbook wb = WorkbookFactory.create(in)) {
            Sheet sheet = wb.getSheet(SHEET);
            if (sheet == null) sheet = wb.getSheetAt(0);
            DataFormatter fmt = new DataFormatter(Locale.ROOT);
            FormulaEvaluator eval = wb.getCreationHelper().createFormulaEvaluator();

            List<GridRow> grid = new ArrayList<>();
            for (int r = sheet.getFirstRowNum(); r <= sheet.getLastRowNum(); r++) {
                org.apache.poi.ss.usermodel.Row xr = sheet.getRow(r);
                if (xr == null) continue;
                List<String> cells = new ArrayList<>();
                int last = Math.max(xr.getLastCellNum(), 0);
                for (int c = 0; c < last; c++) {
                    Cell cell = xr.getCell(c, org.apache.poi.ss.usermodel.Row.MissingCellPolicy.RETURN_BLANK_AS_NULL);
                    cells.add(cell == null ? "" : clean(fmt.formatCellValue(cell, eval)));
                }
                grid.add(new GridRow(r + 1, cells));
                if (grid.size() > MAX_ROWS + 1) break;
            }
            return grid;
        } catch (IOException | RuntimeException e) {
            throw new BusinessException("Could not read the file. Please upload an Excel workbook (.xlsx) or a CSV file.");
        }
    }

    private static List<GridRow> readCsvGrid(InputStream in) {
        try {
            byte[] bytes = in.readAllBytes();
            String text = new String(bytes, java.nio.charset.StandardCharsets.UTF_8);
            if (text.startsWith("\uFEFF")) text = text.substring(1); // Excel's UTF-8 BOM

            // Excel in some locales saves CSV with ';' — detect from the header line
            String firstLine = text.lines().findFirst().orElse("");
            char separator = firstLine.indexOf(';') >= 0 && firstLine.indexOf(',') < 0 ? ';' : ',';

            List<GridRow> grid = new ArrayList<>();
            try (com.opencsv.CSVReader reader = new com.opencsv.CSVReaderBuilder(new java.io.StringReader(text))
                    .withCSVParser(new com.opencsv.CSVParserBuilder().withSeparator(separator).build())
                    .build()) {
                String[] line;
                int rowNumber = 0;
                while ((line = reader.readNext()) != null) {
                    rowNumber++;
                    List<String> cells = new ArrayList<>(line.length);
                    for (String c : line) cells.add(clean(c));
                    grid.add(new GridRow(rowNumber, cells));
                    if (grid.size() > MAX_ROWS + 1) break;
                }
            }
            return grid;
        } catch (IOException | com.opencsv.exceptions.CsvValidationException | RuntimeException e) {
            throw new BusinessException("Could not read the CSV file. Save it as 'CSV UTF-8' and try again.");
        }
    }

    private static List<Row> toRows(List<GridRow> grid) {
        // Header = first non-empty row
        int headerIdx = 0;
        while (headerIdx < grid.size() && grid.get(headerIdx).cells().stream().allMatch(String::isEmpty)) headerIdx++;
        if (headerIdx >= grid.size()) throw new BusinessException("The file is empty.");

        GridRow header = grid.get(headerIdx);
        int[] columnOf = new int[HEADERS.size()];
        Arrays.fill(columnOf, -1);
        for (int c = 0; c < header.cells().size(); c++) {
            Integer idx = HEADER_ALIASES.get(normalizeHeader(header.get(c)));
            if (idx != null && columnOf[idx] == -1) columnOf[idx] = c;
        }
        if (columnOf[0] == -1 && columnOf[1] == -1) {
            throw new BusinessException("Missing a 'Code Set Name' column. Download the template to see the expected format.");
        }
        if (columnOf[5] == -1 && columnOf[6] == -1) {
            throw new BusinessException("Missing a 'Value Label' column. Download the template to see the expected format.");
        }

        List<Row> rows = new ArrayList<>();
        for (int i = headerIdx + 1; i < grid.size(); i++) {
            GridRow g = grid.get(i);
            String[] v = new String[HEADERS.size()];
            for (int k = 0; k < v.length; k++) v[k] = columnOf[k] < 0 ? "" : g.get(columnOf[k]);
            Row row = new Row(g.rowNumber(), v[0], v[1], v[2], v[3], v[4], v[5], v[6], v[7], v[8], v[9], v[10]);
            if (row.isBlank()) continue;
            rows.add(row);
            if (rows.size() > MAX_ROWS) {
                throw new BusinessException("The file has more than " + MAX_ROWS + " rows. Split it into smaller files.");
            }
        }
        return rows;
    }

    private static String clean(String s) {
        return s == null ? "" : s.replace('\u00A0', ' ').trim();
    }

    private static String normalizeHeader(String h) {
        return h.toLowerCase(Locale.ROOT).replaceAll("[^a-z]+", " ").trim();
    }

    // =========================================================================
    // Parsing helpers (shared by import)
    // =========================================================================

    public static Optional<CodeSetCategory> parseCategory(String raw) {
        if (raw == null || raw.isBlank()) return Optional.of(CodeSetCategory.GENERAL);
        String s = raw.toUpperCase(Locale.ROOT);
        for (CodeSetCategory c : CodeSetCategory.values()) {
            if (s.replaceAll("[^A-Z]", "").equals(c.name())) return Optional.of(c);
        }
        if (s.contains("ACADEMIC") || s.contains("CURRICULUM")) return Optional.of(CodeSetCategory.ACADEMIC);
        if (s.contains("HEALTH") || s.contains("EARLY")) return Optional.of(CodeSetCategory.HEALTH);
        if (s.contains("OPERATION") || s.contains("LOGISTIC") || s.contains("CAMPUS")) return Optional.of(CodeSetCategory.OPERATIONS);
        if (s.contains("PASTORAL") || s.contains("DISCIPLINE")) return Optional.of(CodeSetCategory.PASTORAL);
        if (s.contains("STAFF") || s.contains("HR")) return Optional.of(CodeSetCategory.STAFF);
        if (s.contains("GENERAL") || s.contains("OTHER") || s.contains("TRUST")) return Optional.of(CodeSetCategory.GENERAL);
        return Optional.empty();
    }

    public static Optional<CodeSetPolicy> parsePolicy(String raw) {
        if (raw == null || raw.isBlank()) return Optional.of(CodeSetPolicy.ENFORCED);
        String s = raw.toUpperCase(Locale.ROOT);
        if (s.contains("APPEND") || s.contains("MAY ADD") || s.contains("ALLOW")) return Optional.of(CodeSetPolicy.APPEND);
        if (s.contains("ENFORCE")) return Optional.of(CodeSetPolicy.ENFORCED);
        return Optional.empty();
    }

    /** {@code "points: 50; start: 07:30; alert: true"} → typed map. */
    public static Map<String, Object> parseAttributes(String raw) {
        if (raw == null || raw.isBlank()) return null;
        Map<String, Object> out = new LinkedHashMap<>();
        for (String part : raw.split("[;\\n]")) {
            int idx = part.indexOf(':');
            if (idx <= 0) continue;
            String key = part.substring(0, idx).trim();
            String val = part.substring(idx + 1).trim();
            if (key.isEmpty()) continue;
            if (val.equalsIgnoreCase("true") || val.equalsIgnoreCase("false")) {
                out.put(key, Boolean.parseBoolean(val));
            } else if (val.matches("-?\\d+")) {
                try {
                    out.put(key, Long.parseLong(val));
                } catch (NumberFormatException e) {
                    out.put(key, val);
                }
            } else if (val.matches("-?\\d*\\.\\d+")) {
                out.put(key, Double.parseDouble(val));
            } else {
                out.put(key, val);
            }
        }
        return out.isEmpty() ? null : out;
    }

    static String formatAttributes(Map<String, Object> attrs) {
        if (attrs == null || attrs.isEmpty()) return "";
        StringJoiner j = new StringJoiner("; ");
        attrs.forEach((k, v) -> j.add(k + ": " + v));
        return j.toString();
    }

    // =========================================================================
    // Writing
    // =========================================================================

    /** Export: one row per tenant-scope value (sets without values get one row). */
    public static byte[] write(List<CodeSet> sets, Map<UUID, List<CodeValue>> valuesBySet) {
        try (XSSFWorkbook wb = new XSSFWorkbook()) {
            Sheet sheet = createDataSheet(wb);
            int r = 1;
            for (CodeSet s : sets) {
                List<CodeValue> values = valuesBySet.getOrDefault(s.getId(), List.of()).stream()
                        .filter(v -> v.getScope() == CodeValueScope.TENANT)
                        .toList();
                if (values.isEmpty()) {
                    writeRow(sheet.createRow(r++), s, null);
                } else {
                    for (CodeValue v : values) writeRow(sheet.createRow(r++), s, v);
                }
            }
            addInstructions(wb);
            return toBytes(wb);
        } catch (IOException e) {
            throw new IllegalStateException("Could not build the Excel file", e);
        }
    }

    /** Blank template with two worked examples and instructions. */
    public static byte[] template() {
        try (XSSFWorkbook wb = new XSSFWorkbook()) {
            Sheet sheet = createDataSheet(wb);
            String[][] examples = {
                    {"CCA Clubs", "", "Pastoral Care & Discipline", "Schools may add",
                            "Co-curricular clubs learners register for each term", "JETS Club", "", "", "", "", ""},
                    {"CCA Clubs", "", "", "", "", "Press Club", "", "", "", "", ""},
                    {"CCA Clubs", "", "", "", "", "Debate Society", "", "", "", "", ""},
                    {"Scholarship Type", "", "Academic & Curriculum Standards", "Enforced",
                            "Scholarships and bursaries awarded by the trust", "Academic Merit", "", "", "",
                            "", "discountPercent: 50"},
                    {"Scholarship Type", "", "", "", "", "Staff Child", "", "", "", "", "discountPercent: 30"},
            };
            for (int i = 0; i < examples.length; i++) {
                org.apache.poi.ss.usermodel.Row row = sheet.createRow(i + 1);
                for (int c = 0; c < examples[i].length; c++) row.createCell(c).setCellValue(examples[i][c]);
            }
            addInstructions(wb);
            return toBytes(wb);
        } catch (IOException e) {
            throw new IllegalStateException("Could not build the Excel template", e);
        }
    }

    private static Sheet createDataSheet(XSSFWorkbook wb) {
        Sheet sheet = wb.createSheet(SHEET);
        CellStyle headerStyle = wb.createCellStyle();
        Font bold = wb.createFont();
        bold.setBold(true);
        headerStyle.setFont(bold);
        headerStyle.setFillForegroundColor(IndexedColors.GREY_25_PERCENT.getIndex());
        headerStyle.setFillPattern(FillPatternType.SOLID_FOREGROUND);

        org.apache.poi.ss.usermodel.Row header = sheet.createRow(0);
        int[] widths = {24, 20, 30, 18, 40, 28, 20, 30, 10, 16, 30};
        for (int i = 0; i < HEADERS.size(); i++) {
            Cell c = header.createCell(i);
            c.setCellValue(HEADERS.get(i));
            c.setCellStyle(headerStyle);
            sheet.setColumnWidth(i, widths[i] * 256);
        }
        sheet.createFreezePane(0, 1);

        // Dropdowns for Category and Policy
        DataValidationHelper dv = sheet.getDataValidationHelper();
        String[] categories = {"Academic & Curriculum Standards", "Early Years & Child Health",
                "Campus Operations & Logistics", "Pastoral Care & Discipline", "Staff & HR", "Other Trust Defaults"};
        addList(sheet, dv, 2, categories);
        addList(sheet, dv, 3, new String[]{"Enforced", "Schools may add"});
        return sheet;
    }

    private static void addList(Sheet sheet, DataValidationHelper dv, int col, String[] values) {
        DataValidation v = dv.createValidation(dv.createExplicitListConstraint(values),
                new CellRangeAddressList(1, MAX_ROWS, col, col));
        v.setShowErrorBox(false); // free text (e.g. ACADEMIC) is still accepted
        sheet.addValidationData(v);
    }

    private static void writeRow(org.apache.poi.ss.usermodel.Row row, CodeSet s, CodeValue v) {
        String[] cells = {
                s.getName(), s.getCode(), categoryLabel(s.getCategory()),
                s.getPolicy() == CodeSetPolicy.APPEND ? "Schools may add" : "Enforced",
                Objects.toString(s.getDescription(), ""),
                v == null ? "" : v.getLabel(),
                v == null ? "" : v.getCode(),
                v == null ? "" : Objects.toString(v.getDescription(), ""),
                v == null ? "" : String.valueOf(v.getSortOrder()),
                v == null ? "" : Objects.toString(v.getParentCode(), ""),
                v == null ? "" : formatAttributes(v.getAttributes()),
        };
        for (int i = 0; i < cells.length; i++) row.createCell(i).setCellValue(cells[i]);
    }

    private static String categoryLabel(CodeSetCategory c) {
        return switch (c) {
            case ACADEMIC -> "Academic & Curriculum Standards";
            case HEALTH -> "Early Years & Child Health";
            case OPERATIONS -> "Campus Operations & Logistics";
            case PASTORAL -> "Pastoral Care & Discipline";
            case STAFF -> "Staff & HR";
            case GENERAL -> "Other Trust Defaults";
        };
    }

    private static void addInstructions(XSSFWorkbook wb) {
        Sheet s = wb.createSheet("Instructions");
        String[] lines = {
                "HOW TO FILL IN THE 'Code Sets' SHEET",
                "",
                "• One row per value. Repeat the Code Set Name on every row of that code set.",
                "• Category, Policy and Code Set Description only need to be filled in on the first row of each code set.",
                "• A row with a Code Set Name but no Value Label creates an empty code set.",
                "• Codes are optional: they are generated from names and labels (e.g. 'Press Club' → PRESS_CLUB).",
                "  If you enter one, use UPPER_SNAKE_CASE starting with a letter (e.g. O_POS). Codes never change after creation.",
                "• Attributes are optional extra data, written as  key: value; key: value  (e.g. points: 50; start: 07:30).",
                "",
                "RE-UPLOADING IS SAFE",
                "• Code sets that already exist are matched by code (or by name if no code is given) and are not changed.",
                "• Values that already exist (same label or code) are skipped. Only new values are added.",
                "• So you can keep one master file, add rows to it, and upload it again at any time.",
                "",
                "GENERAL AND BUILT-IN CODE SETS",
                "• General lists (Gender, Religion, Nationality, Relationship, Blood Group, Genotype, Immunization, Allergy,",
                "  Medical Condition, Admission Type, SSS Department, Exit Reason, Qualification, Employment Type) are kept by",
                "  the platform and are the same in every school. Rows for them are refused: there's nothing to import.",
                "• Names like Transport Mode or Staff Department map to the suggested school lists. If you don't have one yet",
                "  it is created from the platform default first, then your extra values are added.",
                "• System code sets and archived code sets can't receive new values.",
                "",
                "Category values: Academic & Curriculum Standards · Early Years & Child Health · Campus Operations & Logistics ·",
                "                 Pastoral Care & Discipline · Staff & HR · Other Trust Defaults",
                "Policy values:   Enforced (schools use exactly this list) · Schools may add (schools can append their own values)",
        };
        for (int i = 0; i < lines.length; i++) s.createRow(i).createCell(0).setCellValue(lines[i]);
        s.setColumnWidth(0, 140 * 256);
    }

    private static byte[] toBytes(Workbook wb) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        wb.write(out);
        return out.toByteArray();
    }
}
