package com.school.attendance.result.service;

import com.school.attendance.academiccalendar.entity.AcademicSession;
import com.school.attendance.academiccalendar.entity.AcademicTerm;
import com.school.attendance.academiccalendar.repository.AcademicSessionRepository;
import com.school.attendance.academiccalendar.repository.AcademicTermRepository;
import com.school.attendance.assessment.dto.AssessmentDtos.Scheme;
import com.school.attendance.assessment.entity.AssessmentScheme.Band;
import com.school.attendance.assessment.service.AssessmentSchemeService;
import com.school.attendance.attendance.service.AttendanceEvents;
import com.school.attendance.attendance.service.StudentAttendanceService.Viewer;
import com.school.attendance.audit.enums.AuditLogCategory;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.common.exception.ResourceNotFoundException;
import com.school.attendance.result.dto.OutsideDtos.*;
import com.school.attendance.result.entity.OutsideResult;
import com.school.attendance.result.entity.OutsideResult.Line;
import com.school.attendance.result.entity.OutsideResult.Source;
import com.school.attendance.result.entity.ResultSettings;
import com.school.attendance.result.repository.OutsideResultRepository;
import com.school.attendance.result.repository.ResultSettingsRepository;
import com.school.attendance.student.entity.Student;
import com.school.attendance.student.repository.StudentRepository;
import com.school.attendance.subject.dto.SubjectDtos.SchoolSubject;
import com.school.attendance.subject.service.SubjectService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.*;
import java.util.function.Function;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * Results made outside this app: typed in from a transferred learner's old report card, or
 * imported from the school's previous system. Deliberately forgiving: any session (even before
 * this app), subjects the school doesn't offer, a different "out of", or a grade with no mark.
 * Every subject becomes a mark out of 100 where it can and is graded with this school's grades:
 * a grade with no mark counts at the middle of the matching grade and is marked estimated.
 */
@Service
@RequiredArgsConstructor
public class OutsideResultService {

    static final int MAX_LINES = 30;
    static final int MAX_IMPORT_ROWS = 20_000;
    private static final Pattern SESSION = Pattern.compile("(\\d{4})\\s*[/\\-–]\\s*(\\d{2,4})");

    private final OutsideResultRepository repo;
    private final ResultSettingsRepository settingsRepo;
    private final StudentRepository students;
    private final SubjectService subjects;
    private final AssessmentSchemeService schemes;
    private final AcademicSessionRepository sessions;
    private final AcademicTermRepository terms;
    private final AttendanceEvents events;
    private final com.school.attendance.storage.service.StorageService storage;

    // ------------------------------------------------------------------ one learner

    @Transactional
    public LearnerOutside forLearner(Viewer v, UUID studentId) {
        requireLeader(v);
        Student s = learner(v, studentId);
        Scheme scheme = schemes.effective(s.getSchoolSection().name());
        List<OutsideView> views = repo.findByStudentIdOrderBySessionNameAscTermNumberAsc(s.getId()).stream()
                .map(r -> view(r, scheme)).toList();
        List<SubjectOption> options = subjects.schoolSubjects().stream()
                .filter(x -> x.offered() && x.active() && s.getSchoolSection().name().equals(x.section()))
                .map(x -> new SubjectOption(x.id(), x.name(), x.code()))
                .sorted(Comparator.comparing(SubjectOption::name)).toList();
        return new LearnerOutside(s.getId(), name(s), s.getAdmissionNumber(), s.getSchoolSection().name(),
                s.getSchoolSection().getDisplayName(), views, options, scheme.bands(), scheme.passMark(), canEdit(v));
    }

    @Transactional
    public LearnerOutside create(Viewer v, UUID studentId, OutsideRequest req) {
        requireAdmin(v);
        Student s = learner(v, studentId);
        String session = session(req.sessionName());
        int term = term(req.termNumber());
        repo.findByStudentIdAndSessionNameAndTermNumber(s.getId(), session, term).ifPresent(x -> {
            throw new BusinessException(name(s) + " already has an outside result for " + termLabel(term) + " " + session
                    + ". Edit that one instead.");
        });
        OutsideResult r = OutsideResult.builder().tenantId(v.tenantId()).schoolId(v.schoolId()).studentId(s.getId())
                .createdAt(LocalDateTime.now()).createdBy(v.name()).build();
        fill(v, s, r, req, session, term);
        repo.save(r);
        audit(v, s, r, "Outside result added");
        return forLearner(v, studentId);
    }

    @Transactional
    public LearnerOutside update(Viewer v, UUID studentId, UUID id, OutsideRequest req) {
        requireAdmin(v);
        Student s = learner(v, studentId);
        OutsideResult r = repo.findByIdAndSchoolId(id, v.schoolId()).filter(x -> x.getStudentId().equals(s.getId()))
                .orElseThrow(() -> new ResourceNotFoundException("That result was not found"));
        String session = session(req.sessionName());
        int term = term(req.termNumber());
        repo.findByStudentIdAndSessionNameAndTermNumber(s.getId(), session, term).filter(x -> !x.getId().equals(id)).ifPresent(x -> {
            throw new BusinessException(name(s) + " already has an outside result for " + termLabel(term) + " " + session + ".");
        });
        fill(v, s, r, req, session, term);
        r.setUpdatedAt(LocalDateTime.now());
        r.setUpdatedBy(v.name());
        repo.save(r);
        audit(v, s, r, "Outside result changed");
        return forLearner(v, studentId);
    }

    @Transactional
    public LearnerOutside delete(Viewer v, UUID studentId, UUID id) {
        requireAdmin(v);
        Student s = learner(v, studentId);
        OutsideResult r = repo.findByIdAndSchoolId(id, v.schoolId()).filter(x -> x.getStudentId().equals(s.getId()))
                .orElseThrow(() -> new ResourceNotFoundException("That result was not found"));
        repo.delete(r);
        audit(v, s, r, "Outside result removed");
        return forLearner(v, studentId);
    }

    // ------------------------------------------------------------------ import from a spreadsheet

    /**
     * A CSV with one row per learner, term and subject. Columns (any order, header names
     * forgiving): admission number, session, term, subject, score, out of, grade, and optionally
     * school, class, remarks. A row with a problem is skipped and reported; the rest are imported.
     * A learner-term already on record is replaced.
     */
    @Transactional
    public ImportResult importCsv(Viewer v, ImportRequest req) {
        requireAdmin(v);
        if (req.csv() == null || req.csv().isBlank()) throw new BusinessException("The file is empty.");
        List<List<String>> table = Csv.parse(req.csv());
        if (table.size() < 2) throw new BusinessException("The file has a header row but no results.");
        if (table.size() - 1 > MAX_IMPORT_ROWS) throw new BusinessException("The file has more than " + MAX_IMPORT_ROWS + " rows. Split it into smaller files.");
        Map<String, Integer> col = header(table.get(0));
        Source source = req.source() == null || req.source().isBlank() ? Source.PREVIOUS_SYSTEM : source(req.source());

        Map<String, Student> byAdmission = new HashMap<>();
        for (Student s : students.findBySchoolIdAndDeletedAtIsNullOrderByCreatedAtDesc(v.schoolId())) {
            if (s.getAdmissionNumber() != null) byAdmission.putIfAbsent(norm(s.getAdmissionNumber()), s);
        }
        List<SchoolSubject> all = subjects.schoolSubjects();
        Map<String, Scheme> schemeBySection = new HashMap<>();

        List<ImportProblem> errors = new ArrayList<>();
        List<ImportProblem> warnings = new ArrayList<>();
        record Key(UUID student, String session, int term) {}
        Map<Key, List<Integer>> rowsByKey = new LinkedHashMap<>();
        Map<Integer, Line> lineByRow = new HashMap<>();
        Map<Key, String[]> extra = new HashMap<>();
        Set<Key> bad = new HashSet<>();

        for (int i = 1; i < table.size(); i++) {
            List<String> row = table.get(i);
            int n = i + 1;
            if (row.stream().allMatch(String::isBlank)) continue;
            String adm = cell(row, col, "admission");
            Student s = adm.isBlank() ? null : byAdmission.get(norm(adm));
            if (s == null) {
                errors.add(new ImportProblem(n, adm.isBlank() ? "No admission number." : "No learner with admission number " + adm + " at this school."));
                continue;
            }
            String session;
            int term;
            try {
                session = session(cell(row, col, "session"));
                term = termFromText(cell(row, col, "term"));
            } catch (BusinessException e) {
                errors.add(new ImportProblem(n, e.getMessage()));
                continue;
            }
            Key key = new Key(s.getId(), session, term);
            Scheme scheme = schemeBySection.computeIfAbsent(s.getSchoolSection().name(), schemes::effective);
            String subjectText = cell(row, col, "subject");
            if (subjectText.isBlank()) {
                errors.add(new ImportProblem(n, "No subject."));
                bad.add(key);
                continue;
            }
            SchoolSubject match = matchSubject(all, s.getSchoolSection().name(), subjectText);
            if (match == null) warnings.add(new ImportProblem(n, "\"" + subjectText + "\" isn't one of this school's subjects; it is kept as written."));
            try {
                BigDecimal score = number(cell(row, col, "score"), "score");
                BigDecimal outOf = number(cell(row, col, "outof"), "out of");
                String gradeText = blank(cell(row, col, "grade"));
                String ourGrade = null;
                if (score == null && gradeText != null) {
                    ourGrade = scheme.bands().stream().map(Band::grade).filter(g -> g.equalsIgnoreCase(gradeText.trim())).findFirst().orElse(null);
                    if (ourGrade == null) warnings.add(new ImportProblem(n, "Grade \"" + gradeText + "\" isn't one of this school's grades, so " + subjectText + " is kept as written but not counted."));
                }
                Line line = line(match == null ? null : match.id(), match == null ? subjectText.trim() : match.name(), score, outOf, gradeText, ourGrade, scheme);
                if (line.estimated()) warnings.add(new ImportProblem(n, subjectText + ": only a grade (" + gradeText + "), counted as " + fmt(line.mark()) + " (estimated)."));
                lineByRow.put(n, line);
                rowsByKey.computeIfAbsent(key, k -> new ArrayList<>()).add(n);
                extra.putIfAbsent(key, new String[]{blank(cell(row, col, "school")), blank(cell(row, col, "class")), blank(cell(row, col, "remarks"))});
            } catch (BusinessException e) {
                errors.add(new ImportProblem(n, e.getMessage()));
                bad.add(key);
            }
        }

        Map<UUID, Student> byId = byAdmission.values().stream().collect(Collectors.toMap(Student::getId, Function.identity(), (a, b) -> a));
        List<ImportRecord> records = new ArrayList<>();
        int imported = 0;
        for (Map.Entry<Key, List<Integer>> e : rowsByKey.entrySet()) {
            Key k = e.getKey();
            Student s = byId.get(k.student());
            if (bad.contains(k)) {
                warnings.add(new ImportProblem(e.getValue().get(0), name(s) + ", " + termLabel(k.term()) + " " + k.session()
                        + ": skipped because one of its rows has a problem."));
                continue;
            }
            Map<String, Line> lines = new LinkedHashMap<>();
            for (int n : e.getValue()) {
                Line l = lineByRow.get(n);
                String sk = l.subjectId() != null ? l.subjectId().toString() : norm(l.subjectName());
                if (lines.containsKey(sk)) warnings.add(new ImportProblem(n, l.subjectName() + " appears twice for this learner and term; the last row is used."));
                lines.put(sk, l);
            }
            if (lines.size() > MAX_LINES) {
                errors.add(new ImportProblem(e.getValue().get(0), name(s) + " has more than " + MAX_LINES + " subjects in one term."));
                continue;
            }
            Optional<OutsideResult> existing = repo.findByStudentIdAndSessionNameAndTermNumber(k.student(), k.session(), k.term());
            List<Line> list = new ArrayList<>(lines.values());
            records.add(new ImportRecord(s.getAdmissionNumber(), name(s), k.session(), k.term(), list.size(),
                    (int) list.stream().filter(l -> l.mark() != null).count(), (int) list.stream().filter(Line::estimated).count(),
                    (int) list.stream().filter(l -> l.subjectId() == null).count(), existing.isPresent()));
            if (req.apply()) {
                String[] x = extra.get(k);
                OutsideResult r = existing.orElseGet(() -> OutsideResult.builder().tenantId(v.tenantId()).schoolId(v.schoolId())
                        .studentId(k.student()).createdAt(LocalDateTime.now()).createdBy(v.name()).build());
                if (existing.isPresent()) {
                    r.setUpdatedAt(LocalDateTime.now());
                    r.setUpdatedBy(v.name());
                }
                r.setSource(source);
                r.setSessionName(k.session());
                r.setTermNumber(k.term());
                r.setTermId(calendarTerm(v, k.session(), k.term()));
                r.setSchoolName(clip(x[0], 200));
                r.setClassName(clip(x[1], 60));
                r.setRemarks(clip(x[2], 600));
                r.setLines(list);
                repo.save(r);
                imported++;
            }
        }
        if (req.apply() && imported > 0) {
            events.audit(v.tenantId(), v.schoolId(), v.schoolId(), "Outside results", "Outside results", "Results imported",
                    imported + " learner-term result(s) imported (" + source.label() + ").", v.userId(), v.name(), v.role(),
                    AuditLogCategory.AUDIT_TRAIL);
        }
        return new ImportResult(req.apply(), table.size() - 1, (int) records.stream().map(ImportRecord::admissionNumber).distinct().count(),
                records, errors, warnings);
    }

    // ------------------------------------------------------------------ settings

    @Transactional(readOnly = true)
    public Settings settings(Viewer v) {
        ResultSettings s = settingsRepo.findBySchoolId(v.schoolId()).orElse(null);
        return new Settings(s == null ? ResultSettings.DEFAULT_MIN_TERMS : s.getMinTermsForSuggestion(), ResultSettings.DEFAULT_MIN_TERMS,
                s == null ? null : s.getUpdatedAt(), s == null ? null : s.getUpdatedBy(), canEdit(v));
    }

    @Transactional
    public Settings updateSettings(Viewer v, SettingsRequest req) {
        requireAdmin(v);
        Integer n = req.minTermsForSuggestion();
        if (n == null || n < 1 || n > 3) throw new BusinessException("Choose 1, 2 or 3 terms.");
        ResultSettings s = settingsRepo.findBySchoolId(v.schoolId()).orElseGet(() -> ResultSettings.builder()
                .tenantId(v.tenantId()).schoolId(v.schoolId()).build());
        s.setMinTermsForSuggestion(n);
        s.setUpdatedAt(LocalDateTime.now());
        s.setUpdatedBy(v.name());
        settingsRepo.save(s);
        return settings(v);
    }

    // ------------------------------------------------------------------ building

    private void fill(Viewer v, Student s, OutsideResult r, OutsideRequest req, String session, int term) {
        Scheme scheme = schemes.effective(s.getSchoolSection().name());
        List<LineRequest> in = req.lines() == null ? List.of() : req.lines();
        if (in.isEmpty()) throw new BusinessException("Add at least one subject.");
        if (in.size() > MAX_LINES) throw new BusinessException("At most " + MAX_LINES + " subjects in one term.");
        Map<UUID, SchoolSubject> offered = subjects.schoolSubjects().stream().collect(Collectors.toMap(SchoolSubject::id, Function.identity(), (a, b) -> a));
        Set<String> seen = new HashSet<>();
        List<Line> lines = new ArrayList<>();
        for (LineRequest l : in) {
            SchoolSubject subject = l.subjectId() == null ? null : offered.get(l.subjectId());
            if (l.subjectId() != null && subject == null) throw new BusinessException("One of the subjects is no longer at this school. Reload the page.");
            String name = subject != null ? subject.name() : blank(l.subjectName());
            if (name == null) throw new BusinessException("Every row needs a subject.");
            if (!seen.add(subject != null ? subject.id().toString() : norm(name))) throw new BusinessException(name + " is listed twice.");
            String grade = blank(l.grade());
            if (grade != null && scheme.bands().stream().noneMatch(b -> b.grade().equals(grade))) {
                throw new BusinessException(grade + " is not one of this school's grades. Reload the page.");
            }
            lines.add(line(subject == null ? null : subject.id(), name, l.score(), l.outOf(), blank(l.gradeText()), grade, scheme));
        }
        r.setSource(source(req.source()));
        r.setSessionName(session);
        r.setTermNumber(term);
        r.setTermId(calendarTerm(v, session, term));
        r.setSchoolName(clip(blank(req.schoolName()), 200));
        r.setClassName(clip(blank(req.className()), 60));
        r.setRemarks(clip(blank(req.remarks()), 600));
        String scan = blank(req.attachmentKey());
        if (scan != null && !scan.equals(r.getAttachmentKey())) {
            storage.requireOwnedObject(scan, v.tenantId(), v.schoolId(), com.school.attendance.storage.service.ImageCategory.RESULT_SCAN);
        }
        r.setAttachmentKey(scan);
        r.setLines(lines);
    }

    /** A subject's line: a mark out of 100 from score ÷ out of, else the middle of this school's grade. */
    static Line line(UUID subjectId, String name, BigDecimal score, BigDecimal outOf, String gradeText, String grade, Scheme scheme) {
        BigDecimal of = outOf == null ? BigDecimal.valueOf(100) : outOf;
        if (score != null) {
            if (of.signum() <= 0) throw new BusinessException(name + ": \"out of\" must be more than 0.");
            if (score.signum() < 0) throw new BusinessException(name + ": the score can't be below 0.");
            if (score.compareTo(of) > 0) throw new BusinessException(name + ": " + fmt(score) + " is more than it was out of (" + fmt(of) + ").");
            BigDecimal mark = score.multiply(BigDecimal.valueOf(100)).divide(of, 1, RoundingMode.HALF_UP);
            return new Line(subjectId, name, score, outOf, gradeText, null, mark, false);
        }
        if (grade != null) {
            Band b = scheme.bands().stream().filter(x -> x.grade().equals(grade)).findFirst()
                    .orElseThrow(() -> new BusinessException(grade + " is not one of this school's grades."));
            BigDecimal mid = BigDecimal.valueOf(b.min() + b.max()).divide(BigDecimal.valueOf(2), 1, RoundingMode.HALF_UP);
            return new Line(subjectId, name, null, outOf, gradeText, grade, mid, true);
        }
        if (gradeText != null) return new Line(subjectId, name, null, outOf, gradeText, null, null, false);
        throw new BusinessException(name + ": give the score, or the grade.");
    }

    private OutsideView view(OutsideResult r, Scheme scheme) {
        List<LineView> lines = new ArrayList<>();
        List<BigDecimal> marks = new ArrayList<>();
        for (Line l : r.getLines()) {
            Band b = l.mark() == null ? null : band(scheme, l.mark());
            if (l.mark() != null) marks.add(l.mark());
            lines.add(new LineView(l.subjectId(), l.subjectName(), l.subjectId() != null, l.score(), l.outOf(), l.gradeText(), l.mark(),
                    l.estimated(), b == null ? null : b.grade(), b == null ? null : b.remark(),
                    l.mark() == null ? null : l.mark().setScale(0, RoundingMode.HALF_UP).intValue() >= scheme.passMark(), l.mark() != null));
        }
        return new OutsideView(r.getId(), r.getSource().name(), r.getSource().label(), r.getSessionName(), r.getTermNumber(),
                termLabel(r.getTermNumber()), r.getTermId() != null, r.getSchoolName(), r.getClassName(), lines,
                ResultService.average(marks), marks.size(), (int) r.getLines().stream().filter(Line::estimated).count(),
                r.getRemarks(), r.getAttachmentKey(), r.getCreatedAt(), r.getCreatedBy(), r.getUpdatedAt(), r.getUpdatedBy());
    }

    private static Band band(Scheme scheme, BigDecimal mark) {
        int whole = mark.setScale(0, RoundingMode.HALF_UP).intValue();
        return scheme.bands().stream().filter(b -> whole >= b.min() && whole <= b.max()).findFirst().orElse(null);
    }

    private UUID calendarTerm(Viewer v, String session, int term) {
        List<AcademicSession> all = new ArrayList<>(sessions.findByScope(v.tenantId(), v.schoolId()));
        all.addAll(sessions.findByScope(v.tenantId(), null));
        for (AcademicSession s : all) {
            if (!session.equals(s.getName())) continue;
            for (AcademicTerm t : terms.findBySessionIdOrderBySequenceAsc(s.getId())) {
                if (t.getSequence() != null && t.getSequence() == term) return t.getId();
            }
        }
        return null;
    }

    private static SchoolSubject matchSubject(List<SchoolSubject> all, String section, String text) {
        String t = norm(text);
        List<SchoolSubject> mine = all.stream().filter(x -> section.equals(x.section())).toList();
        for (SchoolSubject s : mine) if (norm(s.name()).equals(t) || norm(s.code()).equals(t)) return s;
        String loose = t.replace("and", "").replace("&", "").replace(" ", "");
        for (SchoolSubject s : mine) {
            if (norm(s.name()).replace("and", "").replace("&", "").replace(" ", "").equals(loose)) return s;
        }
        return null;
    }

    // ------------------------------------------------------------------ small helpers

    /** "2025/2026", "2025/26", "2025-2026" → "2025/2026". */
    static String session(String text) {
        String t = text == null ? "" : text.trim();
        var m = SESSION.matcher(t);
        if (!m.find()) throw new BusinessException("Write the session like 2025/2026" + (t.isEmpty() ? "." : " (not \"" + t + "\")."));
        int start = Integer.parseInt(m.group(1));
        String end = m.group(2);
        int e = end.length() == 2 ? (start / 100) * 100 + Integer.parseInt(end) : Integer.parseInt(end);
        if (e != start + 1) throw new BusinessException("A session runs over two years in a row, like 2025/2026 (not \"" + t + "\").");
        return start + "/" + e;
    }

    static int term(Integer n) {
        if (n == null || n < 1 || n > 3) throw new BusinessException("Choose First, Second or Third Term.");
        return n;
    }

    /** "1", "1st", "First", "First Term", "Term 2", "third" → 1–3. */
    static int termFromText(String text) {
        String t = text == null ? "" : text.trim().toLowerCase(Locale.ROOT);
        if (t.matches(".*\\b(1|1st|first)\\b.*")) return 1;
        if (t.matches(".*\\b(2|2nd|second)\\b.*")) return 2;
        if (t.matches(".*\\b(3|3rd|third)\\b.*")) return 3;
        throw new BusinessException("The term should be 1, 2 or 3 (or First, Second, Third)" + (t.isEmpty() ? "." : ", not \"" + text.trim() + "\"."));
    }

    static String termLabel(int n) {
        return switch (n) { case 1 -> "First Term"; case 2 -> "Second Term"; default -> "Third Term"; };
    }

    private static Source source(String s) {
        if (s == null || s.isBlank()) return Source.PREVIOUS_SCHOOL;
        try {
            return Source.valueOf(s.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            throw new BusinessException("Unknown source: " + s);
        }
    }

    private static Map<String, Integer> header(List<String> row) {
        Map<String, Integer> col = new HashMap<>();
        for (int i = 0; i < row.size(); i++) {
            String h = row.get(i).toLowerCase(Locale.ROOT).replaceAll("[^a-z]", "");
            String key = h.startsWith("adm") || h.equals("regno") || h.equals("learnerid") || h.equals("studentid") ? "admission"
                    : h.startsWith("session") || h.equals("year") || h.equals("academicyear") ? "session"
                    : h.startsWith("term") ? "term"
                    : h.startsWith("subject") ? "subject"
                    : h.equals("outof") || h.equals("max") || h.equals("maximum") || h.equals("maxscore") || h.equals("obtainable") ? "outof"
                    : h.startsWith("score") || h.equals("mark") || h.equals("marks") || h.equals("total") || h.equals("totalscore") ? "score"
                    : h.startsWith("grade") ? "grade"
                    : h.startsWith("school") || h.equals("previousschool") ? "school"
                    : h.startsWith("class") ? "class"
                    : h.startsWith("remark") || h.startsWith("comment") ? "remarks" : null;
            if (key != null) col.putIfAbsent(key, i);
        }
        List<String> missing = new ArrayList<>();
        if (!col.containsKey("admission")) missing.add("admission number");
        if (!col.containsKey("session")) missing.add("session");
        if (!col.containsKey("term")) missing.add("term");
        if (!col.containsKey("subject")) missing.add("subject");
        if (!col.containsKey("score") && !col.containsKey("grade")) missing.add("score or grade");
        if (!missing.isEmpty()) throw new BusinessException("The file needs these columns: " + String.join(", ", missing) + ". Download the template to see the layout.");
        return col;
    }

    private static String cell(List<String> row, Map<String, Integer> col, String key) {
        Integer i = col.get(key);
        return i == null || i >= row.size() ? "" : row.get(i).trim();
    }

    private static BigDecimal number(String text, String what) {
        String t = text == null ? "" : text.trim().replace(",", "");
        if (t.isEmpty() || t.equals("-")) return null;
        try {
            return new BigDecimal(t);
        } catch (NumberFormatException e) {
            throw new BusinessException("The " + what + " \"" + text.trim() + "\" is not a number.");
        }
    }

    private static String fmt(BigDecimal n) {
        return n.stripTrailingZeros().toPlainString();
    }

    private static String norm(String s) {
        return s == null ? "" : s.trim().toLowerCase(Locale.ROOT).replaceAll("\\s+", " ");
    }

    private static String blank(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    private static String clip(String s, int max) {
        return s == null ? null : s.length() <= max ? s : s.substring(0, max);
    }

    private Student learner(Viewer v, UUID id) {
        return students.findByIdAndSchoolIdAndDeletedAtIsNull(id, v.schoolId())
                .orElseThrow(() -> new ResourceNotFoundException("Learner not found"));
    }

    private static boolean canEdit(Viewer v) {
        return "SCHOOL_ADMIN".equals(v.role());
    }

    private static void requireAdmin(Viewer v) {
        if (!canEdit(v)) throw new BusinessException("Only the School Admin enters results from outside this app.");
    }

    private static void requireLeader(Viewer v) {
        if (!v.supervisor()) throw new BusinessException("Only the School Admin, Principal or Head Teacher can see these.");
    }

    private void audit(Viewer v, Student s, OutsideResult r, String title) {
        events.audit(v.tenantId(), v.schoolId(), s.getId(), name(s), "Learner", title,
                name(s) + " · " + termLabel(r.getTermNumber()) + " " + r.getSessionName() + " (" + r.getSource().label() + ")",
                v.userId(), v.name(), v.role(), AuditLogCategory.AUDIT_TRAIL);
    }

    private static String name(Student s) {
        return s == null ? "" : ((s.getLastName() == null ? "" : s.getLastName()) + " " + (s.getFirstName() == null ? "" : s.getFirstName())).trim();
    }

    /** A small CSV reader: commas or semicolons, quoted fields, "" inside quotes, CRLF. */
    static final class Csv {
        static List<List<String>> parse(String text) {
            String t = text.startsWith("﻿") ? text.substring(1) : text;
            int nl = t.indexOf('\n');
            String first = nl < 0 ? t : t.substring(0, nl);
            char sep = first.chars().filter(c -> c == ';').count() > first.chars().filter(c -> c == ',').count() ? ';' : ',';
            List<List<String>> rows = new ArrayList<>();
            List<String> row = new ArrayList<>();
            StringBuilder cell = new StringBuilder();
            boolean quoted = false;
            for (int i = 0; i < t.length(); i++) {
                char c = t.charAt(i);
                if (quoted) {
                    if (c == '"' && i + 1 < t.length() && t.charAt(i + 1) == '"') { cell.append('"'); i++; }
                    else if (c == '"') quoted = false;
                    else cell.append(c);
                } else if (c == '"') quoted = true;
                else if (c == sep) { row.add(cell.toString()); cell.setLength(0); }
                else if (c == '\n' || c == '\r') {
                    if (c == '\r' && i + 1 < t.length() && t.charAt(i + 1) == '\n') i++;
                    row.add(cell.toString()); cell.setLength(0);
                    rows.add(row); row = new ArrayList<>();
                } else cell.append(c);
            }
            if (cell.length() > 0 || !row.isEmpty()) { row.add(cell.toString()); rows.add(row); }
            return rows;
        }
    }
}
