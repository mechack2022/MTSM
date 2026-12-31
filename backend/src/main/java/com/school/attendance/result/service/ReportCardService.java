package com.school.attendance.result.service;

import com.school.attendance.academiccalendar.service.CalendarScope;
import com.openhtmltopdf.pdfboxout.PdfRendererBuilder;
import com.school.attendance.academiccalendar.entity.AcademicSession;
import com.school.attendance.academiccalendar.entity.AcademicTerm;
import com.school.attendance.academiccalendar.repository.AcademicTermRepository;
import com.school.attendance.attendance.service.AttendanceEvents;
import com.school.attendance.attendance.service.StudentAttendanceService.Viewer;
import com.school.attendance.audit.enums.AuditLogCategory;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.common.exception.ResourceNotFoundException;
import com.school.attendance.email.service.EmailService;
import com.school.attendance.result.dto.ResultDtos.ClassResult;
import com.school.attendance.result.dto.ResultDtos.LearnerResult;
import com.school.attendance.result.entity.ReportCardDelivery;
import com.school.attendance.result.repository.ReportCardDeliveryRepository;
import com.school.attendance.school.repository.SchoolRepository;
import com.school.attendance.storage.service.StorageService;
import com.school.attendance.student.entity.Student;
import com.school.attendance.student.repository.StudentRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.ByteArrayOutputStream;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Report cards as PDF, built from a class's term results: one learner's, or the whole class in
 * one file for printing. Before the results are published a card is a preview (watermarked);
 * only published cards can be emailed, each to the learner's primary guardian (else another
 * linked guardian with an email). Every email sent or failed is recorded.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ReportCardService {

    static final long MAX_PHOTO_BYTES = 2 * 1024 * 1024;

    private final ResultService results;
    private final PublishedResults published;
    private final SchoolRepository schools;
    private final StudentRepository students;
    private final StorageService storage;
    private final CalendarScope calendarScope;
    private final AcademicTermRepository terms;
    private final ReportCardDeliveryRepository deliveries;
    private final EmailService email;
    private final AttendanceEvents events;

    public record Pdf(String fileName, byte[] bytes) {}

    public record LearnerDelivery(UUID studentId, String name, String admissionNumber, String guardianName, String guardianEmail,
                                  String lastStatus, LocalDateTime lastSentAt, String lastSentTo, String lastError) {}

    public record Deliveries(boolean published, boolean canEmail, List<LearnerDelivery> learners) {}

    public record EmailRequest(List<UUID> studentIds) {}

    /** optedOut: learners whose main guardian turned report card emails off; they open it in the app. */
    public record EmailResult(int sent, int failed, List<String> noEmail, List<String> optedOut, List<String> failures, Deliveries deliveries) {}

    // ------------------------------------------------------------------ PDFs

    @Transactional(readOnly = true)
    public Pdf pdf(Viewer v, UUID termId, UUID armId, UUID studentId) {
        ClassResult r = results.classResult(v, termId, armId);
        List<LearnerResult> who = studentId == null ? r.learners()
                : r.learners().stream().filter(l -> l.studentId().equals(studentId)).toList();
        if (who.isEmpty()) throw new BusinessException(studentId == null ? "There are no learners in this class." : "That learner is not in this class.");
        if (r.subjects().isEmpty()) throw new BusinessException("This class takes no subjects, so there is no report card yet.");
        byte[] bytes = render(v, r, who);
        String name = studentId == null ? baseName(r) + "-report-cards.pdf" : learnerFile(r, who.get(0));
        return new Pdf(name, bytes);
    }

    /** One learner's published card, for their parent (the caller checks it is their child). Not published = not found. */
    @Transactional(readOnly = true)
    public Pdf publishedPdf(Student s, UUID termId) {
        ClassResult r = published.of(s, termId).orElseThrow(() -> new ResourceNotFoundException("Report card not found"));
        LearnerResult l = r.learners().stream().filter(x -> x.studentId().equals(s.getId())).findFirst().orElseThrow();
        return new Pdf(learnerFile(r, l), render(new Viewer(s.getTenantId(), s.getSchoolId(), null, null, null, false), r, List.of(l)));
    }

    private static String baseName(ClassResult r) {
        return (r.armName() + " " + r.term().name() + " " + r.term().session()).replaceAll("[^A-Za-z0-9]+", "-");
    }

    private static String learnerFile(ClassResult r, LearnerResult l) {
        return baseName(r) + "-" + l.name().replaceAll("[^A-Za-z0-9]+", "-") + ".pdf";
    }

    // ------------------------------------------------------------------ email

    @Transactional(readOnly = true)
    public Deliveries deliveries(Viewer v, UUID termId, UUID armId) {
        ClassResult r = results.classResult(v, termId, armId);
        return deliveries(v, r);
    }

    @Transactional
    public EmailResult emailGuardians(Viewer v, UUID termId, UUID armId, EmailRequest req) {
        if (!v.supervisor()) throw new BusinessException("Only the Head Teacher, Principal or School Admin sends report cards.");
        ClassResult r = results.classResult(v, termId, armId);
        if (!r.published()) throw new BusinessException("Publish " + r.armName() + "'s results first. Only published report cards are emailed.");
        Set<UUID> only = req == null || req.studentIds() == null || req.studentIds().isEmpty() ? null : new HashSet<>(req.studentIds());
        String school = schools.findById(v.schoolId()).map(s -> s.getName().trim()).orElse("The school");

        int sent = 0;
        List<String> noEmail = new ArrayList<>();
        List<String> optedOut = new ArrayList<>();
        List<String> failures = new ArrayList<>();
        for (LearnerResult l : r.learners()) {
            if (only != null && !only.contains(l.studentId())) continue;
            List<Object[]> contacts = deliveries.guardianEmails(l.studentId());
            if (contacts.isEmpty()) {
                noEmail.add(l.name());
                continue;
            }
            if (Boolean.FALSE.equals(contacts.get(0)[3])) {
                optedOut.add(l.name());
                continue;
            }
            String to = (String) contacts.get(0)[0];
            String guardian = (String) contacts.get(0)[1];
            String first = l.name().contains(" ") ? l.name().substring(l.name().indexOf(' ') + 1) : l.name();
            ReportCardDelivery d = ReportCardDelivery.builder().tenantId(v.tenantId()).schoolId(v.schoolId()).termId(r.term().id())
                    .classArmId(r.armId()).studentId(l.studentId()).email(to).sentAt(LocalDateTime.now()).sentBy(v.name()).build();
            try {
                byte[] pdf = render(v, r, List.of(l));
                email.sendWithAttachment(to, first + "'s report card, " + r.term().name() + " " + r.term().session(),
                        "Dear " + (guardian == null ? "Parent/Guardian" : guardian) + ",\n\n"
                                + "Please find attached " + first + "'s report card for " + r.term().name() + ", " + r.term().session()
                                + " session (" + r.armName() + ").\n\n"
                                + "If you have any questions about it, please contact the class teacher or the school office.\n\n"
                                + school + "\n",
                        (l.name() + " " + r.term().name() + " " + r.term().session()).replaceAll("[^A-Za-z0-9]+", "-") + ".pdf", pdf, "application/pdf");
                d.setStatus("SENT");
                sent++;
            } catch (Exception e) {
                log.warn("Report card email to {} failed: {}", to, e.getMessage());
                d.setStatus("FAILED");
                String msg = e.getMessage() == null ? "Could not send" : e.getMessage();
                d.setError(msg.length() > 300 ? msg.substring(0, 300) : msg);
                failures.add(l.name());
            }
            deliveries.save(d);
        }
        if (sent + failures.size() > 0) {
            events.audit(v.tenantId(), v.schoolId(), r.armId(), r.armName() + " · " + r.term().name(), "Report cards", "Report cards emailed",
                    sent + " sent, " + failures.size() + " failed, " + noEmail.size() + " without a guardian email, " + optedOut.size() + " turned these emails off (" + r.armName() + ", "
                            + r.term().name() + " " + r.term().session() + ").", v.userId(), v.name(), v.role(), AuditLogCategory.AUDIT_TRAIL);
        }
        return new EmailResult(sent, failures.size(), noEmail, optedOut, failures, deliveries(v, r));
    }

    private Deliveries deliveries(Viewer v, ClassResult r) {
        Map<UUID, ReportCardDelivery> last = new HashMap<>();
        for (ReportCardDelivery d : deliveries.findByTermIdAndClassArmIdOrderBySentAtDesc(r.term().id(), r.armId())) {
            last.putIfAbsent(d.getStudentId(), d);
        }
        List<LearnerDelivery> out = new ArrayList<>();
        for (LearnerResult l : r.learners()) {
            List<Object[]> c = deliveries.guardianEmails(l.studentId());
            ReportCardDelivery d = last.get(l.studentId());
            out.add(new LearnerDelivery(l.studentId(), l.name(), l.admissionNumber(), c.isEmpty() ? null : (String) c.get(0)[1],
                    c.isEmpty() ? null : (String) c.get(0)[0], d == null ? null : d.getStatus(), d == null ? null : d.getSentAt(),
                    d == null ? null : d.getEmail(), d == null ? null : d.getError()));
        }
        return new Deliveries(r.published(), r.published() && v.supervisor(), out);
    }

    // ------------------------------------------------------------------ rendering

    private byte[] render(Viewer v, ClassResult r, List<LearnerResult> who) {
        var school = schools.findById(v.schoolId()).orElse(null);
        ReportCardHtml.School s = new ReportCardHtml.School(school == null ? "School" : school.getName().trim(),
                school == null || school.getPhysicalAddress() == null || school.getPhysicalAddress().isBlank() ? null : school.getPhysicalAddress().trim());
        Map<UUID, Student> byId = students.findAllById(who.stream().map(LearnerResult::studentId).toList()).stream()
                .collect(Collectors.toMap(Student::getId, Function.identity()));
        List<ReportCardHtml.Card> cards = new ArrayList<>();
        for (LearnerResult l : who) {
            Student st = byId.get(l.studentId());
            byte[] photo = st == null ? null : storage.readOrNull(st.getPhotoKey(), MAX_PHOTO_BYTES);
            if (photo != null && "image/webp".equals(mime(photo))) photo = null; // the PDF renderer can't draw WebP: initials instead
            cards.add(new ReportCardHtml.Card(l, photo, photo == null ? null : mime(photo)));
        }
        String html = ReportCardHtml.document(s, r, cards, nextTermStarts(v.tenantId(), v.schoolId(), r.term().end()), !r.published());
        try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            PdfRendererBuilder b = new PdfRendererBuilder();
            b.useFastMode();
            b.withHtmlContent(html, null);
            b.toStream(out);
            b.run();
            return out.toByteArray();
        } catch (Exception e) {
            log.error("Report card PDF failed for {}: {}", r.armName(), e.getMessage(), e);
            throw new BusinessException("The report card could not be made. Try again, or tell the administrator.");
        }
    }

    /** The first day of the next term in the calendar (this session's next term, else the next session's first). */
    public LocalDate nextTermStarts(UUID tenantId, UUID schoolId, LocalDate after) {
        List<AcademicSession> all = calendarScope.sessionsFor(tenantId, schoolId);
        if (all.isEmpty()) return null;
        return terms.findBySessionIdInOrderBySequenceAsc(all.stream().map(AcademicSession::getId).toList()).stream()
                .map(AcademicTerm::getStartDate).filter(d -> d != null && d.isAfter(after)).min(Comparator.naturalOrder()).orElse(null);
    }

    private static String mime(byte[] b) {
        if (b.length > 3 && (b[0] & 0xFF) == 0x89 && b[1] == 'P') return "image/png";
        if (b.length > 12 && b[8] == 'W' && b[9] == 'E') return "image/webp";
        return "image/jpeg";
    }
}
