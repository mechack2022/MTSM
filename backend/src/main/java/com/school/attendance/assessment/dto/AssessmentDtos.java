package com.school.attendance.assessment.dto;

import com.school.attendance.assessment.entity.AssessmentScheme.Band;
import com.school.attendance.assessment.entity.AssessmentScheme.Component;
import com.school.attendance.assessment.entity.AssessmentScheme.RatingLevel;

import java.time.LocalDateTime;
import java.util.List;

public final class AssessmentDtos {

    private AssessmentDtos() {}

    /** One section's rules. ratingsAllowed: only Early Years may use ratings. */
    public record Scheme(String section, String sectionLabel, String mode, String modeLabel, boolean ratingsAllowed,
                         int passMark, List<Component> components, List<Band> bands, List<RatingLevel> ratingLevels,
                         LocalDateTime updatedAt) {}

    /** schoolsCustom: schools using their own version of this section. */
    public record TenantScheme(Scheme scheme, boolean locked, long schoolsCustom) {}

    /** source: INHERITED, CUSTOM or LOCKED. tenant: the group's version, to compare with. */
    public record SchoolScheme(Scheme scheme, String source, Scheme tenant, boolean hasArchived) {}

    public record SchemeRequest(String mode, Integer passMark, List<Component> components, List<Band> bands,
                                List<RatingLevel> ratingLevels, Boolean locked) {}
}
