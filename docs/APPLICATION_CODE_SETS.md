# Application Code Sets

> Working spec: which fields across the app should be driven by **tenant-managed application
> code sets** (Tenant Settings → Code Sets Hub), which are **system-defined**, and which come
> from other modules. Also the open design question of **how codes are structured and
> auto-generated** (§9).
>
> Status: **Draft for discussion.** New UI pages use dummy data; backend not changed.
> Previously `docs/ENROLLMENT_CODE_SETS.md` (enrollment-only); now covers every form.

---

## 1. What exists today

| Piece | Where | Notes |
|---|---|---|
| Code set API (flat rows) | `client/src/hooks/use-code-sets.ts`, type `CodeSet` in `client/src/types/index.ts` | One row = one **value**: `codeSetGroup`, `code`, `displayName`, `description`, `attributes`, `sortOrder`, `isActive` |
| Existing groups | `CodeSetGroup` type | `GRADE_LEVEL`, `ACADEMIC_YEAR`, `ACADEMIC_TERM`, `ATTENDANCE_STATUS`, `ABSENCE_REASON`, `GENDER`, `RELIGION`, `NATIONALITY`, `BLOOD_GROUP`, `STUDENT_NUMBER_PATTERN` |
| Old admin page | `client/src/pages/code-sets.tsx` (`/code-sets`) | CRUD over the groups above |
| New hub (dummy) | `client/src/pages/tenant-config-code-sets.tsx` | Custom code sets table, UPPER_SNAKE codes, offline queue |
| States / LGAs | `client/src/hooks/use-locations.ts` (`useStates`, `useLocalGovernments`) | **Reference data API**, already used by Add School, Create/Update Tenant, Update School |
| Hard-coded enums | `client/src/types/staff.ts`, `client/src/types/school.ts` | `Department`, `HighestQualification`, `StaffRole`, `SchoolSection`, `Topology`, employment labels, gender labels |

> Most forms ignore the code set API and hard-code `<option>` lists. Only the location
> selects (in some forms) read from an API.

---

## 2. Rules for every code set

| Rule | Detail |
|---|---|
| Stored value | Records store the value **code**, never the label |
| Immutable code | A code never changes after creation. Labels can be renamed |
| Never reused | Removing a value that may be in use **retires** it (`isActive = false`); the code stays reserved |
| Offline | Options are read from the **local SQLite replica**. Changes made offline are queued and synced on reconnect |
| Retired values | Hidden from new selections, still resolved for display on existing records |
| Metadata | Extra per-value data (hours, points, weight, parent) goes in `attributes` |
| Code format | Under discussion — see §9 |

**Policy per code set** (uses the config-inheritance pattern, `client/src/components/config-inheritance/`):

| Policy | Meaning |
|---|---|
| **Enforced** | Tenant list only. Schools can't add or change values |
| **Append** | Schools inherit the tenant list and may **add** campus-specific values |
| **Locked** | System-defined. Tenant may relabel only (§6) |

---

## 3. Master catalogue — tenant code sets

`Status`: **exists** = already a `CodeSetGroup` in the API · **new** = to be added.

| # | Code set | Used by (forms) | Input | Policy | Status |
|---|---|---|---|---|---|
| 1 | `GENDER` | Enroll Student, Add Staff, Edit Staff, Staff Onboarding | Single | Enforced | exists |
| 2 | `RELIGION` | Enroll Student *(field missing)*, Add Staff *(field missing)* | Single | Enforced | exists |
| 3 | `NATIONALITY` | Enroll Student *(field missing)*, Add Staff *(field missing)* | Single | Enforced | exists |
| 4 | `BLOOD_GROUP` | Enroll Student | Single | Enforced | exists |
| 5 | `GENOTYPE` | Enroll Student | Single | Enforced | new |
| 6 | `RELATIONSHIP` | Enroll Student (guardian, emergency, pickups), Add Staff (emergency contact) | Single | Enforced | new |
| 7 | `RESIDENCY_STATUS` | Enroll Student (Primary, JSS, SSS) | Single | Enforced | new |
| 8 | `TRANSPORT_MODE` | Enroll Student | Single | Append | new |
| 9 | `ATTENDANCE_SCHEDULE` | Enroll Student (Early Years) | Single | Append | new |
| 10 | `MEAL_PLAN` | Enroll Student (Early Years) | Single | Append | new |
| 11 | `NAP_SCHEDULE` | Enroll Student (Early Years) | Single | Append | new |
| 12 | `IMMUNIZATION` | Enroll Student (Early Years) | Multi | Enforced | new |
| 13 | `MEDICAL_CONDITION` | Enroll Student | Multi + notes | Append | new |
| 14 | `ALLERGY` | Enroll Student | Multi + notes | Append | new |
| 15 | `SSS_DEPARTMENT` | Enroll Student (SSS), Subjects Catalogue tracks | Single | Enforced | new |
| 16 | `ADMISSION_TYPE` | Admissions & Enrollment, Enroll Student *(field missing)* | Single | Enforced | new |
| 17 | `ATTENDANCE_STATUS` | Student Attendance | Single | Locked* | exists |
| 18 | `ABSENCE_REASON` | Student Attendance | Single | Append | exists |
| 19 | `INCIDENT_TYPE` | Discipline & Behavior | Single | Append | new |
| 20 | `INCIDENT_SEVERITY` | Discipline & Behavior | Single | Enforced | new |
| 21 | `SANCTION_TYPE` | Discipline & Behavior | Single | Append | new |
| 22 | `MERIT_TYPE` | Discipline & Behavior | Single | Append | new |
| 23 | `DOCUMENT_TYPE` | Documents & IDs, Admissions (document review) | Single | Append | new |
| 24 | `ASSESSMENT_TYPE` | Academic Records & Grades | Single | Enforced | new |
| 25 | `GRADE_SCALE` | Academic Records & Grades, General Defaults | Single | Enforced | new |
| 26 | `STAFF_DEPARTMENT` | Add Staff, Staff Onboarding, Staff Directory filter, Teaching Assignment | Single | Append | new (replaces enum) |
| 27 | `QUALIFICATION` | Add Staff | Single | Enforced | new (replaces enum) |
| 28 | `EMPLOYMENT_TYPE` | Add Staff | Single | Enforced | new (replaces labels) |
| 29 | `STAFF_CATEGORY` | Staff Directory filter, Add Staff *(field missing)* | Single | Enforced | new |
| 30 | `DESIGNATION` | Edit Staff, Reassign Staff, Appoint Staff | Single | Append | new (see §6 on roles) |
| 31 | `ASSIGNMENT_TYPE` | Employment & Assignments | Single | Enforced | new |
| 32 | `ROOM_TYPE` | Add Teaching Assignment (room picker) | Single | Append | new |

\* `ATTENDANCE_STATUS` drives logic (present/absent counts, SMS alerts), so it's best locked.

**Hub category mapping**

| Hub category | Code sets |
|---|---|
| Academic & Curriculum Standards | `SSS_DEPARTMENT`, `ASSESSMENT_TYPE`, `GRADE_SCALE`, `ADMISSION_TYPE` |
| Early Years & Child Health Taxonomy | `BLOOD_GROUP`, `GENOTYPE`, `IMMUNIZATION`, `MEDICAL_CONDITION`, `ALLERGY`, `MEAL_PLAN`, `NAP_SCHEDULE`, `ATTENDANCE_SCHEDULE` |
| Campus Operations & Logistics | `RESIDENCY_STATUS`, `TRANSPORT_MODE`, `DOCUMENT_TYPE`, `ROOM_TYPE`, `ATTENDANCE_STATUS`, `ABSENCE_REASON` |
| Pastoral Care & Discipline Taxonomy | `INCIDENT_TYPE`, `INCIDENT_SEVERITY`, `SANCTION_TYPE`, `MERIT_TYPE` |
| Staff & HR *(new category)* | `STAFF_DEPARTMENT`, `QUALIFICATION`, `EMPLOYMENT_TYPE`, `STAFF_CATEGORY`, `DESIGNATION`, `ASSIGNMENT_TYPE` |
| Other Trust Defaults | `GENDER`, `RELIGION`, `NATIONALITY`, `RELATIONSHIP` |

---

## 4. Values per code set

> Codes below are **illustrative** until §9 is decided. ❌ = missing from the form today.

### Personal & health

**`GENDER`** — `MALE` Male · `FEMALE` Female
> Add Staff offers *Other*; Edit Staff and Onboarding don't. Decide once (§10, Q1).

**`RELIGION`** — `CHRISTIANITY` · `ISLAM` · `TRADITIONAL` · `OTHER` · `PREFER_NOT_TO_SAY`
> Drives CRS / IRS subject allocation.

**`NATIONALITY`** — `NIGERIAN` · `GHANAIAN` · … (ISO country list). Seed from ISO 3166; codes could simply be ISO alpha-2 (`NG`, `GH`).

**`BLOOD_GROUP`** — `O_POS` O+ · `O_NEG` O− ❌ · `A_POS` A+ · `A_NEG` A− ❌ · `B_POS` B+ · `B_NEG` B− ❌ · `AB_POS` AB+ · `AB_NEG` AB− ❌ · `UNKNOWN` Not yet tested ❌
> Symbols can't be auto-coded from the label — needs a manual code (§9).

**`GENOTYPE`** — `AA` · `AS` · `AC` · `SS` · `SC` ❌ · `UNKNOWN` ❌
> `SS` / `SC` should raise the Clinic Alert flag.

**`RELATIONSHIP`** — `FATHER` · `MOTHER` · `LEGAL_GUARDIAN` · `GRANDPARENT` · `SPOUSE` · `SIBLING` · `CHILD` · `UNCLE_AUNT` · `FRIEND` · `NANNY` · `DRIVER` · `OTHER`
> One shared list for student guardians/pickups and staff next-of-kin. Enroll Student has **no relationship field** today (only a "(Mother)" placeholder).

**`IMMUNIZATION`** (NPHCDA) — `BCG` · `OPV` · `PENTAVALENT` · `MEASLES` · `YELLOW_FEVER` · `HEPATITIS_B` ❌ · `PCV` ❌

**`MEDICAL_CONDITION`** — `ASTHMA` · `SICKLE_CELL` · `EPILEPSY` · `DIABETES` · `HEARING_IMPAIRMENT` · `VISUAL_IMPAIRMENT` · `ADHD` · `AUTISM_SPECTRUM`

**`ALLERGY`** — `PEANUT` · `TREE_NUT` · `SHELLFISH` · `EGG` · `DAIRY` · `PENICILLIN` · `SULFA` · `DUST_POLLEN`
> Keep the existing medical textarea as notes. Any selection triggers the Clinic Alert badge.

### Enrollment & logistics

**`RESIDENCY_STATUS`** — `DAY` · `BOARDING` · `WEEKLY_BOARDING` *(optional)*

**`TRANSPORT_MODE`** — tenant: `PARENT_DROP_OFF` · `WALKER` · `SCHOOL_BUS`; campus-appended routes, e.g. `Route 1: Maitama / Wuse II`
> Shown only when residency = Day.

**`ATTENDANCE_SCHEDULE`** — `FULL_DAY` (attrs: 07:30–16:00) · `HALF_DAY` (attrs: 07:30–13:00)

**`MEAL_PLAN`** — `PUREE_SOFT_SOLIDS` · `REGULAR` · `VEGETARIAN` · `ALLERGY_RESTRICTED`

**`NAP_SCHEDULE`** — `MORNING_NAP` (11:00–12:30) · `AFTERNOON_NAP` (13:30–15:00) · `NO_NAP`

**`SSS_DEPARTMENT`** — `SCIENCE` · `COMMERCIAL` · `ARTS` · `TECHNICAL` *(optional)*

**`ADMISSION_TYPE`** — `FRESH_INTAKE` · `LATERAL_TRANSFER` · `INTER_STATE_TRANSFER` · `RE_ADMISSION`
> Admissions page currently mixes type with scores, e.g. "Fresh Intake (BECE)", "Fresh Intake (NCE 88%)" — the score belongs in a separate field.

**`DOCUMENT_TYPE`** — `BIRTH_CERTIFICATE` · `PASSPORT_PHOTO` · `PREVIOUS_RESULT` · `TRANSFER_CERTIFICATE` · `IMMUNIZATION_CARD` · `MEDICAL_REPORT` · `ADMISSION_LETTER` · `TESTIMONIAL` · `STUDENT_ID_CARD` · `TRANSCRIPT`
> attrs: `requiredFor` (tiers), `issuedBySchool` (true for letters/ID cards/transcripts).

### Attendance

**`ATTENDANCE_STATUS`** *(exists)* — `PRESENT` · `LATE` · `EXCUSED_ABSENT` · `UNEXCUSED_ABSENT`
> Page shows "Late (29 mins)" — minutes late is a separate field, not part of the status.

**`ABSENCE_REASON`** *(exists)* — `ILLNESS` · `MEDICAL_APPOINTMENT` · `FAMILY_EMERGENCY` · `TRAFFIC` · `RELIGIOUS_OBSERVANCE` · `SCHOOL_ACTIVITY` · `OTHER`
> Page shows "Medical: Malaria Fever" — reason code + free-text detail.

### Discipline & pastoral

**`INCIDENT_TYPE`** — `LATENESS` · `UNIFORM_VIOLATION` · `TRUANCY` · `BULLYING` · `FIGHTING` · `EXAM_MALPRACTICE` · `VANDALISM` · `DISRESPECT` · `PHONE_MISUSE`

**`INCIDENT_SEVERITY`** — `LEVEL_1` Minor · `LEVEL_2` Moderate · `LEVEL_3` Major (escalates to Guidance & Counseling Board)

**`SANCTION_TYPE`** — `VERBAL_WARNING` · `LIBRARY_DUTY` · `DETENTION` · `PARENT_CONFERENCE` · `SUSPENSION` · `EXPULSION`
> attrs: `durationHours`, `notifyGuardian`.

**`MERIT_TYPE`** — `HONOR_COMMENDATION` · `PEER_MERIT` · `ACADEMIC_EXCELLENCE` · `LEADERSHIP` · `SPORTS_ACHIEVEMENT`
> attrs: `points` (e.g. 50, 20) for house points.

### Academics

**`ASSESSMENT_TYPE`** — `CA_1` · `CA_2` · `PROJECT` · `EXAM`
> attrs: `weight` (e.g. 20 / 20 / 60). Weights must total 100.

**`GRADE_SCALE`** (WAEC) — `A1` 75–100 · `B2` 70–74 · `B3` 65–69 · `C4` 60–64 · `C5` 55–59 · `C6` 50–54 · `D7` 45–49 · `E8` 40–44 · `F9` 0–39
> attrs: `min`, `max`, `remark`. Early Years may use a descriptive scale (Emerging → Exceeding) via a campus override.

### Staff & HR

**`STAFF_DEPARTMENT`** — replaces `Department` enum *and* two other differing lists:

| Source | Values today |
|---|---|
| `Department` enum (Add Staff) | Sciences & STEM, Humanities & Languages, Primary Homeroom, EYFS & Crèche, Administration & Operations |
| Staff Onboarding | Mathematics & Sciences, Languages & Literature, Humanities & Social Studies, Commercial Studies & Economics, Vocational & Creative Arts |
| Staff Directory filter | Science & STEM, Humanities & Arts, Mathematics, Languages, Administration |

> Three different lists for the same concept → one code set.

**`QUALIFICATION`** — replaces `HighestQualification` enum: `NCE` · `B_ED` · `B_SC_PGDE` · `M_ED_M_SC` · `PGDE` · `REGISTERED_NURSE` · `OND_HND_GENERAL`; add `PHD` ❌, `TRCN_CERTIFIED` *(could be a separate flag)*

**`EMPLOYMENT_TYPE`** — `FULL_TIME` · `PART_TIME` · `CONTRACT` · `TEMPORARY`
> Add Staff shows different labels ("Full-time Regular", "Part-time Specialist", "Fixed-Term Contract").

**`STAFF_CATEGORY`** — `TEACHING` · `ADMINISTRATIVE` · `SUPPORT`

**`DESIGNATION`** (job title shown on profile) — e.g. `PRINCIPAL` · `VICE_PRINCIPAL_ACADEMICS` · `VICE_PRINCIPAL_ADMIN` · `BURSAR` · `HEAD_OF_DEPARTMENT` · `SENIOR_TEACHER` · `CAMPUS_DIRECTOR` · `ACADEMIC_QUALITY_ADVISOR`

**`ASSIGNMENT_TYPE`** — `HOMEROOM_TEACHER` · `SUBJECT_SPECIALIST` · `HOD_SECTION_LEAD` · `NON_TEACHING`

**`ROOM_TYPE`** — `CLASSROOM` · `SCIENCE_LAB` · `ICT_SUITE` · `LANGUAGE_LAB` · `HALL` · `LIBRARY`
> The rooms themselves are campus entities; only the *type* is a code set.

---

## 5. Field inventory by form

| Form | Field | Today | Should be |
|---|---|---|---|
| **Enroll Student** (`pages/enroll-student.tsx`) | Educational tier (Step 1) | hard-coded cards | `EDUCATION_TIER` (locked) |
| | Session & term | hard-coded | Academic Calendar |
| | Class level | hard-coded | `CLASS_LEVEL` (locked) |
| | Arm / pod / SSS class | hard-coded | School classes & arms |
| | Form teacher / educator / nanny | static | Staff records |
| | Sports house | hard-coded | Sports Houses module |
| | Residency & commuter (Primary, one dropdown) | hard-coded, **mixed** | `RESIDENCY_STATUS` + `TRANSPORT_MODE` |
| | Residency (JSS / SSS radios) | hard-coded | `RESIDENCY_STATUS` |
| | Daycare schedule | radio | `ATTENDANCE_SCHEDULE` |
| | Meal plan, nap schedule | static text | `MEAL_PLAN`, `NAP_SCHEDULE` |
| | Pre-vocational electives (JSS) | checkboxes | Subjects Catalogue |
| | SSS department | radio cards | `SSS_DEPARTMENT` |
| | Gender | radio | `GENDER` |
| | State of origin, LGA | **free text** | Locations API (`useStates`, `useLocalGovernments`) |
| | Blood group, genotype | buttons | `BLOOD_GROUP`, `GENOTYPE` |
| | Religion, nationality | **missing** | `RELIGION`, `NATIONALITY` |
| | Admission type | **missing** | `ADMISSION_TYPE` |
| | Guardian / emergency relationship | **missing** | `RELATIONSHIP` |
| | Medical / allergies | textarea | `MEDICAL_CONDITION`, `ALLERGY` + notes |
| | Immunization | checkboxes | `IMMUNIZATION` |
| | Authorized pickups | static | `RELATIONSHIP` per pickup |
| **Add Staff** (`pages/add-staff.tsx`) | Gender | hard-coded (incl. Other) | `GENDER` |
| | Emergency contact relationship | hard-coded | `RELATIONSHIP` |
| | Primary role | `StaffRole` (API roles) | System role (§6) |
| | Department | `Department` enum | `STAFF_DEPARTMENT` |
| | Highest qualification | `HighestQualification` enum | `QUALIFICATION` |
| | Employment type | hard-coded | `EMPLOYMENT_TYPE` |
| | Religion, nationality, staff category | **missing** | `RELIGION`, `NATIONALITY`, `STAFF_CATEGORY` |
| **Edit Staff** (`pages/edit-staff.tsx`, `modals/EditStaffModal.tsx`) | Gender | hard-coded (no Other) | `GENDER` |
| | Appointed designation | hard-coded | `DESIGNATION` |
| **Staff Onboarding** (`pages/staff-onboarding.tsx`) | Gender | radio | `GENDER` |
| | Department | hard-coded (different list) | `STAFF_DEPARTMENT` |
| | Permission profile | hard-coded | System role / permissions (§6) |
| **Appoint / Reassign / Assign Leadership** (`modals/AppointStaffModal`, `ReassignStaffModal`, `AssignLeadershipModal`) | Role | radio / hard-coded | System role + `DESIGNATION` |
| | Campus | hard-coded | Schools & campuses |
| **Add Teaching Assignment** (`modals/AddTeachingAssignmentModal.tsx`) | Educator, stream, subject | constants | Staff, classes, Subjects Catalogue |
| | Room | hard-coded | Campus rooms (typed by `ROOM_TYPE`) |
| | Department | constant | `STAFF_DEPARTMENT` |
| **Employment & Assignments** (filter) | Position | hard-coded | `ASSIGNMENT_TYPE` |
| **Staff Directory** (`pages/school-admin-staff-directory.tsx`, filters) | Department / type / section | hard-coded | `STAFF_DEPARTMENT` / `STAFF_CATEGORY` / `EDUCATION_TIER` |
| **Student Directory** (filters) | House / NIN status / student status | hard-coded | Sports Houses / system / system |
| **Admissions & Enrollment** | Tier, intake batch | hard-coded | `EDUCATION_TIER`, admissions batches |
| | Intake type | data text | `ADMISSION_TYPE` |
| | Pipeline status | data text | System workflow (§6) |
| **Student Attendance** | Status | data text | `ATTENDANCE_STATUS` |
| | Reason | data text | `ABSENCE_REASON` + notes |
| **Discipline & Behavior** | Category (infraction / merit / commendation / counseling) | data | `CONDUCT_RECORD_TYPE` (locked) |
| | Category label & level | data text | `INCIDENT_TYPE`, `INCIDENT_SEVERITY` / `MERIT_TYPE` |
| | Sanction / merit action | data text | `SANCTION_TYPE` / `MERIT_TYPE` (+ points) |
| **Documents & IDs** | Document kinds | headings | `DOCUMENT_TYPE` |
| | Card status | data | System status (§6) |
| **Academic Records & Grades** | Class, term filters | hard-coded | Classes, Academic Calendar |
| | Assessment components | data | `ASSESSMENT_TYPE` |
| | Grades | data | `GRADE_SCALE` |
| **Add Campus** (`modals/AddCampusModal.tsx`) | State, LGA | **hard-coded** (4 states) | Locations API (as Add School does) |
| | Topology | radio | `Topology` enum (locked) |
| **Add / Update School, Create / Update Tenant** | State, LGA | Locations API ✅ | — |
| **General Settings** | Active session / term | hard-coded | Academic Calendar |
| | Attendance mode (single / multi) | radio | System setting (General Defaults) |

---

## 6. System-defined (locked) — not tenant code sets

Platform-seeded; tenant may **relabel** at most. Code logic branches on them.

| Code set / enum | Values | Why locked |
|---|---|---|
| `EDUCATION_TIER` (= `SchoolSection` enum) | `EARLY_YEARS`, `PRIMARY`, `JSS`, `SSS` | Drives form sections. ⚠️ enum uses `JUNIOR_SECONDARY`/`SENIOR_SECONDARY`, UI uses JSS/SSS — unify |
| `CLASS_LEVEL` (≈ `GRADE_LEVEL` group) | `CRECHE`, `PLAYGROUP`, `NURSERY_1`, `NURSERY_2`, `BASIC_1`…`BASIC_6`, `JSS_1`…`JSS_3`, `SSS_1`…`SSS_3` | Promotion logic; each value has `tier` attr |
| `ATTENDANCE_STATUS` | see §4 | Counts, alerts |
| `CONDUCT_RECORD_TYPE` | `INFRACTION`, `MERIT`, `COMMENDATION`, `COUNSELING` | Different workflows |
| `Topology` | `COMPOSITE`, `STANDALONE`, `SATELLITE` | Campus structure |
| `EMPLOYMENT_STATUS` | `ACTIVE`, `INACTIVE`, `SUSPENDED`, `TERMINATED`, `ON_LEAVE` | Access control |
| Student status, NIN verification, admission pipeline, ID card status, assessment approval | workflow states | State machines |
| `StaffRole` / permission profiles | 53 roles | RBAC — keep separate from the `DESIGNATION` code set |

---

## 7. Not code sets — sourced elsewhere

| Data | Source |
|---|---|
| Nigerian states & LGAs | Locations API (`use-locations.ts`). `all_state_local_govne_in_nigerai.csv` (repo root) looks like its seed — hierarchy with `parent_organisation_unit_id`, ≈3,064 rows |
| Academic sessions & terms | Academic Calendar module. ⚠️ `ACADEMIC_YEAR` / `ACADEMIC_TERM` also exist as code set groups — pick one source |
| Sports houses | Sports Houses module |
| Subjects, electives | Subjects Catalogue |
| Classes, arms, pods, rooms, hostels | School / campus entities (capacity, staff) |
| Staff, educators | Staff records |
| Schools, campuses | My Schools & Campuses |
| Platform: subscription tier, billing cycle, region/zone, edge node region, replication strategy (`provision-new-tenant`, `create-tenant`, `update-tenant`) | **Platform-level** settings (super admin), not tenant code sets |

---

## 8. Inconsistencies found

1. **Department** — three different lists (enum, Onboarding, Directory filter).
2. **Gender** — Add Staff has *Other*, Edit Staff and Onboarding don't.
3. **Employment type labels** — Add Staff UI labels differ from `EMPLOYMENT_TYPE_LABELS`.
4. **Tier naming** — `JUNIOR_SECONDARY` vs `JSS`.
5. **Sports houses** — enrollment and student directory dummy names differ from the Sports Houses module and from each other.
6. **Composite values** — "Day Pupil (School Bus Route 4…)", "Late (29 mins)", "Medical: Malaria Fever", "Fresh Intake (BECE)" pack two facts into one string.
7. **Locations** — Add Campus and Enroll Student don't use the Locations API that other forms already use.
8. **Session/term** — both a code set group and an Academic Calendar module.

---

## 9. Code structure & auto-generation — for discussion

### 9.1 What a code must satisfy

| Requirement | Why |
|---|---|
| Unique within (tenant, code set, scope) | It's the stored key |
| Immutable | Records, reports and offline replicas reference it |
| Generated **offline** without a server round-trip | Campus nodes create values while disconnected |
| Deterministic, or conflict-safe on sync | Two offline nodes may add the "same" value |
| Readable / stable in exports, reports, integrations | Ministry returns (NERDC, UBEC, SUBEB), WAEC/NECO, CSV import/export |
| Short enough for UI and SMS | Cards, badges, SMS templates |
| Handles symbols / non-letters | `O+`, `A1`, `CA 1`, `07:30` |

### 9.2 Options

| Option | Example | Offline-safe | Readable | Problem |
|---|---|---|---|---|
| **A. Name → UPPER_SNAKE** (current hub) | `PRESS_CLUB`, `LEKKI_AJAH` | ✅ deterministic | ✅ | Symbols collapse (`O+`→`O`); long names; two nodes with different spelling create near-duplicates |
| **B. Prefix + sequence** | `BLD-001`, `BLD-002` | ❌ two nodes both make `-003` | ❌ | Needs server counter |
| **C. Prefix + mnemonic** | `PAS-CCAC`, `HLT-PRECLU` | ✅ | ⚠️ cryptic | Collisions on short mnemonics |
| **D. UUID only** | `018f…` | ✅ | ❌ | Unusable in reports/imports |
| **E. Hybrid (recommended)** | `id: 018f2a…` + `code: PRESS_CLUB` | ✅ | ✅ | Two identifiers to manage |

### 9.3 Recommendation (proposal)

1. **Two identifiers per value**
   - `id` — UUIDv7, generated on the device. Used for **sync and foreign keys**. Never shown.
   - `code` — semantic `UPPER_SNAKE_CASE`, unique per `(tenant, group)`. Used for **reports, imports, APIs, display keys**.
2. **Code is suggested, not forced**: auto-generated from the label (option A), shown as an editable preview **at creation only**, then locked. Covers `O_POS`, `CA_1`, ISO codes.
3. **Normalization rules** for the generator: strip accents → `&` → `AND` → `+` → `_POS`, `−`/`-` (trailing) → `_NEG` → non-alphanumerics → `_` → trim → max 40 chars; must start with a letter (`1ST_TERM` → `FIRST_TERM` or `T_1ST`).
4. **Collisions**: same code + same normalized label → treat as the same value on sync (merge); same code + different label → suffix (`_2`) on the later one and flag for review.
5. **School-appended values**: same group, `scope = school`, `schoolId` set; code unique within the tenant (e.g. Lekki's `ROUTE_1` vs Abuja's `ROUTE_1` → generator prefixes school code: `LKK_ROUTE_1`). Or uniqueness per `(group, schoolId)` — **decide**.
6. **Code set (group) codes** follow the same rules; system groups are reserved names.

### 9.4 Questions to settle

1. Hybrid `id` + `code` (E), or code-only (A)?
2. Is the code editable at creation, or always auto-generated?
3. School-appended values: tenant-unique codes (prefixed) or unique per school?
4. Max length — 40? 32?
5. Do we need a separate **external code** per value for ministry/WAEC mappings (e.g. `externalCodes: { NERDC: '…' }`)?
6. Merge rule on offline conflicts — automatic, or always flag for the tenant admin?

---

## 9A. Multi-tenant scoping — general lists once, plus every tenant's own code sets

> **Update 2026-12-21:** every built-in list (all 27, from gender and blood group to residency,
> transport, staff departments, meal and nap plans) is now a **general list**: one copy with no
> tenant, seeded at startup, kept only by the platform admin, read by every tenant, and Enforced
> (schools pick from it). Tenants no longer get copies and "Seed defaults" is gone. A tenant
> creates only its own lists (e.g. CCA Clubs); the rest of this section holds for those.

### 9A.1 The problem

One platform serves every tenant. Tenant A and Tenant B both have a `SPORTS_HOUSE` field on
Enroll Student, but A's houses are *Red, Blue, Green, Yellow* and B's are *Lugard, Amina,
Dan Fodio*. The **same form** must show each school only its own tenant's values (plus its own
school additions where allowed), and never another tenant's.

### 9A.2 The idea: separate *what a list is* from *whose values it holds*

| Layer | Owned by | Example | Answers |
|---|---|---|---|
| **1. Definition** (catalogue) | Platform — one global list | `SPORTS_HOUSE`, `BLOOD_GROUP`, `RELIGION` | *What lists exist, what kind, what attributes* |
| **2. Values** | **Each tenant** (+ optional school layer) | Tenant A: `RED_HOUSE`, `BLUE_HOUSE`… | *Which options this tenant uses* |
| **3. Field binding** | The form (fixed in the app) | Enroll Student → Sports House → `SPORTS_HOUSE` | *Which list a field uses* |

- The **form only knows the list key** (`SPORTS_HOUSE`). It never knows or passes a tenant.
- The **tenant and school come from the logged-in user's session** (token claims), never
  from the request body or the browser. The server applies them automatically.
- So the rule is the same for every field: **"give me `KEY` for *my* tenant and *my* school."**

### 9A.3 The one resolution rule

For a field bound to list `KEY`, for a user in tenant **T** at school **S**:

0. If `KEY` is a **general list** → its values, the same for everyone (a tenant set with the same code is ignored).
1. Otherwise take tenant **T**'s values for `KEY`.
2. If the list's policy for T is **Append** → also add school **S**'s own values.
   If S has a **Custom** configuration (where allowed) → S's values replace T's.
   If **Enforced** → T's values only.
3. If `KEY` is **system-locked** → platform values, with T's label overrides applied.
4. Drop retired values (for new entries only).
5. Sort by `sortOrder`.

Every field in every form uses this rule. Nothing is special-cased per field, which keeps the logic simple.

### 9A.4 Kinds of lists (all resolved the same way)

| Kind | Values come from | Tenant can | Examples |
|---|---|---|---|
| **General** | One platform copy (`tenant_id` null), seeded at startup, kept by the platform admin | Read only | `GENDER`, `BLOOD_GROUP`, `TRANSPORT_MODE`, `STAFF_DEPARTMENT` |
| **System-locked** | Platform seed | Relabel only | `EDUCATION_TIER`, `CLASS_LEVEL` |
| ~~Tenant-managed~~ | No longer used: every built-in list is general | — | — |
| **Module-backed** | A tenant config module with richer data | Manage in that module | `SPORTS_HOUSE` (Sports Houses), `SUBJECT` (Subjects Catalogue), `ACADEMIC_SESSION` (Academic Calendar) |
| **Tenant custom** | Created by the tenant in the hub | Everything | `CCA_CLUBS`, `BUS_LINES` |

**Module-backed is how Sports House works.** A house has more than a label (colour, patron,
emblem, per-campus allocation), so it lives in the Sports Houses module. Its catalogue entry
says *"source = Sports Houses module"*. The form field still just asks for `SPORTS_HOUSE`, and
the resolver gets the tenant's houses from that module. The form doesn't need to know where
the values come from.

**Why no copies per tenant?** Built-in lists are the same for every school, so they are general:
a correction reaches every school at once and nothing is duplicated. A tenant's own lists stay
its own, and one tenant's edits can't affect another tenant.

### 9A.5 What makes cross-tenant mix-ups impossible

| Safeguard | How |
|---|---|
| Every value row carries `tenantId` (and `schoolId` for school-layer values) | Ownership is part of the data |
| Tenant scope comes from the session, never the client | A user can't ask for another tenant's list |
| Server filters by tenant on **every** query (row-level security / a mandatory tenant filter) | Forgetting a filter can't leak data |
| **Validation on save**: the chosen value must be in the resolved list for the record's tenant and school | Stops a crafted request putting tenant B's house on tenant A's student |
| Records store the **value id** (UUID) and its code | Integrity and readable reports; the id can only belong to one tenant |
| **Sync is partitioned**: each campus SQLite replica gets only its tenant's (and school's) resolved values | Offline forms query `KEY` locally with no tenant logic; the replica physically has no other tenant's data |

### 9A.6 Consequences for code generation (§9)

- **Codes don't need a tenant prefix.** Uniqueness is per **(tenant, list key)**, so tenant A and
  tenant B can both have `RED_HOUSE`. This keeps codes short and readable.
- The **UUID `id`** (option E) is what makes values globally unique and safe to sync.
- School-layer values: a code is unique **within the tenant** for that list, so tenant-wide reports
  never see two different `ROUTE_1`s. The generator adds the school's short code only if there's a
  clash (e.g. `LKK_ROUTE_1`).
- List keys: platform keys are **reserved** (`SPORTS_HOUSE` can't be re-created as a custom set).
  Tenant custom keys are unique per tenant only.

### 9A.7 Walk-through

> **Tenant A, Lekki campus admin** opens Enroll Student → *Sports House* field is bound to
> `SPORTS_HOUSE` → session says tenant A, school Lekki → catalogue says module-backed →
> Sports Houses module returns tenant A's houses (policy Append → plus Lekki's own, if any)
> → admin picks *Blue House* → saved as value id + code `BLUE_HOUSE` → on save, the server
> checks the id belongs to tenant A and is in Lekki's resolved list ✅.
>
> **Tenant B's admin** opens the same form, same field, same code path → sees tenant B's houses.
>
> **Offline**: Lekki's replica only ever received tenant A's (and Lekki's) houses, so the local
> lookup `SPORTS_HOUSE` returns the correct list without a network call.

### 9A.8 Conceptual data shape (for the backend team)

| Entity | Scope | Key fields |
|---|---|---|
| Code set definition | Global (platform) | `key`, `kind` (system / tenant / module / custom), `source` (for module-backed), attribute schema, default policy |
| Tenant code set | Per tenant | `tenantId`, `key`, `policy` (enforce / append / custom-allowed), `version` |
| Code value | Per tenant (+ school) | `id` (UUID), `tenantId`, `key`, `scope` (tenant / school), `schoolId`, `code`, `label`, `attributes`, `sortOrder`, `active` |
| Label override | Per tenant | `tenantId`, `key`, `code`, `label` (system-locked lists only) |
| Form field binding | Global (in the app) | `form`, `field`, `key`, single / multi |

> The existing `CodeSet` API (one row per value, grouped by `codeSetGroup`) maps onto
> **Code value**, with `tenantId` / `scope` / `schoolId` added. The catalogue and tenant policy
> rows are new.

### 9A.9 Decisions this settles from §9.4

- Q1 → **Hybrid** (UUID `id` + readable `code`).
- Q3 → School-layer codes are **unique within the tenant**; school prefix only on a clash.

---

## 10. Other open questions

1. `GENDER`: binary for statutory returns, or include *Other*?
2. One `RELATIONSHIP` list for students and staff, or two?
3. `ACADEMIC_YEAR` / `ACADEMIC_TERM` code set groups vs Academic Calendar module — which wins?
4. `DESIGNATION` (tenant code set) vs `StaffRole` (system RBAC) — confirm they are separate.
5. Retiring a value that's in use on active records — block or warn?
6. Who may append campus values (school admin only, or e.g. transport officer for routes)?

---

## 10A. Implementation (v1 — built)

**Backend** — `backend/src/main/java/com/school/attendance/codeset/`, migration `V8__create_code_sets_tables.sql`

| Piece | What it does |
|---|---|
| `CodeSet` / `CodeValue` entities | Tenant-owned sets and values; `kind` SYSTEM / DEFAULT / CUSTOM; `status` DRAFT / PUBLISHED / ARCHIVED; `policy` ENFORCED / APPEND; value `scope` TENANT / SCHOOL; `revision` for sync; optimistic locking |
| `CodeGenerator` | The code rules from §9.3 (server is authoritative; the frontend mirrors them for previews) |
| `DefaultCodeSets` | `GENERAL_LISTS` (27, one copy for everyone, seeded by `startup/GeneralCodeSetSeeder`); their codes are reserved |
| `CodeSetService` | Create, edit, publish, archive, restore, duplicate, delete (drafts only), add / bulk add / edit / retire / restore / delete (unpublished only) / reorder values, school-appended values |
| `CodeSetLookupService` | The §9A.3 resolution rule, plus `requireSelectableValue()` for save-time validation in other modules |

**API** — `/api/v1/application-code-sets` (tenant and school always from the token)

| Method & path | Who | Purpose |
|---|---|---|
| `GET /lookup/{code}` · `GET /lookup?codes=A,B` | any signed-in user | Options for form fields |
| `GET /generate-code?label=` | any signed-in user | Code preview |
| `GET /` · `GET /{id}` | tenant admin, school admin, principal, head teacher | List / detail |
| `POST /` · `PUT /{id}` | tenant admin | Create / edit |
| `POST /{id}/publish` · `/archive` · `/restore` · `/duplicate` | tenant admin | Lifecycle |
| `DELETE /{id}` | tenant admin | Delete a never-published draft |
| `POST /seed-defaults` | tenant admin | Add missing platform defaults (never overwrites) |
| `POST /{id}/values` · `/values/bulk` · `PUT /{id}/values/order` | tenant admin | Values |
| `POST /{id}/school-values` | school admin, principal, head teacher | Append a school value (APPEND policy) |
| `PUT /{id}/values/{vid}` · `POST …/retire` · `…/restore` · `DELETE …` | tenant admin; school staff for their own school's values | Edit / retire / restore / delete |

**Frontend**

| Piece | Where |
|---|---|
| Types | `client/src/types/code-set.ts` |
| Hooks (management + lookups with offline localStorage cache) | `client/src/hooks/use-application-code-sets.ts` |
| Form fields: `CodeSetSelect`, `CodeSetRadioGroup`, `CodeSetCheckboxGroup`, `CodeSetLabel` | `client/src/components/code-sets/CodeSetField.tsx` |
| Hub management UI (table, create modal, detail drawer) | `client/src/components/code-sets/` → used in `pages/tenant-config-code-sets.tsx` |
| Forms wired | See table below |

**Fields now driven by code sets**

| Form | Fields → code set |
|---|---|
| Enroll Student | Gender, Blood Group, Genotype, Religion, Nationality, Admission Type → `GENDER`, `BLOOD_GROUP`, `GENOTYPE`, `RELIGION`, `NATIONALITY`, `ADMISSION_TYPE` · Residency (all tiers) → `RESIDENCY_STATUS` · Transport (Day only, split from residency) → `TRANSPORT_MODE` · Daycare schedule, Meal plan, Nap schedule → `ATTENDANCE_SCHEDULE`, `MEAL_PLAN`, `NAP_SCHEDULE` · SSS track → `SSS_DEPARTMENT` · Guardian / emergency relationship (new) → `RELATIONSHIP` · Medical conditions, Allergies (new, + notes) → `MEDICAL_CONDITION`, `ALLERGY` · Immunization → `IMMUNIZATION` · State / LGA → Locations API |
| Add Staff | Gender, Next-of-kin relationship, Department, Highest qualification, Employment type |
| Edit Staff | Gender (edit), labels for gender, department, employment type, next-of-kin relationship |
| Staff Onboarding (+ success page) | Gender, Department |
| School Admin Staff Directory | Department filter (now functional) and department labels |

**Backend:** `staff.department` / `staff.highest_qualification` changed from Java enums to code set codes (`Department` / `HighestQualification` enums removed). `StaffService` validates gender, department, qualification, employment type and next-of-kin relationship against the tenant's published code sets via `CodeSetLookupService.requireValidCode` (lenient if the tenant hasn't published that set; unchanged values aren't re-validated on update). Legacy enum CHECK constraints are dropped by `StaffCodeSetSchemaFix` at startup / `V9__staff_code_set_columns.sql`.

**Request strategy — one request, not one per field**

| Concern | How it's handled |
|---|---|
| A form with 10 code set fields | All fields read from **one bundle** (`GET /bundle`) holding every published code set for the user's tenant + school. React Query shares it across every field and form, so 0 extra requests per field |
| When is it loaded? | Prefetched once right after sign-in (`CodeSetBundlePrefetch` in `App.tsx`), so forms open with options ready |
| Revalidation | Client sends `If-None-Match: "<version>"`. Server computes the version from the code set rows only (code + revision, no values) and replies **304, no body** when nothing changed |
| Offline | The bundle is persisted in localStorage per user + school and used instantly on reload / offline |
| After an admin edit | Mutations invalidate the bundle once; the next check returns the new version |
| Retired values | Included in the bundle with `active: false`; fields hide them except to display an existing record |

The per-code `GET /lookup/{code}` and `GET /lookup?codes=` endpoints remain for other clients (e.g. integrations) but the web app no longer calls them.

**Excel import / export** (`CodeSetImportService`, `CodeSetWorkbook`, UI: Code Sets Hub → *Import Excel*)

| Endpoint | Purpose |
|---|---|
| `GET /import/template` | Workbook with headers, dropdowns for Category/Policy, two examples and an Instructions sheet |
| `POST /import?publish=true&dryRun=true` | Preview: runs the full import in a transaction that is rolled back, returns what *would* happen |
| `POST /import?publish=true` | The real import |
| `GET /export` | Current code sets in the same format (export → edit → re-import) |

Format: one row per value — `Code Set Name | Code Set Code | Category | Policy | Code Set Description | Value Label | Value Code | Value Description | Sort Order | Parent Code | Attributes`. Codes are optional (generated). Attributes: `key: value; key: value`.

Idempotent merge — re-uploading never duplicates:
- Code set matched by code → else by name → else by the code generated from the name. Matched sets are not modified.
- Built-in codes the tenant lacks (e.g. `BLOOD_GROUP`) are created from the platform default first, then the file's extra values are merged in. Module-backed codes (`SPORTS_HOUSE`, …) are rejected.
- Values matched by label (case/spacing-insensitive, retired included) or code → skipped. Only new values are added.
- System and archived sets don't accept new values (reported, not failed).
- Row-level errors are reported and skipped; the rest of the file still imports.

**Removed:** the legacy `/code-sets` page, `hooks/use-code-sets.ts` (group-based hooks for an endpoint that never existed on the backend) and the old `CodeSet` / `CodeSetGroup` types. States/LGAs moved to `useReferenceData()` in `hooks/use-locations.ts`. The Schools page's academic year/term selects are empty until the Academic Calendar API exists.

**Not yet done:** wiring the remaining fields in §5; school-admin UI for appending values; offline *write* queue (lookups work offline, edits need a connection); CSV file upload (paste import exists); module-backed sets (Sports Houses etc.) behind the same lookup.

---

## 11. Work checklists

### Code Sets Hub
- [ ] Seed the code sets in §3 (and locked sets in §6).
- [ ] Add "Staff & HR" category.
- [ ] Implement the agreed code generator (§9) incl. editable-at-creation code.
- [ ] Value `attributes` editor (hours, points, weight, min/max, parent).
- [ ] Bulk CSV import for values.
- [ ] Per-code-set policy (Enforced / Append / Locked).
- [ ] Map hub code sets onto the existing `codeSetGroup` API.

### Forms
- [ ] Shared `useCodeSet(group)` lookup reading the local replica (wrap `useCodeSetsByGroup`).
- [ ] Replace hard-coded lists and enums listed in §5.
- [ ] Use the Locations API in Enroll Student and Add Campus.
- [ ] Split composite values (§8.6) into code + separate field.
- [ ] Add missing fields: religion, nationality, admission type, relationships, staff category.
- [ ] Submit codes, not labels; show retired values on existing records.
