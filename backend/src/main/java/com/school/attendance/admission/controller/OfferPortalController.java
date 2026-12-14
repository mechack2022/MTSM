package com.school.attendance.admission.controller;

import com.school.attendance.admission.dto.AdmissionRequests;
import com.school.attendance.admission.dto.AdmissionResponses;
import com.school.attendance.admission.service.OfferPortalService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

/**
 * The guardian's private offer link (no account). Public: the token in the path is the key,
 * and the child's date of birth confirms the guardian before an answer is saved.
 */
@RestController
@RequestMapping("/api/v1/admission-offer")
@RequiredArgsConstructor
public class OfferPortalController {

    private final OfferPortalService service;

    @GetMapping("/{token}")
    public AdmissionResponses.OfferView view(@PathVariable String token) {
        return service.view(token);
    }

    @PostMapping("/{token}/respond")
    public AdmissionResponses.OfferView respond(@PathVariable String token, @Valid @RequestBody AdmissionRequests.OfferResponse request) {
        return service.respond(token, request);
    }
}
