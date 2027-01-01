package com.school.attendance.activity.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.Immutable;

import java.time.Instant;
import java.util.UUID;

/**
 * One thing somebody did in the app, in any tenant: the platform admin's activity log. Written by
 * {@code ActivityRecorder}; nothing in the app changes or deletes a row.
 */
@Entity
@Immutable
@Table(name = "platform_activities", indexes = {
        @Index(name = "idx_platform_activity_at", columnList = "happened_at"),
        @Index(name = "idx_platform_activity_tenant", columnList = "tenant_id, happened_at"),
        @Index(name = "idx_platform_activity_school", columnList = "school_id, happened_at")
})
@Getter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class Activity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "happened_at", nullable = false)
    private Instant happenedAt;

    @Column(name = "tenant_id")
    private UUID tenantId;

    @Column(name = "school_id")
    private UUID schoolId;

    /** The login (Keycloak id); null for the system and for people without an account */
    @Column(name = "user_id", length = 64)
    private String userId;

    @Column(name = "user_name", nullable = false, length = 200)
    private String userName;

    @Column(name = "user_role", nullable = false, length = 40)
    private String userRole;

    /** ActivityCatalog.Area, as text so new areas need no schema fix */
    @Column(nullable = false, length = 30)
    private String area;

    @Column(nullable = false, length = 200)
    private String action;

    /** Who or what it was done to, e.g. "JSS 1 Bronze · English Language" */
    @Column(length = 300)
    private String target;

    /** DONE, REFUSED (not allowed), REJECTED (a rule or a mistake in the form) or ERROR (the app failed) */
    @Column(nullable = false, length = 12)
    private String outcome;

    /** Worth a second look: publishing undone, someone's access changed, something deleted */
    @Column(nullable = false)
    private boolean important;

    /** Why it was refused or failed, in the words the person saw */
    @Column(length = 500)
    private String note;

    /** JSON list of what the module itself logged: title, description, from, to, reason */
    @Column(columnDefinition = "TEXT")
    private String details;

    @Column(length = 8)
    private String method;

    /** The route's pattern, never the real address: some addresses hold private link tokens */
    @Column(length = 200)
    private String route;

    private Integer status;

    @Column(length = 64)
    private String ip;

    @Column(length = 300)
    private String device;

    @Column(name = "duration_ms")
    private Integer durationMs;

    /** REQUEST, SYSTEM (a scheduled job) or HISTORY (copied from the older audit log) */
    @Column(nullable = false, length = 10)
    private String source;
}
