package com.school.attendance.announcement.entity;

import jakarta.persistence.*;
import lombok.*;

import java.io.Serializable;
import java.time.Instant;
import java.util.UUID;

/** A guardian opened an announcement. */
@Entity
@Table(name = "announcement_reads")
@IdClass(AnnouncementRead.Key.class)
@Getter
@NoArgsConstructor
@AllArgsConstructor
public class AnnouncementRead {

    @Id
    @Column(name = "announcement_id")
    private UUID announcementId;

    /** users.id */
    @Id
    @Column(name = "user_id")
    private UUID userId;

    @Column(name = "read_at", nullable = false)
    private Instant readAt;

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class Key implements Serializable {
        private UUID announcementId;
        private UUID userId;
    }
}
