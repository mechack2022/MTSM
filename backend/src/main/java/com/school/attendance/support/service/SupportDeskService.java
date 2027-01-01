package com.school.attendance.support.service;

import com.school.attendance.activity.service.ActivityService;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.common.exception.ResourceNotFoundException;
import com.school.attendance.storage.service.StorageService;
import com.school.attendance.support.dto.SupportDtos.Change;
import com.school.attendance.support.dto.SupportDtos.DeskDetail;
import com.school.attendance.support.dto.SupportDtos.DeskPage;
import com.school.attendance.support.dto.SupportDtos.DeskSummary;
import com.school.attendance.support.dto.SupportDtos.DeskTicket;
import com.school.attendance.support.dto.SupportDtos.Message;
import com.school.attendance.support.dto.SupportDtos.SupportReply;
import com.school.attendance.support.entity.SupportMessage;
import com.school.attendance.support.entity.SupportTicket;
import com.school.attendance.support.service.SupportRules.Category;
import com.school.attendance.support.service.SupportRules.Priority;
import com.school.attendance.support.service.SupportRules.Status;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/** The platform admin's help desk: every ticket, in any tenant. Only behind SupportDeskController. */
@Service
@RequiredArgsConstructor
@Transactional
public class SupportDeskService {

    private static final String SUPPORT_NAME = "Platform support";
    private static final String SELECT = "select k.*, t.name tenant_name, s.name school_name from support_tickets k"
            + " left join tenants t on t.id = k.tenant_id left join schools s on s.id = k.school_id";
    private static final String OPEN = "k.status <> 'SOLVED'";
    private static final String OUR_TURN = "(k.status <> 'SOLVED' and not k.support_wrote_last)";

    private final SupportTicketRepository tickets;
    private final SupportMessageRepository messages;
    private final NamedParameterJdbcTemplate jdbc;
    private final StorageService storage;
    private final ActivityService activity;
    private final SupportMail mail;

    /** show: ours (to answer), theirs (waiting for the school), solved or all */
    public record Search(String show, String text, Category category, UUID tenantId, UUID schoolId) {}

    @Transactional(readOnly = true)
    public DeskPage search(Search q, int page, int size) {
        int rows = Math.max(1, Math.min(100, size));
        int number = Math.max(0, page);
        MapSqlParameterSource args = new MapSqlParameterSource();
        List<String> where = new ArrayList<>(List.of("true"));
        if ("ours".equals(q.show())) where.add(OUR_TURN);
        if ("theirs".equals(q.show())) where.add("k.status <> 'SOLVED' and k.support_wrote_last");
        if ("solved".equals(q.show())) where.add("k.status = 'SOLVED'");
        if (q.category() != null) {
            where.add("k.category = :category");
            args.addValue("category", q.category().name());
        }
        if (q.tenantId() != null) {
            where.add("k.tenant_id = :tenant");
            args.addValue("tenant", q.tenantId());
        }
        if (q.schoolId() != null) {
            where.add("k.school_id = :school");
            args.addValue("school", q.schoolId());
        }
        if (q.text() != null && !q.text().isBlank()) {
            String text = q.text().trim();
            where.add("(k.subject ilike :text or k.opened_by_name ilike :text or cast(k.id as varchar) = :number)");
            args.addValue("text", "%" + text.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%");
            args.addValue("number", text.replaceFirst("^#", ""));
        }
        String filter = " where " + String.join(" and ", where);
        Long total = jdbc.queryForObject("select count(*) from support_tickets k" + filter, args, Long.class);
        args.addValue("limit", rows);
        args.addValue("offset", (long) number * rows);
        // Ours first, urgent before the rest, then whoever has waited longest; finished ones newest first
        String order = " order by case when " + OUR_TURN + " then 0 when " + OPEN + " then 1 else 2 end,"
                + " case when k.status = 'SOLVED' then 1 when k.priority = 'URGENT' then 0 when k.priority = 'NORMAL' then 1 else 2 end,"
                + " case when k.status = 'SOLVED' then null else k.last_message_at end, k.last_message_at desc, k.id";
        return new DeskPage(jdbc.query(SELECT + filter + order + " limit :limit offset :offset", args, this::row), total == null ? 0 : total, number, rows);
    }

    @Transactional(readOnly = true)
    public DeskSummary summary() {
        Instant now = Instant.now();
        MapSqlParameterSource args = new MapSqlParameterSource()
                .addValue("week", now.minus(Duration.ofDays(7)).atOffset(ZoneOffset.UTC))
                .addValue("month", now.minus(Duration.ofDays(30)).atOffset(ZoneOffset.UTC));
        return jdbc.queryForObject("select count(*) filter (where " + OPEN + ") open_count, count(*) filter (where " + OUR_TURN + ") ours,"
                + " count(*) filter (where " + OPEN + " and k.priority = 'URGENT') urgent,"
                + " count(*) filter (where k.status = 'SOLVED' and k.solved_at >= :week) solved,"
                + " cast(round(avg(extract(epoch from (k.first_reply_at - k.created_at)) / 60) filter (where k.created_at >= :month)) as bigint) reply_minutes"
                + " from support_tickets k", args, (r, i) -> {
            long minutes = r.getLong("reply_minutes");
            Long average = r.wasNull() ? null : Long.valueOf(minutes);
            return new DeskSummary(r.getLong("open_count"), r.getLong("ours"), r.getLong("urgent"), r.getLong("solved"), average);
        });
    }

    @Transactional(readOnly = true)
    public DeskDetail view(Long id) {
        return detail(find(id));
    }

    public DeskDetail reply(Long id, SupportReply request) {
        SupportTicket t = find(id);
        Instant now = Instant.now();
        messages.save(SupportMessage.builder().ticketId(id).sentAt(now).fromSupport(true).note(request.note())
                .authorName(SUPPORT_NAME).body(request.body().trim()).build());
        if (!request.note()) {
            t.setStatus((request.waiting() ? Status.WAITING : Status.IN_PROGRESS).name());
            t.setSolvedAt(null);
            t.setSupportWroteLast(true);
            t.setLastMessageAt(now);
            if (t.getFirstReplyAt() == null) t.setFirstReplyAt(now);
            mail.toOpener(t, request.body().trim());
        }
        return saved(t);
    }

    public DeskDetail change(Long id, Change request) {
        SupportTicket t = find(id);
        if (request.priority() != null) t.setPriority(request.priority().name());
        if (request.status() != null && !request.status().name().equals(t.getStatus())) {
            switch (request.status()) {
                case SOLVED -> {
                    t.setStatus(Status.SOLVED.name());
                    t.setSolvedAt(Instant.now());
                    mail.solved(t);
                }
                case IN_PROGRESS, WAITING -> {
                    t.setStatus(request.status().name());
                    t.setSolvedAt(null);
                }
                default -> throw new BusinessException("Choose in progress, waiting or solved.");
            }
        }
        return saved(t);
    }

    private SupportTicket find(Long id) {
        return tickets.findById(id).orElseThrow(() -> new ResourceNotFoundException("Help request not found"));
    }

    /** The detail is read with plain SQL, so the change has to reach the database first. */
    private DeskDetail saved(SupportTicket t) {
        tickets.saveAndFlush(t);
        return detail(t);
    }

    private DeskDetail detail(SupportTicket t) {
        DeskTicket ticket = jdbc.queryForObject(SELECT + " where k.id = :id", new MapSqlParameterSource("id", t.getId()), this::row);
        List<Message> list = messages.findByTicketIdOrderBySentAtAsc(t.getId()).stream().map(m -> SupportService.toMessage(m, storage)).toList();
        return new DeskDetail(ticket, t.getOpenedByEmail(), t.getPage(), t.getDevice(), t.getFirstReplyAt(), t.getSolvedAt(), list,
                activity.recentOf(t.getOpenedBy(), 8));
    }

    private DeskTicket row(ResultSet r, int i) throws SQLException {
        Timestamp solved = r.getTimestamp("solved_at");
        Status status = SupportRules.shown(r.getString("status"), solved == null ? null : solved.toInstant(), Instant.now());
        boolean open = status != Status.SOLVED && status != Status.CLOSED;
        return new DeskTicket(r.getLong("id"), Category.valueOf(r.getString("category")), r.getString("subject"), status,
                Priority.valueOf(r.getString("priority")), r.getString("opened_by_name"), r.getString("opened_by_role"),
                r.getObject("tenant_id", UUID.class), r.getString("tenant_name"), r.getObject("school_id", UUID.class), r.getString("school_name"),
                r.getTimestamp("created_at").toInstant(), r.getTimestamp("last_message_at").toInstant(), open && !r.getBoolean("support_wrote_last"));
    }
}
