package com.school.attendance.family.controller;

import com.school.attendance.family.dto.FamilyDtos.EmailChoices;
import com.school.attendance.family.dto.FamilyDtos.ChildAttendance;
import com.school.attendance.family.dto.FamilyDtos.ChildTimetable;
import com.school.attendance.family.dto.FamilyDtos.ChildProfile;
import com.school.attendance.family.dto.FamilyDtos.ChildSummary;
import com.school.attendance.family.dto.FamilyDtos.MyAccount;
import com.school.attendance.family.dto.FamilyDtos.UpdateMyAccount;
import com.school.attendance.family.dto.FamilyDtos.TransferPack;
import com.school.attendance.family.dto.FamilyDtos.LeavingRequest;
import jakarta.validation.Valid;
import com.school.attendance.family.dto.FamilyDtos.ChildResults;
import com.school.attendance.family.service.FamilyResultService;
import com.school.attendance.family.service.FamilyService;
import com.school.attendance.result.service.ReportCardService.Pdf;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

/**
 * The parent and guardian pages (/family in the app). A guardian sees their own linked
 * children, in any school, and nothing else; they can change only their own contact details.
 */
@RestController
@RequestMapping("/api/v1/family")
@RequiredArgsConstructor
public class FamilyController {

    private static final String GUARDIAN = "hasRole('GUARDIAN')";

    private final FamilyService service;
    private final FamilyResultService results;

    /** The signed-in guardian's children (the child switcher). */
    @GetMapping("/children")
    @PreAuthorize(GUARDIAN)
    public List<ChildSummary> children() {
        return service.children();
    }

    /** Child Profile: about, school, health, family and this term at a glance. */
    @GetMapping("/children/{studentId}")
    @PreAuthorize(GUARDIAN)
    public ChildProfile profile(@PathVariable UUID studentId) {
        return service.profile(studentId);
    }

    /** Timetable & Calendar: the class week (once published) and the school's dates. */
    @GetMapping("/children/{studentId}/timetable")
    @PreAuthorize(GUARDIAN)
    public ChildTimetable timetable(@PathVariable UUID studentId) {
        return service.timetable(studentId);
    }

    /** Attendance: the child's term, day by day. */
    @GetMapping("/children/{studentId}/attendance")
    @PreAuthorize(GUARDIAN)
    public ChildAttendance attendance(@PathVariable UUID studentId) {
        return service.attendance(studentId);
    }

    /** Results & Report Cards: the terms the school has published. */
    @GetMapping("/children/{studentId}/results")
    @PreAuthorize(GUARDIAN)
    public ChildResults results(@PathVariable UUID studentId) {
        return results.results(studentId);
    }

    /** One published report card as a PDF. */
    @GetMapping("/children/{studentId}/results/{termId}/report-card")
    @PreAuthorize(GUARDIAN)
    public ResponseEntity<byte[]> reportCard(@PathVariable UUID studentId, @PathVariable UUID termId) {
        Pdf p = results.reportCard(studentId, termId);
        return ResponseEntity.ok().contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename(p.fileName()).build().toString())
                .header(HttpHeaders.CACHE_CONTROL, "no-store").body(p.bytes());
    }

    /** The child's record from this school, for the parent to take to a new school. */
    @GetMapping("/children/{studentId}/transfer-pack")
    @PreAuthorize(GUARDIAN)
    public TransferPack transferPack(@PathVariable UUID studentId) {
        return service.transferPack(studentId);
    }

    /** The parent tells this school the child has left; the school archives them. */
    @PostMapping("/children/{studentId}/leaving")
    @PreAuthorize(GUARDIAN)
    public ChildSummary reportLeaving(@PathVariable UUID studentId, @Valid @RequestBody(required = false) LeavingRequest request) {
        return service.reportLeaving(studentId, request);
    }

    /** My Account: the guardian's own name, phone and email. */
    @GetMapping("/me")
    @PreAuthorize(GUARDIAN)
    public MyAccount me() {
        return service.me();
    }

    /** The guardian changes their own details; every school sees the change. */
    @PutMapping("/me")
    @PreAuthorize(GUARDIAN)
    public MyAccount updateMe(@Valid @RequestBody UpdateMyAccount request) {
        return service.updateMe(request);
    }

    /** Settings: which emails the guardian gets. */
    @GetMapping("/settings")
    @PreAuthorize(GUARDIAN)
    public EmailChoices settings() {
        return service.emailChoices();
    }

    @PutMapping("/settings")
    @PreAuthorize(GUARDIAN)
    public EmailChoices saveSettings(@RequestBody EmailChoices request) {
        return service.saveEmailChoices(request);
    }
}
