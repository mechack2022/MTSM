package com.school.attendance.result.service;

import com.school.attendance.assessment.entity.AssessmentScheme.Band;
import com.school.attendance.assessment.entity.AssessmentScheme.Component;
import com.school.attendance.assessment.entity.AssessmentScheme.RatingLevel;
import com.school.attendance.result.dto.ResultDtos.*;
import com.school.attendance.result.service.ReportTraits.Trait;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.Base64;
import java.util.List;
import java.util.Locale;

/**
 * The report card as XHTML for the PDF renderer: one A4 page per learner, laid out like a
 * Nigerian termly report (no positions). Only characters the PDF's standard fonts carry.
 */
final class ReportCardHtml {

    private ReportCardHtml() {}

    static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("d MMMM yyyy", Locale.ENGLISH);

    /** One learner's card. photo may be null. */
    record Card(LearnerResult learner, byte[] photo, String photoMime) {}

    record School(String name, String address) {}

    static String document(School school, ClassResult r, List<Card> cards, LocalDate nextTermStarts, boolean preview) {
        StringBuilder h = new StringBuilder(8192 * Math.max(1, cards.size()));
        h.append("<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<html xmlns=\"http://www.w3.org/1999/xhtml\"><head><meta charset=\"UTF-8\"/><title>")
                .append(esc(r.armName() + " " + r.term().name() + " report cards")).append("</title><style>").append(CSS).append("</style></head><body>");
        boolean first = true;
        for (Card c : cards) {
            h.append("<div class=\"page").append(first ? "" : " break").append("\">");
            first = false;
            if (preview) h.append("<div class=\"preview\">PREVIEW - NOT PUBLISHED</div>");
            card(h, school, r, c, nextTermStarts);
            h.append("</div>");
        }
        return h.append("</body></html>").toString();
    }

    private static void card(StringBuilder h, School school, ClassResult r, Card c, LocalDate next) {
        LearnerResult l = c.learner();
        boolean ratings = "RATINGS".equals(r.mode());

        // Header
        h.append("<table class=\"head\"><tr><td class=\"school\"><div class=\"sname\">").append(esc(school.name())).append("</div>");
        if (school.address() != null) h.append("<div class=\"addr\">").append(esc(school.address())).append("</div>");
        h.append("<div class=\"title\">").append(esc(r.term().name().toUpperCase(Locale.ENGLISH))).append(" REPORT CARD &#183; ")
                .append(esc(r.term().session())).append(" SESSION</div></td><td class=\"photo\">");
        if (c.photo() != null) {
            h.append("<img src=\"data:").append(c.photoMime()).append(";base64,").append(Base64.getEncoder().encodeToString(c.photo())).append("\"/>");
        } else {
            h.append("<div class=\"nophoto\">").append(esc(initials(l.name()))).append("</div>");
        }
        h.append("</td></tr></table>");

        // Learner details
        Attendance a = l.attendance();
        h.append("<table class=\"info\"><tr>")
                .append(cell("Name", l.name(), true)).append(cell("Admission no.", nz(l.admissionNumber()), false))
                .append(cell("Class", r.armName(), false)).append(cell("Gender", gender(l.gender()), false)).append("</tr><tr>")
                .append(cell("Section", r.sectionLabel(), false)).append(cell("Learners in class", String.valueOf(r.learners().size()), false))
                .append(cell("Attendance", a.marked() == 0 ? "-" : (a.present() + a.late()) + " of " + a.marked() + " days (" + a.rate() + "%)", false))
                .append(cell("Next term begins", next == null ? "To be announced" : next.format(DATE), false))
                .append("</tr></table>");

        // Subjects
        h.append("<table class=\"grid\"><thead><tr><th class=\"left\">Subject</th>");
        if (ratings) {
            h.append("<th class=\"left\">Rating</th><th class=\"left\">Comment</th>");
        } else {
            for (Component comp : r.components()) h.append("<th>").append(esc(comp.name())).append("<br/><span class=\"sub\">/").append(comp.maxScore()).append("</span></th>");
            h.append("<th>Total<br/><span class=\"sub\">/100</span></th><th>Grade</th><th class=\"left\">Remark</th><th>Class avg.</th><th>Highest</th><th>Lowest</th>");
        }
        h.append("</tr></thead><tbody>");
        for (SubjectColumn s : r.subjects()) {
            SubjectResult x = l.subjects().get(s.subjectId());
            h.append("<tr><td class=\"left\">").append(esc(s.name())).append("</td>");
            if (x != null && x.exempt()) {
                h.append("<td class=\"left muted\" colspan=\"").append(ratings ? 2 : r.components().size() + 6).append("\">Does not take this subject</td></tr>");
                continue;
            }
            if (ratings) {
                h.append("<td class=\"left\">").append(esc(levelLabel(r.ratingLevels(), x == null ? null : x.rating()))).append("</td><td class=\"left\">")
                        .append(esc(x == null || x.comment() == null ? "" : x.comment())).append("</td></tr>");
                continue;
            }
            for (Component comp : r.components()) {
                String v = x == null ? "-" : x.absent().contains(comp.code()) ? "ABS" : num(x.scores().get(comp.code()));
                h.append("<td>").append(v).append("</td>");
            }
            boolean done = x != null && x.complete();
            boolean fail = done && Boolean.FALSE.equals(x.passed());
            h.append("<td class=\"b").append(fail ? " fail" : "").append("\">").append(done ? num(x.total()) : "-").append("</td>")
                    .append("<td class=\"b").append(fail ? " fail" : "").append("\">").append(done ? esc(x.grade()) : "-").append("</td>")
                    .append("<td class=\"left\">").append(done ? esc(nz(x.remark())) : "").append("</td>")
                    .append("<td class=\"muted\">").append(num(s.average())).append("</td><td class=\"muted\">").append(num(s.highest()))
                    .append("</td><td class=\"muted\">").append(num(s.lowest())).append("</td></tr>");
        }
        h.append("</tbody></table>");

        // Summary
        if (!ratings) {
            h.append("<table class=\"summary\"><tr>")
                    .append(cell("Total score", num(l.total()) + " of " + (l.taken() * 100), true))
                    .append(cell("Average", num(l.average()), true))
                    .append(cell("Subjects passed", l.passed() + " of " + l.taken(), false))
                    .append(cell("Class average", num(r.classAverage()), false))
                    .append("</tr></table>");
        }

        // Ratings
        h.append("<table class=\"twin\"><tr><td>");
        traits(h, r, l, ReportTraits.AFFECTIVE, "Behaviour");
        h.append("</td><td>");
        traits(h, r, l, ReportTraits.PSYCHOMOTOR, "Skills");
        h.append("<div class=\"scale\">5 Excellent &#183; 4 Very good &#183; 3 Good &#183; 2 Fair &#183; 1 Poor</div></td></tr></table>");

        // Remarks and signatures
        String head = "SENIOR_SECONDARY".equals(r.section()) || "JUNIOR_SECONDARY".equals(r.section()) ? "Principal" : "Head Teacher";
        h.append("<table class=\"remarks\"><tr><td><div class=\"lbl\">Class teacher's remark").append(r.classTeacher() == null ? "" : " (" + esc(r.classTeacher()) + ")")
                .append("</div><div class=\"rmk\">").append(esc(nz(l.classTeacherRemark()))).append("</div><div class=\"sign\">Signature</div></td>")
                .append("<td><div class=\"lbl\">").append(head).append("'s remark</div><div class=\"rmk\">").append(esc(nz(l.headRemark())))
                .append("</div><div class=\"sign\">Signature &amp; stamp</div></td></tr></table>");

        // Grade key and footer
        if (!ratings && !r.bands().isEmpty()) {
            h.append("<div class=\"key\"><b>Grades:</b> ");
            for (Band b : r.bands()) h.append("<b>").append(esc(b.grade())).append("</b> ").append(b.min()).append("-").append(b.max()).append(" ").append(esc(b.remark())).append(" &#160; ");
            h.append("&#183; Pass mark ").append(r.passMark()).append(" &#183; ABS = absent (counts as 0)</div>");
        }
        h.append("<div class=\"foot\">").append(r.published() && r.publishedAt() != null
                ? "Results published " + esc(r.publishedAt().toLocalDate().format(DATE)) + (r.publishedBy() == null ? "" : " by " + esc(r.publishedBy()))
                : "Not yet published").append("</div>");
    }

    private static void traits(StringBuilder h, ClassResult r, LearnerResult l, String group, String title) {
        h.append("<table class=\"traits\"><colgroup><col style=\"width:60%\"/><col style=\"width:8%\"/><col style=\"width:8%\"/><col style=\"width:8%\"/><col style=\"width:8%\"/><col style=\"width:8%\"/></colgroup><thead><tr><th class=\"left\">").append(title).append("</th><th>1</th><th>2</th><th>3</th><th>4</th><th>5</th></tr></thead><tbody>");
        for (Trait t : r.traits()) {
            if (!t.group().equals(group)) continue;
            Integer v = l.traits() == null ? null : l.traits().get(t.code());
            h.append("<tr><td class=\"left\">").append(esc(t.label())).append("</td>");
            for (int n = 1; n <= 5; n++) h.append("<td>").append(v != null && v == n ? "<span class=\"tick\">X</span>" : "").append("</td>");
            h.append("</tr>");
        }
        h.append("</tbody></table>");
    }

    private static String cell(String label, String value, boolean strong) {
        return "<td><div class=\"lbl\">" + esc(label) + "</div><div class=\"" + (strong ? "val strong" : "val") + "\">" + esc(value) + "</div></td>";
    }

    private static String levelLabel(List<RatingLevel> levels, String code) {
        if (code == null) return "-";
        return levels.stream().filter(x -> code.equals(x.code())).map(RatingLevel::label).findFirst().orElse(code);
    }

    static String num(BigDecimal n) {
        if (n == null) return "-";
        BigDecimal s = n.stripTrailingZeros();
        return s.scale() <= 0 ? s.toBigInteger().toString() : n.setScale(1, java.math.RoundingMode.HALF_UP).toPlainString();
    }

    private static String gender(String g) {
        return g == null || g.isBlank() ? "-" : g.substring(0, 1).toUpperCase(Locale.ENGLISH) + g.substring(1).toLowerCase(Locale.ENGLISH);
    }

    private static String initials(String name) {
        StringBuilder b = new StringBuilder();
        for (String p : name.split("\\s+")) if (!p.isEmpty() && b.length() < 2) b.append(Character.toUpperCase(p.charAt(0)));
        return b.toString();
    }

    private static String nz(String s) {
        return s == null ? "" : s;
    }

    /** XML-escapes, and swaps characters the standard PDF fonts lack for close ones. */
    static String esc(String s) {
        if (s == null) return "";
        StringBuilder b = new StringBuilder(s.length());
        for (char ch : s.toCharArray()) {
            switch (ch) {
                case '&' -> b.append("&amp;");
                case '<' -> b.append("&lt;");
                case '>' -> b.append("&gt;");
                case '"' -> b.append("&quot;");
                case '‘', '’' -> b.append('\'');
                case '“', '”' -> b.append("&quot;");
                case '–', '—' -> b.append('-');
                case '…' -> b.append("...");
                default -> {
                    if (ch < 0x20 && ch != '\n' && ch != '\t') continue;
                    if (ch > 0xFF) b.append('?');
                    else b.append(ch);
                }
            }
        }
        return b.toString();
    }

    private static final String CSS = """
            @page { size: A4; margin: 11mm 11mm 10mm 11mm; }
            body { font-family: Helvetica, Arial, sans-serif; font-size: 8.6pt; color: #0f172a; }
            .page { position: relative; }
            .break { page-break-before: always; }
            .preview { position: absolute; top: 95mm; left: 0; right: 0; text-align: center; font-size: 34pt; font-weight: bold; color: #e2e8f0; z-index: -1; }
            table { border-collapse: collapse; width: 100%; }
            .head { border-bottom: 2px solid #1d4ed8; }
            .head td { vertical-align: top; padding-bottom: 6px; }
            .sname { font-size: 17pt; font-weight: bold; color: #1e3a8a; }
            .addr { font-size: 8.5pt; color: #475569; margin-top: 2px; }
            .title { margin-top: 6px; font-size: 10pt; font-weight: bold; letter-spacing: 1px; color: #0f172a; }
            .photo { width: 26mm; text-align: right; }
            .photo img { width: 24mm; height: 28mm; border: 1px solid #cbd5e1; }
            .nophoto { width: 24mm; height: 28mm; border: 1px solid #cbd5e1; background: #f1f5f9; color: #94a3b8; font-size: 18pt; font-weight: bold; text-align: center; line-height: 28mm; margin-left: auto; }
            .info { margin-top: 8px; border: 1px solid #cbd5e1; }
            .info td, .summary td { border: 1px solid #e2e8f0; padding: 3px 6px; width: 25%; vertical-align: top; }
            .lbl { font-size: 6.8pt; font-weight: bold; text-transform: uppercase; color: #64748b; letter-spacing: 0.4px; }
            .val { font-size: 9pt; }
            .strong { font-weight: bold; }
            .grid { margin-top: 8px; }
            .grid th { background: #1e3a8a; color: #ffffff; font-size: 7.4pt; padding: 4px 3px; text-align: center; border: 1px solid #1e3a8a; }
            .grid td { border: 1px solid #cbd5e1; padding: 3.2px 4px; text-align: center; }
            .grid tbody tr:nth-child(even) td { background: #f8fafc; }
            .left { text-align: left !important; }
            .sub { font-weight: normal; font-size: 6.5pt; }
            .b { font-weight: bold; }
            .fail { color: #b91c1c; }
            .muted { color: #64748b; }
            .summary { margin-top: 6px; }
            .twin { margin-top: 8px; }
            .twin > tbody > tr > td, .twin > tr > td { width: 50%; vertical-align: top; padding: 0; }
            .twin > tbody > tr > td:first-child, .twin > tr > td:first-child { padding-right: 4mm; }
            .traits { table-layout: fixed; }
            .traits th { background: #e2e8f0; font-size: 7.2pt; padding: 3px; border: 1px solid #cbd5e1; text-align: center; }
            .traits td { border: 1px solid #e2e8f0; padding: 2.2px 4px; text-align: center; font-size: 8pt; }
            .tick { font-weight: bold; color: #1d4ed8; }
            .scale { font-size: 6.8pt; color: #64748b; margin-top: 3px; }
            .remarks { margin-top: 8px; }
            .remarks td { border: 1px solid #cbd5e1; padding: 5px 6px; width: 50%; vertical-align: top; }
            .rmk { min-height: 11mm; font-size: 9pt; margin-top: 2px; }
            .sign { margin-top: 8mm; border-top: 1px solid #94a3b8; width: 45mm; font-size: 6.8pt; color: #64748b; padding-top: 1px; }
            .key { margin-top: 6px; font-size: 7pt; color: #334155; }
            .foot { margin-top: 4px; font-size: 6.8pt; color: #94a3b8; }
            """;
}
