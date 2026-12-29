package com.school.attendance.support.service;

import com.school.attendance.support.entity.SupportMessage;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface SupportMessageRepository extends JpaRepository<SupportMessage, UUID> {

    List<SupportMessage> findByTicketIdOrderBySentAtAsc(Long ticketId);

    List<SupportMessage> findByTicketIdAndNoteFalseOrderBySentAtAsc(Long ticketId);
}
