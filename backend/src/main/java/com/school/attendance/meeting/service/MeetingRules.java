package com.school.attendance.meeting.service;

import com.school.attendance.academiccalendar.service.CalendarMath;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.meeting.entity.ParentMeeting;

import java.time.LocalDateTime;
import java.util.Set;

/** How a meeting moves from asked for to held. */
public final class MeetingRules {

    public enum Mode {
        IN_PERSON("In person"), VIDEO("Video call"), PHONE("Phone call");

        public final String label;

        Mode(String label) {
            this.label = label;
        }
    }

    /** DONE and MISSED are worked out from the time, never saved. MISSED: its time came before both sides agreed. */
    public enum Status { REQUESTED, PROPOSED, CONFIRMED, DECLINED, CANCELLED, DONE, MISSED }

    /** What the school can do with one. */
    public enum Action { CONFIRM, SUGGEST, DECLINE, CANCEL, NOTES }

    static final int MINUTES = 30;
    /** Requests one parent can have waiting for an answer at once */
    static final int WAITING = 5;
    static final int KEPT_MONTHS = 12;

    private MeetingRules() {}

    static LocalDateTime now() {
        return LocalDateTime.now(CalendarMath.ZONE);
    }

    static Status shown(ParentMeeting m, LocalDateTime now) {
        Status s = Status.valueOf(m.getStatus());
        LocalDateTime start = m.getDate().atTime(m.getTime());
        return switch (s) {
            case CONFIRMED -> start.plusMinutes(MINUTES).isAfter(now) ? s : Status.DONE;
            case REQUESTED, PROPOSED -> start.isAfter(now) ? s : Status.MISSED;
            default -> s;
        };
    }

    /** Not held yet and still on. */
    static boolean open(Status s) {
        return s == Status.REQUESTED || s == Status.PROPOSED || s == Status.CONFIRMED;
    }

    static Set<Action> actions(ParentMeeting m, LocalDateTime now) {
        return switch (shown(m, now)) {
            case REQUESTED -> Set.of(Action.CONFIRM, Action.SUGGEST, Action.DECLINE);
            case PROPOSED -> Set.of(Action.SUGGEST, Action.DECLINE);
            case CONFIRMED -> Set.of(Action.SUGGEST, Action.CANCEL);
            case DONE -> Set.of(Action.NOTES);
            case DECLINED, CANCELLED, MISSED -> Set.of();
        };
    }

    /** The room or link to save. A video call can't be agreed without a link, and only a web link may be shown as "Join". */
    static String place(Mode mode, String given) {
        String p = given == null || given.isBlank() ? null : given.trim();
        if (mode == Mode.PHONE) return null;
        if (mode == Mode.VIDEO && (p == null || !p.matches("https://[^\\s/]+\\S*"))) {
            throw new BusinessException("Paste the link for the video call. It starts with https://");
        }
        return p;
    }
}
