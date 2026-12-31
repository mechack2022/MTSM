package com.school.attendance.announcement.repository;

import com.school.attendance.announcement.entity.AnnouncementRead;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface AnnouncementReadRepository extends JpaRepository<AnnouncementRead, AnnouncementRead.Key> {

    List<AnnouncementRead> findByAnnouncementIdIn(Collection<UUID> ids);

    @Query("SELECT r.announcementId FROM AnnouncementRead r WHERE r.userId = :userId AND r.announcementId IN :ids")
    List<UUID> readBy(@Param("userId") UUID userId, @Param("ids") Collection<UUID> ids);

    /** Opening it twice, or on two devices at once, keeps the first time. */
    @Modifying
    @Query(value = "INSERT INTO announcement_reads (announcement_id, user_id, read_at) VALUES (:id, :userId, :at) ON CONFLICT DO NOTHING", nativeQuery = true)
    void markRead(@Param("id") UUID id, @Param("userId") UUID userId, @Param("at") Instant at);
}
