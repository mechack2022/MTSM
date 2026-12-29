package com.school.attendance.support.service;

import com.school.attendance.support.entity.SupportTicket;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface SupportTicketRepository extends JpaRepository<SupportTicket, Long> {

    List<SupportTicket> findByOpenedByOrderByLastMessageAtDesc(String openedBy);

    Optional<SupportTicket> findByIdAndOpenedBy(Long id, String openedBy);

    long countByOpenedByAndCreatedAtAfter(String openedBy, Instant after);

    /** Straight to the database, so two tabs opening it together don't collide on the version. */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("UPDATE SupportTicket t SET t.openerSeenAt = :now WHERE t.id = :id AND t.openedBy = :user")
    void markSeen(@Param("id") Long id, @Param("user") String user, @Param("now") Instant now);

    /** Tickets with an answer this person hasn't opened yet. */
    @Query("SELECT COUNT(t) FROM SupportTicket t WHERE t.openedBy = :user AND t.supportWroteLast = true AND t.lastMessageAt > t.openerSeenAt")
    long countUnread(@Param("user") String user);
}
