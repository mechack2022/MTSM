package com.school.attendance.attendance.service;

import com.school.attendance.academiccalendar.service.CalendarMath;
import com.school.attendance.attendance.dto.AttendanceDtos.CalendarDay;
import com.school.attendance.attendance.dto.AttendanceDtos.Counts;
import com.school.attendance.attendance.dto.AttendanceDtos.DayInfo;
import com.school.attendance.attendance.dto.AttendanceDtos.TrendPoint;
import com.school.attendance.attendance.dto.StaffAttendanceDtos.*;
import com.school.attendance.attendance.entity.AttendanceSettings;
import com.school.attendance.attendance.entity.AttendanceStatus;
import com.school.attendance.attendance.entity.StaffAttendance;
import com.school.attendance.attendance.entity.StaffCorrectionRequest;
import com.school.attendance.attendance.entity.StaffCorrectionRequest.Status;
import com.school.attendance.attendance.entity.StaffEntrySource;
import com.school.attendance.attendance.repository.AttendanceSettingsRepository;
import com.school.attendance.attendance.repository.StaffAttendanceRepository;
import com.school.attendance.attendance.repository.StaffCorrectionRequestRepository;
import com.school.attendance.attendance.service.StudentAttendanceService.Viewer;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.common.exception.ResourceNotFoundException;
import com.school.attendance.user.entity.Staff;
import com.school.attendance.user.repository.StaffRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.*;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Staff attendance, one record per staff member per school day.
 *
 * <p>Staff sign themselves in and out on the day (when the school allows it). The time is the
 * server's, never typed, and signing in after the start time plus the grace minutes is late.
 * The School Admin, Head Teacher and Principal keep the staff register: they mark those who did
 * not sign in and correct mistakes.</p>
 *
 * <p>Entries made after the fact are controlled: anything entered by hand for a past day, any
 * time typed by hand, and any change to a staff member's own sign-in needs a note saying why; a
 * typed time cannot be later than now; Head Teachers and Principals can go back only so many
 * days (the School Admin any day); every save is audited; and a record entered on a later day
 * is shown as "entered later". A staff member who forgot to sign in asks for a correction, which
 * a supervisor approves or rejects.</p>
 */
@Service
@RequiredArgsConstructor
@Transactional(noRollbackFor = BusinessException.class)
public class StaffAttendanceService {

    private static final int TREND_DAYS = 10;
    private static final DateTimeFormatter LONG_DATE = DateTimeFormatter.ofPattern("EEEE d MMMM yyyy");
    private static final DateTimeFormatter HM = DateTimeFormatter.ofPattern("HH:mm");
    /** Staff who still work at the school. On leave stays on the register (to be marked excused). */
    private static final Set<String> ON_ROLL = Set.of("ACTIVE", "ON_LEAVE");

    private final StaffAttendanceRepository records;
    private final StaffCorrectionRequestRepository requests;
    private final StaffRepository staffRepository;
    private final AttendanceSettingsRepository settingsRepository;
    private final SchoolDays schoolDays;
    private final AttendanceEvents events;
    private final com.school.attendance.attendance.repository.StaffDayClosureRepository closures;

    /** School time; replaced in tests. */
    private Clock clock = Clock.system(CalendarMath.ZONE);

    void useClock(Clock c) {
        this.clock = c;
    }

    // ---- The staff register -------------------------------------------------------------

    @Transactional(readOnly = true, noRollbackFor = BusinessException.class)
    public StaffDay day(Viewer v, LocalDate requested) {
        requireSupervisor(v);
        SchoolDays.Calendar cal = schoolDays.calendar(v.tenantId(), v.schoolId());
        LocalDate today = today();
        LocalDate date = requested != null ? requested : today;
        DayInfo day = StudentAttendanceService.dayInfo(cal, date, today);
        AttendanceSettings s = settings(v);

        List<Staff> roll = roll(v.schoolId(), date);
        Map<UUID, StaffAttendance> marked = records.findBySchoolIdAndDate(v.schoolId(), date).stream()
                .collect(Collectors.toMap(StaffAttendance::getStaffId, Function.identity()));
        Optional<com.school.attendance.attendance.entity.StaffDayClosure> closure = closures.findBySchoolIdAndDate(v.schoolId(), date);
        // A day is over once it is past, or closed: an open sign-in then means a missing sign-out
        boolean over = date.isBefore(today) || closure.isPresent();

        Optional<SchoolDays.Term> term = cal.currentOrLast(date);
        LocalDate termFrom = term.map(SchoolDays.Term::start).orElse(date);
        LocalDate termTo = term.map(t -> min(t.end(), min(date, today))).orElse(date);
        Map<UUID, Counts> termByStaff = termTo.isBefore(termFrom) ? Map.of() : countsBy(records.countByStaff(v.schoolId(), termFrom, termTo));
        List<LocalDate> countable = countableDays(v.schoolId(), cal, termFrom, termTo, today);

        // Everyone on the roll, plus anyone marked that day who has since left
        Map<UUID, Staff> people = new LinkedHashMap<>();
        roll.forEach(p -> people.put(p.getId(), p));
        for (UUID id : marked.keySet()) {
            if (!people.containsKey(id)) staffRepository.findById(id).ifPresent(p -> people.put(id, p));
        }
        List<StaffRow> rows = people.values().stream()
                .sorted(Comparator.comparing((Staff p) -> p.getLastName().toLowerCase()).thenComparing(p -> p.getFirstName().toLowerCase()))
                .map(p -> row(p, marked.get(p.getId()), termByStaff.getOrDefault(p.getId(), Counts.NONE), over,
                        notMarked(p, countable, termByStaff.getOrDefault(p.getId(), Counts.NONE))))
                .toList();

        Counts counts = count(marked.values());
        int notMarked = (int) rows.stream().filter(r -> r.status() == null).count();

        List<TrendPoint> trend = new ArrayList<>();
        List<LocalDate> days = new ArrayList<>();
        for (LocalDate d = min(date, today); days.size() < TREND_DAYS && !d.isBefore(min(date, today).minusDays(60)); d = d.minusDays(1)) {
            if (cal.day(d).schoolDay()) days.add(0, d);
        }
        if (!days.isEmpty()) {
            Map<LocalDate, Counts> byDay = countsBy(records.countByDay(v.schoolId(), days.get(0), days.get(days.size() - 1)));
            for (LocalDate d : days) {
                Counts c = byDay.getOrDefault(d, Counts.NONE);
                trend.add(new TrendPoint(d, c.rate(), c.marked()));
            }
        }

        List<StaffFlag> flags = termByStaff.entrySet().stream()
                .filter(e -> e.getValue().absent() + e.getValue().late() > 0 && people.containsKey(e.getKey()))
                .sorted(Comparator.comparingLong((Map.Entry<UUID, Counts> e) -> -e.getValue().absent())
                        .thenComparingLong(e -> -e.getValue().late()))
                .limit(5)
                .map(e -> new StaffFlag(e.getKey(), name(people.get(e.getKey())), role(people.get(e.getKey())),
                        e.getValue().absent(), e.getValue().late(), e.getValue().rate()))
                .toList();

        String blocked = readOnlyReason(v, day, today, s);
        int noSignOut = (int) rows.stream().filter(StaffRow::noSignOut).count();
        int onLeave = (int) rows.stream().filter(r -> r.onLeave()).count();
        return new StaffDay(day, blocked == null, blocked, rules(s), rows.size(), notMarked, counts, rows,
                trend, term.map(SchoolDays.Term::name).orElse(null), sum(termByStaff.values()), flags,
                requests.countBySchoolIdAndStatus(v.schoolId(), Status.PENDING),
                closure.map(c -> new Closure(c.getClosedAt(), c.getClosedByName(), c.isAutomatic(), c.getAbsent(), c.getExcused())).orElse(null),
                blocked == null && notMarked > 0, noSignOut, onLeave);
    }

    // ---- Closing the day ----------------------------------------------------------------

    /**
     * A supervisor closes a day: everyone on that day's register not yet signed in or marked is
     * marked absent (staff on leave: excused, "On leave"). Marks can still be corrected.
     */
    public CloseResult closeDay(Viewer v, LocalDate requested) {
        requireSupervisor(v);
        LocalDate today = today();
        LocalDate date = requested != null ? requested : today;
        SchoolDays.Calendar cal = schoolDays.calendar(v.tenantId(), v.schoolId());
        DayInfo day = StudentAttendanceService.dayInfo(cal, date, today);
        AttendanceSettings s = settings(v);
        String blocked = readOnlyReason(v, day, today, s);
        if (blocked != null) throw new BusinessException(blocked);
        int[] n = close(v.tenantId(), v.schoolId(), date, v.name(), false);
        if (n[0] + n[1] > 0) {
            events.audit(v.tenantId(), v.schoolId(), v.schoolId(), "Staff register · " + date, "Staff attendance", "Staff day closed",
                    date.format(LONG_DATE) + (date.isBefore(today) ? " (closed later, on " + today.format(LONG_DATE) + ")" : "")
                            + ": " + n[0] + " not signed in marked absent" + (n[1] > 0 ? ", " + n[1] + " on leave marked excused" : "") + ".",
                    v.userId(), v.name(), v.role());
        }
        return new CloseResult(n[0], n[1], day(v, date));
    }

    /**
     * The nightly-ish job, for one school: once today's close time has passed on a school day, the
     * day closes by itself. Days the job missed (the server was down) are closed too, up to five
     * school days back, but only for schools already closing days, so nothing is closed backwards
     * the first time.
     */
    public int closeIfDue(UUID tenantId, UUID schoolId, LocalDateTime now) {
        AttendanceSettings s = settingsRepository.findById(schoolId).orElse(AttendanceSettings.defaults(schoolId, tenantId));
        if (!s.autoClose()) return 0;
        SchoolDays.Calendar cal = schoolDays.calendar(tenantId, schoolId);
        LocalDate today = now.toLocalDate();
        List<LocalDate> due = new ArrayList<>();
        Optional<com.school.attendance.attendance.entity.StaffDayClosure> last = closures.findFirstBySchoolIdOrderByDateDesc(schoolId);
        if (last.isPresent()) {
            LocalDate from = last.get().getDate().plusDays(1);
            LocalDate earliest = today.minusDays(7);
            for (LocalDate d = from.isBefore(earliest) ? earliest : from; d.isBefore(today); d = d.plusDays(1)) {
                if (cal.day(d).schoolDay()) due.add(d);
            }
            if (due.size() > 5) due = due.subList(due.size() - 5, due.size());
        }
        if (!now.toLocalTime().isBefore(s.closeTime()) && cal.day(today).schoolDay()) due.add(today);
        int closed = 0;
        for (LocalDate d : due) {
            if (closures.findBySchoolIdAndDate(schoolId, d).isPresent()) continue;
            int[] n = close(tenantId, schoolId, d, null, true);
            closed++;
            if (n[0] + n[1] > 0) {
                events.audit(tenantId, schoolId, schoolId, "Staff register · " + d, "Staff attendance", "Staff day closed",
                        d.format(LONG_DATE) + " closed by itself at " + s.closeTime().format(HM) + ": " + n[0] + " not signed in marked absent"
                                + (n[1] > 0 ? ", " + n[1] + " on leave marked excused" : "") + ".",
                        null, "System", "SYSTEM");
            }
        }
        return closed;
    }

    /** Marks everyone on the day's register who has no mark; records the closure. Returns {absent, excused}. */
    private int[] close(UUID tenantId, UUID schoolId, LocalDate date, String by, boolean automatic) {
        AttendanceSettings s = settingsRepository.findById(schoolId).orElse(AttendanceSettings.defaults(schoolId, tenantId));
        Set<UUID> marked = records.findBySchoolIdAndDate(schoolId, date).stream().map(StaffAttendance::getStaffId).collect(Collectors.toSet());
        LocalDateTime stamp = LocalDateTime.now(clock);
        String note = automatic ? "Not signed in or marked when the day closed at " + s.closeTime().format(HM)
                : "Not signed in or marked when " + by + " closed the day";
        int absent = 0, excused = 0;
        for (Staff p : roll(schoolId, date)) {
            if (marked.contains(p.getId())) continue;
            boolean leave = onLeave(p);
            records.save(StaffAttendance.builder().tenantId(tenantId).schoolId(schoolId).staffId(p.getId()).date(date)
                    .status(leave ? AttendanceStatus.EXCUSED : AttendanceStatus.ABSENT).reason(leave ? "On leave" : null)
                    .selfSignedIn(false).entry(StaffEntrySource.OFFICE).entryNote(note).autoClosed(true)
                    .markedByName(automatic ? "System (day closed)" : by).markedAt(stamp).build());
            if (leave) excused++; else absent++;
        }
        var c = closures.findBySchoolIdAndDate(schoolId, date).orElse(null);
        if (c == null) {
            closures.save(com.school.attendance.attendance.entity.StaffDayClosure.builder().tenantId(tenantId).schoolId(schoolId).date(date)
                    .closedAt(stamp).closedByName(by).automatic(automatic).absent(absent).excused(excused).build());
        } else {
            c.setAbsent(c.getAbsent() + absent);
            c.setExcused(c.getExcused() + excused);
            closures.save(c);
        }
        return new int[]{absent, excused};
    }

    /** School days this term that count as missed when unmarked: up to yesterday, and today once it is closed. */
    private List<LocalDate> countableDays(UUID schoolId, SchoolDays.Calendar cal, LocalDate from, LocalDate to, LocalDate today) {
        if (to.isBefore(from)) return List.of();
        LocalDate last = to;
        if (!to.isBefore(today)) last = closures.findBySchoolIdAndDate(schoolId, today).isPresent() ? today : today.minusDays(1);
        return last.isBefore(from) ? List.of() : cal.schoolDays(from, last);
    }

    /** School days since they started with no mark at all. */
    private static int notMarked(Staff p, List<LocalDate> countable, Counts marked) {
        LocalDate start = startDate(p);
        long days = countable.stream().filter(d -> !d.isBefore(start)).count();
        return (int) Math.max(0, days - marked.marked());
    }

    /** Marks the staff given; others are left as they are. One audit entry per save. */
    public StaffDay save(Viewer v, LocalDate date, SaveStaffRegister request) {
        requireSupervisor(v);
        SchoolDays.Calendar cal = schoolDays.calendar(v.tenantId(), v.schoolId());
        LocalDate today = today();
        DayInfo day = StudentAttendanceService.dayInfo(cal, date, today);
        AttendanceSettings s = settings(v);
        String blocked = readOnlyReason(v, day, today, s);
        if (blocked != null) throw new BusinessException(blocked);

        boolean past = date.isBefore(today);
        LocalTime now = LocalTime.now(clock);
        Map<UUID, Staff> roll = roll(v.schoolId(), date).stream().collect(Collectors.toMap(Staff::getId, Function.identity()));
        Map<UUID, StaffAttendance> existing = records.findBySchoolIdAndDate(v.schoolId(), date).stream()
                .collect(Collectors.toMap(StaffAttendance::getStaffId, Function.identity()));
        Set<UUID> seen = new HashSet<>();
        List<String> entered = new ArrayList<>();
        List<String> changes = new ArrayList<>();
        LocalDateTime stamp = LocalDateTime.now(clock);

        for (StaffEntry e : request.entries()) {
            if (!seen.add(e.staffId())) throw new BusinessException("A staff member is marked twice. Reload the register and try again.");
            Staff p = roll.get(e.staffId());
            StaffAttendance a = existing.get(e.staffId());
            if (p == null && a == null) throw new BusinessException("A staff member in the list does not work at this school. Reload the register and try again.");
            String who = p != null ? name(p) : staffRepository.findById(e.staffId()).map(this::name).orElse("A former staff member");
            String reason = blankToNull(e.reason());
            String note = blankToNull(e.note());
            boolean attended = e.status().attended();
            LocalTime in = attended ? trim(e.signInAt()) : null;
            LocalTime out = attended ? trim(e.signOutAt()) : null;

            if (e.status() == AttendanceStatus.EXCUSED && reason == null) throw new BusinessException("Give the reason " + who + " is excused.");
            if (out != null && in == null) throw new BusinessException("Give " + who + "'s sign-in time before the sign-out time.");
            if (in != null && out != null && !out.isAfter(in)) throw new BusinessException(who + "'s sign-out time must be after the sign-in time.");
            if (!past && in != null && in.isAfter(now)) throw new BusinessException(who + "'s sign-in time cannot be later than now (" + now.format(HM) + ").");
            if (!past && out != null && out.isAfter(now)) throw new BusinessException(who + "'s sign-out time cannot be later than now (" + now.format(HM) + ").");
            if (e.status() == AttendanceStatus.PRESENT) reason = null;

            boolean typedTimes = a == null ? in != null || out != null : !Objects.equals(a.getSignInAt(), in) || !Objects.equals(a.getSignOutAt(), out);
            String change = a == null ? null : describe(who, a, e.status(), in, out, reason);
            if (a != null && change == null) continue;
            // Entries after the fact, typed times and changes to a staff member's own sign-in say why
            boolean needsNote = past || typedTimes || (a != null && a.entry() != StaffEntrySource.OFFICE);
            if (needsNote && note == null) {
                throw new BusinessException("Say why " + who + "'s attendance is entered by hand, for example: forgot to sign in, seen at assembly 7:45.");
            }

            if (a == null) {
                records.save(StaffAttendance.builder().tenantId(v.tenantId()).schoolId(v.schoolId()).staffId(e.staffId()).date(date)
                        .status(e.status()).signInAt(in).signOutAt(out).reason(reason).selfSignedIn(false)
                        .entry(StaffEntrySource.OFFICE).entryNote(note).markedByName(v.name()).markedAt(stamp).build());
                entered.add(who + ": " + label(e.status()) + (in != null ? " in " + in.format(HM) : "") + (out != null ? ", out " + out.format(HM) : "")
                        + (note != null ? " (" + note + ")" : ""));
                continue;
            }
            changes.add(change + (note != null ? " (" + note + ")" : ""));
            a.setStatus(e.status());
            a.setSignInAt(in);
            a.setSignOutAt(out);
            a.setReason(reason);
            a.setAutoClosed(null);
            if (typedTimes) a.setEntry(StaffEntrySource.OFFICE);
            if (note != null) a.setEntryNote(note);
            a.setUpdatedByName(v.name());
            a.setUpdatedAt(stamp);
            records.save(a);
        }
        if (!entered.isEmpty() || !changes.isEmpty()) {
            List<String> parts = new ArrayList<>();
            if (!entered.isEmpty()) parts.add("Entered by hand: " + String.join("; ", entered));
            if (!changes.isEmpty()) parts.add("Corrected: " + String.join("; ", changes));
            events.audit(v.tenantId(), v.schoolId(), v.schoolId(), "Staff register · " + date, "Staff attendance",
                    changes.isEmpty() ? "Staff attendance entered by hand" : "Staff attendance corrected",
                    date.format(LONG_DATE) + (past ? " (entered later, on " + today.format(LONG_DATE) + ")" : "") + ". "
                            + String.join(". ", parts) + ".",
                    v.userId(), v.name(), v.role());
        }
        return day(v, date);
    }

    // ---- My attendance ------------------------------------------------------------------

    @Transactional(readOnly = true, noRollbackFor = BusinessException.class)
    public Me me(Viewer v) {
        Optional<Staff> self = self(v);
        SchoolDays.Calendar cal = schoolDays.calendar(v.tenantId(), v.schoolId());
        LocalDate today = today();
        DayInfo day = StudentAttendanceService.dayInfo(cal, today, today);
        AttendanceSettings s = settings(v);
        if (self.isEmpty()) {
            return new Me(null, v.name(), null, day, rules(s), null, null, false, false,
                    "Your login is not linked to a staff record at this school, so there is nothing to sign in to.",
                    null, Counts.NONE, List.of(), List.of());
        }
        Staff p = self.get();
        StaffAttendance a = records.findByStaffIdAndDate(p.getId(), today).orElse(null);
        String cannot = cannotSignIn(day, s, a);
        boolean canOut = a != null && a.getSignInAt() != null && a.getSignOutAt() == null && a.getStatus().attended();
        Optional<SchoolDays.Term> term = cal.currentOrLast(today);
        List<StaffAttendance> list = term.map(t -> records.findByStaffIdAndDateBetweenOrderByDateDesc(p.getId(), t.start(), min(t.end(), today)))
                .orElse(List.of());
        List<CorrectionRequest> mine = requests.findTop20ByStaffIdOrderByRequestedAtDesc(p.getId()).stream()
                .map(r -> view(r, p)).toList();
        return new Me(p.getId(), name(p), role(p), day, rules(s), a == null ? null : mark(a),
                a == null ? null : (a.getUpdatedByName() != null ? a.getUpdatedByName() : a.isSelfSignedIn() ? null : a.getMarkedByName()),
                cannot == null, canOut, cannot, term.map(SchoolDays.Term::name).orElse(null), count(list),
                list.stream().map(this::mark).toList(), mine);
    }

    public Me signIn(Viewer v) {
        Staff p = requireSelf(v);
        LocalDate today = today();
        DayInfo day = StudentAttendanceService.dayInfo(schoolDays.calendar(v.tenantId(), v.schoolId()), today, today);
        AttendanceSettings s = settings(v);
        StaffAttendance a = records.findByStaffIdAndDate(p.getId(), today).orElse(null);
        String cannot = cannotSignIn(day, s, a);
        if (cannot != null) throw new BusinessException(cannot);
        LocalTime now = LocalTime.now(clock).truncatedTo(ChronoUnit.MINUTES);
        records.save(StaffAttendance.builder().tenantId(v.tenantId()).schoolId(v.schoolId()).staffId(p.getId()).date(today)
                .status(s.isLate(now) ? AttendanceStatus.LATE : AttendanceStatus.PRESENT).signInAt(now).selfSignedIn(true)
                .entry(StaffEntrySource.SELF).markedByName(name(p)).markedAt(LocalDateTime.now(clock)).build());
        return me(v);
    }

    public Me signOut(Viewer v) {
        Staff p = requireSelf(v);
        StaffAttendance a = records.findByStaffIdAndDate(p.getId(), today()).orElse(null);
        if (a == null || a.getSignInAt() == null || !a.getStatus().attended()) throw new BusinessException("Sign in first. You have not signed in today.");
        if (a.getSignOutAt() != null) throw new BusinessException("You signed out at " + a.getSignOutAt().format(HM) + ".");
        LocalTime now = LocalTime.now(clock).truncatedTo(ChronoUnit.MINUTES);
        if (!now.isAfter(a.getSignInAt())) throw new BusinessException("You signed in at " + a.getSignInAt().format(HM) + ". Sign out later.");
        a.setSignOutAt(now);
        records.save(a);
        return me(v);
    }

    // ---- Correction requests ------------------------------------------------------------

    /** A staff member asks for a day to be corrected: the time they arrived (and left), and what happened. */
    public Me requestCorrection(Viewer v, NewCorrectionRequest r) {
        Staff p = requireSelf(v);
        LocalDate today = today();
        AttendanceSettings s = settings(v);
        SchoolDays.Calendar cal = schoolDays.calendar(v.tenantId(), v.schoolId());
        SchoolDays.Day d = cal.day(r.date());
        LocalTime in = trim(r.signInAt());
        LocalTime out = trim(r.signOutAt());
        if (r.date().isAfter(today)) throw new BusinessException("That day has not come yet.");
        if (!d.schoolDay()) throw new BusinessException(d.closedReason());
        if (ChronoUnit.DAYS.between(r.date(), today) > s.staffDays()) {
            throw new BusinessException("Corrections can be asked for up to " + days(s.staffDays()) + " back. Speak to the School Admin about older days.");
        }
        if (r.date().equals(today) && in.isAfter(LocalTime.now(clock))) throw new BusinessException("The time you arrived cannot be later than now.");
        if (out != null && !out.isAfter(in)) throw new BusinessException("The time you left must be after the time you arrived.");
        if (r.date().equals(today) && out != null && out.isAfter(LocalTime.now(clock))) throw new BusinessException("The time you left cannot be later than now.");
        if (requests.findFirstByStaffIdAndDateAndStatus(p.getId(), r.date(), Status.PENDING).isPresent()) {
            throw new BusinessException("You have already asked for " + r.date().format(LONG_DATE) + " to be corrected. Wait for the answer, or withdraw it first.");
        }
        StaffAttendance a = records.findByStaffIdAndDate(p.getId(), r.date()).orElse(null);
        if (a != null && Objects.equals(a.getSignInAt(), in) && Objects.equals(a.getSignOutAt(), out) && a.getStatus().attended()) {
            throw new BusinessException("Your record for that day already shows these times.");
        }
        requests.save(StaffCorrectionRequest.builder().tenantId(v.tenantId()).schoolId(v.schoolId()).staffId(p.getId()).date(r.date())
                .signInAt(in).signOutAt(out).reason(r.reason().trim()).status(Status.PENDING).requestedAt(LocalDateTime.now(clock)).build());
        return me(v);
    }

    public Me withdrawRequest(Viewer v, UUID id) {
        Staff p = requireSelf(v);
        StaffCorrectionRequest r = requests.findById(id).filter(x -> x.getStaffId().equals(p.getId()))
                .orElseThrow(() -> new ResourceNotFoundException("Request not found"));
        if (r.getStatus() != Status.PENDING) throw new BusinessException("This request has already been answered.");
        r.setStatus(Status.WITHDRAWN);
        r.setDecidedAt(LocalDateTime.now(clock));
        requests.save(r);
        return me(v);
    }

    @Transactional(readOnly = true, noRollbackFor = BusinessException.class)
    public List<CorrectionRequest> pendingRequests(Viewer v) {
        requireSupervisor(v);
        return requests.findBySchoolIdAndStatusOrderByRequestedAtAsc(v.schoolId(), Status.PENDING).stream()
                .map(r -> view(r, staffRepository.findById(r.getStaffId()).orElse(null)))
                .toList();
    }

    /** Sets the day from the request: present or late by the school's rule. */
    public CorrectionRequest approve(Viewer v, UUID id, Decision decision) {
        StaffCorrectionRequest r = pending(v, id);
        Staff p = staffRepository.findById(r.getStaffId()).orElseThrow(() -> new ResourceNotFoundException("Staff member not found"));
        LocalDate today = today();
        AttendanceSettings s = settings(v);
        DayInfo day = StudentAttendanceService.dayInfo(schoolDays.calendar(v.tenantId(), v.schoolId()), r.getDate(), today);
        String blocked = readOnlyReason(v, day, today, s);
        if (blocked != null) throw new BusinessException(blocked);

        LocalDateTime stamp = LocalDateTime.now(clock);
        AttendanceStatus status = s.isLate(r.getSignInAt()) ? AttendanceStatus.LATE : AttendanceStatus.PRESENT;
        String note = "Asked by " + name(p) + ": " + r.getReason();
        StaffAttendance a = records.findByStaffIdAndDate(p.getId(), r.getDate()).orElse(null);
        String before = a == null ? "nothing on record" : label(a.getStatus()) + (a.getSignInAt() != null ? " in " + a.getSignInAt().format(HM) : "");
        if (a == null) {
            records.save(StaffAttendance.builder().tenantId(r.getTenantId()).schoolId(r.getSchoolId()).staffId(p.getId()).date(r.getDate())
                    .status(status).signInAt(r.getSignInAt()).signOutAt(r.getSignOutAt()).selfSignedIn(false)
                    .entry(StaffEntrySource.REQUEST).entryNote(note).markedByName(v.name()).markedAt(stamp).build());
        } else {
            a.setStatus(status);
            a.setSignInAt(r.getSignInAt());
            a.setSignOutAt(r.getSignOutAt());
            a.setReason(null);
            a.setAutoClosed(null);
            a.setEntry(StaffEntrySource.REQUEST);
            a.setEntryNote(note);
            a.setUpdatedByName(v.name());
            a.setUpdatedAt(stamp);
            records.save(a);
        }
        r.setStatus(Status.APPROVED);
        r.setDecidedByName(v.name());
        r.setDecidedAt(stamp);
        r.setDecisionNote(blankToNull(decision == null ? null : decision.note()));
        requests.save(r);
        events.audit(v.tenantId(), v.schoolId(), r.getId(), "Staff correction · " + name(p) + " · " + r.getDate(), "Staff attendance",
                "Staff attendance corrected on request",
                name(p) + ", " + r.getDate().format(LONG_DATE) + ": " + before + " → " + label(status) + " in " + r.getSignInAt().format(HM)
                        + (r.getSignOutAt() != null ? ", out " + r.getSignOutAt().format(HM) : "") + ". Reason given: " + r.getReason() + ".",
                v.userId(), v.name(), v.role());
        return view(r, p);
    }

    public CorrectionRequest reject(Viewer v, UUID id, Decision decision) {
        StaffCorrectionRequest r = pending(v, id);
        String note = blankToNull(decision == null ? null : decision.note());
        if (note == null) throw new BusinessException("Say why the request is rejected. The staff member will see it.");
        Staff p = staffRepository.findById(r.getStaffId()).orElse(null);
        r.setStatus(Status.REJECTED);
        r.setDecidedByName(v.name());
        r.setDecidedAt(LocalDateTime.now(clock));
        r.setDecisionNote(note);
        requests.save(r);
        events.audit(v.tenantId(), v.schoolId(), r.getId(), "Staff correction · " + (p == null ? "" : name(p)) + " · " + r.getDate(), "Staff attendance",
                "Staff correction request rejected",
                (p == null ? "A staff member" : name(p)) + ", " + r.getDate().format(LONG_DATE) + ": asked for in " + r.getSignInAt().format(HM)
                        + ". Rejected: " + note + ".",
                v.userId(), v.name(), v.role());
        return view(r, p);
    }

    // ---- One staff member ---------------------------------------------------------------

    @Transactional(readOnly = true, noRollbackFor = BusinessException.class)
    public StaffRecord record(Viewer v, UUID staffId) {
        Staff p = staffRepository.findById(staffId).filter(x -> x.getSchoolId().equals(v.schoolId()))
                .orElseThrow(() -> new ResourceNotFoundException("Staff member not found"));
        boolean own = v.userId().equals(p.getUserId());
        if (!v.supervisor() && !own) throw new BusinessException("You can see your own attendance only.");
        LocalDate today = today();
        Optional<SchoolDays.Term> term = schoolDays.calendar(v.tenantId(), v.schoolId()).currentOrLast(today);
        List<StaffAttendance> list = term.map(t -> records.findByStaffIdAndDateBetweenOrderByDateDesc(p.getId(), t.start(), min(t.end(), today)))
                .orElse(List.of());
        SchoolDays.Calendar cal = schoolDays.calendar(v.tenantId(), v.schoolId());
        int notMarked = term.map(t -> notMarked(p, countableDays(v.schoolId(), cal, t.start(), min(t.end(), today), today), count(list))).orElse(0);
        return new StaffRecord(p.getId(), name(p), role(p), term.map(SchoolDays.Term::name).orElse(null), count(list),
                list.stream().map(this::mark).toList(), notMarked);
    }

    /** The date picker's month for the staff register: open or closed, and days with any staff marked. */
    @Transactional(readOnly = true, noRollbackFor = BusinessException.class)
    public List<CalendarDay> month(Viewer v, YearMonth month) {
        requireSupervisor(v);
        SchoolDays.Calendar cal = schoolDays.calendar(v.tenantId(), v.schoolId());
        Set<LocalDate> marked = new HashSet<>(records.datesMarked(v.schoolId(), month.atDay(1), month.atEndOfMonth()));
        List<CalendarDay> days = new ArrayList<>();
        for (LocalDate d = month.atDay(1); !d.isAfter(month.atEndOfMonth()); d = d.plusDays(1)) {
            SchoolDays.Day day = cal.day(d);
            days.add(new CalendarDay(d, day.schoolDay(), day.closedReason(), marked.contains(d)));
        }
        return days;
    }

    // ---- Settings -----------------------------------------------------------------------

    @Transactional(readOnly = true, noRollbackFor = BusinessException.class)
    public StaffSettings getSettings(Viewer v) {
        AttendanceSettings s = settings(v);
        return new StaffSettings(s.startTime(), s.graceMinutes(), s.selfSignIn(), s.staffDays(), s.getUpdatedByName(), s.getUpdatedAt(),
                s.closeTime(), s.autoClose());
    }

    public StaffSettings saveSettings(Viewer v, SaveStaffSettings r) {
        if (!isAdmin(v)) throw new BusinessException("Only the School Admin can change attendance settings.");
        AttendanceSettings s = settings(v);
        LocalTime close = r.closeTime() == null ? s.closeTime() : r.closeTime().truncatedTo(ChronoUnit.MINUTES);
        boolean auto = r.autoClose() == null ? s.autoClose() : r.autoClose();
        if (!close.isAfter(r.startTime().plusMinutes(r.graceMinutes()))) {
            throw new BusinessException("The day must close after staff are late (" + r.startTime().plusMinutes(r.graceMinutes()).format(HM) + "), e.g. 16:00.");
        }
        boolean changed = !r.startTime().equals(s.startTime()) || r.graceMinutes() != s.graceMinutes() || r.selfSignIn() != s.selfSignIn()
                || r.editDays() != s.staffDays() || !close.equals(s.closeTime()) || auto != s.autoClose();
        s.setStaffCloseTime(close);
        s.setStaffAutoClose(auto);
        s.setStaffStartTime(r.startTime().truncatedTo(ChronoUnit.MINUTES));
        s.setStaffGraceMinutes(r.graceMinutes());
        s.setStaffSelfSignIn(r.selfSignIn());
        s.setStaffEditDays(r.editDays());
        if (changed) {
            s.setUpdatedByName(v.name());
            s.setUpdatedAt(LocalDateTime.now(clock));
        }
        settingsRepository.save(s);
        if (changed) {
            events.audit(v.tenantId(), v.schoolId(), v.schoolId(), "Attendance settings", "Attendance settings", "Staff attendance settings changed",
                    "Staff are due at " + s.startTime().format(HM) + ", late after " + s.startTime().plusMinutes(s.graceMinutes()).format(HM)
                            + "; staff " + (s.selfSignIn() ? "can" : "cannot") + " sign themselves in; Head Teachers and Principals can mark staff, and staff can ask for corrections, up to "
                            + days(s.staffDays()) + " back; "
                            + (s.autoClose() ? "the day closes by itself at " + s.closeTime().format(HM) + " (not signed in = absent, on leave = excused)."
                                    : "the day is not closed by itself."),
                    v.userId(), v.name(), v.role());
        }
        return getSettings(v);
    }

    // ---- Rules --------------------------------------------------------------------------

    /** Null when the viewer (a supervisor) can mark staff for the day. */
    private static String readOnlyReason(Viewer v, DayInfo day, LocalDate today, AttendanceSettings s) {
        if (!day.schoolDay()) return day.closedReason();
        if (day.future()) return "This day has not come yet. The staff register is kept on the day.";
        if (!isAdmin(v) && ChronoUnit.DAYS.between(day.date(), today) > s.staffDays()) {
            return "Head Teachers and Principals can mark or correct staff up to " + days(s.staffDays()) + " back. Ask the School Admin to change this one.";
        }
        return null;
    }

    /** Null when the staff member can sign in now. */
    private static String cannotSignIn(DayInfo day, AttendanceSettings s, StaffAttendance a) {
        if (!day.schoolDay()) return day.closedReason();
        if (!s.selfSignIn()) return "Signing in is done by the school office. Ask them to mark you.";
        if (a == null) return null;
        if (a.getSignInAt() != null && a.getStatus().attended()) return "You signed in at " + a.getSignInAt().format(HM) + ".";
        if (a.closedBySystem()) {
            return "The day closed at " + s.closeTime().format(HM) + " before you signed in, so you were marked "
                    + a.getStatus().name().toLowerCase() + ". If you were here, ask for a correction.";
        }
        return "The school office has marked you " + a.getStatus().name().toLowerCase() + " today. Ask them to change it.";
    }

    private static void requireSupervisor(Viewer v) {
        if (!v.supervisor()) throw new BusinessException("Only the School Admin, Head Teacher or Principal can see the staff register.");
    }

    private static boolean isAdmin(Viewer v) {
        return "SCHOOL_ADMIN".equals(v.role());
    }

    private StaffCorrectionRequest pending(Viewer v, UUID id) {
        requireSupervisor(v);
        StaffCorrectionRequest r = requests.findById(id).filter(x -> x.getSchoolId().equals(v.schoolId()))
                .orElseThrow(() -> new ResourceNotFoundException("Request not found"));
        if (r.getStatus() != Status.PENDING) throw new BusinessException("This request has already been answered.");
        Staff p = staffRepository.findById(r.getStaffId()).orElse(null);
        if (p != null && v.userId().equals(p.getUserId())) throw new BusinessException("Someone else must answer your own correction request.");
        return r;
    }

    // ---- Helpers ------------------------------------------------------------------------

    /** Staff on the register for a day: still at the school (active or on leave) and started by then. */
    private List<Staff> roll(UUID schoolId, LocalDate date) {
        return staffRepository.findBySchoolIdAndDeletedAtIsNull(schoolId).stream()
                .filter(p -> p.getEmploymentStatus() == null || ON_ROLL.contains(p.getEmploymentStatus().toUpperCase()))
                .filter(p -> !startDate(p).isAfter(date))
                .toList();
    }

    /** The day they started: their date of employment, else the day they were added. */
    static LocalDate startDate(Staff p) {
        if (p.getDateOfEmployment() != null) return p.getDateOfEmployment();
        return p.getCreatedAt() != null ? p.getCreatedAt().toLocalDate() : LocalDate.MIN;
    }

    private static boolean onLeave(Staff p) {
        return "ON_LEAVE".equalsIgnoreCase(p.getEmploymentStatus());
    }

    private Optional<Staff> self(Viewer v) {
        return staffRepository.findByUserIdAndDeletedAtIsNull(v.userId()).filter(p -> p.getSchoolId().equals(v.schoolId()));
    }

    private Staff requireSelf(Viewer v) {
        return self(v).orElseThrow(() -> new BusinessException("Your login is not linked to a staff record at this school."));
    }

    private AttendanceSettings settings(Viewer v) {
        return settingsRepository.findById(v.schoolId()).orElse(AttendanceSettings.defaults(v.schoolId(), v.tenantId()));
    }

    private static Rules rules(AttendanceSettings s) {
        return new Rules(s.startTime(), s.graceMinutes(), s.startTime().plusMinutes(s.graceMinutes()), s.selfSignIn(), s.staffDays(),
                s.closeTime(), s.autoClose());
    }

    private LocalDate today() {
        return LocalDate.now(clock);
    }

    private StaffRow row(Staff p, StaffAttendance a, Counts term, boolean dayOver, int notMarkedDays) {
        boolean noSignOut = dayOver && a != null && a.getStatus().attended() && a.getSignInAt() != null && a.getSignOutAt() == null;
        return new StaffRow(p.getId(), name(p), p.getStaffNumber(), role(p), p.getSchoolSection(),
                a == null ? null : a.getStatus(), a == null ? null : a.getSignInAt(), a == null ? null : a.getSignOutAt(),
                a == null ? null : a.getReason(), a != null && a.isSelfSignedIn(),
                a == null ? null : a.getMarkedByName(), a == null ? null : a.getUpdatedByName(), term.rate(),
                a == null ? null : a.entry(), a == null ? null : a.getEntryNote(), a != null && enteredLater(a),
                a == null ? null : a.getMarkedAt(), a == null ? null : a.getUpdatedAt(),
                onLeave(p), a != null && a.closedBySystem(), noSignOut, notMarkedDays);
    }

    /** Made, or last changed, on a later day than the day it is for. */
    private static boolean enteredLater(StaffAttendance a) {
        LocalDateTime last = a.getUpdatedAt() != null ? a.getUpdatedAt() : a.getMarkedAt();
        return last != null && last.toLocalDate().isAfter(a.getDate()) && a.entry() != StaffEntrySource.SELF;
    }

    private DayMark mark(StaffAttendance a) {
        return new DayMark(a.getDate(), a.getStatus(), a.getSignInAt(), a.getSignOutAt(), a.getReason(), a.entry(), enteredLater(a), a.closedBySystem());
    }

    private CorrectionRequest view(StaffCorrectionRequest r, Staff p) {
        DayMark current = records.findByStaffIdAndDate(r.getStaffId(), r.getDate()).map(this::mark).orElse(null);
        return new CorrectionRequest(r.getId(), r.getStaffId(), p == null ? "A former staff member" : name(p), p == null ? null : role(p),
                r.getDate(), r.getSignInAt(), r.getSignOutAt(), r.getReason(), r.getStatus(), r.getRequestedAt(),
                r.getDecidedByName(), r.getDecidedAt(), r.getDecisionNote(), current);
    }

    private String name(Staff p) {
        return p.getFirstName() + " " + p.getLastName();
    }

    private static String role(Staff p) {
        return p.getPrimaryRole() == null ? null : p.getPrimaryRole().getDisplayName();
    }

    private static String describe(String who, StaffAttendance a, AttendanceStatus status, LocalTime in, LocalTime out, String reason) {
        List<String> bits = new ArrayList<>();
        if (a.getStatus() != status) bits.add(label(a.getStatus()) + " → " + label(status));
        if (!Objects.equals(a.getSignInAt(), in)) bits.add("in " + time(a.getSignInAt()) + " → " + time(in));
        if (!Objects.equals(a.getSignOutAt(), out)) bits.add("out " + time(a.getSignOutAt()) + " → " + time(out));
        if (!Objects.equals(a.getReason(), reason) && bits.isEmpty()) bits.add("reason changed");
        return bits.isEmpty() ? null : who + ": " + String.join(", ", bits);
    }

    private static String label(AttendanceStatus s) {
        return s.name().charAt(0) + s.name().substring(1).toLowerCase();
    }

    private static String time(LocalTime t) {
        return t == null ? "—" : t.format(HM);
    }

    private static String days(int n) {
        return n == 1 ? "1 day" : n + " days";
    }

    private static LocalTime trim(LocalTime t) {
        return t == null ? null : t.truncatedTo(ChronoUnit.MINUTES);
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    private static Counts count(Collection<StaffAttendance> list) {
        long[] n = new long[4];
        for (StaffAttendance a : list) n[a.getStatus().ordinal()]++;
        return Counts.of(n[0], n[1], n[2], n[3]);
    }

    private static <K> Map<K, Counts> countsBy(List<Object[]> rows) {
        Map<K, long[]> acc = new HashMap<>();
        for (Object[] r : rows) {
            @SuppressWarnings("unchecked") K key = (K) r[0];
            acc.computeIfAbsent(key, k -> new long[4])[((AttendanceStatus) r[1]).ordinal()] += (Long) r[2];
        }
        Map<K, Counts> out = new HashMap<>();
        acc.forEach((k, n) -> out.put(k, Counts.of(n[0], n[1], n[2], n[3])));
        return out;
    }

    private static Counts sum(Collection<Counts> list) {
        long p = 0, l = 0, a = 0, e = 0;
        for (Counts c : list) {
            p += c.present();
            l += c.late();
            a += c.absent();
            e += c.excused();
        }
        return Counts.of(p, l, a, e);
    }

    private static LocalDate min(LocalDate a, LocalDate b) {
        return a.isBefore(b) ? a : b;
    }
}
