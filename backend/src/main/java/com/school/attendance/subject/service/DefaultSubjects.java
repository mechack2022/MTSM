package com.school.attendance.subject.service;

import java.util.List;

/**
 * The standard subject list a tenant's catalogue starts from: the NERDC Basic Education
 * (Primary, JSS) and Senior Secondary subjects, plus Early Years learning areas.
 * The Tenant Admin edits it from there. Core subjects start locked: every school offers them.
 */
public final class DefaultSubjects {

    private DefaultSubjects() {}

    public record Default(String code, String name, String description, String icon, String section,
                          String type, String track, int periods, boolean practical) {}

    private static Default d(String code, String name, String description, String icon, String section,
                             String type, String track, int periods, boolean practical) {
        return new Default(code, name, description, icon, section, type, track, periods, practical);
    }

    public static final List<Default> ALL = List.of(
            d("EY_ARTS", "Creative Arts & Sensory Play", "Motor dexterity, clay sculpting, color recognition", "palette", "EARLY_YEARS", "CORE", "ARTS", 5, false),
            d("EY_PHON", "Phonics & Early Literacy", "Jolly Phonics blending, letter sounds, oral rhymes", "record_voice_over", "EARLY_YEARS", "CORE", "LANGUAGES", 6, false),
            d("EY_NUM", "Numeracy & Quantitative Reasoning", "Number patterns 1-100, shape sorting, simple measurement", "calculate", "EARLY_YEARS", "CORE", "STEM", 5, false),
            d("EY_FRN", "French for Tots", "Bilingual nursery immersion, basic conversation", "translate", "EARLY_YEARS", "ELECTIVE", "LANGUAGES", 2, false),
            d("EY_ICT", "ICT & Digital Play", "Tablet interaction, interactive phonics apps, mouse control", "devices", "EARLY_YEARS", "ELECTIVE", "STEM", 2, false),
            d("EY_RHY", "Rhymes & Storytelling", "Nursery rhymes, oral storytelling, listening skills", "music_note", "EARLY_YEARS", "CORE", "LANGUAGES", 3, false),
            d("EY_MOTOR", "Motor Development", "Gross motor play, balance, coordination games", "directions_run", "EARLY_YEARS", "CORE", "GENERAL", 3, false),
            d("EY_HAND", "Handwriting & Pre-Writing", "Pencil grip, tracing, letter formation", "draw", "EARLY_YEARS", "CORE", "LANGUAGES", 3, false),
            d("PRI_MATH", "Mathematics", "Arithmetic, Algebra basics, Practical geometry", "functions", "PRIMARY", "CORE", "STEM", 6, false),
            d("PRI_ENG", "English Studies & Phonics", "Grammar, Composition, Reading comprehension", "auto_stories", "PRIMARY", "CORE", "LANGUAGES", 6, false),
            d("PRI_BST", "Basic Science & Technology", "Living things, energy, materials, basic tools", "biotech", "PRIMARY", "CORE", "STEM", 4, true),
            d("PRI_LANG", "Nigerian Languages (Yoruba / Igbo / Hausa)", "Regional mother-tongue selection per school geography", "forum", "PRIMARY", "ELECTIVE_MANDATORY", "LANGUAGES", 3, false),
            d("PRI_SOS", "Social Studies", "Family, community, Nigerian society and values", "groups", "PRIMARY", "CORE", "ARTS", 3, false),
            d("PRI_CIV", "Civic Education", "Citizenship, rights and responsibilities", "gavel", "PRIMARY", "CORE", "GENERAL", 2, false),
            d("PRI_CRS", "Christian Religious Studies", "Bible stories, moral instruction", "church", "PRIMARY", "ELECTIVE", "ARTS", 2, false),
            d("PRI_IRS", "Islamic Religious Studies", "Quranic studies, moral instruction", "mosque", "PRIMARY", "ELECTIVE", "ARTS", 2, false),
            d("PRI_CCA", "Cultural & Creative Arts", "Drawing, music, drama, crafts", "theater_comedy", "PRIMARY", "CORE", "ARTS", 2, false),
            d("PRI_CMP", "Computer Studies", "Keyboarding, basic computing, digital safety", "computer", "PRIMARY", "CORE", "STEM", 2, true),
            d("PRI_PHE", "Physical & Health Education", "Athletics, hygiene, health habits", "sports_soccer", "PRIMARY", "CORE", "GENERAL", 2, false),
            d("PRI_FRN", "French Language", "Basic French vocabulary and conversation", "translate", "PRIMARY", "ELECTIVE", "LANGUAGES", 2, false),
            d("JSS_MATH", "General Mathematics", "Number, algebra, geometry, statistics", "functions", "JUNIOR_SECONDARY", "CORE", "STEM", 5, false),
            d("JSS_ENG", "English Language", "Grammar, comprehension, essay writing", "auto_stories", "JUNIOR_SECONDARY", "CORE", "LANGUAGES", 5, false),
            d("JSS_BTECH", "Basic Technology (Woodwork, Metal & Tech Draw)", "Workshop Practical", "construction", "JUNIOR_SECONDARY", "PRE_VOCATIONAL", "STEM", 3, true),
            d("JSS_AGR", "Agricultural Science (Crops, Poultry & Livestock)", "School Farm Practicum", "agriculture", "JUNIOR_SECONDARY", "PRE_VOCATIONAL", "STEM", 3, true),
            d("JSS_BST", "Business Studies (Bookkeeping & Commerce)", "Pre-Commercial Track", "storefront", "JUNIOR_SECONDARY", "PRE_VOCATIONAL", "COMMERCIAL", 3, false),
            d("JSS_FRN", "French Language", "Conversational and written French", "translate", "JUNIOR_SECONDARY", "ELECTIVE", "LANGUAGES", 2, false),
            d("JSS_BSC", "Basic Science", "Integrated science concepts", "science", "JUNIOR_SECONDARY", "CORE", "STEM", 4, true),
            d("JSS_CIV", "Civic Studies", "Citizenship and national values", "gavel", "JUNIOR_SECONDARY", "CORE", "GENERAL", 2, false),
            d("JSS_HEC", "Home Economics", "Food, nutrition, home management", "soup_kitchen", "JUNIOR_SECONDARY", "PRE_VOCATIONAL", "GENERAL", 2, true),
            d("JSS_CMP", "Computer Science", "Computing fundamentals, intro to programming", "computer", "JUNIOR_SECONDARY", "CORE", "STEM", 2, true),
            d("JSS_CRS", "Christian Religious Studies", "Biblical studies and ethics", "church", "JUNIOR_SECONDARY", "ELECTIVE", "ARTS", 2, false),
            d("JSS_IRS", "Islamic Religious Studies", "Islamic studies and ethics", "mosque", "JUNIOR_SECONDARY", "ELECTIVE", "ARTS", 2, false),
            d("JSS_CCA", "Cultural & Creative Arts", "Fine art, music, drama", "theater_comedy", "JUNIOR_SECONDARY", "CORE", "ARTS", 2, false),
            d("JSS_LANG", "Nigerian Language", "Yoruba / Igbo / Hausa", "forum", "JUNIOR_SECONDARY", "ELECTIVE_MANDATORY", "LANGUAGES", 2, false),
            d("SSS_ENG", "English Language", "Comprehension, summary, essay writing, oral English", "auto_stories", "SENIOR_SECONDARY", "CORE", "LANGUAGES", 5, false),
            d("SSS_MATH", "General Mathematics", "Number, algebra, geometry, statistics, calculus basics", "functions", "SENIOR_SECONDARY", "CORE", "GENERAL", 5, false),
            d("SSS_CIV", "Civic Education", "Citizenship, rights, values and national life", "gavel", "SENIOR_SECONDARY", "CORE", "GENERAL", 2, false),
            d("SSS_PHY", "Physics", "Mechanics, Waves, Thermodynamics", "bolt", "SENIOR_SECONDARY", "CORE", "STEM", 5, true),
            d("SSS_CHM", "Chemistry", "Organic Chemistry, Stoichiometry", "science", "SENIOR_SECONDARY", "CORE", "STEM", 5, true),
            d("SSS_BIO", "Biology", "Ecology, Genetics, Anatomy", "biotech", "SENIOR_SECONDARY", "CORE", "STEM", 5, true),
            d("SSS_FMATH", "Further Mathematics", "Calculus, Vectors, Matrices", "functions", "SENIOR_SECONDARY", "ELECTIVE", "STEM", 4, false),
            d("SSS_AGR", "Agricultural Science", "Crop and animal production, soil science", "agriculture", "SENIOR_SECONDARY", "ELECTIVE", "STEM", 3, true),
            d("SSS_GEO", "Geography", "Physical and human geography, map reading", "public", "SENIOR_SECONDARY", "ELECTIVE", "STEM", 3, false),
            d("SSS_TD", "Technical Drawing", "Orthographic projection, engineering drawing", "architecture", "SENIOR_SECONDARY", "ELECTIVE", "STEM", 3, true),
            d("SSS_ACC", "Financial Accounting", "Ledgers, trial balance, final accounts", "account_balance", "SENIOR_SECONDARY", "CORE", "COMMERCIAL", 4, false),
            d("SSS_COM", "Commerce", "Trade, banking, insurance, transport", "storefront", "SENIOR_SECONDARY", "CORE", "COMMERCIAL", 4, false),
            d("SSS_ECO", "Economics", "Micro & macroeconomics, Nigerian economy", "trending_up", "SENIOR_SECONDARY", "CORE", "COMMERCIAL", 4, false),
            d("SSS_OFP", "Office Practice", "Office procedures, records management", "business_center", "SENIOR_SECONDARY", "ELECTIVE", "COMMERCIAL", 2, false),
            d("SSS_MKT", "Marketing", "Marketing concepts, salesmanship", "campaign", "SENIOR_SECONDARY", "ELECTIVE", "COMMERCIAL", 2, false),
            d("SSS_LIT", "Literature in English", "Prose, drama, poetry (WAEC set texts)", "menu_book", "SENIOR_SECONDARY", "CORE", "ARTS", 4, false),
            d("SSS_GOV", "Government", "Political systems, Nigerian constitution", "account_balance", "SENIOR_SECONDARY", "CORE", "ARTS", 4, false),
            d("SSS_HIS", "History", "Nigerian and West African history", "history_edu", "SENIOR_SECONDARY", "ELECTIVE", "ARTS", 3, false),
            d("SSS_CRS", "Christian Religious Studies", "Biblical texts and themes", "church", "SENIOR_SECONDARY", "ELECTIVE", "ARTS", 3, false),
            d("SSS_IRS", "Islamic Religious Studies", "Quran, Hadith, Islamic history", "mosque", "SENIOR_SECONDARY", "ELECTIVE", "ARTS", 3, false),
            d("SSS_VA", "Visual Arts", "Drawing, painting, art history", "palette", "SENIOR_SECONDARY", "ELECTIVE", "ARTS", 3, true),
            d("SSS_DPR", "Data Processing & Web Skills", "Federal Trade/Vocational Requirement for WAEC candidates", "dns", "SENIOR_SECONDARY", "TRADE", "GENERAL", 2, true),
            d("SSS_CAT", "Catering Craft Practice", "Food preparation, kitchen hygiene", "restaurant", "SENIOR_SECONDARY", "TRADE", "GENERAL", 2, true),
            d("SSS_GSM", "GSM Maintenance", "Phone repair and electronics basics", "smartphone", "SENIOR_SECONDARY", "TRADE", "GENERAL", 2, true)
    );
}
