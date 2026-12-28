package com.school.attendance.timetable.service;

import com.school.attendance.timetable.service.TimetableGenerator.*;
import org.junit.jupiter.api.Test;

import java.time.LocalTime;
import java.util.*;

import static org.assertj.core.api.Assertions.assertThat;

class TimetableGeneratorTest {

    /** A week of n lessons a day, Monday to Friday, from 08:00 in lessons of the given minutes. */
    static List<Slot> week(int perDay, int minutes, List<UUID> periodIds) {
        List<Slot> out = new ArrayList<>();
        for (int d = 1; d <= 5; d++) {
            LocalTime t = LocalTime.of(8, 0);
            for (int p = 0; p < perDay; p++) {
                out.add(new Slot(d, periodIds.get(p), t, t.plusMinutes(minutes), p));
                t = t.plusMinutes(minutes);
            }
        }
        return out;
    }

    static List<UUID> ids(int n) {
        List<UUID> l = new ArrayList<>();
        for (int i = 0; i < n; i++) l.add(UUID.randomUUID());
        return l;
    }

    /** No class twice in a period; no teacher in two overlapping lessons. */
    static void assertNoClashes(Result r, Map<UUID, List<Slot>> slots) {
        Set<String> classSlots = new HashSet<>();
        Map<UUID, List<Slot>> byTeacher = new HashMap<>();
        for (Placed p : r.lessons()) {
            assertThat(classSlots.add(p.armId() + "|" + p.day() + "|" + p.periodId())).as("class double-booked").isTrue();
            Slot s = slots.get(p.armId()).stream().filter(x -> x.day() == p.day() && x.periodId().equals(p.periodId())).findFirst().orElseThrow();
            if (p.staffId() == null) continue;
            for (Slot other : byTeacher.getOrDefault(p.staffId(), List.of())) {
                assertThat(TimetableGenerator.overlaps(other, s)).as("teacher in two places").isFalse();
            }
            byTeacher.computeIfAbsent(p.staffId(), k -> new ArrayList<>()).add(s);
        }
    }

    @Test
    void wale_teachesInSeveralClassesButNeverTwoAtOnce() {
        List<UUID> jssPeriods = ids(8);
        UUID gold = UUID.randomUUID(), silver = UUID.randomUUID(), sss = UUID.randomUUID();
        Map<UUID, List<Slot>> slots = Map.of(gold, week(8, 40, jssPeriods), silver, week(8, 40, jssPeriods), sss, week(8, 40, jssPeriods));
        UUID wale = UUID.randomUUID(), ada = UUID.randomUUID(), musa = UUID.randomUUID();
        UUID maths = UUID.randomUUID(), econ = UUID.randomUUID(), physics = UUID.randomUUID(), english = UUID.randomUUID();
        List<Need> needs = List.of(
                new Need(gold, maths, wale, 5), new Need(silver, maths, wale, 5), new Need(sss, econ, wale, 4), new Need(sss, physics, wale, 4),
                new Need(gold, english, ada, 5), new Need(silver, english, ada, 5), new Need(sss, english, ada, 5),
                new Need(gold, physics, musa, 3), new Need(silver, physics, musa, 3), new Need(sss, maths, musa, 5));

        Result r = new TimetableGenerator(slots, needs, List.of()).generate(1);

        assertThat(r.unplaced()).isEmpty();
        assertThat(r.lessons()).hasSize(44);
        assertNoClashes(r, slots);
        assertThat(r.lessons().stream().filter(l -> l.staffId().equals(wale))).hasSize(18);
        // Five Maths lessons in Gold: one a day
        assertThat(r.lessons().stream().filter(l -> l.armId().equals(gold) && l.subjectId().equals(maths)).map(Placed::day).distinct()).hasSize(5);
    }

    @Test
    void sectionsWithDifferentBellsAreCheckedByClockTime() {
        // Primary lessons are 35 minutes, JSS 40: period 2 of one overlaps period 2 of the other
        UUID pri = UUID.randomUUID(), jss = UUID.randomUUID(), teacher = UUID.randomUUID();
        Map<UUID, List<Slot>> slots = Map.of(pri, week(4, 35, ids(4)), jss, week(4, 40, ids(4)));
        List<Need> needs = List.of(new Need(pri, UUID.randomUUID(), teacher, 10), new Need(jss, UUID.randomUUID(), teacher, 8));

        Result r = new TimetableGenerator(slots, needs, List.of()).generate(3);

        assertNoClashes(r, slots);
        assertThat(r.lessons().size() + r.unplaced().stream().mapToInt(Unplaced::missing).sum()).isEqualTo(18);
    }

    @Test
    void aClassNeedingMorePeriodsThanItsWeekIsReported() {
        UUID arm = UUID.randomUUID();
        Map<UUID, List<Slot>> slots = Map.of(arm, week(4, 40, ids(4))); // 20 periods a week
        List<Need> needs = List.of(new Need(arm, UUID.randomUUID(), null, 10), new Need(arm, UUID.randomUUID(), null, 12));

        Result r = new TimetableGenerator(slots, needs, List.of()).generate(5);

        assertThat(r.lessons()).hasSize(20);
        assertThat(r.unplaced()).hasSize(1).first().satisfies(u -> {
            assertThat(u.missing()).isEqualTo(2);
            assertThat(u.reason()).contains("week is full");
        });
    }

    @Test
    void lockedLessonsStayWhereTheyAre() {
        List<UUID> periods = ids(6);
        UUID arm = UUID.randomUUID(), maths = UUID.randomUUID(), teacher = UUID.randomUUID();
        Map<UUID, List<Slot>> slots = Map.of(arm, week(6, 40, periods));
        Placed locked = new Placed(arm, maths, teacher, 1, periods.get(0));

        Result r = new TimetableGenerator(slots, List.of(new Need(arm, maths, teacher, 5)), List.of(locked)).generate(9);

        assertThat(r.lessons()).hasSize(4).noneMatch(l -> l.day() == 1);
        assertThat(r.unplaced()).isEmpty();
    }

    @Test
    void aSubjectsFairShareADay() {
        assertThat(TimetableGenerator.dailyCap(5, 5)).isEqualTo(1);
        assertThat(TimetableGenerator.dailyCap(7, 5)).isEqualTo(2);
        assertThat(TimetableGenerator.dailyCap(2, 5)).isEqualTo(1);
    }
}
