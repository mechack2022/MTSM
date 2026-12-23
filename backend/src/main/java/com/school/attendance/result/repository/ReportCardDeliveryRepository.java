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

    /** [email, first name, primary?] of a learner's linked guardians with an email, the primary first. */
    @Query("SELECT u.email, u.firstName, g.isPrimary FROM StudentGuardian g, User u WHERE g.guardianUserId = u.id AND g.studentId = :studentId " +
           "AND g.unlinkedAt IS NULL AND u.email IS NOT NULL ORDER BY g.isPrimary DESC, g.linkedAt ASC")
    List<Object[]> guardianEmails(@Param("studentId") UUID studentId);
}
