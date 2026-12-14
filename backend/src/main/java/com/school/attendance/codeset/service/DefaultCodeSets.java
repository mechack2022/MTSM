package com.school.attendance.codeset.service;

import com.school.attendance.codeset.entity.CodeSetCategory;
import com.school.attendance.codeset.entity.CodeSetKind;
import com.school.attendance.codeset.entity.CodeSetPolicy;

import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

import static com.school.attendance.codeset.entity.CodeSetCategory.*;
import static com.school.attendance.codeset.entity.CodeSetKind.DEFAULT;
import static com.school.attendance.codeset.entity.CodeSetKind.SYSTEM;
import static com.school.attendance.codeset.entity.CodeSetPolicy.APPEND;
import static com.school.attendance.codeset.entity.CodeSetPolicy.ENFORCED;

/**
 * Platform templates copied into a tenant by "seed defaults". After seeding,
 * the tenant owns its copy: later edits never touch other tenants.
 *
 * <p>Codes listed here are <b>reserved</b>: a tenant cannot create a custom
 * code set with one of these codes, so form bindings (e.g. Enroll Student →
 * BLOOD_GROUP) always mean the same thing.</p>
 *
 * <p>Source: docs/APPLICATION_CODE_SETS.md §3–§4.</p>
 */
public final class DefaultCodeSets {

    public record ValueTemplate(String code, String label, Map<String, Object> attributes) {
    }

    public record Template(String code, String name, String description, CodeSetCategory category,
                           CodeSetKind kind, CodeSetPolicy policy, List<ValueTemplate> values) {
    }

    private DefaultCodeSets() {
    }

    private static ValueTemplate v(String code, String label) {
        return new ValueTemplate(code, label, null);
    }

    private static ValueTemplate v(String code, String label, Map<String, Object> attributes) {
        return new ValueTemplate(code, label, attributes);
    }

    /** Values whose code is simply generated from the label. */
    private static List<ValueTemplate> labels(String... labels) {
        return Arrays.stream(labels).map(l -> v(CodeGenerator.fromLabel(l), l)).toList();
    }

    private static Template t(String code, String name, String description, CodeSetCategory category,
                              CodeSetKind kind, CodeSetPolicy policy, List<ValueTemplate> values) {
        return new Template(code, name, description, category, kind, policy, values);
    }

    public static final List<Template> TEMPLATES = List.of(
            // ---------------- Personal & health ----------------
            t("GENDER", "Gender", "Learner and staff gender", GENERAL, DEFAULT, ENFORCED,
                    List.of(v("MALE", "Male"), v("FEMALE", "Female"))),
            t("RELIGION", "Religion", "Drives CRS / IRS subject allocation", GENERAL, DEFAULT, ENFORCED,
                    labels("Christianity", "Islam", "Traditional", "Other", "Prefer not to say")),
            t("NATIONALITY", "Nationality", "Country of citizenship (ISO alpha-2 codes)", GENERAL, DEFAULT, ENFORCED,
                    List.of(v("NG", "Nigerian"), v("GH", "Ghanaian"), v("BJ", "Beninese"), v("CM", "Cameroonian"),
                            v("TG", "Togolese"), v("GB", "British"), v("US", "American"), v("OTHER", "Other"))),
            t("BLOOD_GROUP", "Blood Group", null, HEALTH, DEFAULT, ENFORCED,
                    List.of(v("O_POS", "O+"), v("O_NEG", "O−"), v("A_POS", "A+"), v("A_NEG", "A−"),
                            v("B_POS", "B+"), v("B_NEG", "B−"), v("AB_POS", "AB+"), v("AB_NEG", "AB−"),
                            v("UNKNOWN", "Not yet tested"))),
            t("GENOTYPE", "Genotype", "SS and SC raise the clinic alert", HEALTH, DEFAULT, ENFORCED,
                    List.of(v("AA", "AA"), v("AS", "AS"), v("AC", "AC"),
                            v("SS", "SS", Map.of("clinicAlert", true)), v("SC", "SC", Map.of("clinicAlert", true)),
                            v("UNKNOWN", "Not yet tested"))),
            t("RELATIONSHIP", "Relationship", "Guardians, emergency contacts, pickups and staff next of kin",
                    GENERAL, DEFAULT, ENFORCED,
                    labels("Father", "Mother", "Legal Guardian", "Grandparent", "Spouse", "Sibling", "Child",
                            "Uncle / Aunt", "Friend", "Nanny", "Driver", "Other")),
            t("IMMUNIZATION", "Immunization", "NPHCDA routine immunization schedule", HEALTH, DEFAULT, ENFORCED,
                    List.of(v("BCG", "BCG (TB)"), v("OPV", "OPV (Polio)"), v("PENTAVALENT", "Pentavalent"),
                            v("MEASLES", "Measles"), v("YELLOW_FEVER", "Yellow Fever"),
                            v("HEPATITIS_B", "Hepatitis B"), v("PCV", "Pneumococcal (PCV)"))),
            t("MEDICAL_CONDITION", "Medical Condition", "Any selection raises the clinic alert", HEALTH, DEFAULT, APPEND,
                    labels("Asthma", "Sickle Cell", "Epilepsy", "Diabetes", "Hearing Impairment",
                            "Visual Impairment", "ADHD", "Autism Spectrum")),
            t("ALLERGY", "Allergy", "Any selection raises the clinic alert", HEALTH, DEFAULT, APPEND,
                    labels("Peanut", "Tree Nut", "Shellfish", "Egg", "Dairy", "Penicillin", "Sulfa", "Dust / Pollen")),

            // ---------------- Enrollment & logistics ----------------
            t("RESIDENCY_STATUS", "Residency Status", null, OPERATIONS, DEFAULT, ENFORCED,
                    List.of(v("DAY", "Day"), v("BOARDING", "Full Boarding"), v("WEEKLY_BOARDING", "Weekly Boarding"))),
            t("TRANSPORT_MODE", "Transport Mode", "Schools append their own bus routes", OPERATIONS, DEFAULT, APPEND,
                    labels("Parent Drop-off", "Walker", "School Bus")),
            t("ATTENDANCE_SCHEDULE", "Attendance Schedule", "Early Years daycare schedule", HEALTH, DEFAULT, APPEND,
                    List.of(v("FULL_DAY", "Full Day", Map.of("start", "07:30", "end", "16:00")),
                            v("HALF_DAY", "Half Day", Map.of("start", "07:30", "end", "13:00")))),
            t("MEAL_PLAN", "Meal Plan", null, HEALTH, DEFAULT, APPEND,
                    labels("Puree & Soft Solids", "Regular", "Vegetarian", "Allergy-Restricted")),
            t("NAP_SCHEDULE", "Nap Schedule", null, HEALTH, DEFAULT, APPEND,
                    List.of(v("MORNING_NAP", "Morning Nap", Map.of("start", "11:00", "end", "12:30")),
                            v("AFTERNOON_NAP", "Afternoon Nap", Map.of("start", "13:30", "end", "15:00")),
                            v("NO_NAP", "No Nap"))),
            t("SSS_DEPARTMENT", "SSS Department", "Shared with the Subjects Catalogue tracks", ACADEMIC, DEFAULT, ENFORCED,
                    List.of(v("SCIENCE", "Science"), v("COMMERCIAL", "Commercial"), v("ARTS", "Arts / Humanities"),
                            v("TECHNICAL", "Technical"))),
            t("ADMISSION_TYPE", "Admission Type", null, ACADEMIC, DEFAULT, ENFORCED,
                    labels("Fresh Intake", "Lateral Transfer", "Inter-State Transfer", "Re-Admission")),
            t("DOCUMENT_TYPE", "Document Type", null, OPERATIONS, DEFAULT, APPEND,
                    labels("Birth Certificate", "Passport Photo", "Previous Result", "Transfer Certificate",
                            "Immunization Card", "Medical Report", "Admission Letter", "Testimonial",
                            "Student ID Card", "Transcript")),

            // ---------------- Attendance ----------------
            t("ATTENDANCE_STATUS", "Attendance Status", "System-defined: attendance counts depend on these codes",
                    OPERATIONS, SYSTEM, ENFORCED,
                    List.of(v("PRESENT", "Present"), v("LATE", "Late"),
                            v("EXCUSED_ABSENT", "Excused Absence"), v("UNEXCUSED_ABSENT", "Unexcused Absence"))),
            t("ABSENCE_REASON", "Absence Reason", null, OPERATIONS, DEFAULT, APPEND,
                    labels("Illness", "Medical Appointment", "Family Emergency", "Traffic",
                            "Religious Observance", "School Activity", "Other")),

            // ---------------- Discipline & pastoral ----------------
            t("INCIDENT_TYPE", "Incident Type", null, PASTORAL, DEFAULT, APPEND,
                    labels("Lateness", "Uniform Violation", "Truancy", "Bullying", "Fighting",
                            "Exam Malpractice", "Vandalism", "Disrespect", "Phone Misuse")),
            t("INCIDENT_SEVERITY", "Incident Severity", null, PASTORAL, DEFAULT, ENFORCED,
                    List.of(v("LEVEL_1", "Level 1 – Minor"), v("LEVEL_2", "Level 2 – Moderate"),
                            v("LEVEL_3", "Level 3 – Major", Map.of("escalate", true)))),
            t("SANCTION_TYPE", "Sanction Type", null, PASTORAL, DEFAULT, APPEND,
                    labels("Verbal Warning", "Library Duty", "Detention", "Parent Conference", "Suspension", "Expulsion")),
            t("MERIT_TYPE", "Merit Type", "points = house points awarded", PASTORAL, DEFAULT, APPEND,
                    List.of(v("HONOR_COMMENDATION", "Honor Commendation", Map.of("points", 50)),
                            v("PEER_MERIT", "Peer Merit", Map.of("points", 20)),
                            v("ACADEMIC_EXCELLENCE", "Academic Excellence", Map.of("points", 30)),
                            v("LEADERSHIP", "Leadership", Map.of("points", 20)),
                            v("SPORTS_ACHIEVEMENT", "Sports Achievement", Map.of("points", 20)))),

            // ---------------- Academics ----------------
            t("ASSESSMENT_TYPE", "Assessment Type", "weight = % of term score; weights total 100", ACADEMIC, DEFAULT, ENFORCED,
                    List.of(v("CA_1", "CA 1", Map.of("weight", 20)), v("CA_2", "CA 2", Map.of("weight", 20)),
                            v("EXAM", "Examination", Map.of("weight", 60)))),
            t("GRADE_SCALE", "Grade Scale", "WAEC grading", ACADEMIC, DEFAULT, ENFORCED,
                    List.of(v("A1", "A1 – Excellent", Map.of("min", 75, "max", 100)),
                            v("B2", "B2 – Very Good", Map.of("min", 70, "max", 74)),
                            v("B3", "B3 – Good", Map.of("min", 65, "max", 69)),
                            v("C4", "C4 – Credit", Map.of("min", 60, "max", 64)),
                            v("C5", "C5 – Credit", Map.of("min", 55, "max", 59)),
                            v("C6", "C6 – Credit", Map.of("min", 50, "max", 54)),
                            v("D7", "D7 – Pass", Map.of("min", 45, "max", 49)),
                            v("E8", "E8 – Pass", Map.of("min", 40, "max", 44)),
                            v("F9", "F9 – Fail", Map.of("min", 0, "max", 39)))),

            // ---------------- Staff & HR ----------------
            t("STAFF_DEPARTMENT", "Staff Department", null, STAFF, DEFAULT, APPEND,
                    labels("Sciences & STEM", "Mathematics", "Languages & Literature", "Humanities & Languages",
                            "Humanities & Social Studies",
                            "Commercial Studies", "Vocational & Creative Arts", "Primary Homeroom", "EYFS & Crèche",
                            "Administration & Operations")),
            t("QUALIFICATION", "Qualification", null, STAFF, DEFAULT, ENFORCED,
                    List.of(v("NCE", "NCE"), v("B_ED", "B.Ed"), v("B_SC_PGDE", "B.Sc + PGDE"),
                            v("M_ED_M_SC", "M.Ed / M.Sc"), v("PGDE", "PGDE"), v("PHD", "PhD"),
                            v("REGISTERED_NURSE", "Registered Nurse"), v("OND_HND_GENERAL", "OND / HND"))),
            t("EMPLOYMENT_TYPE", "Employment Type", null, STAFF, DEFAULT, ENFORCED,
                    List.of(v("FULL_TIME", "Full Time"), v("PART_TIME", "Part Time"),
                            v("CONTRACT", "Contract"), v("TEMPORARY", "Temporary"))),
            t("STAFF_CATEGORY", "Staff Category", null, STAFF, DEFAULT, ENFORCED,
                    labels("Teaching", "Administrative", "Support")),
            t("DESIGNATION", "Designation", "Job title shown on staff profiles (separate from system roles)",
                    STAFF, DEFAULT, APPEND,
                    labels("Principal", "Vice Principal (Academics)", "Vice Principal (Admin)", "Bursar",
                            "Head of Department", "Senior Teacher", "Campus Director", "Academic Quality Advisor")),
            t("ASSIGNMENT_TYPE", "Assignment Type", null, STAFF, DEFAULT, ENFORCED,
                    List.of(v("HOMEROOM_TEACHER", "Homeroom Class Teacher"),
                            v("SUBJECT_SPECIALIST", "Subject Specialist"),
                            v("HOD_SECTION_LEAD", "HOD / Section Lead"),
                            v("NON_TEACHING", "Non-Teaching / Support"))),
            t("ROOM_TYPE", "Room Type", null, OPERATIONS, DEFAULT, APPEND,
                    labels("Classroom", "Science Lab", "ICT Suite", "Language Lab", "Hall", "Library"))
    );

    public static final Set<String> RESERVED_CODES =
            TEMPLATES.stream().map(Template::code).collect(Collectors.toUnmodifiableSet());

    /**
     * Codes referenced by application logic/modules but not seeded as generic
     * code sets (module-backed or system enums). Also reserved.
     */
    public static final Set<String> MODULE_BACKED_CODES = Set.of(
            "SPORTS_HOUSE", "SUBJECT", "ACADEMIC_SESSION", "ACADEMIC_TERM", "CLASS_LEVEL", "EDUCATION_TIER");

    public static java.util.Optional<Template> findTemplate(String code) {
        return TEMPLATES.stream().filter(t -> t.code().equals(code)).findFirst();
    }

    public static boolean isReserved(String code) {
        return RESERVED_CODES.contains(code) || MODULE_BACKED_CODES.contains(code);
    }
}
