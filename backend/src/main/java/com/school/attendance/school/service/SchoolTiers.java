package com.school.attendance.school.service;

import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.school.entity.School;
import com.school.attendance.school.repository.SchoolRepository;
import com.school.attendance.user.entity.SchoolSection;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.Arrays;
import java.util.List;
import java.util.UUID;

/**
 * The tiers a school offers (its topology), e.g. only Junior and Senior Secondary. The one place
 * that answers "does this school have this tier?" for screens that list tiers per school.
 * A school with no tiers recorded is treated as offering all of them (older records).
 */
@Component
@RequiredArgsConstructor
public class SchoolTiers {

    private final SchoolRepository schools;

    /** The school's tiers in the usual order (Early Years … Senior Secondary). */
    public List<SchoolSection> offered(UUID schoolId) {
        if (schoolId == null) return List.of(SchoolSection.values());
        School school = schools.findById(schoolId).orElse(null);
        if (school == null || school.getEducationalTiers() == null || school.getEducationalTiers().isEmpty()) {
            return List.of(SchoolSection.values());
        }
        return Arrays.stream(SchoolSection.values())
                .filter(s -> school.getEducationalTiers().stream().anyMatch(t -> t.name().equals(s.name())))
                .toList();
    }

    public boolean offers(UUID schoolId, SchoolSection section) {
        return offered(schoolId).contains(section);
    }

    /** Refuses a tier the school doesn't offer. */
    public void require(UUID schoolId, SchoolSection section) {
        if (section == null || offers(schoolId, section)) return;
        String name = schools.findById(schoolId).map(School::getName).orElse("This school");
        throw new BusinessException(name + " does not offer the " + section.getDisplayName() + " tier.");
    }
}
