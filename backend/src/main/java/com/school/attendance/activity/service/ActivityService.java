package com.school.attendance.activity.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.school.attendance.activity.dto.ActivityDtos.ActivityPage;
import com.school.attendance.activity.dto.ActivityDtos.AreaCount;
import com.school.attendance.activity.dto.ActivityDtos.AttendanceDay;
import com.school.attendance.activity.dto.ActivityDtos.Charts;
import com.school.attendance.activity.dto.ActivityDtos.DayCount;
import com.school.attendance.activity.dto.ActivityDtos.Filters;
import com.school.attendance.activity.dto.ActivityDtos.GrowthPoint;
import com.school.attendance.activity.dto.ActivityDtos.HourCount;
import com.school.attendance.activity.dto.ActivityDtos.NamedCount;
import com.school.attendance.activity.dto.ActivityDtos.Option;
import com.school.attendance.activity.dto.ActivityDtos.Overview;
import com.school.attendance.activity.dto.ActivityDtos.Row;
import com.school.attendance.activity.dto.ActivityDtos.SchoolOption;
import com.school.attendance.activity.dto.ActivityDtos.SchoolPulse;
import com.school.attendance.activity.dto.ActivityDtos.SchoolSize;
import com.school.attendance.activity.dto.ActivityDtos.StaffAction;
import com.school.attendance.activity.dto.ActivityDtos.Today;
import com.school.attendance.activity.dto.ActivityDtos.Totals;
import com.school.attendance.activity.service.ActivityRecorder.Detail;
import com.school.attendance.common.exception.ResourceNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Reads the activity log across every tenant. Only for the platform admin (see ActivityController), except
 * {@link #ofStaff}, which a school's leaders see on a profile (StaffActivityController).
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ActivityService {

    static final ZoneId LAGOS = ZoneId.of("Africa/Lagos");
    static final int TREND_DAYS = 14;
    static final int WEEK = 7;
    static final int CHART_DAYS = 30;
    static final int GROWTH_WEEKS = 12;
    static final int SCHOOL_DAYS = 20;

    private static final String SELECT = "select a.*, t.name tenant_name, s.name school_name from platform_activities a"
            + " left join tenants t on t.id = a.tenant_id left join schools s on s.id = a.school_id";
    private static final String NEWEST = " order by a.happened_at desc, a.id";
    private static final String ATTENTION = "(a.outcome in ('REFUSED', 'ERROR') or a.important)";

    private final NamedParameterJdbcTemplate jdbc;
    private final ObjectMapper json;

    /**
     * The latest things a staff member did as staff of this school. Left out: what they did as a parent, their
     * messages to the help desk, and anything refused or failed.
     */
    public List<StaffAction> ofStaff(UUID schoolId, UUID staffId) {
        MapSqlParameterSource args = new MapSqlParameterSource("staff", staffId).addValue("school", schoolId);
        if (count("select count(*) from staff where id = :staff and school_id = :school and deleted_at is null", args) == 0) {
            throw new ResourceNotFoundException("Staff not found");
        }
        return jdbc.query("select a.happened_at, a.area, a.action, a.target from platform_activities a"
                + " join staff p on p.id = :staff and a.user_id = cast(p.user_id as varchar)"
                + " where a.school_id = :school and a.outcome = 'DONE' and a.area <> 'SUPPORT' and a.user_role not in ('GUARDIAN', 'STUDENT')"
                + NEWEST + " limit 8", args, (rs, i) -> new StaffAction(rs.getTimestamp("happened_at").toInstant(),
                rs.getString("area"), rs.getString("action"), rs.getString("target")));
    }

    /** show: all, attention, refused or errors */
    public record Search(String text, UUID tenantId, UUID schoolId, String area, String show, LocalDate from, LocalDate to) {}

    public ActivityPage search(Search q, int page, int size) {
        int rows = Math.max(1, Math.min(100, size));
        int number = Math.max(0, page);
        MapSqlParameterSource args = new MapSqlParameterSource();
        List<String> where = new ArrayList<>(List.of("true"));
        if (q.tenantId() != null) {
            where.add("a.tenant_id = :tenant");
            args.addValue("tenant", q.tenantId());
        }
        if (q.schoolId() != null) {
            where.add("a.school_id = :school");
            args.addValue("school", q.schoolId());
        }
        if (q.area() != null && !q.area().isBlank()) {
            where.add("a.area = :area");
            args.addValue("area", q.area());
        }
        if (q.from() != null) {
            where.add("a.happened_at >= :from");
            args.addValue("from", start(q.from()));
        }
        if (q.to() != null) {
            where.add("a.happened_at < :to");
            args.addValue("to", start(q.to().plusDays(1)));
        }
        if ("attention".equals(q.show())) where.add(ATTENTION);
        if ("refused".equals(q.show())) where.add("a.outcome = 'REFUSED'");
        if ("errors".equals(q.show())) where.add("a.outcome = 'ERROR'");
        if (q.text() != null && !q.text().isBlank()) {
            where.add("(a.user_name ilike :text or a.action ilike :text or a.target ilike :text or a.ip ilike :text)");
            args.addValue("text", "%" + q.text().trim().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%");
        }
        String filter = " where " + String.join(" and ", where);
        long total = count("select count(*) from platform_activities a" + filter, args);
        args.addValue("limit", rows);
        args.addValue("offset", (long) number * rows);
        return new ActivityPage(jdbc.query(SELECT + filter + NEWEST + " limit :limit offset :offset", args, this::row), total, number, rows);
    }

    /** One person's latest actions, for the help desk. */
    public List<Row> recentOf(String userId, int limit) {
        MapSqlParameterSource args = new MapSqlParameterSource().addValue("user", userId).addValue("limit", limit);
        return jdbc.query(SELECT + " where a.user_id = :user" + NEWEST + " limit :limit", args, this::row);
    }

    public Filters filters() {
        List<Option> tenants = jdbc.query("select id, name from tenants where deleted_at is null order by name",
                (r, i) -> new Option(r.getString("id"), r.getString("name")));
        List<SchoolOption> schools = jdbc.query("select id, name, tenant_id from schools where deleted_at is null order by name",
                (r, i) -> new SchoolOption(r.getObject("id", UUID.class), r.getString("name"), r.getObject("tenant_id", UUID.class)));
        List<Option> areas = Arrays.stream(ActivityCatalog.Area.values()).map(a -> new Option(a.name(), a.label)).toList();
        return new Filters(tenants, schools, areas);
    }

    public Overview overview() {
        LocalDate today = LocalDate.now(LAGOS);
        MapSqlParameterSource args = new MapSqlParameterSource()
                .addValue("today", start(today)).addValue("yesterday", start(today.minusDays(1)))
                .addValue("week", start(today.minusDays(WEEK - 1))).addValue("trend", start(today.minusDays(TREND_DAYS - 1)));

        Totals totals = new Totals(
                count("select count(*) from tenants where deleted_at is null", args),
                count("select count(*) from schools where deleted_at is null", args),
                count("select count(*) from students where deleted_at is null", args),
                count("select count(*) from staff where deleted_at is null", args),
                count("select count(distinct user_id) from user_roles where role = 'GUARDIAN' and is_active", args));

        Today now = jdbc.queryForObject("select count(*) filter (where happened_at >= :today) actions,"
                        + " count(*) filter (where happened_at < :today) yesterday,"
                        + " count(distinct user_id) filter (where happened_at >= :today) people,"
                        + " count(distinct school_id) filter (where happened_at >= :today) schools,"
                        + " count(*) filter (where happened_at >= :today and outcome = 'REFUSED') refused,"
                        + " count(*) filter (where happened_at >= :today and outcome = 'ERROR') errors"
                        + " from platform_activities where happened_at >= :yesterday", args,
                (r, i) -> new Today(r.getLong("actions"), r.getLong("yesterday"), r.getLong("people"), r.getLong("schools"),
                        r.getLong("refused"), r.getLong("errors")));

        List<DayCount> found = jdbc.query("select cast(happened_at at time zone 'Africa/Lagos' as date) d, count(*) n"
                        + " from platform_activities where happened_at >= :trend group by 1", args,
                (r, i) -> new DayCount(r.getObject("d", LocalDate.class), r.getLong("n")));
        Map<LocalDate, Long> perDay = new HashMap<>();
        found.forEach(d -> perDay.put(d.date(), d.actions()));
        List<DayCount> trend = new ArrayList<>();
        for (int i = TREND_DAYS - 1; i >= 0; i--) {
            LocalDate d = today.minusDays(i);
            trend.add(new DayCount(d, perDay.getOrDefault(d, 0L)));
        }

        List<AreaCount> areas = jdbc.query("select area, count(*) n from platform_activities where happened_at >= :week"
                        + " group by area order by n desc, area", args,
                (r, i) -> new AreaCount(r.getString("area"), ActivityCatalog.Area.labelOf(r.getString("area")), r.getLong("n")));

        List<SchoolPulse> schools = jdbc.query("select s.id, s.name, s.status, s.tenant_id, t.name tenant_name,"
                        + " (select count(*) from students x where x.school_id = s.id and x.deleted_at is null) learners,"
                        + " (select count(*) from staff x where x.school_id = s.id and x.deleted_at is null) staff_count,"
                        + " (select count(*) from platform_activities a where a.school_id = s.id and a.happened_at >= :week) actions,"
                        + " (select max(a.happened_at) from platform_activities a where a.school_id = s.id) last_at"
                        + " from schools s left join tenants t on t.id = s.tenant_id where s.deleted_at is null order by s.name", args,
                (r, i) -> new SchoolPulse(r.getObject("id", UUID.class), r.getString("name"), r.getObject("tenant_id", UUID.class),
                        r.getString("tenant_name"), r.getString("status"), r.getLong("learners"), r.getLong("staff_count"),
                        r.getLong("actions"), instant(r, "last_at")));

        List<Row> attention = jdbc.query(SELECT + " where a.happened_at >= :week and " + ATTENTION + NEWEST + " limit 6", args, this::row);
        List<Row> latest = jdbc.query(SELECT + NEWEST + " limit 10", args, this::row);
        Instant since = jdbc.queryForObject("select min(happened_at) began from platform_activities where source <> 'HISTORY'", args,
                (r, i) -> instant(r, "began"));
        return new Overview(totals, now, trend, areas, schools, attention, latest, since);
    }

    public Charts charts() {
        LocalDate today = LocalDate.now(LAGOS);
        MapSqlParameterSource args = new MapSqlParameterSource()
                .addValue("today", today).addValue("first", today.minusWeeks(GROWTH_WEEKS))
                .addValue("since", start(today.minusDays(CHART_DAYS - 1))).addValue("days", SCHOOL_DAYS);

        List<GrowthPoint> growth = jdbc.query("select cast(g as date) d,"
                        + " (select count(*) from students x where x.deleted_at is null and x.created_at < g + interval '1 day') learners,"
                        + " (select count(*) from staff x where x.deleted_at is null and x.created_at < g + interval '1 day') staff_count,"
                        + " (select count(distinct x.user_id) from user_roles x where x.role = 'GUARDIAN' and x.is_active"
                        + " and x.created_at < g + interval '1 day') guardians"
                        + " from generate_series(cast(:first as timestamp), cast(:today as timestamp), interval '7 days') g order by g", args,
                (r, i) -> new GrowthPoint(r.getObject("d", LocalDate.class), r.getLong("learners"), r.getLong("staff_count"), r.getLong("guardians")));

        // The attendance pages' rule: a mark counts only from the learner's first day in a class
        List<AttendanceDay> attendance = new ArrayList<>(jdbc.query("select m.date, count(*) marked,"
                        + " count(*) filter (where m.status in ('PRESENT', 'LATE')) attended from student_attendance_marks m where m.date <= :today"
                        + " and (not exists (select 1 from learner_placements p where p.student_id = m.student_id)"
                        + " or exists (select 1 from learner_placements p where p.student_id = m.student_id and p.start_date <= m.date))"
                        + " group by m.date order by m.date desc limit :days", args,
                (r, i) -> new AttendanceDay(r.getObject("date", LocalDate.class), r.getLong("marked"), r.getLong("attended"))));
        Collections.reverse(attendance);

        List<HourCount> hours = jdbc.query("select h, (select count(*) from platform_activities a where a.happened_at >= :since"
                        + " and extract(hour from a.happened_at at time zone 'Africa/Lagos') = h) n from generate_series(0, 23) h order by h", args,
                (r, i) -> new HourCount(r.getInt("h"), r.getLong("n")));
        List<NamedCount> roles = jdbc.query("select user_role k, count(*) n from platform_activities where happened_at >= :since"
                + " group by user_role order by n desc, k", args, (r, i) -> new NamedCount(r.getString("k"), r.getLong("n")));
        List<NamedCount> outcomes = jdbc.query("select outcome k, count(*) n from platform_activities where happened_at >= :since"
                + " group by outcome", args, (r, i) -> new NamedCount(r.getString("k"), r.getLong("n")));

        List<SchoolSize> sizes = jdbc.query("select s.id, s.name,"
                        + " (select count(*) from students x where x.school_id = s.id and x.deleted_at is null) learners,"
                        + " (select count(*) from staff x where x.school_id = s.id and x.deleted_at is null) staff_count"
                        + " from schools s where s.deleted_at is null order by learners desc, s.name limit 8", args,
                (r, i) -> new SchoolSize(r.getObject("id", UUID.class), r.getString("name"), r.getLong("learners"), r.getLong("staff_count")));
        return new Charts(CHART_DAYS, growth, attendance, hours, roles, outcomes, sizes);
    }

    private long count(String sql, MapSqlParameterSource args) {
        Long n = jdbc.queryForObject(sql, args, Long.class);
        return n == null ? 0 : n;
    }

    private static OffsetDateTime start(LocalDate d) {
        return d.atStartOfDay(LAGOS).toOffsetDateTime();
    }

    private static Instant instant(ResultSet r, String column) throws SQLException {
        Timestamp t = r.getTimestamp(column);
        return t == null ? null : t.toInstant();
    }

    private Row row(ResultSet r, int i) throws SQLException {
        int took = r.getInt("duration_ms");
        Integer durationMs = r.wasNull() ? null : Integer.valueOf(took);
        return new Row(r.getObject("id", UUID.class), instant(r, "happened_at"), r.getObject("tenant_id", UUID.class), r.getString("tenant_name"),
                r.getObject("school_id", UUID.class), r.getString("school_name"), r.getString("user_name"), r.getString("user_role"),
                r.getString("area"), ActivityCatalog.Area.labelOf(r.getString("area")), r.getString("action"), r.getString("target"),
                r.getString("outcome"), r.getBoolean("important"), r.getString("note"), details(r.getString("details")), r.getString("ip"),
                r.getString("device"), durationMs, r.getString("source"));
    }

    private List<Detail> details(String text) {
        if (text == null) return List.of();
        try {
            return json.readValue(text, new TypeReference<List<Detail>>() {});
        } catch (JsonProcessingException e) {
            return List.of();
        }
    }
}
