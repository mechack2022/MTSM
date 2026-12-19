package com.school.attendance.admission.service;

import com.school.attendance.classmanagement.entity.ClassName;
import com.school.attendance.common.exception.BusinessException;
import com.school.attendance.user.entity.SchoolSection;

import java.util.Locale;
import java.util.stream.Collectors;

/**
 * Class levels used across admissions (applications, test papers and questions). They are the
 * school's own class names ({@link ClassName}), stored by display name, e.g. "JSS 2".
 * Common spellings are accepted: "JSS2", "JS 2", "SS1", "Pry 3", "P3", "KG".
 */
public final class AdmissionLevels {

    private AdmissionLevels() {}

    /** The display name of {@code raw} as a class of {@code section}; throws with a clear message otherwise. */
    public static String canonical(SchoolSection section, String raw) {
        if (raw == null || raw.isBlank()) throw new BusinessException("Class is required.");
        String key = normalise(raw);
        for (ClassName c : ClassName.values()) {
            if (normalise(c.getDisplayName()).equals(key) || normalise(c.name()).equals(key)) {
                if (section != null && !ClassName.getClassNamesForSection(section).contains(c)) {
                    throw new BusinessException(c.getDisplayName() + " is not a " + section.getDisplayName() + " class. Use "
                            + options(section) + ".");
                }
                return c.getDisplayName();
            }
        }
        throw new BusinessException("Unknown class '" + raw.trim() + "'." + (section == null ? "" : " Use " + options(section) + "."));
    }

    /** The tier a stored class name belongs to, or null if it is not a known class. */
    public static SchoolSection sectionOf(String level) {
        ClassName c = find(level);
        if (c == null) return null;
        for (SchoolSection section : SchoolSection.values()) {
            if (ClassName.getClassNamesForSection(section).contains(c)) return section;
        }
        return null;
    }

    /** Sort key: the school's class order (Crèche … SSS 3); unknown names last. */
    public static int order(String level) {
        ClassName c = find(level);
        return c == null ? Integer.MAX_VALUE : c.ordinal();
    }

    private static ClassName find(String raw) {
        if (raw == null || raw.isBlank()) return null;
        String key = normalise(raw);
        for (ClassName c : ClassName.values()) {
            if (normalise(c.getDisplayName()).equals(key) || normalise(c.name()).equals(key)) return c;
        }
        return null;
    }

    static String options(SchoolSection section) {
        return ClassName.getClassNamesForSection(section).stream().map(ClassName::getDisplayName).collect(Collectors.joining(", "));
    }

    private static String normalise(String raw) {
        String s = raw.toUpperCase(Locale.ROOT).replace("È", "E").replaceAll("[^A-Z0-9]", "");
        s = s.replaceFirst("^(SENIORSECONDARY|SENIORSEC|SS)(?=\\d)", "SSS")
                .replaceFirst("^(JUNIORSECONDARY|JUNIORSEC|JS)(?=\\d)", "JSS")
                .replaceFirst("^(PRY|PRI|P|BASIC)(?=\\d)", "PRIMARY")
                .replaceFirst("^(NUR|N)(?=\\d)", "NURSERY");
        if (s.equals("KG") || s.equals("KINDERGARTEN") || s.equals("KINDERGARTEN1")) s = "RECEPTION";
        if (s.equals("PRENURSERY") || s.equals("PN")) s = "PRENURSERY";
        return s;
    }
}
