# Subjects Flow Guide
## From the group's subject catalogue to who teaches each class

This guide walks through subjects in the order things happen.
Each part covers one person: what they do, where in the app, and what happens next.

Subjects are set up in three layers. Each layer starts from the one above it and
can only narrow or adjust it:

| # | Layer | Who | Where | Does what |
|---|---|---|---|---|
| 1 | **Subjects Catalogue** (the group's list) | Tenant Admin | *Tenant Settings → Subjects Catalogue* | Keeps the subjects every school in the group starts from; locks the ones every school must offer |
| 2 | **Subjects Offered** (one school) | School Admin | *Subjects → Subjects Offered* | Stops offering some, changes their periods, adds the school's own |
| 3 | **Subjects per Class** (one session) | School Admin | *Subjects → Subjects per Class* | Says which offered subjects each class level takes, compulsory or elective; puts each SSS arm in a stream |
| 4 | **Teaching Assignments** (one term) | School Admin, Principal, Head Teacher | *Staff Management → Teaching Assignments* | Gives each subject of each class arm a teacher for the term |
| 5 | **My Teaching** | Each teacher | *My Teaching* | Sees their own subjects and classes (read-only) |

```mermaid
sequenceDiagram
  participant TA as Tenant Admin
  participant SYS as System
  participant SA as School Admin
  participant LD as Principal / Head Teacher
  SYS->>SYS: First visit: the group's catalogue is filled from the standard list (58 subjects)
  TA->>SYS: Edits, adds, locks or retires subjects in the catalogue
  SA->>SYS: Subjects Offered: stops offering some, changes periods, adds own
  SA->>SYS: Subjects per Class: puts each SSS arm in a stream
  SYS->>SYS: First visit to a level: its list starts from last session's, else from the core subjects
  SA->>SYS: Sets each subject Compulsory, Elective or Not taken; saves
  LD->>SYS: Views Subjects Offered and Subjects per Class (read-only)
  LD->>SYS: Teaching Assignments: picks a teacher for each class arm's subjects this term
  SYS->>SYS: New term: "Copy from" fills it from the term before
  SYS->>SYS: Each teacher's My Teaching lists their subjects and classes
```

---

## The words used

**Section.** Every subject belongs to one section: Early Years, Primary,
Junior Secondary or Senior Secondary. A class level only sees subjects of its own section
(JSS 2 sees Junior Secondary subjects, never Primary ones).

**Type.**

| Type | Meaning | Starts locked? |
|---|---|---|
| **Core (compulsory)** | Every learner in the section takes it | Yes |
| **Elective** | Learners may take it | No |
| **Elective, pick one** | Learners take one of a group, e.g. a Nigerian language | No |
| **Pre-vocational** | JSS practical subjects (Basic Technology, Agriculture, Business Studies, Home Economics) | No |
| **Trade / vocational** | The SSS trade subject WAEC candidates need (Data Processing, Catering, GSM) | No |

**Track.** Science & STEM, Arts & Humanities, Commercial / Business, Languages, General
education. In Senior Secondary the track decides which stream a core subject belongs to
(see part 3).

**Periods a week.** 1 to 20 for a subject. Shown as the subject's *load*.

**Practical.** The subject needs a lab, workshop or practical space (tagged **Practical** next to the code).

**Code.** Each subject has a short code, e.g. `JSS_MATH`, `SSS_PHY`, `PRI_COD_CLU`.
It is given once and **never changes or gets reused**, so past records keep pointing at the right subject.
If none is typed, it is made from the section and the name
(prefix `EY`, `PRI`, `JSS` or `SSS`, then the first letters of up to four words joined by `_`;
a number is added if that code is taken).

**Locked.** Every school in the group offers the subject with the group's periods.
Schools cannot stop offering it or change its periods.

**Retired.** Taken out of use everywhere. It is not deleted: it stays in past records and
can be restored.

---

## 1. Tenant Admin: the Subjects Catalogue

*Tenant Settings → Subjects Catalogue* (Tenant Admin only).

### Where the list comes from

The first time the catalogue (or a school's subject page) is opened, the group's
catalogue is filled from the **standard list**, based on the NERDC Basic Education
and Senior Secondary curricula, plus Early Years learning areas:

| Section | Subjects | Core (start locked) |
|---|---|---|
| Early Years | 8 | 6 |
| Primary | 12 | 8 |
| Junior Secondary | 14 | 6 |
| Senior Secondary | 24 | 11 |
| **Total** | **58** | **31** |

When subjects are added to the standard list in a later release, they are added to
groups that never had them the next time a subject page is opened. A subject the
Tenant Admin retired is never brought back, because its code is never reused.

### What the page shows

- Four tiles: **Subjects** (with how many are retired), **Core**, **Locked**
  ("Every school must offer"), and **Changed by schools** (subjects some school
  doesn't offer or has re-timed).
- One table per section, 10 rows a page, with the subject, type, track, load,
  and a **Schools** column:

| Schools column | Meaning |
|---|---|
| **All must offer** | Locked |
| All use as set | No school has changed it |
| e.g. "2 not offering · 1 changed periods" | How many schools have changed it |
| **Retired** | Out of use |

- Filters: search by name or code, section, type, track, **Locked only**, **Show retired**.

### What the Tenant Admin can do

1. **Add subject.** Name, section, code (optional), type, track, periods a week,
   a short description, an icon, practical, and **"Every school must offer it, as set here"** (locked).
2. **Edit** any of those, except the code.
3. **Retire** a subject (asks first). It disappears from every school's list and from
   every class's list for new use. **Restore** brings it back.

A change to periods applies at once to every school that hasn't set its own periods for that subject.

| Case | Message |
|---|---|
| Same name already used in that section | "Junior Secondary already has a subject called Basic Science." |
| Code already used | "The code JSS_MATH is already used." |
| Code in the wrong form | "The code must be capital letters, digits and _ (for example JSS_MATH)." |
| Periods outside 1–20 | "Periods per week must be between 1 and 20." |

---

## 2. School Admin: Subjects Offered

*Subjects → Subjects Offered* (also *School Settings › Subjects*).
The School Admin changes it; the Principal and Head Teacher can view it.

The school sees every active subject in the group's catalogue, plus the subjects it added itself.

### Status of each subject

| Status | Meaning | What the School Admin can do |
|---|---|---|
| **From group** | Offered as the group set it | **Periods**, **Don't offer** |
| **Changed here** | This school uses its own periods (the group's value is shown underneath, e.g. "Group: 4") | **Periods**, **Don't offer**, **Use group's** |
| **Not offered** | This school doesn't teach it | **Offer** |
| **Required by group** | Locked by the Tenant Admin | Nothing ("Set by your group") |
| **Added here** | The school's own subject | **Edit**, **Retire** |
| **Retired** | One of the school's own, retired | **Restore** |

Tiles: **Offered**, **Required by group**, **Changed here**, **Added here**.
Quick filters: **All**, **Offered**, **Not offered**, **This school's own**.

### What the School Admin can do

1. **Don't offer** a subject the school doesn't teach (asks first).
   It stops appearing in *Subjects per Class*.
2. **Periods**: give it this school's periods a week (1 to 20).
   Setting it back to the group's number is the same as **Use group's**.
3. **Add subject**: a subject only this school teaches, e.g. "Coding Club" in Primary.
   It gets a code like any other (`PRI_COD_CLU`) and works everywhere the group's subjects do.
   It is never locked, and the Tenant Admin does not see or edit it.
4. **Subjects per class** (button at the top) opens part 3.

| Case | Message |
|---|---|
| Changing a locked subject | "Mathematics is locked by the tenant: every school offers it as set." |
| A subject the group has retired | "This subject has been retired by the tenant." |
| Adding a name the school already sees in that section | "Primary already has a subject called Mathematics." |

---

## 3. School Admin: Subjects per Class

*Subjects → Subjects per Class*.
The School Admin changes it; the Principal and Head Teacher can view it.

This says which of the school's offered subjects each **class level** (JSS 1, SSS 2, …) takes in the
**current session**, and whether each is **compulsory** or **elective**.
All arms of a level take the same list (in SSS, all arms of the same stream).

### Before it works

- **A current academic session.** The school's own current session, or otherwise the group's.
  Without one the page says *"There is no current academic session. Set one first in School Settings › Academic Calendar."*
- **Class arms.** Only levels with at least one active arm are listed. With none:
  *"Create your class arms first (Classes, Streams & Arms)."*

### The level list (left)

Levels are grouped by section. Each one shows its arms, how many subjects it takes,
and its compulsory periods a week (per stream for SSS). An SSS level with arms
that have no stream yet is flagged.

### Senior Secondary streams

Senior Secondary learners follow one of three streams: **Science**, **Arts** or **Commercial**.
So an SSS level has three columns, one per stream, and English can be compulsory in all three
while Physics is compulsory only in Science.

Each SSS arm is put in a stream in the **Arms and streams** card (e.g. SSS 1A → Science,
SSS 1B → Arts). An arm can also be left at **No stream yet**. Only Senior Secondary arms have a stream.
Other levels have one column, **Every arm**.

### Where each level's list starts

The first time a level is opened in a session, its list is filled in for you:

1. **Last session's list** for that level, if there is one (leaving out subjects the school no longer offers).
2. Otherwise, **from the subject types**:

| Level | Starts with |
|---|---|
| Early Years, Primary, JSS | **Core** subjects compulsory; **Elective, pick one** subjects (Nigerian language) elective. Other electives and pre-vocational subjects start *not taken* |
| SSS, every stream | Core subjects whose track is Languages or General (English, General Mathematics, Civic Education) compulsory; **Trade** subjects elective |
| SSS, Science | plus Physics, Chemistry, Biology compulsory |
| SSS, Arts | plus Literature in English, Government compulsory |
| SSS, Commercial | plus Financial Accounting, Commerce, Economics compulsory |

From there the School Admin adjusts it.

### Changing a level's list

1. Click a level on the left.
2. The top card shows the level, its section, the session, its arms, and a **load card**
   for each stream: compulsory and elective counts, and the compulsory periods a week.
3. In the table, set each subject (per stream for SSS) to **Not taken**, **Compulsory** or **Elective**.
   Search narrows the table. The load cards update as you change things.
4. Click **Save**. **Discard** undoes the unsaved changes.

Saving replaces the level's whole list for the current session.
Moving to another level with unsaved changes asks *"Leave without saving?"* first.
Putting an arm in a stream does not lose unsaved changes to the list.

### Warnings and rules

| Case | What happens |
|---|---|
| A stream's compulsory subjects need **more than 45 periods a week** | Its load card turns amber: "… compulsory periods a week (more than 45)". It is a warning; saving is allowed |
| A subject the level takes is **no longer offered** (the School Admin chose *Don't offer*) | It is tagged **No longer offered**, and a note says saving removes it from the level |
| A subject the level takes was **retired** (by the group, or one of the school's own) | It is tagged **Retired**, and the same note says saving removes it from the level |
| Saving with nothing taken | "JSS 1 must take at least one subject." |
| A subject from another section | "Physics is a Senior Secondary subject, not for JSS 1." |
| The subject was dropped while the page was open | "One of the subjects is not offered at this school any more. Reload the page." |
| A stream on a non-SSS arm | "Only Senior Secondary classes have a stream." |

### A new session

Lists belong to a session. When a new session becomes current, each level's list starts
as a copy of last session's (part "Where each level's list starts"), so nothing has to be
set up again unless the school wants changes. Last session's lists stay as they were.

---

## 4. Teaching Assignments

*Staff Management → Teaching Assignments* (the old *Employment & Assignments* link opens it).
The School Admin, Principal and Head Teacher can all assign.

This says **who teaches each subject to each class arm, term by term**, e.g. *Physics, SSS 1 Emerald, First Term*.
One teacher per subject, class arm and term.

### What each class arm needs

An arm needs every subject its level takes in **Subjects per Class** (compulsory and elective),
for its stream in Senior Secondary. So:

- Change what a class takes in Subjects per Class, and Teaching Assignments follows.
- An **SSS arm with no stream** has no subjects yet: it says *"Needs a stream first"* with a link to Subjects per Class.
- A level with no subjects chosen says so, with the same link.

### The term

The page opens on the term in progress, else the next term, else the last one. The picker at
the top lists the current session's terms (*In progress*, *Upcoming*, *Ended*).
A term that has **ended is read-only**: *"First Term has ended. Its assignments are kept as they were."*
Upcoming terms can be planned ahead.

### The page

Tiles: **Places to fill** (each subject each class takes), **Assigned** (with % covered),
**No teacher yet** (and how many more need attention: arms without a stream, or a teacher who has left),
**Teachers teaching** (and how many are over 30 periods a week).

**By class.** Arms are listed by section with *"3 of 5 subjects have a teacher"* (a tick when all are filled).
**Only classes with subjects to fill** narrows the list. Pick an arm to see its subjects, each with its
load and a **Teacher** list. Choosing a teacher saves at once; **No teacher yet** takes it away.
Each teacher in the list shows their periods so far, e.g. *"Amaka Obi · 12 periods"*.

**By teacher.** Every active or on-leave staff member, with what they teach this term and their periods a week.
Search by name, staff number or role; **Only staff with classes** narrows it.

### Who can be given classes

Staff of the school whose employment status is **Active** or **On leave**. Any staff role can teach
(a Principal who also teaches, for example).

| Case | What happens |
|---|---|
| The teacher is on leave | Allowed; flagged "… is on leave" |
| The teacher goes over **30 periods a week** | Allowed; flagged in amber on both views |
| The teacher has left (inactive, suspended, terminated) | Can't be chosen: "… is not active at this school, so can't be given classes." Their existing classes show "(left)" in red, to be given to someone else |
| A subject the arm doesn't take | "SSS 1 Emerald doesn't take that subject. Check Subjects per Class." |

### A new term: copy from the term before

**Copy from Second Term** (shown when the term before has assignments and this one has places to fill)
fills the places that have **no teacher yet** with the teacher from the term before
(the last term of the previous session, for a First Term). It asks first.
It leaves out a place when the class no longer takes the subject or the teacher is no longer active,
and never changes a place that already has a teacher. The message says how many were copied and left out.

---

## 5. Teachers: My Teaching

*My Teaching* in the teacher menu (also for the Principal and Head Teacher).

The teacher's subjects and classes for the term in progress (else the next, else the last):
how many classes, subjects and periods a week (flagged over 30), a card per class with its learners and
subjects, and the full list. It is read-only: *"Something wrong? Ask the School Admin, Principal or Head Teacher to change your teaching assignments."*
*My Profile → What I teach* shows the same subjects.

---

## Who can do what

| | Tenant Admin | School Admin | Principal | Head Teacher | Others |
|---|---|---|---|---|---|
| Subjects Catalogue | Change | | | | |
| Subjects Offered | | Change | View | View | |
| Subjects per Class, arm streams | | Change | View | View | |
| Teaching Assignments | | Change | Change | Change | |
| My Teaching | | Own | Own | Own | Teachers: own |

Every change records who made it and when.

---

## Not built yet

- **Co-teaching**: one teacher per subject, arm and term for now.
- **Learners' elective choices**: which elective each learner takes. For now, electives
  are what a level *may* take.
- Assessments and results by subject.

---

## For developers

**Tables** (created by JPA `ddl-auto: update`):

| Table | Holds |
|---|---|
| `subjects` | The group's catalogue (`school_id` null) and each school's own subjects (`school_id` set). Code unique per tenant |
| `school_subject_settings` | A school's change to a group subject: `offered`, `periods_per_week` (null = the group's). No row = inherited |
| `class_subjects` | One row per school, session, class level, subject and stream (`ALL` outside SSS), with `compulsory` |
| `class_arms.stream` | `SCIENCE`, `ARTS`, `COMMERCIAL` or null (SSS arms only) |
| `teaching_assignments` | One row per term, class arm and subject, with the teacher (`staff_id`). No row = no teacher yet |

**API** (tenant and school always come from the caller's token):

| Method & path | Who |
|---|---|
| `GET /api/v1/subjects/options` | Anyone signed in |
| `GET, POST /api/v1/subjects/tenant` · `PUT /tenant/{id}` · `PUT /tenant/{id}/active` | Tenant Admin |
| `GET /api/v1/subjects/school` | School Admin, Principal, Head Teacher |
| `PUT /school/{id}/setting` · `POST /school` · `PUT /school/{id}` · `PUT /school/{id}/active` | School Admin |
| `GET /api/v1/class-subjects` · `GET /class-subjects/{className}` | School Admin, Principal, Head Teacher |
| `PUT /api/v1/class-subjects/{className}` · `PUT /class-subjects/arms/{armId}/stream` | School Admin |
| `GET /api/v1/teaching-assignments?termId=` · `PUT /teaching-assignments/terms/{termId}/arms/{armId}/subjects/{subjectId}` · `POST /teaching-assignments/terms/{termId}/copy-previous` | School Admin, Principal, Head Teacher |
| `GET /api/v1/teaching-assignments/mine` | Any staff login |

**Code:** backend packages `com.school.attendance.subject` and `com.school.attendance.teaching` (`TeachingAssignmentService`) (`SubjectService`,
`ClassSubjectService`, `DefaultSubjects`); frontend `pages/tenant-config-subjects.tsx`,
`pages/school-subjects.tsx`, `pages/class-subjects.tsx`, `components/subjects/ui.tsx`,
`hooks/use-subjects.ts`, `pages/teaching-assignments.tsx`, `pages/teacher-teaching.tsx`, `hooks/use-teaching.ts`. Tests: `SubjectServiceIT`, `ClassSubjectServiceIT`, `TeachingAssignmentServiceIT` (integration tests: plain `mvn test` skips `*IT` classes; run them with `mvn test -Dtest='*Test,*IT'`).
