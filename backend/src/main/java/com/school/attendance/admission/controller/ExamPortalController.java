package com.school.attendance.admission.controller;

import com.school.attendance.admission.dto.AdmissionRequests;
import com.school.attendance.admission.dto.AdmissionResponses;
import com.school.attendance.admission.service.ExamPortalService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/**
 * Public exam portal for candidates (no account). Sign in returns a token that every
 * other call sends in the {@code X-Exam-Token} header.
 */
@RestController
@RequestMapping("/api/v1/exam")
@RequiredArgsConstructor
public class ExamPortalController {

    private static final String TOKEN = "X-Exam-Token";

    private final ExamPortalService service;

    @PostMapping("/login")
    public AdmissionResponses.ExamLogin login(@Valid @RequestBody AdmissionRequests.ExamLogin request) {
        return new AdmissionResponses.ExamLogin(service.login(request));
    }

    @GetMapping("/session")
    public AdmissionResponses.ExamSession session(@RequestHeader(value = TOKEN, required = false) String token) {
        return service.session(token);
    }

    @PostMapping("/start")
    public AdmissionResponses.ExamSession start(@RequestHeader(value = TOKEN, required = false) String token) {
        return service.start(token);
    }

    @PutMapping("/answers")
    public ResponseEntity<Void> answer(@RequestHeader(value = TOKEN, required = false) String token,
                                       @Valid @RequestBody AdmissionRequests.ExamAnswer request) {
        service.answer(token, request);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/tab-switch")
    public ResponseEntity<Void> tabSwitch(@RequestHeader(value = TOKEN, required = false) String token) {
        service.tabSwitch(token);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/submit")
    public ResponseEntity<Void> submit(@RequestHeader(value = TOKEN, required = false) String token) {
        service.submit(token);
        return ResponseEntity.noContent().build();
    }
}
