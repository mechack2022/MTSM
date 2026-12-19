package com.school.attendance.admission.controller;

import com.school.attendance.admission.dto.AdmissionRequests;
import com.school.attendance.admission.dto.AdmissionResponses;
import com.school.attendance.admission.entity.AdmissionApplication;
import com.school.attendance.admission.entity.EntranceTestPaper;
import com.school.attendance.admission.service.*;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

/**
 * A school's admissions: intakes, applicants and entrance test papers.
 * <ul>
 *   <li>View: School Admin, Registrar, Principal, Head Teacher.</li>
 *   <li>Run admissions (register, stage actions, offers, messages, scheduling): School Admin, Registrar.</li>
 *   <li>Build papers, open/close sittings, publish results: School Admin.</li>
 *   <li>Enter paper-test scores: also teachers.</li>
 * </ul>
 * Confirming enrolment happens through the student enrolment endpoint
 * ({@code admissionApplicationId}), School Admin only.
 */
@RestController
@RequestMapping("/api/v1/admissions")
@RequiredArgsConstructor
public class AdmissionController {

    private static final String VIEW = "hasAnyRole('SCHOOL_ADMIN', 'REGISTRAR', 'PRINCIPAL', 'HEAD_TEACHER')";
    private static final String MANAGE = "hasAnyRole('SCHOOL_ADMIN', 'REGISTRAR')";
    private static final String ADMIN = "hasRole('SCHOOL_ADMIN')";
    private static final String MARK = "hasAnyRole('SCHOOL_ADMIN', 'REGISTRAR', 'PRINCIPAL', 'HEAD_TEACHER', 'TEACHER', 'CLASS_TEACHER', 'SUBJECT_TEACHER')";

    private final AdmissionIntakeService intakes;
    private final AdmissionApplicationService applications;
    private final EntranceTestService tests;
    private final AdmissionViews views;

    // ---- Intakes -------------------------------------------------------------------

    @GetMapping("/intakes")
    @PreAuthorize(MARK)
    public List<AdmissionResponses.Intake> intakes(@AuthenticationPrincipal Jwt jwt) {
        return intakes.list(Sessions.school(jwt)).stream().map(AdmissionResponses.Intake::of).toList();
    }

    @PostMapping("/intakes")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize(MANAGE)
    public AdmissionResponses.Intake createIntake(@Valid @RequestBody AdmissionRequests.SaveIntake r, @AuthenticationPrincipal Jwt jwt) {
        return AdmissionResponses.Intake.of(intakes.create(Sessions.tenant(jwt), Sessions.school(jwt), r, Sessions.actor(jwt)));
    }

    @PutMapping("/intakes/{id}")
    @PreAuthorize(MANAGE)
    public AdmissionResponses.Intake updateIntake(@PathVariable UUID id, @Valid @RequestBody AdmissionRequests.SaveIntake r,
                                                  @AuthenticationPrincipal Jwt jwt) {
        return AdmissionResponses.Intake.of(intakes.update(id, Sessions.school(jwt), r, Sessions.actor(jwt)));
    }

    /** Seats taken, free and waiting per class, for every intake of the school. */
    @GetMapping("/intakes/seats")
    @PreAuthorize(VIEW)
    public List<AdmissionResponses.IntakeSeats> seats(@AuthenticationPrincipal Jwt jwt) {
        return views.seats(intakes.list(Sessions.school(jwt)));
    }

    // ---- Applications --------------------------------------------------------------

    @GetMapping("/applications")
    @PreAuthorize(VIEW)
    public List<AdmissionResponses.Application> applications(@AuthenticationPrincipal Jwt jwt) {
        return views.applications(applications.list(Sessions.school(jwt)), false);
    }

    @GetMapping("/applications/{id}")
    @PreAuthorize(VIEW)
    public AdmissionResponses.ApplicationDetail application(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
        return detail(applications.get(id, Sessions.school(jwt)));
    }

    @PostMapping("/applications")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize(MANAGE)
    public AdmissionResponses.ApplicationDetail register(@Valid @RequestBody AdmissionRequests.RegisterApplicant r, @AuthenticationPrincipal Jwt jwt) {
        return detail(applications.register(Sessions.tenant(jwt), Sessions.school(jwt), r, Sessions.actor(jwt)));
    }

    @PutMapping("/applications/{id}")
    @PreAuthorize(MANAGE)
    public AdmissionResponses.ApplicationDetail update(@PathVariable UUID id, @Valid @RequestBody AdmissionRequests.UpdateApplicant r,
                                                       @AuthenticationPrincipal Jwt jwt) {
        return detail(applications.updateDetails(id, Sessions.school(jwt), r, Sessions.actor(jwt)));
    }

    @PutMapping("/applications/{id}/documents")
    @PreAuthorize(MANAGE)
    public AdmissionResponses.ApplicationDetail documents(@PathVariable UUID id, @Valid @RequestBody AdmissionRequests.Documents r,
                                                          @AuthenticationPrincipal Jwt jwt) {
        return detail(applications.setDocuments(id, Sessions.school(jwt), r, Sessions.actor(jwt)));
    }

    @PostMapping("/applications/{id}/advance")
    @PreAuthorize(MANAGE)
    public AdmissionResponses.ApplicationDetail advance(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
        return detail(applications.advance(id, Sessions.school(jwt), Sessions.actor(jwt)));
    }

    @PostMapping("/applications/{id}/offer")
    @PreAuthorize(MANAGE)
    public AdmissionResponses.ApplicationDetail offer(@PathVariable UUID id, @RequestBody(required = false) AdmissionRequests.IssueOffer r,
                                                      @AuthenticationPrincipal Jwt jwt) {
        return detail(applications.issueOffer(id, Sessions.school(jwt), r == null ? null : r.respondBy(), Sessions.actor(jwt)));
    }

    /** Emails the guardian a new private link to answer the offer; the old link stops working. */
    @PostMapping("/applications/{id}/offer-link")
    @PreAuthorize(MANAGE)
    public AdmissionResponses.ApplicationDetail resendOfferLink(@PathVariable UUID id, @RequestBody(required = false) AdmissionRequests.IssueOffer r,
                                                                @AuthenticationPrincipal Jwt jwt) {
        return detail(applications.resendOfferLink(id, Sessions.school(jwt), r == null ? null : r.respondBy(), Sessions.actor(jwt)));
    }

    @PostMapping("/applications/{id}/offer-answer")
    @PreAuthorize(MANAGE)
    public AdmissionResponses.ApplicationDetail offerAnswer(@PathVariable UUID id, @Valid @RequestBody AdmissionRequests.OfferAnswer r,
                                                            @AuthenticationPrincipal Jwt jwt) {
        return detail(applications.recordOfferAnswer(id, Sessions.school(jwt), r.accepted(), r.note(), Sessions.actor(jwt)));
    }

    @PutMapping("/applications/{id}/payment")
    @PreAuthorize(MANAGE)
    public AdmissionResponses.ApplicationDetail payment(@PathVariable UUID id, @Valid @RequestBody AdmissionRequests.Payment r,
                                                        @AuthenticationPrincipal Jwt jwt) {
        return detail(applications.setPayment(id, Sessions.school(jwt), r, Sessions.actor(jwt)));
    }

    /** School Admin: let the applicant skip the entrance test (transfer, sibling, staff child, other), with a reason. */
    @PostMapping("/applications/{id}/exempt")
    @PreAuthorize(ADMIN)
    public AdmissionResponses.ApplicationDetail exempt(@PathVariable UUID id, @Valid @RequestBody AdmissionRequests.Exempt r,
                                                       @AuthenticationPrincipal Jwt jwt) {
        return detail(applications.exemptFromTest(id, Sessions.school(jwt), r.kind(), r.reason(), Sessions.actor(jwt)));
    }

    @PostMapping("/applications/{id}/withdraw")
    @PreAuthorize(MANAGE)
    public AdmissionResponses.ApplicationDetail withdraw(@PathVariable UUID id, @Valid @RequestBody AdmissionRequests.Reason r,
                                                         @AuthenticationPrincipal Jwt jwt) {
        return detail(applications.withdraw(id, Sessions.school(jwt), r.reason(), Sessions.actor(jwt)));
    }

    @PostMapping("/applications/{id}/messages")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize(MANAGE)
    public AdmissionResponses.Message message(@PathVariable UUID id, @Valid @RequestBody AdmissionRequests.Message r,
                                              @AuthenticationPrincipal Jwt jwt) {
        return AdmissionViews.message(applications.sendMessage(id, Sessions.school(jwt), r, Sessions.actor(jwt)));
    }

    // ---- Test papers ---------------------------------------------------------------

    @GetMapping("/papers")
    @PreAuthorize(MARK)
    public List<AdmissionResponses.Paper> papers(@AuthenticationPrincipal Jwt jwt) {
        return tests.list(Sessions.school(jwt)).stream().map(p -> views.paper(p, Sessions.isAdmissionsManager())).toList();
    }

    @GetMapping("/papers/{id}")
    @PreAuthorize(MARK)
    public AdmissionResponses.Paper paper(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
        return views.paper(tests.get(id, Sessions.school(jwt)), Sessions.isAdmissionsManager());
    }

    @PostMapping("/papers")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize(ADMIN)
    public AdmissionResponses.Paper createPaper(@Valid @RequestBody AdmissionRequests.SavePaper r, @AuthenticationPrincipal Jwt jwt) {
        return views.paper(tests.create(Sessions.tenant(jwt), Sessions.school(jwt), r), Sessions.isAdmissionsManager());
    }

    @PutMapping("/papers/{id}")
    @PreAuthorize(ADMIN)
    public AdmissionResponses.Paper updatePaper(@PathVariable UUID id, @Valid @RequestBody AdmissionRequests.SavePaper r,
                                                @AuthenticationPrincipal Jwt jwt) {
        return views.paper(tests.update(id, Sessions.school(jwt), r), Sessions.isAdmissionsManager());
    }

    /** DRAFT ↔ PUBLISHED, open (IN_PROGRESS, CBT) and close (CLOSED) the sitting. */
    @PostMapping("/papers/{id}/status")
    @PreAuthorize(ADMIN)
    public AdmissionResponses.Paper paperStatus(@PathVariable UUID id, @Valid @RequestBody AdmissionRequests.PaperStatus r,
                                                @AuthenticationPrincipal Jwt jwt) {
        return views.paper(tests.setStatus(id, Sessions.school(jwt), r.status(), Sessions.actor(jwt)), Sessions.isAdmissionsManager());
    }

    @PostMapping("/papers/{id}/publish-results")
    @PreAuthorize(ADMIN)
    public AdmissionResponses.Paper publishResults(@PathVariable UUID id, @Valid @RequestBody AdmissionRequests.PublishResults r,
                                                   @AuthenticationPrincipal Jwt jwt) {
        return views.paper(tests.publishResults(id, Sessions.school(jwt), r.confirm(), Sessions.actor(jwt)), Sessions.isAdmissionsManager());
    }

    // ---- Candidates ----------------------------------------------------------------

    @GetMapping("/papers/{id}/candidates")
    @PreAuthorize(MARK)
    public List<AdmissionResponses.Candidate> candidates(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
        UUID school = Sessions.school(jwt);
        EntranceTestPaper paper = tests.get(id, school);
        return views.candidates(paper, applications.list(school), Sessions.isAdmissionsManager());
    }

    @GetMapping("/papers/{id}/eligible")
    @PreAuthorize(MANAGE)
    public List<AdmissionResponses.Application> eligible(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
        return views.applications(tests.eligible(id, Sessions.school(jwt)), false);
    }

    @PostMapping("/papers/{id}/candidates")
    @PreAuthorize(MANAGE)
    public List<AdmissionResponses.Candidate> schedule(@PathVariable UUID id, @Valid @RequestBody AdmissionRequests.Schedule r,
                                                       @AuthenticationPrincipal Jwt jwt) {
        UUID school = Sessions.school(jwt);
        tests.schedule(id, school, r.applicationIds(), Sessions.actor(jwt));
        return candidates(id, jwt);
    }

    /** Emails the slip again with a new access code; also unlocks a candidate locked by wrong PINs. */
    @PostMapping("/papers/{id}/candidates/{applicationId}/resend-slip")
    @PreAuthorize(MANAGE)
    public List<AdmissionResponses.Candidate> resendSlip(@PathVariable UUID id, @PathVariable UUID applicationId, @AuthenticationPrincipal Jwt jwt) {
        tests.resendSlip(id, Sessions.school(jwt), applicationId, Sessions.actor(jwt));
        return candidates(id, jwt);
    }

    @PostMapping("/papers/{id}/candidates/{applicationId}/absent")
    @PreAuthorize(MANAGE)
    public List<AdmissionResponses.Candidate> absent(@PathVariable UUID id, @PathVariable UUID applicationId, @AuthenticationPrincipal Jwt jwt) {
        tests.markAbsent(id, Sessions.school(jwt), applicationId, Sessions.actor(jwt));
        return candidates(id, jwt);
    }

    /** Moves the candidate to another scheduled paper: a new date, a resit (School Admin) or reopening after absence (School Admin). */
    @PostMapping("/papers/{id}/candidates/{applicationId}/reschedule")
    @PreAuthorize(MANAGE)
    public AdmissionResponses.ApplicationDetail reschedule(@PathVariable UUID id, @PathVariable UUID applicationId,
                                                           @Valid @RequestBody AdmissionRequests.Reschedule r, @AuthenticationPrincipal Jwt jwt) {
        UUID school = Sessions.school(jwt);
        tests.reschedule(id, school, applicationId, r.paperId(), r.reason(), Sessions.actor(jwt));
        return detail(applications.get(applicationId, school));
    }

    @PutMapping("/papers/{id}/candidates/{applicationId}/score")
    @PreAuthorize(MARK)
    public List<AdmissionResponses.Candidate> score(@PathVariable UUID id, @PathVariable UUID applicationId,
                                                    @Valid @RequestBody AdmissionRequests.PaperScore r, @AuthenticationPrincipal Jwt jwt) {
        tests.setPaperScore(id, Sessions.school(jwt), applicationId, r);
        return candidates(id, jwt);
    }

    private AdmissionResponses.ApplicationDetail detail(AdmissionApplication a) {
        return views.detail(a, Sessions.isAdmissionsManager());
    }
}
