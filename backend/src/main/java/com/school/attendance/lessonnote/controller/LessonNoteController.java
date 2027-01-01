package com.school.attendance.lessonnote.controller;

import com.school.attendance.attendance.controller.AttendanceViewers;
import com.school.attendance.lessonnote.dto.LessonNoteDtos.*;
import com.school.attendance.lessonnote.service.LessonNoteService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

/** Lesson notes, the scheme of work and the lesson-note template. Who may do what is checked in the service. */
@RestController
@RequestMapping("/api/v1/lesson-notes")
@RequiredArgsConstructor
public class LessonNoteController {

    private static final String STAFF = "hasAnyRole('SCHOOL_ADMIN', 'HEAD_TEACHER', 'PRINCIPAL', 'CLASS_TEACHER', 'TEACHER', 'SUBJECT_TEACHER', 'STAFF')";
    private static final String LEADERS = "hasAnyRole('SCHOOL_ADMIN', 'PRINCIPAL', 'HEAD_TEACHER')";

    private final LessonNoteService service;

    // settings
    @GetMapping("/settings")
    @PreAuthorize(STAFF)
    public Settings settings(@AuthenticationPrincipal Jwt jwt) {
        return service.settings(AttendanceViewers.of(jwt));
    }

    @PutMapping("/settings")
    @PreAuthorize(LEADERS)
    public Settings updateSettings(@RequestBody SettingsRequest req, @AuthenticationPrincipal Jwt jwt) {
        return service.updateSettings(AttendanceViewers.of(jwt), req);
    }

    // scheme of work
    @GetMapping("/schemes")
    @PreAuthorize(STAFF)
    public SchemeOverview schemes(@RequestParam(required = false) UUID termId, @AuthenticationPrincipal Jwt jwt) {
        return service.schemeOverview(AttendanceViewers.of(jwt), termId);
    }

    @GetMapping("/schemes/terms/{termId}/levels/{className}/subjects/{subjectId}")
    @PreAuthorize(STAFF)
    public Scheme scheme(@PathVariable UUID termId, @PathVariable String className, @PathVariable UUID subjectId, @AuthenticationPrincipal Jwt jwt) {
        return service.scheme(AttendanceViewers.of(jwt), termId, className, subjectId);
    }

    @PutMapping("/schemes/terms/{termId}/levels/{className}/subjects/{subjectId}")
    @PreAuthorize(STAFF)
    public Scheme saveScheme(@PathVariable UUID termId, @PathVariable String className, @PathVariable UUID subjectId,
                             @RequestBody SchemeRequest req, @AuthenticationPrincipal Jwt jwt) {
        return service.saveScheme(AttendanceViewers.of(jwt), termId, className, subjectId, req);
    }

    @PostMapping("/schemes/terms/{termId}/levels/{className}/subjects/{subjectId}/confirm")
    @PreAuthorize(LEADERS)
    public Scheme confirm(@PathVariable UUID termId, @PathVariable String className, @PathVariable UUID subjectId,
                          @RequestBody(required = false) ConfirmRequest req, @AuthenticationPrincipal Jwt jwt) {
        return service.confirmScheme(AttendanceViewers.of(jwt), termId, className, subjectId, req);
    }

    @PostMapping("/schemes/terms/{termId}/levels/{className}/subjects/{subjectId}/copy")
    @PreAuthorize(STAFF)
    public Scheme copy(@PathVariable UUID termId, @PathVariable String className, @PathVariable UUID subjectId,
                       @RequestParam(required = false) UUID fromTermId, @AuthenticationPrincipal Jwt jwt) {
        return service.copyScheme(AttendanceViewers.of(jwt), termId, className, subjectId, fromTermId);
    }

    // a teacher's notes
    @GetMapping("/mine")
    @PreAuthorize(STAFF)
    public MyNotes mine(@RequestParam(required = false) UUID termId, @AuthenticationPrincipal Jwt jwt) {
        return service.mine(AttendanceViewers.of(jwt), termId);
    }

    @GetMapping("/mine/terms/{termId}/levels/{className}/subjects/{subjectId}/weeks/{week}")
    @PreAuthorize(STAFF)
    public Note myNote(@PathVariable UUID termId, @PathVariable String className, @PathVariable UUID subjectId, @PathVariable int week,
                       @AuthenticationPrincipal Jwt jwt) {
        return service.myNote(AttendanceViewers.of(jwt), termId, className, subjectId, week);
    }

    @PutMapping("/mine/terms/{termId}/levels/{className}/subjects/{subjectId}/weeks/{week}")
    @PreAuthorize(STAFF)
    public Note save(@PathVariable UUID termId, @PathVariable String className, @PathVariable UUID subjectId, @PathVariable int week,
                     @RequestBody NoteRequest req, @AuthenticationPrincipal Jwt jwt) {
        return service.saveNote(AttendanceViewers.of(jwt), termId, className, subjectId, week, req);
    }

    @PostMapping("/mine/terms/{termId}/levels/{className}/subjects/{subjectId}/weeks/{week}/submit")
    @PreAuthorize(STAFF)
    public Note submit(@PathVariable UUID termId, @PathVariable String className, @PathVariable UUID subjectId, @PathVariable int week,
                       @RequestBody NoteRequest req, @AuthenticationPrincipal Jwt jwt) {
        return service.submit(AttendanceViewers.of(jwt), termId, className, subjectId, week, req);
    }

    @PostMapping("/mine/terms/{termId}/levels/{className}/subjects/{subjectId}/weeks/{week}/withdraw")
    @PreAuthorize(STAFF)
    public Note withdraw(@PathVariable UUID termId, @PathVariable String className, @PathVariable UUID subjectId, @PathVariable int week,
                         @AuthenticationPrincipal Jwt jwt) {
        return service.withdraw(AttendanceViewers.of(jwt), termId, className, subjectId, week);
    }

    @GetMapping("/mine/earlier")
    @PreAuthorize(STAFF)
    public List<EarlierNote> earlier(@RequestParam UUID subjectId, @AuthenticationPrincipal Jwt jwt) {
        return service.earlier(AttendanceViewers.of(jwt), subjectId);
    }

    @GetMapping("/{id}")
    @PreAuthorize(STAFF)
    public Note byId(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
        return service.byId(AttendanceViewers.of(jwt), id);
    }

    // review
    @GetMapping("/review")
    @PreAuthorize(LEADERS)
    public ReviewWeek review(@RequestParam(required = false) UUID termId, @RequestParam(required = false) Integer week,
                             @AuthenticationPrincipal Jwt jwt) {
        return service.review(AttendanceViewers.of(jwt), termId, week);
    }

    @GetMapping("/staff/{staffId}/term")
    @PreAuthorize(LEADERS)
    public TeacherTerm teacherTerm(@PathVariable UUID staffId, @AuthenticationPrincipal Jwt jwt) {
        return service.teacherTerm(AttendanceViewers.of(jwt), staffId);
    }

    @PostMapping("/{id}/approve")
    @PreAuthorize(LEADERS)
    public Note approve(@PathVariable UUID id, @RequestBody(required = false) ReviewRequest req, @AuthenticationPrincipal Jwt jwt) {
        return service.approve(AttendanceViewers.of(jwt), id, req);
    }

    @PostMapping("/{id}/return")
    @PreAuthorize(LEADERS)
    public Note returnNote(@PathVariable UUID id, @RequestBody ReviewRequest req, @AuthenticationPrincipal Jwt jwt) {
        return service.returnNote(AttendanceViewers.of(jwt), id, req);
    }
}
