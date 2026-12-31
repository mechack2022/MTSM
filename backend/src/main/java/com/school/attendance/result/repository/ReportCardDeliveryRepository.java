package com.school.attendance.result.repository;

import com.school.attendance.result.entity.ReportCardDelivery;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.UUID;

public interface ReportCardDeliveryRepository extends JpaRepository<ReportCardDelivery, UUID> {
    List<ReportCardDelivery> findByTermIdAndClassArmIdOrderBySentAtDesc(UUID termId, UUID classArmId);

    List<ReportCardDelivery> findByStudentIdOrderBySentAtDesc(UUID studentId);

    /** [email, first name, primary?, wants report cards by email? (null = yes)] of a learner's linked guardians with an email, the primary first. */
    @Query("SELECT u.email, u.firstName, g.isPrimary, p.resultEmails FROM StudentGuardian g JOIN User u ON u.id = g.guardianUserId " +
           "LEFT JOIN GuardianSettings p ON p.userId = u.id WHERE g.studentId = :studentId " +
           "AND g.unlinkedAt IS NULL AND u.email IS NOT NULL ORDER BY g.isPrimary DESC, g.linkedAt ASC")
    List<Object[]> guardianEmails(@Param("studentId") UUID studentId);
}
