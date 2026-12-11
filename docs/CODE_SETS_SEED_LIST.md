# Application Code Sets — Seed List

> Reference for setting up a tenant's application code sets in
> **Tenant Settings → Code Sets Hub → Application Code Sets**.
> Spec and rules: [`APPLICATION_CODE_SETS.md`](./APPLICATION_CODE_SETS.md).

---

## How to add these through the UI

These 32 code sets are **built-in**, so their codes (`GENDER`, `BLOOD_GROUP`, …) are reserved:
forms look them up by these exact codes. That means **"New Code Set" will refuse them**
("reserved for a built-in code set"). Use one of these instead:

| Option | Steps | Result |
|---|---|---|
| **A. Seed defaults** (fastest) | Click **Seed defaults** | All 32 sets below are created, published, with the values listed. Existing sets are never overwritten. |
| **B. Upload the ready-made file** | **Import Excel / CSV** → upload [`code-sets-seed.csv`](./code-sets-seed.csv) (this whole list + the 3 custom sets) → check the preview → **Import** | Built-in sets are created from the platform defaults, the custom sets are created and published. Re-uploading is safe: nothing is duplicated. |
| **C. Your own Excel / CSV** | **Import Excel / CSV** → *Download template* → fill in → upload | Any built-in set you don't have is created from the platform default, then your extra values are added. Re-uploading is safe. |

> `code-sets-seed.csv` is generated from this document — if you change the tables here, regenerate it (or edit the CSV directly in Excel).

After seeding, open any set (click its name) to:

- paste in a **Description** where it's blank (suggested text below),
- add, rename, reorder or retire **values**,
- switch **Policy** between *Enforced* and *Schools may add* (not for System sets).

**Category** names as shown in the UI:
Academic & Curriculum Standards · Early Years & Child Health · Campus Operations & Logistics ·
Pastoral Care & Discipline · Staff & HR · Other Trust Defaults

**Policy**: *Enforced* = every school uses exactly this list · *Schools may add* = schools can append their own values.

**Checklist**

- [ ] Click **Seed defaults** (or import the Excel file)
- [ ] Fill in blank descriptions (marked ✏️ below)
- [ ] Review values for your trust (add / retire as needed)
- [ ] Add bus routes to **Transport Mode** (schools can also add their own)
- [ ] Create your trust's own custom code sets (last section)

---

## Summary

| # | Name | Code | Category | Policy | Values |
|---|---|---|---|---|---|
| 1 | Gender | `GENDER` | Other Trust Defaults | Enforced | 2 |
| 2 | Religion | `RELIGION` | Other Trust Defaults | Enforced | 5 |
| 3 | Nationality | `NATIONALITY` | Other Trust Defaults | Enforced | 8 |
| 4 | Relationship | `RELATIONSHIP` | Other Trust Defaults | Enforced | 12 |
| 5 | Blood Group | `BLOOD_GROUP` | Early Years & Child Health | Enforced | 9 |
| 6 | Genotype | `GENOTYPE` | Early Years & Child Health | Enforced | 6 |
| 7 | Immunization | `IMMUNIZATION` | Early Years & Child Health | Enforced | 7 |
| 8 | Medical Condition | `MEDICAL_CONDITION` | Early Years & Child Health | Schools may add | 8 |
| 9 | Allergy | `ALLERGY` | Early Years & Child Health | Schools may add | 8 |
| 10 | Attendance Schedule | `ATTENDANCE_SCHEDULE` | Early Years & Child Health | Schools may add | 2 |
| 11 | Meal Plan | `MEAL_PLAN` | Early Years & Child Health | Schools may add | 4 |
| 12 | Nap Schedule | `NAP_SCHEDULE` | Early Years & Child Health | Schools may add | 3 |
| 13 | Residency Status | `RESIDENCY_STATUS` | Campus Operations & Logistics | Enforced | 3 |
| 14 | Transport Mode | `TRANSPORT_MODE` | Campus Operations & Logistics | Schools may add | 3 |
| 15 | Document Type | `DOCUMENT_TYPE` | Campus Operations & Logistics | Schools may add | 10 |
| 16 | Room Type | `ROOM_TYPE` | Campus Operations & Logistics | Schools may add | 6 |
| 17 | Attendance Status | `ATTENDANCE_STATUS` | Campus Operations & Logistics | Enforced (System) | 4 |
| 18 | Absence Reason | `ABSENCE_REASON` | Campus Operations & Logistics | Schools may add | 7 |
| 19 | SSS Department | `SSS_DEPARTMENT` | Academic & Curriculum Standards | Enforced | 4 |
| 20 | Admission Type | `ADMISSION_TYPE` | Academic & Curriculum Standards | Enforced | 4 |
| 21 | Assessment Type | `ASSESSMENT_TYPE` | Academic & Curriculum Standards | Enforced | 3 |
| 22 | Grade Scale | `GRADE_SCALE` | Academic & Curriculum Standards | Enforced | 9 |
| 23 | Incident Type | `INCIDENT_TYPE` | Pastoral Care & Discipline | Schools may add | 9 |
| 24 | Incident Severity | `INCIDENT_SEVERITY` | Pastoral Care & Discipline | Enforced | 3 |
| 25 | Sanction Type | `SANCTION_TYPE` | Pastoral Care & Discipline | Schools may add | 6 |
| 26 | Merit Type | `MERIT_TYPE` | Pastoral Care & Discipline | Schools may add | 5 |
| 27 | Staff Department | `STAFF_DEPARTMENT` | Staff & HR | Schools may add | 10 |
| 28 | Qualification | `QUALIFICATION` | Staff & HR | Enforced | 8 |
| 29 | Employment Type | `EMPLOYMENT_TYPE` | Staff & HR | Enforced | 4 |
| 30 | Staff Category | `STAFF_CATEGORY` | Staff & HR | Enforced | 3 |
| 31 | Designation | `DESIGNATION` | Staff & HR | Schools may add | 8 |
| 32 | Assignment Type | `ASSIGNMENT_TYPE` | Staff & HR | Enforced | 4 |

✏️ = seeded **without** a description; paste the suggested text into the set's Description.

---

## Personal & health

### 1. Gender — `GENDER`
- **Category:** Other Trust Defaults · **Policy:** Enforced
- **Description:** Learner and staff gender
- **Used by:** Enroll Student, Add / Edit Staff, Staff Onboarding

| Label | Code |
|---|---|
| Male | `MALE` |
| Female | `FEMALE` |

### 2. Religion — `RELIGION`
- **Category:** Other Trust Defaults · **Policy:** Enforced
- **Description:** Drives CRS / IRS subject allocation

| Label | Code |
|---|---|
| Christianity | `CHRISTIANITY` |
| Islam | `ISLAM` |
| Traditional | `TRADITIONAL` |
| Other | `OTHER` |
| Prefer not to say | `PREFER_NOT_TO_SAY` |

### 3. Nationality — `NATIONALITY`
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

### 4. Relationship — `RELATIONSHIP`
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

### 5. Blood Group — `BLOOD_GROUP` ✏️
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

### 6. Genotype — `GENOTYPE`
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

### 7. Immunization — `IMMUNIZATION`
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

### 8. Medical Condition — `MEDICAL_CONDITION`
- **Category:** Early Years & Child Health · **Policy:** Schools may add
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

### 9. Allergy — `ALLERGY`
- **Category:** Early Years & Child Health · **Policy:** Schools may add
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

### 10. Attendance Schedule — `ATTENDANCE_SCHEDULE`
- **Category:** Early Years & Child Health · **Policy:** Schools may add
- **Description:** Early Years daycare schedule

| Label | Code | Attributes |
|---|---|---|
| Full Day | `FULL_DAY` | `start: 07:30; end: 16:00` |
| Half Day | `HALF_DAY` | `start: 07:30; end: 13:00` |

### 11. Meal Plan — `MEAL_PLAN` ✏️
- **Category:** Early Years & Child Health · **Policy:** Schools may add
- **Description:** Early Years meal plan for kitchen and caregivers

| Label | Code |
|---|---|
| Puree & Soft Solids | `PUREE_AND_SOFT_SOLIDS` |
| Regular | `REGULAR` |
| Vegetarian | `VEGETARIAN` |
| Allergy-Restricted | `ALLERGY_RESTRICTED` |

### 12. Nap Schedule — `NAP_SCHEDULE` ✏️
- **Category:** Early Years & Child Health · **Policy:** Schools may add
- **Description:** Early Years nap cohort and times

| Label | Code | Attributes |
|---|---|---|
| Morning Nap | `MORNING_NAP` | `start: 11:00; end: 12:30` |
| Afternoon Nap | `AFTERNOON_NAP` | `start: 13:30; end: 15:00` |
| No Nap | `NO_NAP` | |

---

## Enrollment, operations & attendance

### 13. Residency Status — `RESIDENCY_STATUS` ✏️
- **Category:** Campus Operations & Logistics · **Policy:** Enforced
- **Description:** Day or boarding status of a learner

| Label | Code |
|---|---|
| Day | `DAY` |
| Full Boarding | `BOARDING` |
| Weekly Boarding | `WEEKLY_BOARDING` |

### 14. Transport Mode — `TRANSPORT_MODE`
- **Category:** Campus Operations & Logistics · **Policy:** Schools may add
- **Description:** Schools append their own bus routes

| Label | Code |
|---|---|
| Parent Drop-off | `PARENT_DROP_OFF` |
| Walker | `WALKER` |
| School Bus | `SCHOOL_BUS` |

> Add your routes here (e.g. *Route 1: Maitama / Wuse II*), or let each school add its own.

### 15. Document Type — `DOCUMENT_TYPE` ✏️
- **Category:** Campus Operations & Logistics · **Policy:** Schools may add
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

### 16. Room Type — `ROOM_TYPE` ✏️
- **Category:** Campus Operations & Logistics · **Policy:** Schools may add
- **Description:** Type of classroom or specialist space

| Label | Code |
|---|---|
| Classroom | `CLASSROOM` |
| Science Lab | `SCIENCE_LAB` |
| ICT Suite | `ICT_SUITE` |
| Language Lab | `LANGUAGE_LAB` |
| Hall | `HALL` |
| Library | `LIBRARY` |

### 17. Attendance Status — `ATTENDANCE_STATUS` 🔒 System
- **Category:** Campus Operations & Logistics · **Policy:** Enforced
- **Description:** System-defined: attendance counts depend on these codes
- Labels can be renamed and reordered only; no adding, retiring or archiving.

| Label | Code |
|---|---|
| Present | `PRESENT` |
| Late | `LATE` |
| Excused Absence | `EXCUSED_ABSENT` |
| Unexcused Absence | `UNEXCUSED_ABSENT` |

### 18. Absence Reason — `ABSENCE_REASON` ✏️
- **Category:** Campus Operations & Logistics · **Policy:** Schools may add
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

### 19. SSS Department — `SSS_DEPARTMENT`
- **Category:** Academic & Curriculum Standards · **Policy:** Enforced
- **Description:** Shared with the Subjects Catalogue tracks

| Label | Code |
|---|---|
| Science | `SCIENCE` |
| Commercial | `COMMERCIAL` |
| Arts / Humanities | `ARTS` |
| Technical | `TECHNICAL` |

### 20. Admission Type — `ADMISSION_TYPE` ✏️
- **Category:** Academic & Curriculum Standards · **Policy:** Enforced
- **Description:** How a learner joined the school

| Label | Code |
|---|---|
| Fresh Intake | `FRESH_INTAKE` |
| Lateral Transfer | `LATERAL_TRANSFER` |
| Inter-State Transfer | `INTER_STATE_TRANSFER` |
| Re-Admission | `RE_ADMISSION` |

### 21. Assessment Type — `ASSESSMENT_TYPE`
- **Category:** Academic & Curriculum Standards · **Policy:** Enforced
- **Description:** weight = % of term score; weights total 100

| Label | Code | Attributes |
|---|---|---|
| CA 1 | `CA_1` | `weight: 20` |
| CA 2 | `CA_2` | `weight: 20` |
| Examination | `EXAM` | `weight: 60` |

### 22. Grade Scale — `GRADE_SCALE`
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

### 23. Incident Type — `INCIDENT_TYPE` ✏️
- **Category:** Pastoral Care & Discipline · **Policy:** Schools may add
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

### 24. Incident Severity — `INCIDENT_SEVERITY` ✏️
- **Category:** Pastoral Care & Discipline · **Policy:** Enforced
- **Description:** Level 3 escalates to the Guidance & Counseling Board

| Label | Code | Attributes |
|---|---|---|
| Level 1 – Minor | `LEVEL_1` | |
| Level 2 – Moderate | `LEVEL_2` | |
| Level 3 – Major | `LEVEL_3` | `escalate: true` |

### 25. Sanction Type — `SANCTION_TYPE` ✏️
- **Category:** Pastoral Care & Discipline · **Policy:** Schools may add
- **Description:** Corrective measure applied for an incident

| Label | Code |
|---|---|
| Verbal Warning | `VERBAL_WARNING` |
| Library Duty | `LIBRARY_DUTY` |
| Detention | `DETENTION` |
| Parent Conference | `PARENT_CONFERENCE` |
| Suspension | `SUSPENSION` |
| Expulsion | `EXPULSION` |

### 26. Merit Type — `MERIT_TYPE`
- **Category:** Pastoral Care & Discipline · **Policy:** Schools may add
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

### 27. Staff Department — `STAFF_DEPARTMENT` ✏️
- **Category:** Staff & HR · **Policy:** Schools may add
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

### 28. Qualification — `QUALIFICATION` ✏️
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

### 29. Employment Type — `EMPLOYMENT_TYPE` ✏️
- **Category:** Staff & HR · **Policy:** Enforced
- **Description:** Terms of employment

| Label | Code |
|---|---|
| Full Time | `FULL_TIME` |
| Part Time | `PART_TIME` |
| Contract | `CONTRACT` |
| Temporary | `TEMPORARY` |

### 30. Staff Category — `STAFF_CATEGORY` ✏️
- **Category:** Staff & HR · **Policy:** Enforced
- **Description:** Teaching, administrative or support staff

| Label | Code |
|---|---|
| Teaching | `TEACHING` |
| Administrative | `ADMINISTRATIVE` |
| Support | `SUPPORT` |

### 31. Designation — `DESIGNATION`
- **Category:** Staff & HR · **Policy:** Schools may add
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

### 32. Assignment Type — `ASSIGNMENT_TYPE` ✏️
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
| Exit Reason | `EXIT_REASON` | Other Trust Defaults | Enforced | Why a learner or staff member left the trust | Graduated, Transferred, Relocated, Withdrawn by Parent, Resigned, Contract Ended |

---

## Not created here

These come from their own modules, not from code sets — don't create them in the hub
(the import rejects them):

| Data | Managed in |
|---|---|
| Sports Houses (`SPORTS_HOUSE`) | Tenant Settings → Sports Houses |
| Subjects (`SUBJECT`) | Tenant Settings → Subjects Catalogue |
| Academic Sessions & Terms | Tenant Settings → Academic Calendar |
| Class Levels, Education Tiers | System-defined |
| States & LGAs | Locations reference data |
