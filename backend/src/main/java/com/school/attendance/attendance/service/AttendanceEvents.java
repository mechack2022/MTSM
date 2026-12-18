package com.school.attendance.attendance.service;

import com.school.attendance.audit.dto.CreateAuditLogRequest;
import com.school.attendance.audit.enums.AuditLogCategory;
import com.school.attendance.audit.service.AuditLogService;
import com.school.attendance.email.service.EmailService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.UUID;

/**
 * Side effects of attendance, run only after the register is saved (after commit): the
 * guardian's absence email and audit log entries. A failing email or audit write is logged
 * and never undoes the register.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class AttendanceEvents {

    private final EmailService emailService;
    private final AuditLogService auditLogService;
    private final PlatformTransactionManager transactionManager;

    public void emailGuardian(String to, String subject, String body) {
        afterCommit(() -> {
            try {
                emailService.sendTextEmail(to, subject, body);
            } catch (Exception e) {
                log.warn("Absence email could not be sent: {}", e.getMessage());
            }
        });
    }

    public void audit(UUID tenantId, UUID schoolId, UUID entityId, String entity, String entityType, String title, String description,
                      UUID userId, String userName, String role) {
        audit(tenantId, schoolId, entityId, entity, entityType, title, description, userId, userName, role, AuditLogCategory.ATTENDANCE);
    }

    /** The same, under another audit category (an existing one: the column has a check constraint). */
    public void audit(UUID tenantId, UUID schoolId, UUID entityId, String entity, String entityType, String title, String description,
                      UUID userId, String userName, String role, AuditLogCategory category) {
        CreateAuditLogRequest request = CreateAuditLogRequest.builder()
                .tenantId(tenantId)
                .schoolId(schoolId)
                .affectedEntity(entity)
                .affectedEntityType(entityType)
                .affectedEntityId(entityId)
                .userId(userId)
                .userName(userName)
                .userRole(role)
                .category(category)
                .eventTitle(title)
                .eventDescription(description)
                .severity("INFO")
                .isSystemGenerated(false)
                .build();
        afterCommit(() -> {
            TransactionTemplate tx = new TransactionTemplate(transactionManager);
            tx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
            try {
                tx.executeWithoutResult(t -> auditLogService.createAuditLog(request));
            } catch (Exception e) {
                log.warn("Could not write attendance audit entry '{}': {}", title, e.getMessage());
            }
        });
    }

    private static void afterCommit(Runnable r) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    r.run();
                }
            });
        } else {
            r.run();
        }
    }
}
