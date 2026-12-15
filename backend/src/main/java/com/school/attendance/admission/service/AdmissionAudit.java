package com.school.attendance.admission.service;

import com.school.attendance.admission.entity.AdmissionApplication;
import com.school.attendance.audit.dto.CreateAuditLogRequest;
import com.school.attendance.audit.enums.AuditLogCategory;
import com.school.attendance.audit.service.AuditLogService;
import com.school.attendance.student.service.Actor;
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
 * Writes admission decisions to the platform audit log (Audit Logs page), next to each
 * application's own timeline. An entry is written only after the action has been saved
 * (after commit, in its own transaction), so a failed action leaves no entry and a failing
 * audit write never undoes the action.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class AdmissionAudit {

    private final AuditLogService auditLogService;
    private final PlatformTransactionManager transactionManager;

    /** Who did it, as the audit log shows it. A null actor is the system (scheduled job, guardian link). */
    public record By(UUID userId, String name, String role, boolean system) {
        public static By of(Actor actor) {
            if (actor == null) return SYSTEM;
            return new By(actor.userId(), actor.name(), actor.schoolAdmin() ? "SCHOOL_ADMIN" : "REGISTRAR", false);
        }

        public static By guardian(String name) {
            return new By(null, name, "GUARDIAN", true);
        }

        static final By SYSTEM = new By(null, AdmissionJournal.SYSTEM, "SYSTEM", true);
    }

    public void application(AdmissionApplication a, AuditLogCategory category, String title, String description, By by) {
        record(CreateAuditLogRequest.builder()
                .tenantId(a.getTenantId())
                .schoolId(a.getSchoolId())
                .affectedEntity(a.getRef() + " · " + a.getFirstName() + " " + a.getLastName())
                .affectedEntityType("Admission application")
                .affectedEntityId(a.getId()), category, title, description, by, "INFO");
    }

    public void paper(UUID tenantId, UUID schoolId, UUID paperId, String paperName, AuditLogCategory category,
                      String title, String description, By by) {
        record(CreateAuditLogRequest.builder()
                .tenantId(tenantId)
                .schoolId(schoolId)
                .affectedEntity(paperName)
                .affectedEntityType("Entrance test paper")
                .affectedEntityId(paperId), category, title, description, by, "INFO");
    }

    public void intake(UUID tenantId, UUID schoolId, UUID intakeId, String intakeName, String title, String description, By by) {
        record(CreateAuditLogRequest.builder()
                .tenantId(tenantId)
                .schoolId(schoolId)
                .affectedEntity(intakeName)
                .affectedEntityType("Admission intake")
                .affectedEntityId(intakeId), AuditLogCategory.ADMISSION_DECISION, title, description, by, "INFO");
    }

    private void record(CreateAuditLogRequest.CreateAuditLogRequestBuilder b, AuditLogCategory category, String title,
                        String description, By by, String severity) {
        CreateAuditLogRequest request = b
                .userId(by.userId())
                .userName(by.name() == null || by.name().isBlank() ? AdmissionJournal.SYSTEM : by.name())
                .userRole(by.role())
                .category(category)
                .eventTitle(title)
                .eventDescription(description)
                .severity(severity)
                .isSystemGenerated(by.system())
                .build();
        Runnable write = () -> {
            TransactionTemplate tx = new TransactionTemplate(transactionManager);
            tx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
            try {
                tx.executeWithoutResult(t -> auditLogService.createAuditLog(request));
            } catch (Exception e) {
                log.warn("Could not write admission audit entry '{}': {}", title, e.getMessage());
            }
        };
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    write.run();
                }
            });
        } else {
            write.run();
        }
    }
}
