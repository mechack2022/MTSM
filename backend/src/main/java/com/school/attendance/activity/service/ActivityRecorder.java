package com.school.attendance.activity.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.school.attendance.activity.entity.Activity;
import com.school.attendance.activity.service.AuditSavedListener.AuditSaved;
import com.school.attendance.audit.entity.AuditLog;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.context.request.RequestAttributes;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.HandlerMapping;

import java.time.Instant;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Writes the activity log. Every request that changes something is recorded once it is over, whoever
 * made it and whether it worked; also refused views, a few private downloads, and what the scheduled jobs
 * audit. What the request contained is never kept. Recording can't make a request fail.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class ActivityRecorder implements HandlerInterceptor {

    static final String API = "/api/v1";
    /** The name in, or the error message of, the answer: put there by ActivityAnswerReader */
    static final String ANSWER_NAME = "activity.name";
    static final String ANSWER_ERROR = "activity.error";
    private static final String STARTED = "activity.started";
    private static final String AUDITS = "activity.audits";
    /** A login can hold several roles: the first of these it has is the one shown */
    private static final List<String> ROLES = List.of("PLATFORM_ADMIN", "TENANT_ADMIN", "SCHOOL_ADMIN", "PRINCIPAL", "HEAD_TEACHER",
            "REGISTRAR", "CLASS_TEACHER", "SUBJECT_TEACHER", "TEACHER", "STAFF", "GUARDIAN", "STUDENT");

    public record Detail(String title, String description, String from, String to, String reason) {}

    private record Who(String id, String name, String role, UUID tenant, UUID school) {}

    private final ActivityRepository activities;
    private final ActivityNames names;
    private final ObjectMapper json;
    private final PlatformTransactionManager transactions;

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        if (request.getAttribute(STARTED) == null) request.setAttribute(STARTED, System.nanoTime());
        return true;
    }

    @Override
    public void afterCompletion(HttpServletRequest request, HttpServletResponse response, Object handler, Exception ex) {
        if (!(handler instanceof HandlerMethod)) return;
        try {
            write(request, response, ex);
        } catch (Exception e) {
            log.error("Could not record an activity for {} {}", request.getMethod(), request.getAttribute(HandlerMapping.BEST_MATCHING_PATTERN_ATTRIBUTE), e);
        }
    }

    private void write(HttpServletRequest request, HttpServletResponse response, Exception ex) {
        String pattern = String.valueOf(request.getAttribute(HandlerMapping.BEST_MATCHING_PATTERN_ATTRIBUTE));
        String route = pattern.startsWith(API) ? pattern.substring(API.length()) : pattern;
        String method = request.getMethod();
        String key = method + " " + route;
        int status = ex == null ? response.getStatus() : ex instanceof AccessDeniedException ? 403 : 500;
        List<AuditLog> audits = audits(request);
        boolean read = Set.of("GET", "HEAD", "OPTIONS").contains(method);
        boolean known = ActivityCatalog.knows(key);
        if (ActivityCatalog.SKIPPED.contains(key)) return;
        if (read && !known && status != 403 && audits.isEmpty()) return;

        ActivityCatalog.Entry entry = ActivityCatalog.of(method, route);
        Map<String, String> vars = variables(request);
        AuditLog audit = audits.isEmpty() ? null : audits.get(0);
        Who who = who(route);
        String outcome = outcome(status);

        UUID tenant = who.tenant();
        if (tenant == null && route.startsWith("/tenants/{id}")) tenant = uuid(vars.get("id"));
        if (tenant == null && audit != null) tenant = audit.getTenantId();
        UUID school = who.school();
        if (school == null && route.startsWith("/schools/{id}")) school = uuid(vars.get("id"));
        if (school == null && audit != null) school = audit.getSchoolId();

        String target = names.target(route, vars);
        if (target == null && audit != null) target = audit.getAffectedEntity();
        if (target == null) target = (String) request.getAttribute(ANSWER_NAME);
        String note = "DONE".equals(outcome) ? null : (String) request.getAttribute(ANSWER_ERROR);
        if (note == null && "true".equals(request.getParameter("check"))) note = "Check only: nothing was saved";
        // A view the catalogue doesn't name but its module audits is called what the module calls it
        String action = read && !known && audit != null ? audit.getEventTitle() : entry.label();
        Integer took = null;
        if (request.getAttribute(STARTED) instanceof Long started) took = (int) ((System.nanoTime() - started) / 1_000_000);

        activities.save(Activity.builder()
                .happenedAt(Instant.now()).tenantId(tenant).schoolId(school)
                .userId(who.id()).userName(cut(who.name(), 200)).userRole(who.role())
                .area(entry.area().name()).action(cut(action, 200)).target(cut(target, 300))
                .outcome(outcome).important(entry.important() && "DONE".equals(outcome))
                .note(cut(note, 500)).details(details(audits))
                .method(method).route(cut(route, 200)).status(status)
                .ip(cut(ip(request), 64)).device(cut(request.getHeader("User-Agent"), 300))
                .durationMs(took).source("REQUEST").build());
    }

    /** Only what was really saved: an audit entry whose change was rolled back never gets here. */
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void audited(AuditSaved event) {
        RequestAttributes request = RequestContextHolder.getRequestAttributes();
        if (request != null) {
            @SuppressWarnings("unchecked")
            List<AuditLog> list = (List<AuditLog>) request.getAttribute(AUDITS, RequestAttributes.SCOPE_REQUEST);
            if (list == null) {
                list = new ArrayList<>();
                request.setAttribute(AUDITS, list, RequestAttributes.SCOPE_REQUEST);
            }
            list.add(event.log());
            return;
        }
        try {
            TransactionTemplate own = new TransactionTemplate(transactions);
            own.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
            own.executeWithoutResult(t -> activities.save(fromAudit(event.log(), "SYSTEM")));
        } catch (Exception e) {
            log.error("Could not record a system activity", e);
        }
    }

    Activity fromAudit(AuditLog a, String source) {
        return Activity.builder()
                .happenedAt(instant(a)).tenantId(a.getTenantId()).schoolId(a.getSchoolId())
                .userName(cut(a.getUserName(), 200)).userRole(cut(a.getUserRole(), 40))
                .area(area(a).name()).action(cut(a.getEventTitle(), 200)).target(cut(a.getAffectedEntity(), 300))
                .outcome("DONE").important(false).details(details(List.of(a)))
                .ip(cut(a.getIpAddress(), 64)).source(source).build();
    }

    /** The audit log keeps the server's local time. */
    static Instant instant(AuditLog a) {
        return a.getEventTimestamp().atZone(ZoneId.systemDefault()).toInstant();
    }

    private static ActivityCatalog.Area area(AuditLog a) {
        String c = a.getCategory().name();
        if (c.startsWith("ADMISSION") || c.startsWith("ENTRANCE")) return ActivityCatalog.Area.ADMISSIONS;
        if (c.startsWith("STAFF")) return ActivityCatalog.Area.STAFF;
        if (c.startsWith("STUDENT")) return ActivityCatalog.Area.LEARNERS;
        if (c.startsWith("TENANT") || c.startsWith("SCHOOL")) return ActivityCatalog.Area.TENANTS;
        if (c.equals("ATTENDANCE")) return ActivityCatalog.Area.ATTENDANCE;
        if (c.equals("ACADEMIC_CALENDAR")) return ActivityCatalog.Area.CALENDAR;
        String title = a.getEventTitle().toLowerCase(Locale.ROOT);
        if (title.contains("result") || title.contains("report card")) return ActivityCatalog.Area.RESULTS;
        return title.contains("learner") || title.contains("guardian") ? ActivityCatalog.Area.LEARNERS : ActivityCatalog.Area.OTHER;
    }

    static String outcome(int status) {
        if (status < 400) return "DONE";
        if (status == 401 || status == 403) return "REFUSED";
        return status < 500 ? "REJECTED" : "ERROR";
    }

    private static Who who(String route) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !(auth.getPrincipal() instanceof Jwt jwt)) {
            String name = route.startsWith("/exam") ? "Entrance test candidate"
                    : route.startsWith("/admission-offer") ? "Applicant's guardian" : "Someone not signed in";
            return new Who(null, name, "VISITOR", null, null);
        }
        Set<String> has = new HashSet<>();
        for (GrantedAuthority g : auth.getAuthorities()) has.add(g.getAuthority().replaceFirst("^ROLE_", ""));
        String name = jwt.getClaimAsString("name");
        if (name == null || name.isBlank()) name = jwt.getClaimAsString("preferred_username");
        return new Who(jwt.getSubject(), name == null ? "Unknown" : name, ROLES.stream().filter(has::contains).findFirst().orElse("NO_ROLE"),
                uuid(jwt.getClaimAsString("tenant_id")), uuid(jwt.getClaimAsString("school_id")));
    }

    @SuppressWarnings("unchecked")
    private static List<AuditLog> audits(HttpServletRequest request) {
        Object list = request.getAttribute(AUDITS);
        return list == null ? List.of() : (List<AuditLog>) list;
    }

    @SuppressWarnings("unchecked")
    private static Map<String, String> variables(HttpServletRequest request) {
        Object vars = request.getAttribute(HandlerMapping.URI_TEMPLATE_VARIABLES_ATTRIBUTE);
        return vars == null ? Map.of() : (Map<String, String>) vars;
    }

    private String details(List<AuditLog> audits) {
        if (audits.isEmpty()) return null;
        // An import can audit hundreds of rows; the first ones are enough here, the audit log has them all
        List<Detail> out = audits.stream().limit(20)
                .map(a -> new Detail(a.getEventTitle(), a.getEventDescription(), a.getChangeFrom(), a.getChangeTo(), a.getChangeReason())).toList();
        try {
            return json.writeValueAsString(out);
        } catch (JsonProcessingException e) {
            return null;
        }
    }

    /** Behind our own proxy the caller is the last address it added; anyone else's header is not believed. */
    static String ip(HttpServletRequest request) {
        String from = request.getRemoteAddr();
        String forwarded = request.getHeader("X-Forwarded-For");
        boolean proxy = from != null && from.matches("127\\..*|10\\..*|192\\.168\\..*|172\\.(1[6-9]|2\\d|3[01])\\..*|::1|0:0:0:0:0:0:0:1");
        if (!proxy || forwarded == null || forwarded.isBlank()) return from;
        String[] hops = forwarded.split(",");
        return hops[hops.length - 1].trim();
    }

    private static UUID uuid(String s) {
        try {
            return s == null ? null : UUID.fromString(s);
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    static String cut(String s, int max) {
        return s == null || s.length() <= max ? s : s.substring(0, max - 1) + "…";
    }
}
