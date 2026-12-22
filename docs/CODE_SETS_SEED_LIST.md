# Application Code Sets — Seed List

> Reference for the application code sets: the general lists every school shares, and a tenant's own lists in
> **Tenant Settings → Code Sets Hub → Application Code Sets**.
> Spec and rules: [`APPLICATION_CODE_SETS.md`](./APPLICATION_CODE_SETS.md).

---

## Every built-in list is general: nothing to set up

All 27 built-in lists exist **once** for the whole system. They are created when the backend
starts, and only the **platform admin** changes them (**Platform → General Code Sets**). Every
tenant and school simply picks from them; a tenant can't edit, import or re-create them. If a
value is missing, ask the platform admin to add it for everyone.

| Name | Code | Category | Values |
|---|---|---|---|
| Gender | `GENDER` | Other Trust Defaults | 2 |
| Religion | `RELIGION` | Other Trust Defaults | 5 |
| Nationality | `NATIONALITY` | Other Trust Defaults | 8 |
| Relationship | `RELATIONSHIP` | Other Trust Defaults | 12 |
| Exit Reason | `EXIT_REASON` | Other Trust Defaults | 6 (Graduated, Transferred, Relocated, Withdrawn by Parent, Expelled, Other) |
| Blood Group | `BLOOD_GROUP` | Early Years & Child Health | 9 |
| Genotype | `GENOTYPE` | Early Years & Child Health | 6 |
| Immunization | `IMMUNIZATION` | Early Years & Child Health | 7 |
| Medical Condition | `MEDICAL_CONDITION` | Early Years & Child Health | 8 |
| Allergy | `ALLERGY` | Early Years & Child Health | 8 |
| Attendance Schedule | `ATTENDANCE_SCHEDULE` | Early Years & Child Health | 2 |
| Meal Plan | `MEAL_PLAN` | Early Years & Child Health | 4 |
| Nap Schedule | `NAP_SCHEDULE` | Early Years & Child Health | 3 |
| Residency Status | `RESIDENCY_STATUS` | Campus Operations & Logistics | 3 |
| Transport Mode | `TRANSPORT_MODE` | Campus Operations & Logistics | 3 |
| Document Type | `DOCUMENT_TYPE` | Campus Operations & Logistics | 10 |
| Room Type | `ROOM_TYPE` | Campus Operations & Logistics | 6 |
| Absence Reason | `ABSENCE_REASON` | Campus Operations & Logistics | 7 |
| SSS Department | `SSS_DEPARTMENT` | Academic & Curriculum Standards | 4 |
| Admission Type | `ADMISSION_TYPE` | Academic & Curriculum Standards | 4 |
| Incident Type | `INCIDENT_TYPE` | Pastoral Care & Discipline | 9 |
| Incident Severity | `INCIDENT_SEVERITY` | Pastoral Care & Discipline | 3 |
| Sanction Type | `SANCTION_TYPE` | Pastoral Care & Discipline | 6 |
| Merit Type | `MERIT_TYPE` | Pastoral Care & Discipline | 5 |
| Staff Department | `STAFF_DEPARTMENT` | Staff & HR | 10 |
| Qualification | `QUALIFICATION` | Staff & HR | 8 |
| Employment Type | `EMPLOYMENT_TYPE` | Staff & HR | 4 |

All are *Enforced*: schools choose from the list rather than add to it.

---

## Your own lists

A tenant creates a list only for something its schools have that others don't (clubs,
scholarships, …): **New Code Set**, or **Import Excel / CSV** with your own file or the example
[`code-sets-seed.csv`](./code-sets-seed.csv) (CCA Clubs and Scholarship Type; see the last section).
Re-uploading is safe. Rows for a built-in list are refused.

The sections below describe each built-in list's values.

---

## Personal & health

### 1. Gender — `GENDER` 🌐 General
- **Category:** Other Trust Defaults · **Policy:** Enforced
- **Description:** Learner and staff gender
- **Used by:** Enroll Student, Add / Edit Staff, Staff Onboarding

| Label | Code |
|---|---|
| Male | `MALE` |
| Female | `FEMALE` |

### 2. Religion — `RELIGION` 🌐 General
- **Category:** Other Trust Defaults · **Policy:** Enforced
- **Description:** Drives CRS / IRS subject allocation

| Label | Code |
|---|---|
| Christianity | `CHRISTIANITY` |
| Islam | `ISLAM` |
| Traditional | `TRADITIONAL` |
| Other | `OTHER` |
| Prefer not to say | `PREFER_NOT_TO_SAY` |

### 3. Nationality — `NATIONALITY` 🌐 General
- **Category:** Other Trust Defaults · **Policy:** Enforced
- **Description:** Country of citizenship (ISO alpha-2 codes)

| Label | Code |
|---|---|
| Nigerian | `NG` |
| Ghanaian | `GH` |
| Beninese | `BJ` |
| Cameroonian | `CM` |
| Togolese | `TG` |
| British | `GB` |
| American | `US` |
| Other | `OTHER` |

### 4. Relationship — `RELATIONSHIP` 🌐 General
- **Category:** Other Trust Defaults · **Policy:** Enforced
- **Description:** Guardians, emergency contacts, pickups and staff next of kin

| Label | Code |
|---|---|
| Father | `FATHER` |
| Mother | `MOTHER` |
| Legal Guardian | `LEGAL_GUARDIAN` |
| Grandparent | `GRANDPARENT` |
| Spouse | `SPOUSE` |
| Sibling | `SIBLING` |
| Child | `CHILD` |
| Uncle / Aunt | `UNCLE_AUNT` |
| Friend | `FRIEND` |
| Nanny | `NANNY` |
| Driver | `DRIVER` |
| Other | `OTHER` |

### 5. Blood Group — `BLOOD_GROUP` 🌐 General
- **Category:** Early Years & Child Health · **Policy:** Enforced
- **Description:** Learner blood group for clinic and emergency records
- **Used by:** Enroll Student

| Label | Code |
|---|---|
| O+ | `O_POS` |
| O− | `O_NEG` |
| A+ | `A_POS` |
| A− | `A_NEG` |
| B+ | `B_POS` |
| B− | `B_NEG` |
| AB+ | `AB_POS` |
| AB− | `AB_NEG` |
| Not yet tested | `UNKNOWN` |

### 6. Genotype — `GENOTYPE` 🌐 General
- **Category:** Early Years & Child Health · **Policy:** Enforced
- **Description:** SS and SC raise the clinic alert
- **Used by:** Enroll Student

| Label | Code | Attributes |
|---|---|---|
| AA | `AA` | |
| AS | `AS` | |
| AC | `AC` | |
| SS | `SS` | `clinicAlert: true` |
| SC | `SC` | `clinicAlert: true` |
| Not yet tested | `UNKNOWN` | |

### 7. Immunization — `IMMUNIZATION` 🌐 General
- **Category:** Early Years & Child Health · **Policy:** Enforced
- **Description:** NPHCDA routine immunization schedule

| Label | Code |
|---|---|
| BCG (TB) | `BCG` |
| OPV (Polio) | `OPV` |
| Pentavalent | `PENTAVALENT` |
| Measles | `MEASLES` |
| Yellow Fever | `YELLOW_FEVER` |
| Hepatitis B | `HEPATITIS_B` |
| Pneumococcal (PCV) | `PCV` |

### 8. Medical Condition — `MEDICAL_CONDITION` 🌐 General
- **Category:** Early Years & Child Health · **Policy:** Enforced
- **Description:** Any selection raises the clinic alert

| Label | Code |
|---|---|
| Asthma | `ASTHMA` |
| Sickle Cell | `SICKLE_CELL` |
| Epilepsy | `EPILEPSY` |
| Diabetes | `DIABETES` |
| Hearing Impairment | `HEARING_IMPAIRMENT` |
| Visual Impairment | `VISUAL_IMPAIRMENT` |
| ADHD | `ADHD` |
| Autism Spectrum | `AUTISM_SPECTRUM` |

### 9. Allergy — `ALLERGY` 🌐 General
- **Category:** Early Years & Child Health · **Policy:** Enforced
- **Description:** Any selection raises the clinic alert

| Label | Code |
|---|---|
| Peanut | `PEANUT` |
| Tree Nut | `TREE_NUT` |
| Shellfish | `SHELLFISH` |
| Egg | `EGG` |
| Dairy | `DAIRY` |
| Penicillin | `PENICILLIN` |
| Sulfa | `SULFA` |
| Dust / Pollen | `DUST_POLLEN` |

### 10. Attendance Schedule — `ATTENDANCE_SCHEDULE` 🌐 General
- **Category:** Early Years & Child Health · **Policy:** Enforced
- **Description:** Early Years daycare schedule

| Label | Code | Attributes |
|---|---|---|
| Full Day | `FULL_DAY` | `start: 07:30; end: 16:00` |
| Half Day | `HALF_DAY` | `start: 07:30; end: 13:00` |

### 11. Meal Plan — `MEAL_PLAN` 🌐 General
- **Category:** Early Years & Child Health · **Policy:** Enforced
- **Description:** Early Years meal plan for kitchen and caregivers

| Label | Code |
|---|---|
| Puree & Soft Solids | `PUREE_AND_SOFT_SOLIDS` |
| Regular | `REGULAR` |
| Vegetarian | `VEGETARIAN` |
| Allergy-Restricted | `ALLERGY_RESTRICTED` |

### 12. Nap Schedule — `NAP_SCHEDULE` 🌐 General
- **Category:** Early Years & Child Health · **Policy:** Enforced
- **Description:** Early Years nap cohort and times

| Label | Code | Attributes |
|---|---|---|
| Morning Nap | `MORNING_NAP` | `start: 11:00; end: 12:30` |
| Afternoon Nap | `AFTERNOON_NAP` | `start: 13:30; end: 15:00` |
| No Nap | `NO_NAP` | |

---

## Enrollment, operations & attendance

### 13. Residency Status — `RESIDENCY_STATUS` 🌐 General
- **Category:** Campus Operations & Logistics · **Policy:** Enforced
- **Description:** Day or boarding status of a learner

| Label | Code |
|---|---|
| Day | `DAY` |
| Full Boarding | `BOARDING` |
| Weekly Boarding | `WEEKLY_BOARDING` |

### 14. Transport Mode — `TRANSPORT_MODE` 🌐 General
- **Category:** Campus Operations & Logistics · **Policy:** Enforced
- **Description:** Schools append their own bus routes

| Label | Code |
|---|---|
| Parent Drop-off | `PARENT_DROP_OFF` |
| Walker | `WALKER` |
| School Bus | `SCHOOL_BUS` |

> Add your routes here (e.g. *Route 1: Maitama / Wuse II*), or let each school add its own.

### 15. Document Type — `DOCUMENT_TYPE` 🌐 General
- **Category:** Campus Operations & Logistics · **Policy:** Enforced
- **Description:** Documents collected at admission or issued by the school

| Label | Code |
|---|---|
| Birth Certificate | `BIRTH_CERTIFICATE` |
| Passport Photo | `PASSPORT_PHOTO` |
| Previous Result | `PREVIOUS_RESULT` |
| Transfer Certificate | `TRANSFER_CERTIFICATE` |
| Immunization Card | `IMMUNIZATION_CARD` |
| Medical Report | `MEDICAL_REPORT` |
| Admission Letter | `ADMISSION_LETTER` |
| Testimonial | `TESTIMONIAL` |
| Student ID Card | `STUDENT_ID_CARD` |
| Transcript | `TRANSCRIPT` |

### 16. Room Type — `ROOM_TYPE` 🌐 General
- **Category:** Campus Operations & Logistics · **Policy:** Enforced
- **Description:** Type of classroom or specialist space

| Label | Code |
|---|---|
| Classroom | `CLASSROOM` |
| Science Lab | `SCIENCE_LAB` |
| ICT Suite | `ICT_SUITE` |
| Language Lab | `LANGUAGE_LAB` |
| Hall | `HALL` |
| Library | `LIBRARY` |

### 17. Attendance Status — `ATTENDANCE_STATUS` ❌ Removed (its own module keeps this list)
- **Category:** Campus Operations & Logistics · **Policy:** Enforced
- **Description:** System-defined: attendance counts depend on these codes
- Labels can be renamed and reordered only; no adding, retiring or archiving.

| Label | Code |
|---|---|
| Present | `PRESENT` |
| Late | `LATE` |
| Excused Absence | `EXCUSED_ABSENT` |
| Unexcused Absence | `UNEXCUSED_ABSENT` |

### 18. Absence Reason — `ABSENCE_REASON` 🌐 General
- **Category:** Campus Operations & Logistics · **Policy:** Enforced
- **Description:** Reason recorded for a late or absent learner

| Label | Code |
|---|---|
| Illness | `ILLNESS` |
| Medical Appointment | `MEDICAL_APPOINTMENT` |
| Family Emergency | `FAMILY_EMERGENCY` |
| Traffic | `TRAFFIC` |
| Religious Observance | `RELIGIOUS_OBSERVANCE` |
| School Activity | `SCHOOL_ACTIVITY` |
| Other | `OTHER` |

---

## Academics

### 19. SSS Department — `SSS_DEPARTMENT` 🌐 General
- **Category:** Academic & Curriculum Standards · **Policy:** Enforced
- **Description:** Shared with the Subjects Catalogue tracks

| Label | Code |
|---|---|
| Science | `SCIENCE` |
| Commercial | `COMMERCIAL` |
| Arts / Humanities | `ARTS` |
| Technical | `TECHNICAL` |

### 20. Admission Type — `ADMISSION_TYPE` 🌐 General
- **Category:** Academic & Curriculum Standards · **Policy:** Enforced
- **Description:** How a learner joined the school

| Label | Code |
|---|---|
| Fresh Intake | `FRESH_INTAKE` |
| Lateral Transfer | `LATERAL_TRANSFER` |
| Inter-State Transfer | `INTER_STATE_TRANSFER` |
| Re-Admission | `RE_ADMISSION` |

### 21. Assessment Type — `ASSESSMENT_TYPE` ❌ Removed (its own module keeps this list)
- **Category:** Academic & Curriculum Standards · **Policy:** Enforced
- **Description:** weight = % of term score; weights total 100

| Label | Code | Attributes |
|---|---|---|
| CA 1 | `CA_1` | `weight: 20` |
| CA 2 | `CA_2` | `weight: 20` |
| Examination | `EXAM` | `weight: 60` |

### 22. Grade Scale — `GRADE_SCALE` ❌ Removed (its own module keeps this list)
- **Category:** Academic & Curriculum Standards · **Policy:** Enforced
- **Description:** WAEC grading

| Label | Code | Attributes |
|---|---|---|
| A1 – Excellent | `A1` | `min: 75; max: 100` |
| B2 – Very Good | `B2` | `min: 70; max: 74` |
| B3 – Good | `B3` | `min: 65; max: 69` |
| C4 – Credit | `C4` | `min: 60; max: 64` |
| C5 – Credit | `C5` | `min: 55; max: 59` |
| C6 – Credit | `C6` | `min: 50; max: 54` |
| D7 – Pass | `D7` | `min: 45; max: 49` |
| E8 – Pass | `E8` | `min: 40; max: 44` |
| F9 – Fail | `F9` | `min: 0; max: 39` |

---

## Discipline & pastoral

### 23. Incident Type — `INCIDENT_TYPE` 🌐 General
- **Category:** Pastoral Care & Discipline · **Policy:** Enforced
- **Description:** Kind of conduct incident being logged

| Label | Code |
|---|---|
| Lateness | `LATENESS` |
| Uniform Violation | `UNIFORM_VIOLATION` |
| Truancy | `TRUANCY` |
| Bullying | `BULLYING` |
| Fighting | `FIGHTING` |
| Exam Malpractice | `EXAM_MALPRACTICE` |
| Vandalism | `VANDALISM` |
| Disrespect | `DISRESPECT` |
| Phone Misuse | `PHONE_MISUSE` |

### 24. Incident Severity — `INCIDENT_SEVERITY` 🌐 General
- **Category:** Pastoral Care & Discipline · **Policy:** Enforced
- **Description:** Level 3 escalates to the Guidance & Counseling Board

| Label | Code | Attributes |
|---|---|---|
| Level 1 – Minor | `LEVEL_1` | |
| Level 2 – Moderate | `LEVEL_2` | |
| Level 3 – Major | `LEVEL_3` | `escalate: true` |

### 25. Sanction Type — `SANCTION_TYPE` 🌐 General
- **Category:** Pastoral Care & Discipline · **Policy:** Enforced
- **Description:** Corrective measure applied for an incident

| Label | Code |
|---|---|
| Verbal Warning | `VERBAL_WARNING` |
| Library Duty | `LIBRARY_DUTY` |
| Detention | `DETENTION` |
| Parent Conference | `PARENT_CONFERENCE` |
| Suspension | `SUSPENSION` |
| Expulsion | `EXPULSION` |

### 26. Merit Type — `MERIT_TYPE` 🌐 General
- **Category:** Pastoral Care & Discipline · **Policy:** Enforced
- **Description:** points = house points awarded

| Label | Code | Attributes |
|---|---|---|
| Honor Commendation | `HONOR_COMMENDATION` | `points: 50` |
| Peer Merit | `PEER_MERIT` | `points: 20` |
| Academic Excellence | `ACADEMIC_EXCELLENCE` | `points: 30` |
| Leadership | `LEADERSHIP` | `points: 20` |
| Sports Achievement | `SPORTS_ACHIEVEMENT` | `points: 20` |

---

## Staff & HR

### 27. Staff Department — `STAFF_DEPARTMENT` 🌐 General
- **Category:** Staff & HR · **Policy:** Enforced
- **Description:** Faculty or department a staff member belongs to

| Label | Code |
|---|---|
| Sciences & STEM | `SCIENCES_AND_STEM` |
| Mathematics | `MATHEMATICS` |
| Languages & Literature | `LANGUAGES_AND_LITERATURE` |
| Humanities & Languages | `HUMANITIES_AND_LANGUAGES` |
| Humanities & Social Studies | `HUMANITIES_AND_SOCIAL_STUDIES` |
| Commercial Studies | `COMMERCIAL_STUDIES` |
| Vocational & Creative Arts | `VOCATIONAL_AND_CREATIVE_ARTS` |
| Primary Homeroom | `PRIMARY_HOMEROOM` |
| EYFS & Crèche | `EYFS_AND_CRECHE` |
| Administration & Operations | `ADMINISTRATION_AND_OPERATIONS` |

### 28. Qualification — `QUALIFICATION` 🌐 General
- **Category:** Staff & HR · **Policy:** Enforced
- **Description:** Highest academic or professional qualification

| Label | Code |
|---|---|
| NCE | `NCE` |
| B.Ed | `B_ED` |
| B.Sc + PGDE | `B_SC_PGDE` |
| M.Ed / M.Sc | `M_ED_M_SC` |
| PGDE | `PGDE` |
| PhD | `PHD` |
| Registered Nurse | `REGISTERED_NURSE` |
| OND / HND | `OND_HND_GENERAL` |

### 29. Employment Type — `EMPLOYMENT_TYPE` 🌐 General
- **Category:** Staff & HR · **Policy:** Enforced
- **Description:** Terms of employment

| Label | Code |
|---|---|
| Full Time | `FULL_TIME` |
| Part Time | `PART_TIME` |
| Contract | `CONTRACT` |
| Temporary | `TEMPORARY` |

### 30. Staff Category — `STAFF_CATEGORY` ❌ Removed (its own module keeps this list)
- **Category:** Staff & HR · **Policy:** Enforced
- **Description:** Teaching, administrative or support staff

| Label | Code |
|---|---|
| Teaching | `TEACHING` |
| Administrative | `ADMINISTRATIVE` |
| Support | `SUPPORT` |

### 31. Designation — `DESIGNATION` ❌ Removed (its own module keeps this list)
- **Category:** Staff & HR · **Policy:** Enforced
- **Description:** Job title shown on staff profiles (separate from system roles)

| Label | Code |
|---|---|
| Principal | `PRINCIPAL` |
| Vice Principal (Academics) | `VICE_PRINCIPAL_ACADEMICS` |
| Vice Principal (Admin) | `VICE_PRINCIPAL_ADMIN` |
| Bursar | `BURSAR` |
| Head of Department | `HEAD_OF_DEPARTMENT` |
| Senior Teacher | `SENIOR_TEACHER` |
| Campus Director | `CAMPUS_DIRECTOR` |
| Academic Quality Advisor | `ACADEMIC_QUALITY_ADVISOR` |

### 32. Assignment Type — `ASSIGNMENT_TYPE` ❌ Removed (its own module keeps this list)
- **Category:** Staff & HR · **Policy:** Enforced
- **Description:** Type of teaching or support assignment

| Label | Code |
|---|---|
| Homeroom Class Teacher | `HOMEROOM_TEACHER` |
| Subject Specialist | `SUBJECT_SPECIALIST` |
| HOD / Section Lead | `HOD_SECTION_LEAD` |
| Non-Teaching / Support | `NON_TEACHING` |

---

## Custom code sets (create with "New Code Set")

These are trust-specific, so they're **not** reserved — create them with **New Code Set**
(or Excel import). Codes are generated from the name.

| Name | Generated code | Category | Policy | Description | Suggested values |
|---|---|---|---|---|---|
| CCA Clubs | `CCA_CLUBS` | Pastoral Care & Discipline | Schools may add | Co-curricular clubs learners can register for each term | JETS Club, Press Club, Debate Society, Red Cross, Literary & Drama |
| Scholarship Type | `SCHOLARSHIP_TYPE` | Academic & Curriculum Standards | Enforced | Scholarships and bursaries awarded by the trust | Academic Merit (`discountPercent: 50`), Staff Child (`discountPercent: 30`), Sibling Discount (`discountPercent: 10`) |

---

## Not created here

These come from their own modules, not from code sets — don't create them in the hub
(the import rejects the reserved ones):

| Data | Managed in |
|---|---|
| Sports Houses (`SPORTS_HOUSE`) | Tenant Settings → Sports Houses |
| Subjects (`SUBJECT`) | Tenant Settings → Subjects Catalogue |
| Academic Sessions & Terms | Tenant Settings → Academic Calendar |
| Class Levels, Education Tiers | System-defined |
| States & LGAs | Locations reference data |
| Attendance marks (Present, Late, Absent, Excused) | Fixed in the attendance module |
| Grade bands and score parts (CA 1, CA 2, Exam) | Assessment scheme of each section |
| Staff job titles | Fixed list in the staff module |
