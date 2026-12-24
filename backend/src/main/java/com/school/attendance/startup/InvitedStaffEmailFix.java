package com.school.attendance.startup;

import com.school.attendance.user.entity.Staff;
import com.school.attendance.user.repository.StaffRepository;
import com.school.attendance.user.service.StaffService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * Staff whose login the school emailed are no longer asked to verify their email on first
 * sign-in (the temporary password is only in that inbox). This applies the same to staff who
 * were invited before that and haven't signed in yet. Safe to run every start: logins already
 * confirmed are left as they are.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class InvitedStaffEmailFix {

    private final StaffRepository staffRepository;
    private final StaffService staffService;

    @Order(24)
    @EventListener(ApplicationReadyEvent.class)
    public void run() {
        try {
            List<Staff> waiting = staffRepository.findAll().stream()
                    .filter(s -> s.getDeletedAt() == null && s.getUserId() != null
                            && s.getInvitationSentAt() != null && s.getAccountActivatedAt() == null)
                    .toList();
            waiting.forEach(staffService::confirmEmail);
            if (!waiting.isEmpty()) log.info("Invited staff email check: {} login(s) waiting for a first sign-in checked", waiting.size());
        } catch (Exception e) {
            log.warn("Invited staff email check skipped: {}", e.getMessage());
        }
    }
}
