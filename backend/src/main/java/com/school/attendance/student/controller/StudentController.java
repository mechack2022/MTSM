package com.school.attendance.student.controller;

import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.student.dto.EnrollStudentRequest;
import com.school.attendance.student.dto.StudentActionRequests;
import com.school.attendance.student.dto.StudentHistoryResponse;
import com.school.attendance.student.dto.StudentResponse;
import com.school.attendance.student.dto.StudentResponse.GuardianSummary;
import com.school.attendance.student.dto.UpdateStudentRequest;
import com.school.attendance.student.service.Actor;
import com.school.attendance.student.service.StudentGuardianService;
import com.school.attendance.student.service.StudentService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

/**
 * Learner records.
 *
 * <ul>
 *   <li>View: school leadership and teachers.</li>
 *   <li>Enroll, edit profile, change class, archive/restore: School Admin, Principal, Head Teacher.
 *       Identity corrections inside an edit need a School Admin (checked in the service).</li>
 *   <li>Guardians: School Admin and Principal.</li>
 *   <li>Delete (mistaken enrolment only): School Admin.</li>
 * </ul>
 */
@RestController
@RequestMapping("/api/v1/students")
@RequiredArgsConstructor
public class StudentController {

    // The whole school's learners. Teachers see their own class's learners through /api/v1/teacher.
    private static final String VIEW = "hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'HEAD_TEACHER')";
    private static final String MANAGE = "hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'HEAD_TEACHER')";
    private static final String GUARDIANS = "hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL')";
    private static final String ADMIN = "hasRole('SCHOOL_ADMIN')";

    private final StudentService studentService;
    private final com.school.attendance.student.service.DirectEnrolmentService directEnrolments;
    private final com.school.attendance.student.service.LeavingNoticeService leavingNotices;
    private final StudentGuardianService guardianService;
    private final com.school.attendance.student.service.StudentImportService importService;

    /**
     * Learner Directory › Import learners: a CSV file with one learner per row, in any of the
     * school's classes. {@code check=true} saves nothing and lists every row's problems; without it
     * the good rows are enrolled. Guardian logins are emailed only with {@code sendGuardianLogins}.
     */
    @PostMapping(value = "/import", consumes = org.springframework.http.MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize(MANAGE)
    public com.school.attendance.student.service.StudentImportService.Result importLearners(
            @RequestParam("file") org.springframework.web.multipart.MultipartFile file,
            @RequestParam(defaultValue = "true") boolean check,
            @RequestParam(defaultValue = "false") boolean sendGuardianLogins,
            @AuthenticationPrincipal Jwt jwt) throws java.io.IOException {
        if (file == null || file.isEmpty()) throw new BusinessException("Choose a CSV file.");
        if (file.getSize() > 3 * 1024 * 1024) throw new BusinessException("The file is larger than 3 MB.");
        return importService.run(school(jwt), claim(jwt, "tenant_id"), actor(jwt), role(), file.getBytes(), !check, sendGuardianLogins);
    }

    public record SendLogins(List<UUID> studentIds) {}

    /** Emails the held-back guardian logins of these learners' guardians (one email per parent). */
    @PostMapping("/guardian-logins/send")
    @PreAuthorize(MANAGE)
    public StudentGuardianService.LoginsSent sendGuardianLogins(@RequestBody SendLogins body, @AuthenticationPrincipal Jwt jwt) {
        return guardianService.sendPendingLogins(body == null ? List.of() : body.studentIds(), school(jwt), actor(jwt));
    }

    /** Enrolls a learner and creates (or links) the primary guardian's account. */
    @PostMapping
    @PreAuthorize(MANAGE)
    public ResponseEntity<StudentResponse> enroll(@Valid @RequestBody EnrollStudentRequest request,
                                                  @AuthenticationPrincipal Jwt jwt) {
        StudentResponse response = studentService.enroll(school(jwt), claim(jwt, "tenant_id"), actor(jwt), request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping
    @PreAuthorize(VIEW)
    public List<StudentResponse> list(@RequestParam(defaultValue = "false") boolean includeArchived,
                                      @AuthenticationPrincipal Jwt jwt) {
        return studentService.list(school(jwt), includeArchived);
    }

    @GetMapping("/{id}")
    @PreAuthorize(VIEW)
    public StudentResponse get(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
        return studentService.get(id, school(jwt));
    }

    @GetMapping("/{id}/history")
    @PreAuthorize(VIEW)
    public List<StudentHistoryResponse> history(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
        return studentService.history(id, school(jwt));
    }

    @PutMapping("/{id}")
    @PreAuthorize(MANAGE)
    public StudentResponse update(@PathVariable UUID id, @Valid @RequestBody UpdateStudentRequest request,
                                  @AuthenticationPrincipal Jwt jwt) {
        return studentService.update(id, school(jwt), request, actor(jwt));
    }

    @PostMapping("/{id}/class-arm")
    @PreAuthorize(MANAGE)
    public StudentResponse changeClassArm(@PathVariable UUID id, @Valid @RequestBody StudentActionRequests.ChangeClassArm request,
                                          @AuthenticationPrincipal Jwt jwt) {
        return studentService.changeClassArm(id, school(jwt), request, actor(jwt));
    }

    public record ClassStart(java.time.LocalDate date, String reason) {}

    /** An existing learner's "in class since": registers and figures count from that day (this term only). */
    @PutMapping("/{id}/class-start")
    @PreAuthorize(MANAGE)
    public StudentResponse changeClassStart(@PathVariable UUID id, @RequestBody ClassStart body, @AuthenticationPrincipal Jwt jwt) {
        return studentService.changeClassStart(id, school(jwt), body == null ? null : body.date(), body == null ? null : body.reason(), actor(jwt));
    }

    @PostMapping("/{id}/archive")
    @PreAuthorize(MANAGE)
    public StudentResponse archive(@PathVariable UUID id, @Valid @RequestBody StudentActionRequests.Archive request,
                                   @AuthenticationPrincipal Jwt jwt) {
        return studentService.archive(id, school(jwt), request, actor(jwt));
    }

    @PostMapping("/{id}/restore")
    @PreAuthorize(MANAGE)
    public StudentResponse restore(@PathVariable UUID id, @Valid @RequestBody(required = false) StudentActionRequests.Restore request,
                                   @AuthenticationPrincipal Jwt jwt) {
        return studentService.restore(id, school(jwt), request == null ? new StudentActionRequests.Restore() : request, actor(jwt));
    }

    /** Body carries the reason (DELETE with a body is fine for our axios client). */
    @DeleteMapping("/{id}")
    @PreAuthorize(ADMIN)
    public ResponseEntity<Void> delete(@PathVariable UUID id, @Valid @RequestBody StudentActionRequests.Delete request,
                                       @AuthenticationPrincipal Jwt jwt) {
        studentService.delete(id, school(jwt), request, actor(jwt));
        return ResponseEntity.noContent().build();
    }

    // ---- Guardians -----------------------------------------------------------

    /** Current guardians first, then removed ones (history). */
    @GetMapping("/{id}/guardians")
    @PreAuthorize(VIEW)
    public List<GuardianSummary> guardians(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
        return guardianService.list(id, school(jwt));
    }

    @PostMapping("/{id}/guardians")
    @PreAuthorize(GUARDIANS)
    public ResponseEntity<GuardianSummary> addGuardian(@PathVariable UUID id, @Valid @RequestBody StudentActionRequests.AddGuardian request,
                                                       @AuthenticationPrincipal Jwt jwt) {
        return ResponseEntity.status(HttpStatus.CREATED).body(guardianService.add(id, school(jwt), request, actor(jwt)));
    }

    @PostMapping("/{id}/guardians/{linkId}/replace")
    @PreAuthorize(GUARDIANS)
    public GuardianSummary replaceGuardian(@PathVariable UUID id, @PathVariable UUID linkId,
                                           @Valid @RequestBody StudentActionRequests.ReplaceGuardian request,
                                           @AuthenticationPrincipal Jwt jwt) {
        return guardianService.replace(id, linkId, school(jwt), request, actor(jwt));
    }

    @PostMapping("/{id}/guardians/{linkId}/primary")
    @PreAuthorize(GUARDIANS)
    public ResponseEntity<Void> makePrimary(@PathVariable UUID id, @PathVariable UUID linkId, @AuthenticationPrincipal Jwt jwt) {
        guardianService.makePrimary(id, linkId, school(jwt), actor(jwt));
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/{id}/guardians/{linkId}")
    @PreAuthorize(GUARDIANS)
    public GuardianSummary updateGuardianLink(@PathVariable UUID id, @PathVariable UUID linkId,
                                              @Valid @RequestBody StudentActionRequests.UpdateGuardianLink request,
                                              @AuthenticationPrincipal Jwt jwt) {
        return guardianService.updateRelationship(id, linkId, school(jwt), request, actor(jwt));
    }

    @PutMapping("/{id}/guardians/{linkId}/contact")
    @PreAuthorize(GUARDIANS)
    public GuardianSummary updateGuardianContact(@PathVariable UUID id, @PathVariable UUID linkId,
                                                 @Valid @RequestBody StudentActionRequests.UpdateGuardianContact request,
                                                 @AuthenticationPrincipal Jwt jwt) {
        return guardianService.updateContact(id, linkId, school(jwt), request, actor(jwt));
    }

    @DeleteMapping("/{id}/guardians/{linkId}")
    @PreAuthorize(GUARDIANS)
    public ResponseEntity<Void> removeGuardian(@PathVariable UUID id, @PathVariable UUID linkId,
                                               @Valid @RequestBody StudentActionRequests.UnlinkGuardian request,
                                               @AuthenticationPrincipal Jwt jwt) {
        guardianService.remove(id, linkId, school(jwt), request, actor(jwt));
        return ResponseEntity.noContent().build();
    }

    // -------------------------------------------------------------------------

    private static UUID school(Jwt jwt) {
        return claim(jwt, "school_id");
    }

    private static UUID claim(Jwt jwt, String name) {
        String value = jwt.getClaimAsString(name);
        if (value == null || value.isBlank()) {
            throw new BusinessException("Missing " + name + " in your session. Sign in with a school account.");
        }
        return UUID.fromString(value);
    }

    /**
     * Learners who joined without admissions, enrolled between {@code from} and {@code to}.
     * Tenant admin: every school of the tenant. School leaders: their own school.
     */
    /** Parents' reports that a learner has left this school, still to be handled. */
    @GetMapping("/leaving-notices")
    @PreAuthorize(VIEW)
    public List<com.school.attendance.student.service.LeavingNoticeService.Notice> leavingNotices(@AuthenticationPrincipal Jwt jwt) {
        return leavingNotices.open(school(jwt));
    }

    public record DismissNotice(String note) {}

    /** The learner hasn't left (archiving them closes the notice instead). */
    @PostMapping("/leaving-notices/{id}/dismiss")
    @PreAuthorize(MANAGE)
    public ResponseEntity<Void> dismissLeavingNotice(@PathVariable UUID id, @RequestBody DismissNotice body, @AuthenticationPrincipal Jwt jwt) {
        leavingNotices.dismiss(id, school(jwt), body == null ? null : body.note(), actor(jwt).userId());
        return ResponseEntity.noContent().build();
    }

    /** Learners of this school who may be the one being enrolled (enrolment form: restore instead of a second record). */
    @GetMapping("/possible-matches")
    @PreAuthorize(MANAGE)
    public List<StudentService.PossibleMatch> possibleMatches(@RequestParam(required = false) String firstName,
                                                              @RequestParam(required = false) String lastName,
                                                              @RequestParam(required = false) java.time.LocalDate dateOfBirth,
                                                              @RequestParam(required = false) String admissionNumber,
                                                              @AuthenticationPrincipal Jwt jwt) {
        return studentService.possibleMatches(school(jwt), firstName, lastName, dateOfBirth, admissionNumber);
    }

    @GetMapping("/direct-enrolments")
    @PreAuthorize("hasAnyRole('TENANT_ADMIN', 'SCHOOL_ADMIN', 'PRINCIPAL', 'HEAD_TEACHER')")
    public com.school.attendance.student.service.DirectEnrolmentService.Report directEnrolments(
            @RequestParam java.time.LocalDate from, @RequestParam java.time.LocalDate to, @AuthenticationPrincipal Jwt jwt) {
        if (to.isBefore(from)) throw new BusinessException("The end date must be on or after the start date.");
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        boolean tenantAdmin = auth != null && auth.getAuthorities().stream().anyMatch(a -> "ROLE_TENANT_ADMIN".equals(a.getAuthority()));
        return directEnrolments.report(claim(jwt, "tenant_id"), tenantAdmin ? null : school(jwt), from, to);
    }

    /** The caller's role as the audit log records it. */
    private static String role() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null) return "SCHOOL_ADMIN";
        for (String r : List.of("SCHOOL_ADMIN", "PRINCIPAL", "HEAD_TEACHER")) {
            if (auth.getAuthorities().stream().anyMatch(a -> ("ROLE_" + r).equals(a.getAuthority()))) return r;
        }
        return "SCHOOL_ADMIN";
    }

    private static Actor actor(Jwt jwt) {
        String id = jwt.getClaimAsString("user_id");
        String name = jwt.getClaimAsString("name");
        if (name == null || name.isBlank()) name = jwt.getClaimAsString("email");
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        boolean admin = auth != null && auth.getAuthorities().stream().anyMatch(a -> "ROLE_SCHOOL_ADMIN".equals(a.getAuthority()));
        return new Actor(UUID.fromString(id != null ? id : jwt.getSubject()), name, admin);
    }
}
