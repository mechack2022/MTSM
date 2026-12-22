package com.school.attendance.admission.service;

import com.school.attendance.admission.dto.AdmissionRequests;
import com.school.attendance.admission.dto.QuestionImportResult;
import com.school.attendance.admission.dto.QuestionImportResult.Action;
import com.school.attendance.admission.entity.AdmissionQuestion;
import com.school.attendance.admission.repository.AdmissionQuestionRepository;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.school.repository.SchoolRepository;
import com.school.attendance.student.service.Actor;
import com.school.attendance.user.entity.SchoolSection;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.util.*;

/**
 * Bulk import of objective questions from Excel or CSV. Every row goes through the same
 * checks as the question editor. Preview first ({@code dryRun}); re-uploading is safe
 * because a question already in the bank (same class, subject and wording) is skipped.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class QuestionImportService {

    private static final Map<String, String> SUBJECT_NAMES = Map.of(
            "english language", "ENG", "english", "ENG", "mathematics", "MTH", "maths", "MTH", "math", "MTH",
            "verbal reasoning", "VR", "quantitative reasoning", "QR", "basic science", "BSC", "general knowledge", "GK",
            "school readiness", "RDY");
    private static final String LETTERS = "ABCDEF";

    private final AdmissionQuestionRepository repository;
    private final SchoolRepository schoolRepository;
    private final com.school.attendance.school.service.SchoolTiers schoolTiers;

    public byte[] template() {
        return QuestionWorkbook.template();
    }

    /** {@code schoolId} null = the tenant (questions go live unless {@code asDraft}); otherwise they await approval. */
    public QuestionImportResult importFile(UUID tenantId, UUID schoolId, MultipartFile file, boolean dryRun, boolean asDraft, Actor actor) {
        if (file == null || file.isEmpty()) throw new BusinessException("Choose an Excel (.xlsx) or CSV file to upload.");
        String name = Objects.toString(file.getOriginalFilename(), "").toLowerCase(Locale.ROOT);
        if (!name.endsWith(".xlsx") && !name.endsWith(".xls") && !name.endsWith(".csv")) {
            throw new BusinessException("Upload an Excel (.xlsx) or CSV (.csv) file. Download the template to get started.");
        }
        try (InputStream in = file.getInputStream()) {
            return importRows(tenantId, schoolId, QuestionWorkbook.read(in, name), dryRun, asDraft, actor);
        } catch (IOException e) {
            throw new BusinessException("Could not read the uploaded file.");
        }
    }

    QuestionImportResult importRows(UUID tenantId, UUID schoolId, List<QuestionWorkbook.Row> rows, boolean dryRun, boolean asDraft, Actor actor) {
        Set<String> existing = new HashSet<>();
        for (AdmissionQuestion q : repository.findByTenantIdOrderByCreatedAtDesc(tenantId)) existing.add(key(q.getLevel(), q.getSubject(), q.getText()));
        String schoolName = schoolId == null ? null : schoolRepository.findById(schoolId).map(s -> s.getName()).orElse(null);
        // A school imports only for the tiers it offers; the tenant imports for any
        List<SchoolSection> offered = schoolId == null ? List.of(SchoolSection.values()) : schoolTiers.offered(schoolId);

        List<QuestionImportResult.RowResult> out = new ArrayList<>();
        List<AdmissionQuestion> toSave = new ArrayList<>();
        int skipped = 0, errors = 0;
        for (QuestionWorkbook.Row row : rows) {
            String text = row.get(QuestionWorkbook.QUESTION);
            try {
                AdmissionRequests.SaveQuestion r = parse(row, asDraft);
                if (!offered.contains(r.section())) {
                    throw new BusinessException((schoolName == null ? "Your school" : schoolName) + " does not offer the "
                            + r.section().getDisplayName() + " tier.");
                }
                AdmissionQuestion q = AdmissionQuestion.builder().tenantId(tenantId).authorId(actor.userId()).authorName(actor.name())
                        .authorSchoolId(schoolId).authorSchoolName(schoolName).build();
                QuestionBankService.apply(q, r);
                q.setStatus(QuestionBankService.statusOnSave(schoolId, asDraft));
                String k = key(q.getLevel(), q.getSubject(), q.getText());
                if (!existing.add(k)) {
                    skipped++;
                    out.add(result(row, q, Action.SKIPPED, "Already in the bank (or earlier in this file)."));
                    continue;
                }
                toSave.add(q);
                out.add(result(row, q, dryRun ? Action.READY : Action.CREATED, null));
            } catch (BusinessException e) {
                errors++;
                out.add(new QuestionImportResult.RowResult(row.rowNumber(), row.get(QuestionWorkbook.SUBJECT), row.get(QuestionWorkbook.TIER),
                        row.get(QuestionWorkbook.CLASS), row.get(QuestionWorkbook.TYPE), text, Action.ERROR, e.getMessage()));
            }
        }
        if (!dryRun && !toSave.isEmpty()) repository.saveAll(toSave);
        return new QuestionImportResult(dryRun, rows.size(), dryRun ? toSave.size() : 0, dryRun ? 0 : toSave.size(), skipped, errors, out);
    }

    // ---- Row parsing -----------------------------------------------------------------

    static AdmissionRequests.SaveQuestion parse(QuestionWorkbook.Row row, boolean draft) {
        String subject = subject(row.get(QuestionWorkbook.SUBJECT));
        SchoolSection section = tier(row.get(QuestionWorkbook.TIER));
        String level = AdmissionLevels.canonical(section, row.get(QuestionWorkbook.CLASS));
        String text = row.get(QuestionWorkbook.QUESTION);
        if (text.isEmpty()) throw new BusinessException("The question text is empty.");

        List<String> raw = row.options();
        String correctRaw = row.get(QuestionWorkbook.CORRECT).trim();
        String typeRaw = row.get(QuestionWorkbook.TYPE);
        AdmissionQuestion.Type type = type(typeRaw);
        boolean looksTrueFalse = (raw.get(0).equalsIgnoreCase("true") && raw.get(1).equalsIgnoreCase("false")
                && raw.subList(2, 6).stream().allMatch(String::isEmpty))
                || (raw.stream().allMatch(String::isEmpty) && (correctRaw.equalsIgnoreCase("true") || correctRaw.equalsIgnoreCase("false")));
        if (type == null && looksTrueFalse) type = AdmissionQuestion.Type.TRUE_FALSE;

        List<AdmissionRequests.Option> options = new ArrayList<>();
        if (type == AdmissionQuestion.Type.TRUE_FALSE) {
            options.add(new AdmissionRequests.Option("a", raw.get(0).isEmpty() ? "True" : raw.get(0)));
            options.add(new AdmissionRequests.Option("b", raw.get(1).isEmpty() ? "False" : raw.get(1)));
            if (raw.subList(2, 6).stream().anyMatch(s -> !s.isEmpty())) throw new BusinessException("A true/false question has only options A and B.");
        } else {
            boolean gap = false;
            for (int i = 0; i < 6; i++) {
                String o = raw.get(i);
                if (o.isEmpty()) {
                    gap = true;
                    continue;
                }
                if (gap) throw new BusinessException("Option " + LETTERS.charAt(i) + " is filled in but an earlier option is empty.");
                options.add(new AdmissionRequests.Option(String.valueOf((char) ('a' + i)), o));
            }
        }

        List<String> correct = correct(correctRaw, options, type == AdmissionQuestion.Type.TRUE_FALSE);
        if (type == null) type = correct.size() > 1 ? AdmissionQuestion.Type.MULTIPLE : AdmissionQuestion.Type.SINGLE;

        String marksRaw = row.get(QuestionWorkbook.MARKS);
        int marks;
        try {
            marks = marksRaw.isEmpty() ? 1 : (int) Math.round(Double.parseDouble(marksRaw));
        } catch (NumberFormatException e) {
            throw new BusinessException("Marks must be a whole number, not '" + marksRaw + "'.");
        }
        if (marks < 1 || marks > 20) throw new BusinessException("Marks must be between 1 and 20.");
        return new AdmissionRequests.SaveQuestion(subject, section, level, type, text, options, correct, marks,
                difficulty(row.get(QuestionWorkbook.DIFFICULTY)), draft);
    }

    private static String subject(String raw) {
        if (raw.isEmpty()) throw new BusinessException("Subject is empty.");
        String up = raw.toUpperCase(Locale.ROOT);
        if (QuestionBankService.SUBJECTS.contains(up)) return up;
        String code = SUBJECT_NAMES.get(raw.toLowerCase(Locale.ROOT).trim());
        if (code == null) throw new BusinessException("Unknown subject '" + raw + "'. Use ENG, MTH, VR, QR, BSC, GK or RDY.");
        return code;
    }

    private static SchoolSection tier(String raw) {
        String s = raw.toUpperCase(Locale.ROOT).replaceAll("[^A-Z]", "");
        if (s.isEmpty()) throw new BusinessException("Tier is empty.");
        if (s.startsWith("EARLY") || s.startsWith("NURSERY") || s.equals("EY")) return SchoolSection.EARLY_YEARS;
        if (s.startsWith("PRIMARY") || s.equals("BASIC")) return SchoolSection.PRIMARY;
        if (s.startsWith("JUNIOR") || s.startsWith("JSS") || s.equals("JS")) return SchoolSection.JUNIOR_SECONDARY;
        if (s.startsWith("SENIOR") || s.startsWith("SSS") || s.equals("SS")) return SchoolSection.SENIOR_SECONDARY;
        throw new BusinessException("Unknown tier '" + raw + "'. Use Early Years, Primary, Junior Secondary or Senior Secondary.");
    }

    private static AdmissionQuestion.Type type(String raw) {
        String s = raw.toUpperCase(Locale.ROOT).replaceAll("[^A-Z]", "");
        if (s.isEmpty()) return null;
        if (s.startsWith("TRUE") || s.equals("TF")) return AdmissionQuestion.Type.TRUE_FALSE;
        if (s.startsWith("MULTI")) return AdmissionQuestion.Type.MULTIPLE;
        if (s.startsWith("SINGLE") || s.equals("MCQ") || s.equals("OBJECTIVE")) return AdmissionQuestion.Type.SINGLE;
        throw new BusinessException("Unknown type '" + raw + "'. Use Single choice, Multiple choice or True / False.");
    }

    private static AdmissionQuestion.Difficulty difficulty(String raw) {
        String s = raw.toUpperCase(Locale.ROOT).trim();
        if (s.isEmpty()) return AdmissionQuestion.Difficulty.MEDIUM;
        for (AdmissionQuestion.Difficulty d : AdmissionQuestion.Difficulty.values()) if (d.name().equals(s)) return d;
        throw new BusinessException("Unknown difficulty '" + raw + "'. Use Easy, Medium or Hard.");
    }

    private static List<String> correct(String raw, List<AdmissionRequests.Option> options, boolean trueFalse) {
        if (raw.isEmpty()) throw new BusinessException("Correct Answer is empty. Write the option letter, e.g. B.");
        if (trueFalse) {
            if (raw.equalsIgnoreCase("true") || raw.equalsIgnoreCase("t")) return List.of("a");
            if (raw.equalsIgnoreCase("false") || raw.equalsIgnoreCase("f")) return List.of("b");
        }
        List<String> ids = new ArrayList<>();
        for (String part : raw.split("[,;/&\\s]+|\\band\\b")) {
            String p = part.trim().toUpperCase(Locale.ROOT);
            if (p.isEmpty()) continue;
            if (p.length() != 1 || LETTERS.indexOf(p.charAt(0)) < 0) {
                throw new BusinessException("Correct Answer '" + raw + "' should be option letters such as B or A, C.");
            }
            String id = String.valueOf((char) ('a' + LETTERS.indexOf(p.charAt(0))));
            if (options.stream().noneMatch(o -> o.id().equals(id))) throw new BusinessException("Correct Answer " + p + " has no option text.");
            if (!ids.contains(id)) ids.add(id);
        }
        if (ids.isEmpty()) throw new BusinessException("Correct Answer is empty. Write the option letter, e.g. B.");
        return ids;
    }

    private static QuestionImportResult.RowResult result(QuestionWorkbook.Row row, AdmissionQuestion q, Action action, String message) {
        return new QuestionImportResult.RowResult(row.rowNumber(), q.getSubject(), q.getSection().name(), q.getLevel(), q.getType().name(), q.getText(), action, message);
    }

    /** Same class, subject and wording = the same question. */
    private static String key(String level, String subject, String text) {
        return level + "|" + subject + "|" + text.toLowerCase(Locale.ROOT).replaceAll("\\s+", " ").trim();
    }
}
