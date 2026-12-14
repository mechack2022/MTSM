package com.school.attendance.codeset.service;

import java.text.Normalizer;
import java.util.Collection;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Generates machine codes (UPPER_SNAKE_CASE system identifiers) from labels.
 *
 * <p>Rules (docs/APPLICATION_CODE_SETS.md §9.3):</p>
 * <ol>
 *   <li>Strip accents, {@code &} → {@code AND}.</li>
 *   <li>{@code +} → {@code _POS}; a trailing minus sign → {@code _NEG} (so O+ / O− → O_POS / O_NEG).</li>
 *   <li>Everything that isn't A–Z or 0–9 becomes a single underscore; trimmed.</li>
 *   <li>Must start with a letter: a leading digit gets an {@code N_} prefix (1st Term → N_1ST_TERM).</li>
 *   <li>Max {@value #MAX_LENGTH} characters.</li>
 *   <li>Collisions get {@code _2}, {@code _3}, … (base truncated so the result still fits).</li>
 * </ol>
 *
 * <p>Generation is deterministic, so the same label always yields the same base
 * code on any node — which matters for offline-created values. The frontend
 * mirrors these rules for previews only; the server's result is authoritative.</p>
 */
public final class CodeGenerator {

    public static final int MAX_LENGTH = 40;
    public static final Pattern VALID_CODE = Pattern.compile("^[A-Z][A-Z0-9_]{0," + (MAX_LENGTH - 1) + "}$");

    private static final Pattern DIACRITICS = Pattern.compile("\\p{M}+");
    private static final Pattern TRAILING_MINUS = Pattern.compile("([A-Za-z0-9])\\s*[-−–]\\s*$");
    private static final Pattern NON_ALNUM = Pattern.compile("[^A-Z0-9]+");

    private CodeGenerator() {
    }

    /** Base code for a label, or an empty string if the label has no usable characters. */
    public static String fromLabel(String label) {
        if (label == null) return "";
        String s = Normalizer.normalize(label.trim(), Normalizer.Form.NFKD);
        s = DIACRITICS.matcher(s).replaceAll("");
        s = TRAILING_MINUS.matcher(s).replaceAll("$1_NEG");
        s = s.replace("&", " AND ").replace("+", "_POS ");
        s = s.toUpperCase(Locale.ROOT);
        s = NON_ALNUM.matcher(s).replaceAll("_");
        s = trimUnderscores(s);
        if (s.isEmpty()) return "";
        if (Character.isDigit(s.charAt(0))) s = "N_" + s;
        return truncate(s, MAX_LENGTH);
    }

    /**
     * Returns {@code base} if free, otherwise {@code base_2}, {@code base_3}, …
     * Comparison is case-sensitive because all codes are upper case.
     */
    public static String unique(String base, Collection<String> taken) {
        if (base == null || base.isEmpty()) return "";
        Set<String> used = taken instanceof Set<String> set ? set : new HashSet<>(taken);
        if (!used.contains(base)) return base;
        for (int n = 2; ; n++) {
            String suffix = "_" + n;
            String candidate = truncate(base, MAX_LENGTH - suffix.length()) + suffix;
            if (!used.contains(candidate)) return candidate;
        }
    }

    public static boolean isValid(String code) {
        return code != null && VALID_CODE.matcher(code).matches();
    }

    private static String truncate(String s, int max) {
        return trimUnderscores(s.length() <= max ? s : s.substring(0, max));
    }

    private static String trimUnderscores(String s) {
        int start = 0;
        int end = s.length();
        while (start < end && s.charAt(start) == '_') start++;
        while (end > start && s.charAt(end - 1) == '_') end--;
        return s.substring(start, end);
    }
}
