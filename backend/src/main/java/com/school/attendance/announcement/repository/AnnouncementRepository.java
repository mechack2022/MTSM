package com.school.attendance.announcement.repository;

import com.school.attendance.announcement.entity.Announcement;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AnnouncementRepository extends JpaRepository<Announcement, UUID> {

    List<Announcement> findBySchoolIdInAndWithdrawnAtIsNullAndPublishedAtAfterOrderByPublishedAtDesc(Collection<UUID> schoolIds, Instant after);

    Optional<Announcement> findByIdAndSchoolIdAndWithdrawnAtIsNull(UUID id, UUID schoolId);

    /**
     * Every open link between a guardian and a learner still at the school:
     * [guardian id, learner id, class arm id, section, email, first name, login not sent yet?, announcement emails on? (null = yes)].
     */
    @Query("""
            SELECT u.id, s.id, s.classArmId, s.schoolSection, u.email, u.firstName, u.loginEmailPending, p.announcementEmails
            FROM StudentGuardian g JOIN Student s ON s.id = g.studentId JOIN User u ON u.id = g.guardianUserId
            LEFT JOIN GuardianSettings p ON p.userId = u.id
            WHERE g.schoolId = :schoolId AND s.schoolId = :schoolId AND g.tenantId = s.tenantId AND g.unlinkedAt IS NULL
              AND s.deletedAt IS NULL AND s.status = 'ACTIVE' AND u.deletedAt IS NULL""")
    List<Object[]> familyLinks(@Param("schoolId") UUID schoolId);
}
