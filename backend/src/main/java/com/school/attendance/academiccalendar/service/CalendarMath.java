package com.school.attendance.academiccalendar.service;

import com.school.attendance.academiccalendar.entity.TermStatus;

import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;

/**
 * Pure date calculations for sessions and terms. Everything that depends on
 * "today" takes it as a parameter so it can be unit-tested.
 */
public final class CalendarMath {

    /** Schools operate on West Africa Time. */
    public static final ZoneId ZONE = ZoneId.of("Africa/Lagos");

    private CalendarMath() {
    }

    public static LocalDate today() {
        return LocalDate.now(ZONE);
    }

    /** Inclusive number of days between two dates. */
    public static long days(LocalDate start, LocalDate end) {
        return ChronoUnit.DAYS.between(start, end) + 1;
    }

    /** Length in weeks, rounded, at least 1 (a 2-day term still counts as one week). */
    public static int weeks(LocalDate start, LocalDate end) {
        return (int) Math.max(1, Math.round(days(start, end) / 7.0));
    }

    public static TermStatus termStatus(LocalDate start, LocalDate end, LocalDate today) {
        if (today.isBefore(start)) return TermStatus.UPCOMING;
        if (today.isAfter(end)) return TermStatus.COMPLETED;
        return TermStatus.ACTIVE;
    }

    /** 1-based week number of {@code today} within [start, end], clipped to the range. */
    public static int weekOf(LocalDate start, LocalDate end, LocalDate today) {
        int total = weeks(start, end);
        if (today.isBefore(start)) return 0;
        if (today.isAfter(end)) return total;
        int week = (int) (ChronoUnit.DAYS.between(start, today) / 7) + 1;
        return Math.min(week, total);
    }

    /** Percentage (0–100) of [start, end] that has elapsed by {@code today}. */
    public static int percentElapsed(LocalDate start, LocalDate end, LocalDate today) {
        if (today.isBefore(start)) return 0;
        if (today.isAfter(end)) return 100;
        long total = days(start, end);
        long elapsed = days(start, today);
        return (int) Math.round(elapsed * 100.0 / total);
    }

    /** Western Easter Sunday (anonymous Gregorian algorithm). */
    public static LocalDate easterSunday(int year) {
        int a = year % 19;
        int b = year / 100;
        int c = year % 100;
        int d = b / 4;
        int e = b % 4;
        int f = (b + 8) / 25;
        int g = (b - f + 1) / 3;
        int h = (19 * a + b - d - g + 15) % 30;
        int i = c / 4;
        int k = c % 4;
        int l = (32 + 2 * e + 2 * i - h - k) % 7;
        int m = (a + 11 * h + 22 * l) / 451;
        int month = (h + l - 7 * m + 114) / 31;
        int day = ((h + l - 7 * m + 114) % 31) + 1;
        return LocalDate.of(year, month, day);
    }
}
