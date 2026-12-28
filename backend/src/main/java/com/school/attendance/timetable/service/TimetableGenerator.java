package com.school.attendance.timetable.service;

import java.time.LocalTime;
import java.util.*;

/**
 * Builds a week's timetable for every class arm at once. Hard rules, never broken:
 * <ul>
 *   <li>a class has one lesson at a time (one per period);</li>
 *   <li>a teacher is never in two lessons whose times overlap, in any section (sections may have
 *       different bell schedules, so this is checked by clock time, not period number);</li>
 *   <li>a subject gets no more lessons than its periods a week.</li>
 * </ul>
 * Soft aims: a subject spread over the week (no more than its fair share on one day), a teacher's
 * day not overloaded, the same subject not twice in a row. Lessons that can't be placed are
 * reported with the reason. Locked lessons are kept where they are.
 *
 * <p>Greedy placement, hardest lessons first (busiest teachers, most periods), with a repair step
 * that moves one blocking lesson elsewhere; repeated with different tie-breaks, keeping the best.</p>
 */
public final class TimetableGenerator {

    /** A lesson period of a class's week. order: its place in the day (for "twice in a row"). */
    public record Slot(int day, UUID periodId, LocalTime start, LocalTime end, int order) {}

    /** What an arm needs: a subject, its teacher (null = none yet) and its periods a week. */
    public record Need(UUID armId, UUID subjectId, UUID staffId, int periods) {}

    public record Placed(UUID armId, UUID subjectId, UUID staffId, int day, UUID periodId) {}

    /** missing: lessons of the subject not placed. reason: why (the class's week is full, the teacher is busy …). */
    public record Unplaced(UUID armId, UUID subjectId, UUID staffId, int missing, String reason) {}

    public record Result(List<Placed> lessons, List<Unplaced> unplaced) {}

    private static final int ATTEMPTS = 30;
    private static final long TIME_BUDGET_MS = 4000;

    private final Map<UUID, List<Slot>> slotsByArm;
    private final List<Need> needs;
    private final List<Placed> fixed;
    private final int days;

    /**
     * @param slotsByArm every arm's lesson slots for the week (its section's lesson periods × school days)
     * @param needs      every arm's subjects with their periods
     * @param fixed      locked lessons, kept where they are
     */
    public TimetableGenerator(Map<UUID, List<Slot>> slotsByArm, List<Need> needs, List<Placed> fixed) {
        this.slotsByArm = slotsByArm;
        this.needs = needs;
        this.fixed = fixed;
        Set<Integer> d = new HashSet<>();
        slotsByArm.values().forEach(l -> l.forEach(s -> d.add(s.day())));
        this.days = Math.max(1, d.size());
    }

    public Result generate(long seed) {
        long until = System.currentTimeMillis() + TIME_BUDGET_MS;
        Attempt best = null;
        for (int i = 0; i < ATTEMPTS; i++) {
            Attempt a = new Attempt(new Random(seed + i * 7919L));
            a.run();
            if (best == null || a.cost() < best.cost()) best = a;
            if (best.unplacedCount() == 0 && best.spreadPenalty() == 0) break;
            if (System.currentTimeMillis() > until) break;
        }
        return best.result();
    }

    /** A subject's fair share of lessons on one day: 5 periods over 5 days = 1; 7 over 5 = 2. */
    static int dailyCap(int periods, int days) {
        return (int) Math.ceil(periods / (double) days);
    }

    // ------------------------------------------------------------------ one attempt

    private static final class Lesson {
        final UUID arm, subject, staff;
        final int periods;
        final boolean fixed;
        Slot slot;

        Lesson(UUID arm, UUID subject, UUID staff, int periods, boolean fixed) {
            this.arm = arm;
            this.subject = subject;
            this.staff = staff;
            this.periods = periods;
            this.fixed = fixed;
        }
    }

    private final class Attempt {
        final Random random;
        final List<Lesson> placed = new ArrayList<>();
        final Map<UUID, Map<String, Lesson>> armAt = new HashMap<>();          // arm -> day|period -> lesson
        final Map<UUID, List<Lesson>> teacherLessons = new HashMap<>();        // staff -> lessons
        final Map<String, Integer> subjectDay = new HashMap<>();               // arm|subject|day -> count
        final Map<String, int[]> missing = new LinkedHashMap<>();              // arm|subject -> [missing]
        final Map<String, String> why = new HashMap<>();
        final Map<String, Need> needOf = new HashMap<>();

        Attempt(Random random) {
            this.random = random;
        }

        void run() {
            Map<String, Integer> already = new HashMap<>();
            Map<String, Integer> periodsOf = new HashMap<>();
            for (Need n : needs) periodsOf.put(n.armId() + "|" + n.subjectId(), n.periods());
            for (Placed f : fixed) {
                Slot s = slotOf(f.armId(), f.day(), f.periodId());
                if (s == null) continue;
                Lesson l = new Lesson(f.armId(), f.subjectId(), f.staffId(), periodsOf.getOrDefault(f.armId() + "|" + f.subjectId(), 1), true);
                put(l, s);
                already.merge(f.armId() + "|" + f.subjectId(), 1, Integer::sum);
            }
            // Busiest teachers and biggest subjects first; ties broken differently each attempt
            Map<UUID, Integer> load = new HashMap<>();
            for (Need n : needs) if (n.staffId() != null) load.merge(n.staffId(), n.periods(), Integer::sum);
            List<Need> order = new ArrayList<>(needs);
            Collections.shuffle(order, random);
            order.sort(Comparator.comparingInt((Need n) -> n.staffId() == null ? 0 : -load.getOrDefault(n.staffId(), 0))
                    .thenComparingInt(n -> -n.periods()));
            for (Need n : order) {
                String key = n.armId() + "|" + n.subjectId();
                needOf.put(key, n);
                int todo = n.periods() - already.getOrDefault(key, 0);
                for (int i = 0; i < todo; i++) {
                    Lesson l = new Lesson(n.armId(), n.subjectId(), n.staffId(), n.periods(), false);
                    if (!place(l)) missing.computeIfAbsent(key, k -> new int[1])[0]++;
                }
            }
        }

        boolean place(Lesson l) {
            List<Slot> slots = slotsByArm.getOrDefault(l.arm, List.of());
            if (slots.isEmpty()) {
                why.put(l.arm + "|" + l.subject, "The class's section has no lesson periods in its school day.");
                return false;
            }
            int cap = dailyCap(l.periods, days);
            for (int relax : new int[]{cap, cap + 1, Integer.MAX_VALUE}) {
                Slot best = null;
                double bestScore = Double.MAX_VALUE;
                for (Slot s : slots) {
                    if (!fits(l, s, relax, null)) continue;
                    double score = score(l, s);
                    if (score < bestScore) {
                        bestScore = score;
                        best = s;
                    }
                }
                if (best != null) {
                    put(l, best);
                    return true;
                }
            }
            if (repair(l)) return true;
            boolean armFull = slots.stream().allMatch(s -> armAt.getOrDefault(l.arm, Map.of()).containsKey(key(s)));
            why.put(l.arm + "|" + l.subject, armFull
                    ? "The class's week is full: its subjects need more periods than its school day has."
                    : "The teacher is busy in every free period of this class.");
            return false;
        }

        /** Moves one lesson out of the way: a lesson of the teacher elsewhere, or another lesson of this class. */
        boolean repair(Lesson l) {
            List<Slot> slots = new ArrayList<>(slotsByArm.getOrDefault(l.arm, List.of()));
            Collections.shuffle(slots, random);
            int cap = dailyCap(l.periods, days) + 1;
            for (Slot s : slots) {
                Lesson inClass = armAt.getOrDefault(l.arm, Map.of()).get(key(s));
                if (inClass == null) {
                    // The class is free; the teacher is busy elsewhere at that time: move that lesson
                    if (l.staff == null || subjectDay.getOrDefault(l.arm + "|" + l.subject + "|" + s.day(), 0) >= cap) continue;
                    List<Lesson> blocking = teacherLessons.getOrDefault(l.staff, List.of()).stream()
                            .filter(b -> overlaps(b.slot, s)).toList();
                    if (blocking.size() != 1 || blocking.get(0).fixed) continue;
                    Lesson b = blocking.get(0);
                    Slot was = b.slot;
                    remove(b);
                    Slot other = elsewhere(b, s, l);
                    if (other != null && fits(l, s, cap, null)) {
                        put(b, other);
                        put(l, s);
                        return true;
                    }
                    put(b, was);
                } else if (!inClass.fixed && fitsIgnoring(l, s, cap, inClass)) {
                    // Another lesson of this class sits where this teacher is free: move it
                    Slot was = inClass.slot;
                    remove(inClass);
                    Slot other = elsewhere(inClass, s, l);
                    if (other != null) {
                        put(l, s);
                        put(inClass, other);
                        if (inClass.slot == other) return true;
                    }
                    if (l.slot == s) remove(l);
                    put(inClass, was);
                }
            }
            return false;
        }

        /** A slot for a moved lesson, not the one being freed. */
        Slot elsewhere(Lesson moved, Slot freeing, Lesson incoming) {
            int cap = dailyCap(moved.periods, days) + 1;
            for (Slot o : slotsByArm.getOrDefault(moved.arm, List.of())) {
                if (o.equals(freeing) && moved.arm.equals(incoming.arm)) continue;
                if (incoming.staff != null && incoming.staff.equals(moved.staff) && overlaps(o, freeing)) continue;
                if (fits(moved, o, cap, null)) return o;
            }
            return null;
        }

        boolean fits(Lesson l, Slot s, int cap, Lesson ignore) {
            if (armAt.getOrDefault(l.arm, Map.of()).containsKey(key(s))) return false;
            return fitsIgnoring(l, s, cap, ignore);
        }

        /** Everything but the class being free at that slot. */
        boolean fitsIgnoring(Lesson l, Slot s, int cap, Lesson ignore) {
            if (subjectDay.getOrDefault(l.arm + "|" + l.subject + "|" + s.day(), 0) >= cap) return false;
            if (l.staff != null) {
                for (Lesson b : teacherLessons.getOrDefault(l.staff, List.of())) {
                    if (b != ignore && overlaps(b.slot, s)) return false;
                }
            }
            return true;
        }

        double score(Lesson l, Slot s) {
            double score = subjectDay.getOrDefault(l.arm + "|" + l.subject + "|" + s.day(), 0) * 100;
            if (l.staff != null) {
                long sameDay = teacherLessons.getOrDefault(l.staff, List.of()).stream().filter(b -> b.slot.day() == s.day()).count();
                score += sameDay * 3;
            }
            Map<String, Lesson> at = armAt.getOrDefault(l.arm, Map.of());
            for (Lesson n : at.values()) {
                if (n.subject.equals(l.subject) && n.slot.day() == s.day() && Math.abs(n.slot.order() - s.order()) == 1) score += 20;
            }
            return score + random.nextDouble();
        }

        void put(Lesson l, Slot s) {
            l.slot = s;
            armAt.computeIfAbsent(l.arm, k -> new HashMap<>()).put(key(s), l);
            if (l.staff != null) teacherLessons.computeIfAbsent(l.staff, k -> new ArrayList<>()).add(l);
            subjectDay.merge(l.arm + "|" + l.subject + "|" + s.day(), 1, Integer::sum);
            placed.add(l);
        }

        void remove(Lesson l) {
            armAt.getOrDefault(l.arm, new HashMap<>()).remove(key(l.slot));
            if (l.staff != null) teacherLessons.getOrDefault(l.staff, new ArrayList<>()).remove(l);
            subjectDay.merge(l.arm + "|" + l.subject + "|" + l.slot.day(), -1, Integer::sum);
            placed.remove(l);
            l.slot = null;
        }

        Slot slotOf(UUID arm, int day, UUID period) {
            for (Slot s : slotsByArm.getOrDefault(arm, List.of())) if (s.day() == day && s.periodId().equals(period)) return s;
            return null;
        }

        int unplacedCount() {
            return missing.values().stream().mapToInt(m -> m[0]).sum();
        }

        int spreadPenalty() {
            int p = 0;
            for (var e : subjectDay.entrySet()) {
                String[] k = e.getKey().split("\\|");
                Need n = needOf.get(k[0] + "|" + k[1]);
                int cap = n == null ? 1 : dailyCap(n.periods(), days);
                if (e.getValue() > cap) p += e.getValue() - cap;
            }
            return p;
        }

        long cost() {
            return unplacedCount() * 1000L + spreadPenalty();
        }

        Result result() {
            List<Placed> out = new ArrayList<>();
            for (Lesson l : placed) if (!l.fixed) out.add(new Placed(l.arm, l.subject, l.staff, l.slot.day(), l.slot.periodId()));
            List<Unplaced> un = new ArrayList<>();
            for (var e : missing.entrySet()) {
                Need n = needOf.get(e.getKey());
                un.add(new Unplaced(n.armId(), n.subjectId(), n.staffId(), e.getValue()[0], why.getOrDefault(e.getKey(), "No free period fits.")));
            }
            return new Result(out, un);
        }
    }

    static String key(Slot s) {
        return s.day() + "|" + s.periodId();
    }

    static boolean overlaps(Slot a, Slot b) {
        return a.day() == b.day() && a.start().isBefore(b.end()) && b.start().isBefore(a.end());
    }
}
