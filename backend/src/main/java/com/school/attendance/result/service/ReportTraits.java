package com.school.attendance.result.service;

import java.util.List;

/**
 * The behaviour (affective) and skills (psychomotor) ratings found on Nigerian report cards,
 * rated 1 (poor) to 5 (excellent) by the class teacher.
 */
public final class ReportTraits {

    private ReportTraits() {}

    public record Trait(String code, String label, String group) {}

    public record Level(int value, String label) {}

    public static final String AFFECTIVE = "Behaviour";
    public static final String PSYCHOMOTOR = "Skills";

    public static final List<Trait> ALL = List.of(
            new Trait("PUNCTUALITY", "Punctuality", AFFECTIVE),
            new Trait("NEATNESS", "Neatness", AFFECTIVE),
            new Trait("POLITENESS", "Politeness", AFFECTIVE),
            new Trait("HONESTY", "Honesty", AFFECTIVE),
            new Trait("SELF_CONTROL", "Self-control", AFFECTIVE),
            new Trait("RELATIONSHIP", "Relationship with others", AFFECTIVE),
            new Trait("ATTENTIVENESS", "Attentiveness", AFFECTIVE),
            new Trait("HANDWRITING", "Handwriting", PSYCHOMOTOR),
            new Trait("SPORTS", "Sports & games", PSYCHOMOTOR),
            new Trait("CREATIVE_ARTS", "Drawing & crafts", PSYCHOMOTOR),
            new Trait("MUSIC", "Music & drama", PSYCHOMOTOR));

    public static final List<Level> SCALE = List.of(
            new Level(5, "Excellent"), new Level(4, "Very good"), new Level(3, "Good"), new Level(2, "Fair"), new Level(1, "Poor"));
}
