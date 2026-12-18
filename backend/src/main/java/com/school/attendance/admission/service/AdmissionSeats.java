package com.school.attendance.admission.service;

import com.school.attendance.admission.entity.AdmissionApplication;
import com.school.attendance.admission.entity.AdmissionApplication.Status;
import com.school.attendance.admission.entity.AdmissionIntake;
import com.school.attendance.admission.entity.AdmissionPipeline;
import com.school.attendance.admission.entity.PipelineStage;
import com.school.attendance.admission.repository.AdmissionApplicationRepository;
import com.school.attendance.admission.repository.AdmissionPipelineRepository;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.user.entity.SchoolSection;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Seats per class in an intake, and the waiting list for them.
 * <ul>
 *   <li>A seat is taken by an accepted or enrolled applicant, or by an offer still waiting for an
 *       answer. A lapsed offer (respond-by date passed) frees its seat.</li>
 *   <li>The waiting list is every applicant at the admission offer stage who has no offer yet,
 *       ranked by entrance test score (highest first); applicants exempt from the test come after
 *       the scored ones; ties go to whoever applied first.</li>
 * </ul>
 */
@Component
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AdmissionSeats {

    private final AdmissionApplicationRepository applications;
    private final AdmissionPipelineRepository pipelines;

    /** One class of an intake. {@code seats} null means no limit. */
    public record ClassSeats(SchoolSection section, String level, Integer seats, int offered, int accepted, int enrolled,
                             int taken, Integer free, int waiting) {}

    /** Every class with a seat limit or applicants in this intake. */
    public List<ClassSeats> summary(AdmissionIntake intake) {
        List<AdmissionApplication> apps = applications.findByIntakeId(intake.getId());
        Map<String, Integer> seats = intake.getSeats() == null ? Map.of() : intake.getSeats();
        Map<String, SchoolSection> levels = new TreeMap<>(String.CASE_INSENSITIVE_ORDER);
        apps.forEach(a -> levels.putIfAbsent(a.getLevel(), a.getSection()));
        seats.keySet().forEach(l -> levels.putIfAbsent(l, AdmissionLevels.sectionOf(l)));
        LocalDate today = LocalDate.now();
        Set<UUID> offerStages = offerStageIds(apps);
        List<ClassSeats> out = new ArrayList<>();
        levels.forEach((level, section) -> {
            List<AdmissionApplication> inClass = apps.stream().filter(a -> a.getLevel().equalsIgnoreCase(level)).toList();
            int offered = (int) inClass.stream().filter(a -> a.getStatus() == Status.OFFERED && !a.offerLapsed(today)).count();
            int accepted = (int) inClass.stream().filter(a -> a.getStatus() == Status.ACCEPTED).count();
            int enrolled = (int) inClass.stream().filter(a -> a.getStatus() == Status.ENROLLED).count();
            int taken = offered + accepted + enrolled;
            Integer limit = intake.seatsFor(level);
            int waiting = (int) inClass.stream().filter(a -> waiting(a, offerStages)).count();
            out.add(new ClassSeats(section, level, limit, offered, accepted, enrolled, taken,
                    limit == null ? null : Math.max(0, limit - taken), waiting));
        });
        out.sort(Comparator.comparing((ClassSeats c) -> c.section() == null ? 99 : c.section().ordinal())
                .thenComparing(c -> AdmissionLevels.order(c.level())));
        return out;
    }

    /** Seats still free for the applicant's class, or null when the class has no limit. */
    public Integer free(AdmissionIntake intake, String level) {
        Integer limit = intake.seatsFor(level);
        if (limit == null) return null;
        LocalDate today = LocalDate.now();
        long taken = applications.findByIntakeId(intake.getId()).stream()
                .filter(a -> a.getLevel().equalsIgnoreCase(level))
                .filter(a -> a.getStatus() == Status.ACCEPTED || a.getStatus() == Status.ENROLLED
                        || (a.getStatus() == Status.OFFERED && !a.offerLapsed(today)))
                .count();
        return (int) Math.max(0, limit - taken);
    }

    /** Refuses an offer when every seat in the class is taken. */
    public void requireFreeSeat(AdmissionIntake intake, AdmissionApplication a) {
        Integer free = free(intake, a.getLevel());
        if (free != null && free <= 0) {
            throw new BusinessException("All " + intake.seatsFor(a.getLevel()) + " seats for " + a.getLevel() + " in " + intake.getName()
                    + " are taken. " + a.getFirstName() + " stays on the waiting list until a seat is freed, or raise the seats on the intake.");
        }
    }

    /** The waiting list for one class, best first. */
    public List<AdmissionApplication> waitingList(UUID intakeId, String level) {
        List<AdmissionApplication> apps = applications.findByIntakeId(intakeId);
        Set<UUID> offerStages = offerStageIds(apps);
        return apps.stream()
                .filter(a -> a.getLevel().equalsIgnoreCase(level))
                .filter(a -> waiting(a, offerStages))
                .sorted(RANK)
                .toList();
    }

    /** Position on the waiting list (1 = next), keyed by application id, for every waiting applicant. */
    public Map<UUID, Integer> positions(Collection<AdmissionApplication> apps) {
        Map<UUID, Integer> out = new HashMap<>();
        Set<UUID> offerStages = offerStageIds(apps);
        apps.stream().filter(a -> waiting(a, offerStages))
                .collect(Collectors.groupingBy(a -> a.getIntakeId() + "|" + a.getLevel().toLowerCase(Locale.ROOT)))
                .values().forEach(group -> {
                    List<AdmissionApplication> ranked = group.stream().sorted(RANK).toList();
                    for (int i = 0; i < ranked.size(); i++) out.put(ranked.get(i).getId(), i + 1);
                });
        return out;
    }

    /** Highest score first; exempt (no score) after scored; then whoever applied first. */
    static final Comparator<AdmissionApplication> RANK = Comparator
            .comparing((AdmissionApplication a) -> a.getResult() == null ? Integer.MIN_VALUE : a.getResult().pct(), Comparator.reverseOrder())
            .thenComparing(AdmissionApplication::getCreatedAt, Comparator.nullsLast(Comparator.naturalOrder()));

    private static boolean waiting(AdmissionApplication a, Set<UUID> offerStageKeys) {
        return a.getStatus() == Status.IN_PROGRESS && offerStageKeys.contains(stageKey(a));
    }

    /**
     * Keys (pipeline id + stage id, as a name-based UUID) of every admission offer stage the given
     * applications' pipelines have, so "is at the offer stage" needs one pipeline lookup per version.
     */
    private Set<UUID> offerStageIds(Collection<AdmissionApplication> apps) {
        Map<UUID, AdmissionPipeline> byId = pipelines.findAllById(apps.stream().map(AdmissionApplication::getPipelineId).collect(Collectors.toSet()))
                .stream().collect(Collectors.toMap(AdmissionPipeline::getId, Function.identity()));
        Set<UUID> out = new HashSet<>();
        byId.values().forEach(p -> p.getStages().stream().filter(s -> s.type() == PipelineStage.Type.OFFER)
                .forEach(s -> out.add(key(p.getId(), s.id()))));
        return out;
    }

    private static UUID stageKey(AdmissionApplication a) {
        return key(a.getPipelineId(), a.getStageId());
    }

    private static UUID key(UUID pipelineId, String stageId) {
        return UUID.nameUUIDFromBytes((pipelineId + "|" + stageId).getBytes(java.nio.charset.StandardCharsets.UTF_8));
    }
}
