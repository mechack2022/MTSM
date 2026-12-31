package com.school.attendance.familyrequest.service;

import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.familyrequest.entity.FamilyRequest;

import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.Locale;
import java.util.Set;

/** What a parent can ask for, and how a request moves until it is finished. */
public final class RequestRules {

    /** The first two are about a day, so "Approved" is the end of them; the others still have to be done. */
    public enum Type {
        ABSENCE("Planned absence"), EARLY_PICKUP("Early pick-up"), INFO_CHANGE("Change of details"), LETTER("Letter or testimonial"),
        TRANSFER("Transfer or withdrawal"), TRANSPORT("Transport change"), MEAL("Meal plan change"), OTHER("Something else");

        public final String label;

        Type(String label) {
            this.label = label;
        }

        boolean dated() {
            return this == ABSENCE || this == EARLY_PICKUP;
        }
    }

    public enum Status {
        SUBMITTED("Sent"), IN_REVIEW("Being handled"), APPROVED("Approved"), DECLINED("Declined"), COMPLETED("Done"), CANCELLED("Cancelled");

        public final String label;

        Status(String label) {
            this.label = label;
        }
    }

    static final int NEW_A_DAY = 10;
    static final int LONGEST_ABSENCE_DAYS = 60;
    static final Duration SHOWN_FOR = Duration.ofDays(365);
    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("d MMM yyyy", Locale.ENGLISH);

    private RequestRules() {}

    /** Still going: the parent can write or cancel. An approved day off stays open until the day has passed. */
    static boolean open(FamilyRequest r, LocalDate today) {
        return switch (Status.valueOf(r.getStatus())) {
            case SUBMITTED, IN_REVIEW -> true;
            case APPROVED -> !Type.valueOf(r.getType()).dated() || !r.getToDate().isBefore(today);
            case DECLINED, COMPLETED, CANCELLED -> false;
        };
    }

    /** What the school may move it to. */
    static Set<Status> next(FamilyRequest r) {
        boolean dated = Type.valueOf(r.getType()).dated();
        return switch (Status.valueOf(r.getStatus())) {
            case SUBMITTED -> dated ? Set.of(Status.IN_REVIEW, Status.APPROVED, Status.DECLINED)
                    : Set.of(Status.IN_REVIEW, Status.APPROVED, Status.DECLINED, Status.COMPLETED);
            case IN_REVIEW -> dated ? Set.of(Status.APPROVED, Status.DECLINED) : Set.of(Status.APPROVED, Status.DECLINED, Status.COMPLETED);
            case APPROVED -> dated ? Set.of(Status.DECLINED) : Set.of(Status.COMPLETED, Status.DECLINED);
            case DECLINED, COMPLETED, CANCELLED -> Set.of();
        };
    }

    static void checkDates(Type type, LocalDate from, LocalDate to, LocalTime time, LocalDate today) {
        if (!type.dated()) return;
        if (from == null || (type == Type.ABSENCE && to == null)) throw new BusinessException("Choose the date.");
        if (from.isBefore(today)) throw new BusinessException("Choose today or a later day. For a day that has passed, ask the class teacher.");
        if (from.isAfter(today.plusYears(1))) throw new BusinessException("Choose a day within the next 12 months.");
        if (type == Type.EARLY_PICKUP) {
            if (time == null) throw new BusinessException("Choose the time you will come.");
            return;
        }
        if (to.isBefore(from)) throw new BusinessException("The last day can't be before the first day.");
        if (ChronoUnit.DAYS.between(from, to) >= LONGEST_ABSENCE_DAYS) {
            throw new BusinessException("One request can cover up to " + LONGEST_ABSENCE_DAYS + " days. Speak to the school about a longer absence.");
        }
    }

    /** The line both sides see in their list. */
    static String title(Type type, String details, LocalDate from, LocalDate to, LocalTime time) {
        return switch (type) {
            case ABSENCE -> from.equals(to) ? "Away on " + DAY.format(from) : "Away " + DAY.format(from) + " to " + DAY.format(to);
            case EARLY_PICKUP -> "Pick-up on " + DAY.format(from) + " at " + time.format(DateTimeFormatter.ofPattern("HH:mm"));
            default -> {
                String line = details.strip().lines().findFirst().orElse("").strip();
                yield line.length() <= 80 ? line : line.substring(0, 79).strip() + "…";
            }
        };
    }
}
