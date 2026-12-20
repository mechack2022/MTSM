package com.school.attendance.family.controller;

import com.school.attendance.family.dto.FamilyDtos.ChildProfile;
import com.school.attendance.family.dto.FamilyDtos.ChildSummary;
import com.school.attendance.family.dto.FamilyDtos.MyAccount;
import com.school.attendance.family.dto.FamilyDtos.UpdateMyAccount;
import jakarta.validation.Valid;
import com.school.attendance.family.service.FamilyService;
import lombok.RequiredArgsConstructor;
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
}
