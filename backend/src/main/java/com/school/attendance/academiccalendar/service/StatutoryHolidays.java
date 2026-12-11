package com.school.attendance.academiccalendar.service;

import java.time.LocalDate;
import java.time.MonthDay;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/**
 * Nigerian Federal public holidays with dates that can be computed.
 *
 * <p>Eid-el-Fitr, Eid-el-Kabir and Eid-el-Maulud follow the lunar calendar and are
 * declared by the Federal Government each year, so they're added manually by the
 * tenant admin (type PUBLIC_HOLIDAY).</p>
 */
public final class StatutoryHolidays {

    public record Holiday(String name, LocalDate date) {
    }

    private static final List<Object[]> FIXED = List.of(
            new Object[]{"New Year's Day", MonthDay.of(1, 1)},
            new Object[]{"Workers' Day", MonthDay.of(5, 1)},
            new Object[]{"Children's Day", MonthDay.of(5, 27)},
            new Object[]{"Democracy Day", MonthDay.of(6, 12)},
            new Object[]{"Independence Day", MonthDay.of(10, 1)},
            new Object[]{"Christmas Day", MonthDay.of(12, 25)},
            new Object[]{"Boxing Day", MonthDay.of(12, 26)}
    );

    private StatutoryHolidays() {
    }

    /** Holidays falling within [from, to] inclusive, in date order. */
    public static List<Holiday> between(LocalDate from, LocalDate to) {
        List<Holiday> out = new ArrayList<>();
        for (int year = from.getYear(); year <= to.getYear(); year++) {
            for (Object[] f : FIXED) {
                out.add(new Holiday((String) f[0], ((MonthDay) f[1]).atYear(year)));
            }
            LocalDate easter = CalendarMath.easterSunday(year);
            out.add(new Holiday("Good Friday", easter.minusDays(2)));
            out.add(new Holiday("Easter Monday", easter.plusDays(1)));
        }
        return out.stream()
                .filter(h -> !h.date().isBefore(from) && !h.date().isAfter(to))
                .sorted(Comparator.comparing(Holiday::date))
                .toList();
    }
}
