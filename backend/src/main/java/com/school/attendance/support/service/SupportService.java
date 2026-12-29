package com.school.attendance.support.service;

import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.common.exception.ResourceNotFoundException;
import com.school.attendance.security.TenantContext;
import com.school.attendance.storage.service.ImageCategory;
import com.school.attendance.storage.service.StorageService;
import com.school.attendance.support.dto.SupportDtos.Message;
import com.school.attendance.support.dto.SupportDtos.MyTicket;
import com.school.attendance.support.dto.SupportDtos.MyTicketDetail;
import com.school.attendance.support.dto.SupportDtos.NewTicket;
import com.school.attendance.support.dto.SupportDtos.Reply;
import com.school.attendance.support.entity.SupportMessage;
import com.school.attendance.support.entity.SupportTicket;
import com.school.attendance.support.service.SupportRules.Category;
import com.school.attendance.support.service.SupportRules.Priority;
import com.school.attendance.support.service.SupportRules.Status;
import lombok.RequiredArgsConstructor;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Help for school and tenant admins. Everyone sees only the tickets they opened themselves; anyone
 * else's is "not found". The platform admin's side is SupportDeskService.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class SupportService {

    private final SupportTicketRepository tickets;
    private final SupportMessageRepository messages;
    private final TenantContext context;
    private final StorageService storage;
    private final SupportMail mail;

    @Transactional(readOnly = true)
    public List<MyTicket> mine() {
        Instant now = Instant.now();
        return tickets.findByOpenedByOrderByLastMessageAtDesc(me()).stream().map(t -> toMine(t, now)).toList();
    }

    @Transactional(readOnly = true)
    public long unread() {
        return tickets.countUnread(me());
    }

    public MyTicketDetail open(NewTicket request, String device) {
        Instant now = Instant.now();
        UUID tenant = context.getCurrentTenantId().orElseThrow(() -> new BusinessException("Your session is not linked to a tenant."));
        if (tickets.countByOpenedByAndCreatedAtAfter(me(), now.minus(Duration.ofDays(1))) >= SupportRules.NEW_TICKETS_A_DAY) {
            throw new BusinessException("You have sent " + SupportRules.NEW_TICKETS_A_DAY + " help requests in the last day. Add to one you already sent.");
        }
        boolean tenantAdmin = context.isTenantAdmin();
        UUID school = tenantAdmin ? null : context.getCurrentSchoolId().orElse(null);
        String image = checkedImage(request.imageKey(), tenant);
        SupportTicket t = tickets.save(SupportTicket.builder()
                .tenantId(tenant).schoolId(school)
                .openedBy(me()).openedByName(myName()).openedByEmail(context.getCurrentUserEmail().orElse(null))
                .openedByRole(tenantAdmin ? "TENANT_ADMIN" : "SCHOOL_ADMIN")
                .category(request.category().name()).subject(request.subject().trim())
                .priority((request.cannotWork() ? Priority.URGENT : Priority.NORMAL).name()).status(Status.NEW.name())
                .page(blankToNull(request.page())).device(device == null || device.length() <= 300 ? device : device.substring(0, 300))
                .createdAt(now).lastMessageAt(now).openerSeenAt(now).build());
        add(t, request.body(), image, now);
        mail.toSupport(t, request.body().trim(), true);
        return detail(t, now);
    }

    /** Opening it also marks the answers as read. */
    public MyTicketDetail view(Long id) {
        Instant now = Instant.now();
        tickets.markSeen(id, me(), now);
        return detail(own(id), now);
    }

    /** Answering a solved ticket opens it again, for a week. */
    public MyTicketDetail reply(Long id, Reply request) {
        SupportTicket t = own(id);
        Instant now = Instant.now();
        Status status = SupportRules.shown(t.getStatus(), t.getSolvedAt(), now);
        if (status == Status.CLOSED) {
            throw new BusinessException("This request was closed a week after it was solved. Send a new one, and mention #" + t.getId() + ".");
        }
        add(t, request.body(), checkedImage(request.imageKey(), t.getTenantId()), now);
        if (status != Status.NEW) t.setStatus(Status.IN_PROGRESS.name());
        t.setSolvedAt(null);
        t.setSupportWroteLast(false);
        t.setLastMessageAt(now);
        t.setOpenerSeenAt(now);
        mail.toSupport(t, request.body().trim(), false);
        return detail(t, now);
    }

    public MyTicketDetail solved(Long id) {
        SupportTicket t = own(id);
        Instant now = Instant.now();
        if (!Status.SOLVED.name().equals(t.getStatus())) {
            t.setStatus(Status.SOLVED.name());
            t.setSolvedAt(now);
        }
        t.setOpenerSeenAt(now);
        return detail(t, now);
    }

    private SupportTicket own(Long id) {
        return tickets.findByIdAndOpenedBy(id, me()).orElseThrow(() -> new ResourceNotFoundException("Help request not found"));
    }

    private void add(SupportTicket t, String body, String image, Instant now) {
        messages.save(SupportMessage.builder().ticketId(t.getId()).sentAt(now).fromSupport(false).note(false)
                .authorName(myName()).body(body.trim()).imageKey(image).build());
    }

    private String checkedImage(String key, UUID tenant) {
        String image = blankToNull(key);
        if (image != null) storage.requireOwnedObject(image, tenant, context.getCurrentSchoolId().orElse(null), ImageCategory.SUPPORT);
        return image;
    }

    private MyTicketDetail detail(SupportTicket t, Instant now) {
        List<Message> list = messages.findByTicketIdAndNoteFalseOrderBySentAtAsc(t.getId()).stream().map(m -> toMessage(m, storage)).toList();
        return new MyTicketDetail(toMine(t, now), list);
    }

    static Message toMessage(SupportMessage m, StorageService storage) {
        String url = m.getImageKey() == null ? null : storage.presignedUrl(m.getImageKey());
        return new Message(m.getId(), m.getSentAt(), m.isFromSupport(), m.isNote(), m.getAuthorName(), m.getBody(), url);
    }

    private static MyTicket toMine(SupportTicket t, Instant now) {
        return new MyTicket(t.getId(), Category.valueOf(t.getCategory()), t.getSubject(), SupportRules.shown(t.getStatus(), t.getSolvedAt(), now),
                t.getCreatedAt(), t.getLastMessageAt(), t.isSupportWroteLast() && t.getLastMessageAt().isAfter(t.getOpenerSeenAt()));
    }

    private String me() {
        return context.getCurrentUserId().orElseThrow(() -> new BusinessException("Sign in again to continue."));
    }

    private String myName() {
        String name = context.getAuthentication().map(a -> a.getPrincipal() instanceof Jwt jwt ? jwt.getClaimAsString("name") : null).orElse(null);
        return name != null && !name.isBlank() ? name : context.getCurrentUsername().orElse("Unknown");
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
