package com.school.attendance.announcement.service;

import com.school.attendance.announcement.dto.AnnouncementDtos.FamilyAnnouncement;
import com.school.attendance.announcement.entity.Announcement;
import com.school.attendance.announcement.repository.AnnouncementReadRepository;
import com.school.attendance.announcement.repository.AnnouncementRepository;
import com.school.attendance.announcement.service.AnnouncementRules.Audience;
import com.school.attendance.announcement.service.AnnouncementRules.Kind;
import com.school.attendance.family.service.FamilyService;
import com.school.attendance.school.entity.School;
import com.school.attendance.school.repository.SchoolRepository;
import com.school.attendance.student.entity.Student;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

/** The announcements a parent gets: from every school their children attend, for the classes they are in. */
@Service
@RequiredArgsConstructor
public class FamilyAnnouncementService {

    private final FamilyService family;
    private final AnnouncementRepository announcements;
    private final AnnouncementReadRepository reads;
    private final SchoolRepository schools;

    @Transactional(readOnly = true)
    public List<FamilyAnnouncement> list() {
        List<Student> kids = family.myChildren();
        List<Announcement> mine = mine(kids);
        if (mine.isEmpty()) return List.of();
        Set<UUID> read = new HashSet<>(reads.readBy(family.myUserId(), mine.stream().map(Announcement::getId).toList()));
        Map<UUID, String> names = schools.findAllById(kids.stream().map(Student::getSchoolId).collect(Collectors.toSet())).stream()
                .collect(Collectors.toMap(School::getId, s -> s.getName().trim()));
        return mine.stream().map(a -> new FamilyAnnouncement(a.getId(), Kind.valueOf(a.getKind()), a.getTitle(), a.getBody(), a.isPinned(),
                a.getPublishedAt(), a.getEditedAt(), a.getAuthorName(), a.getAuthorTitle(), names.get(a.getSchoolId()),
                Audience.SCHOOL.name().equals(a.getAudience()) ? List.of()
                        : kids.stream().filter(k -> isFor(a, k)).map(Student::getFirstName).toList(),
                read.contains(a.getId()))).toList();
    }

    /** Anything that isn't theirs is ignored. */
    @Transactional
    public void markRead(List<UUID> ids) {
        Set<UUID> wanted = new HashSet<>(ids);
        UUID me = family.myUserId();
        Instant now = Instant.now();
        mine(family.myChildren()).stream().map(Announcement::getId).filter(wanted::contains).forEach(id -> reads.markRead(id, me, now));
    }

    private List<Announcement> mine(List<Student> kids) {
        if (kids.isEmpty()) return List.of();
        return announcements.findBySchoolIdInAndWithdrawnAtIsNullAndPublishedAtAfterOrderByPublishedAtDesc(
                        kids.stream().map(Student::getSchoolId).collect(Collectors.toSet()), Instant.now().minus(AnnouncementRules.SHOWN_FOR)).stream()
                .filter(a -> kids.stream().anyMatch(k -> isFor(a, k))).toList();
    }

    private static boolean isFor(Announcement a, Student k) {
        return a.getSchoolId().equals(k.getSchoolId()) && AnnouncementService.isFor(a, k.getClassArmId(), k.getSchoolSection());
    }
}
