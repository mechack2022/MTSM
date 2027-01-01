package com.school.attendance.announcement.service;

import com.school.attendance.announcement.dto.AnnouncementDtos.EditAnnouncement;
import com.school.attendance.announcement.dto.AnnouncementDtos.NewAnnouncement;
import com.school.attendance.announcement.dto.AnnouncementDtos.Reach;
import com.school.attendance.announcement.dto.AnnouncementDtos.SchoolAnnouncement;
import com.school.attendance.announcement.entity.Announcement;
import com.school.attendance.announcement.entity.AnnouncementRead;
import com.school.attendance.announcement.repository.AnnouncementReadRepository;
import com.school.attendance.announcement.repository.AnnouncementRepository;
import com.school.attendance.announcement.service.AnnouncementMail.Recipient;
import com.school.attendance.announcement.service.AnnouncementRules.Audience;
import com.school.attendance.announcement.service.AnnouncementRules.Kind;
import com.school.attendance.attendance.service.AttendanceEvents;
import com.school.attendance.audit.enums.AuditLogCategory;
import com.school.attendance.classmanagement.entity.ClassArm;
import com.school.attendance.classmanagement.repository.ClassArmRepository;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.common.exception.ResourceNotFoundException;
import com.school.attendance.school.repository.SchoolRepository;
import com.school.attendance.school.service.SchoolTiers;
import com.school.attendance.security.TenantContext;
import com.school.attendance.user.entity.SchoolSection;
import lombok.RequiredArgsConstructor;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

/** Announcements from the school's side: the School Admin, Principal and Head Teacher write to parents. */
@Service
@RequiredArgsConstructor
@Transactional
public class AnnouncementService {

    private final AnnouncementRepository announcements;
    private final AnnouncementReadRepository reads;
    private final ClassArmRepository classArms;
    private final SchoolRepository schools;
    private final SchoolTiers tiers;
    private final TenantContext context;
    private final AnnouncementMail mail;
    private final AttendanceEvents events;

    /** One guardian's link to one learner of the school. */
    private record Link(UUID guardian, UUID learner, UUID arm, SchoolSection section, String email, String firstName, boolean noLoginYet, boolean emailsOn) {}

    @Transactional(readOnly = true)
    public List<SchoolAnnouncement> list() {
        UUID school = school();
        List<Announcement> rows = announcements.findBySchoolIdInAndWithdrawnAtIsNullAndPublishedAtAfterOrderByPublishedAtDesc(
                List.of(school), Instant.now().minus(AnnouncementRules.SHOWN_FOR));
        return view(rows, school);
    }

    @Transactional(readOnly = true)
    public Reach reach(Audience audience, List<String> targets) {
        UUID school = school();
        List<String> chosen = checked(school, audience, targets);
        List<Link> in = links(school).stream().filter(l -> isFor(audience, chosen, l.arm(), l.section())).toList();
        Collection<Link> parents = byParent(in);
        return new Reach((int) in.stream().map(Link::learner).distinct().count(), parents.size(),
                (int) parents.stream().filter(l -> canEmail(l) && l.emailsOn()).count(),
                (int) parents.stream().filter(l -> canEmail(l) && !l.emailsOn()).count(),
                (int) parents.stream().filter(Link::noLoginYet).count());
    }

    public SchoolAnnouncement publish(NewAnnouncement r) {
        UUID school = school();
        UUID tenant = context.getCurrentTenantId().orElseThrow(() -> new BusinessException("Your session is not linked to a tenant."));
        List<String> targets = checked(school, r.audience(), r.targets());
        Collection<Link> parents = byParent(links(school).stream().filter(l -> isFor(r.audience(), targets, l.arm(), l.section())).toList());
        if (parents.isEmpty()) throw new BusinessException("No parent is linked to the learners you chose, so nobody would get it.");
        Announcement a = announcements.saveAndFlush(Announcement.builder()
                .tenantId(tenant).schoolId(school).kind(r.kind().name()).title(r.title().trim()).body(r.body().trim())
                .audience(r.audience().name()).targets(targets.isEmpty() ? null : String.join(",", targets))
                .pinned(r.pinned()).emailToo(r.emailToo()).publishedAt(Instant.now())
                .authorId(me()).authorName(myName()).authorTitle(myTitle()).build());
        if (r.emailToo()) {
            List<Recipient> to = parents.stream().filter(l -> canEmail(l) && (l.emailsOn() || r.kind() == Kind.URGENT))
                    .map(l -> new Recipient(l.email(), l.firstName())).toList();
            mail.send(a.getId(), schoolName(school), a.getTitle(), a.getBody(), a.getAuthorName() + ", " + a.getAuthorTitle(), to);
        }
        audit(a, "Announcement sent", "\"" + a.getTitle() + "\" to " + parents.size() + " parent(s)" + (r.emailToo() ? ", also by email." : "."));
        return view(List.of(a), school).get(0);
    }

    /** Corrects it for everyone who opens it from now on. It is not emailed again. */
    public SchoolAnnouncement edit(UUID id, EditAnnouncement r) {
        Announcement a = own(id);
        String title = r.title().trim(), body = r.body().trim();
        boolean reworded = !title.equals(a.getTitle()) || !body.equals(a.getBody());
        String before = a.getTitle();
        a.setKind(r.kind().name());
        a.setTitle(title);
        a.setBody(body);
        a.setPinned(r.pinned());
        if (reworded) a.setEditedAt(Instant.now());
        announcements.saveAndFlush(a);
        audit(a, "Announcement changed", "\"" + before + "\"" + (before.equals(title) ? "" : " is now \"" + title + "\"") + ".");
        return view(List.of(a), a.getSchoolId()).get(0);
    }

    /** Parents no longer see it. Emails already sent can't be taken back. */
    public void withdraw(UUID id) {
        Announcement a = own(id);
        a.setWithdrawnAt(Instant.now());
        audit(a, "Announcement withdrawn", "\"" + a.getTitle() + "\" is no longer shown to parents.");
    }

    // ---- Who an announcement is for (the parents' side uses this too) --------------------------

    static boolean isFor(Announcement a, UUID arm, SchoolSection section) {
        return isFor(Audience.valueOf(a.getAudience()), targets(a), arm, section);
    }

    private static boolean isFor(Audience audience, List<String> targets, UUID arm, SchoolSection section) {
        return switch (audience) {
            case SCHOOL -> true;
            case SECTIONS -> section != null && targets.contains(section.name());
            case CLASSES -> arm != null && targets.contains(arm.toString());
        };
    }

    private static List<String> targets(Announcement a) {
        return a.getTargets() == null ? List.of() : List.of(a.getTargets().split(","));
    }

    // ---- Building blocks -----------------------------------------------------------------------

    private List<SchoolAnnouncement> view(List<Announcement> rows, UUID school) {
        if (rows.isEmpty()) return List.of();
        List<Link> links = links(school);
        Map<UUID, Set<UUID>> readers = reads.findByAnnouncementIdIn(rows.stream().map(Announcement::getId).toList()).stream()
                .collect(Collectors.groupingBy(AnnouncementRead::getAnnouncementId, Collectors.mapping(AnnouncementRead::getUserId, Collectors.toSet())));
        Map<String, String> arms = classArms.findBySchoolIdAndDeletedAtIsNull(school).stream()
                .collect(Collectors.toMap(c -> c.getId().toString(), ClassArm::getFullName));
        return rows.stream().map(a -> {
            Audience audience = Audience.valueOf(a.getAudience());
            List<String> labels = targets(a).stream()
                    .map(t -> audience == Audience.SECTIONS ? SchoolSection.valueOf(t).getDisplayName() : arms.getOrDefault(t, "A deleted class")).toList();
            Set<UUID> parents = links.stream().filter(l -> isFor(a, l.arm(), l.section())).map(Link::guardian).collect(Collectors.toSet());
            Set<UUID> opened = readers.getOrDefault(a.getId(), Set.of());
            return new SchoolAnnouncement(a.getId(), Kind.valueOf(a.getKind()), a.getTitle(), a.getBody(), audience, labels, a.isPinned(),
                    a.isEmailToo(), a.getEmailsSent(), a.getPublishedAt(), a.getEditedAt(), a.getAuthorName(), a.getAuthorTitle(),
                    parents.size(), (int) parents.stream().filter(opened::contains).count());
        }).toList();
    }

    /** The chosen sections or classes, each one the school's own. */
    private List<String> checked(UUID school, Audience audience, List<String> targets) {
        if (audience == Audience.SCHOOL) return List.of();
        List<String> chosen = targets == null ? List.of() : targets.stream().filter(Objects::nonNull).map(String::trim).filter(t -> !t.isEmpty()).distinct().toList();
        if (chosen.isEmpty()) throw new BusinessException(audience == Audience.SECTIONS ? "Choose at least one section." : "Choose at least one class.");
        Set<String> known = audience == Audience.SECTIONS
                ? tiers.offered(school).stream().map(Enum::name).collect(Collectors.toSet())
                : classArms.findBySchoolIdAndDeletedAtIsNull(school).stream().map(c -> c.getId().toString()).collect(Collectors.toSet());
        if (!known.containsAll(chosen)) throw new BusinessException("One of the " + (audience == Audience.SECTIONS ? "sections" : "classes") + " you chose is not in your school.");
        return chosen;
    }

    private List<Link> links(UUID school) {
        return announcements.familyLinks(school).stream().map(r -> new Link((UUID) r[0], (UUID) r[1], (UUID) r[2], (SchoolSection) r[3],
                (String) r[4], (String) r[5], Boolean.TRUE.equals(r[6]), !Boolean.FALSE.equals(r[7]))).toList();
    }

    /** A parent with several children gets one. */
    private static Collection<Link> byParent(List<Link> links) {
        Map<UUID, Link> one = new LinkedHashMap<>();
        links.forEach(l -> one.putIfAbsent(l.guardian(), l));
        return one.values();
    }

    /** A guardian whose login email the school is still holding back hears from us first through that. */
    private static boolean canEmail(Link l) {
        return l.email() != null && !l.email().isBlank() && !l.noLoginYet();
    }

    private Announcement own(UUID id) {
        return announcements.findByIdAndSchoolIdAndWithdrawnAtIsNull(id, school()).orElseThrow(() -> new ResourceNotFoundException("Announcement not found"));
    }

    private UUID school() {
        return context.getCurrentSchoolId().orElseThrow(() -> new BusinessException("Your session is not linked to a school."));
    }

    private String schoolName(UUID id) {
        return schools.findById(id).map(s -> s.getName().trim()).orElse("The school");
    }

    private String me() {
        return context.getCurrentUserId().orElseThrow(() -> new BusinessException("Sign in again to continue."));
    }

    private String myName() {
        String name = context.getAuthentication().map(a -> a.getPrincipal() instanceof Jwt jwt ? jwt.getClaimAsString("name") : null).orElse(null);
        return name != null && !name.isBlank() ? name : context.getCurrentUsername().orElse("The school");
    }

    private String myTitle() {
        return context.hasRole("PRINCIPAL") ? "Principal" : context.hasRole("HEAD_TEACHER") ? "Head Teacher" : "School Admin";
    }

    private void audit(Announcement a, String title, String description) {
        events.audit(a.getTenantId(), a.getSchoolId(), a.getId(), a.getTitle(), "Announcement", title, description,
                UUID.fromString(me()), myName(), myTitle(), AuditLogCategory.AUDIT_TRAIL);
    }
}
