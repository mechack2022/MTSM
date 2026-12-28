# Classes & Class Teachers Flow Guide
## From the school's tiers to a class with a class teacher taking its register

This guide follows how a school's classes are set up and how each class gets its class teacher
(the "form tutor", or "lead caregiver" in Early Years), in the order things happen, and what
the class teacher can then do.

| # | Who | Does what |
|---|---|---|
| 1 | Tenant Admin | Says which tiers the school offers (Early Years, Primary, Junior, Senior Secondary) |
| 2 | School Admin, Principal, Head Teacher | Add the arms of each class level: name, capacity, room |
| 3 | School Admin, Principal, Head Teacher | Give each arm its class teacher (now or later) |
| 4 | School Admin | Puts each SSS arm in a stream (Science, Arts, Commercial) under Subjects per Class |
| 5 | System | Takes a teacher off their class when they leave; writes every change to the audit log |
| 6 | Class teacher | Takes the daily register, sees their learners and their class's results |

```mermaid
sequenceDiagram
  participant TA as Tenant Admin
  participant SL as School leader (Admin / Principal / Head Teacher)
  participant SYS as System
  participant CT as Class teacher
  TA->>SYS: School offers Junior + Senior Secondary
  SL->>SYS: JSS 1 → add arm "Silver", 35 places, Room J-204
  SL->>SYS: Class teacher: Grace Udo (one class each)
  SYS->>SYS: Audit: "Grace Udo is now class teacher of JSS 1 Silver"
  CT->>SYS: Signs in, takes JSS 1 Silver's register every school day
  SL->>SYS: Grace Udo set to Terminated
  SYS->>SYS: Takes her off JSS 1 Silver; audit: "The class needs a new class teacher"
  SL->>SYS: Assigns a new class teacher
```

---

## The words used

| Word | Means | Example |
|---|---|---|
| **Tier** (section) | A stage of schooling the school offers | Junior Secondary |
| **Class level** | A year within a tier | JSS 1 |
| **Arm** | One class of a level, with its own learners and register | JSS 1 Silver |
| **Stream** | What an SSS arm specialises in (decides its subjects) | Science |
| **Class teacher** | The one staff member who leads an arm: takes its register, follows its learners | Grace Udo |

A school only sees its own tiers: a school with Junior and Senior Secondary has no Primary or
Early Years levels anywhere ([school topology](../CLAUDE.md)).

---

## 1. Tenant Admin: the school's tiers

When the school is created (or edited) the Tenant Admin ticks the tiers it offers. Those decide
which class levels appear:

| Tier | Class levels |
|---|---|
| Early Years / Nursery | Creche, Pre-Nursery, Nursery 1, Nursery 2 |
| Primary | Primary 1–6 |
| Junior Secondary | JSS 1–3 |
| Senior Secondary | SSS 1–3 |

An arm can only be added to a tier the school offers; the server refuses any other.

---

## 2. School leaders: add the arms

*School Management → Classes, Streams & Arms* → pick a tier → pick a class level (e.g. JSS 1).

The page lists the level's arms; the form beside (or, on smaller screens, below) the list adds one:

| Field | Rule |
|---|---|
| **Arm name** | From the preset names for the tier (e.g. Silver, Diamond, Emerald). A level can't have the same arm twice |
| **Capacity** | 1 to 60 learners. The page shows the guidance for the tier (e.g. at most 35 in Junior Secondary) and starts with it. Capacity can't be set below the learners already in the arm |
| **Room / venue** | Optional, e.g. "Room J-204 – Technology Lab Wing" (up to 120 characters). Shown on the arm's card; "Not set" when empty |
| **Class teacher** | Optional: pick now, or "Assign Later" (the card then says *Pending Allocation*) |

Each arm's card shows its learners out of its places ("2/35 Enrolled", "(Full)" when full), the
room, and the class teacher with their state (see 3).

**Editing** an arm: **Edit** on its card opens a dialog with its name, capacity, room and class
teacher. An arm with no class teacher also shows **Assign class teacher →** in its teacher box,
which opens the same dialog with the teacher picker in view.

**The ⋮ menu** on each card:

| Option | Does |
|---|---|
| View learners | Opens the Learner Directory filtered to this arm |
| Open today's register | The arm's register for today ([ATTENDANCE_FLOW_GUIDE.md](ATTENDANCE_FLOW_GUIDE.md)) |
| Subjects & teachers | Teaching Assignments, where subject teachers are set |
| Deactivate / Reactivate | An inactive arm takes no new learners and has no register (badge *Inactive*). Only an empty arm can be deactivated |
| Delete | School Admin or Principal; refused while it has learners. A deleted arm is kept (soft delete) and disappears from lists |

Arms are not tied to a session: JSS 1 Silver stays from year to year. Each learner's class history
(which arm, from which day to which day) carries the dates, so past registers and results still
show the class as it was ([ATTENDANCE_FLOW_GUIDE.md](ATTENDANCE_FLOW_GUIDE.md)).

**Streams (SSS).** Which stream an SSS arm is in (Science, Arts, Commercial, or whole class) is set
under *Subjects → Subjects per Class*, because it decides the arm's subjects
([SUBJECTS_FLOW_GUIDE.md](SUBJECTS_FLOW_GUIDE.md)).

---

## 3. School leaders: give each arm its class teacher

Pick the class teacher when adding the arm (side form), or later: **Edit** on the arm's card, or
**Assign form tutor →** in the teacher box of an arm that has none (both open the Edit dialog). The
picker (Early Years: *Lead Caregiver*) lists the staff of that tier who still work at the school:

| Shown as | Who | Can be picked? |
|---|---|---|
| *Available* | Active or on-leave staff of the tier who lead no class (or lead this one) | Yes |
| … · *on leave* | Employment status On leave | Yes, but see below |
| … · *hasn't signed in yet* | Has a login they haven't used yet (e.g. just imported) | Yes: they take the register once they sign in |
| *Already lead a class* · leads JSS 1 Silver | Leads another arm | No (greyed out): **one class each**. To move them, first take them off their class |
| (not listed) | Suspended, inactive, terminated or deleted staff, and staff of other tiers | No |

**Taking a class teacher off.** Choose *Assign Later* and save. The page warns first ("Saving takes
the current form tutor off this class"). The arm shows *Pending Allocation*.

**Changing the class teacher.** Pick someone else and save. The register, the class's learners and
its results move to the new class teacher at once.

**What the arm's card tells you**

| Card says | Meaning |
|---|---|
| *Pending Allocation* · "Needs a teacher" · *Assign form tutor →* | No class teacher: only school leaders can take the register. The link opens the Edit dialog |
| Name · "On leave" | The class teacher is on leave: until they return (or someone else is given the class), only school leaders take the register |
| Name · "Hasn't signed in yet" | They can't take the register until they first sign in |
| Name | Ready |
| *Inactive* badge | Deactivated from the ⋮ menu: takes no new learners and has no register |

---

## 4. When a class teacher leaves

When a staff member's employment status is changed to **Suspended, Inactive or Terminated**, or they
are **removed from the staff list**, they stop leading their class straight away. The arm shows
*Pending Allocation* again and the audit log says "Grace Udo is no longer class teacher of JSS 1
Silver (terminated). The class needs a new class teacher."

**On leave** keeps them as class teacher (they come back). There is no stand-in class teacher yet:
while they are away a school leader takes the register, or the class is given to someone else.

---

## 5. What the class teacher does

Being class teacher of an arm is what lets a teacher (without a leader's role) do these:

| Where | What |
|---|---|
| *Learner Attendance* | Take and correct their class's daily register, within the back-fill window ([ATTENDANCE_FLOW_GUIDE.md](ATTENDANCE_FLOW_GUIDE.md)); see their class under *Missed registers* |
| Teacher home, *My class* | See their class's learners and open a learner's profile (only their own class) |
| *Results* | See their class's term results and report cards |
| Family portal | Parents see the class teacher's name on their child's page |
| Teaching assignments | The class teacher is shown on the class's row |

Subject teaching is separate: who teaches which subject to the class is set under
*Teaching Assignments*, and the class teacher need not teach the class at all.

---

## Who can do what

| Action | School Admin | Principal | Head Teacher | Teacher |
|---|---|---|---|---|
| See classes and arms | Yes | Yes | Yes | Yes (read) |
| Add or edit an arm, set capacity and room | Yes | Yes | Yes | — |
| Assign, change or remove a class teacher | Yes | Yes | Yes | — |
| Delete an arm (no learners in it) | Yes | Yes | — | — |
| Put SSS arms in streams | Yes (Subjects per Class) | — | — | — |

---

## What goes in the audit log

Category **Staff Appointment**:

| Entry | When | Details |
|---|---|---|
| Class teacher assigned | A class teacher is given to an arm that had none | "Grace Udo is now class teacher of JSS 1 Silver." |
| Class teacher changed | Another teacher is picked | "JSS 1 Silver: class teacher changed from Grace Udo to Musa Bello." |
| Class teacher removed | *Assign Later* is saved, or the teacher leaves | "Grace Udo is no longer class teacher of JSS 1 Silver (terminated). The class needs a new class teacher." |

Each entry records who made the change and their role (for a leaver, whoever changed the staff
member's status). Early Years entries say "lead caregiver".

---

## API (for developers)

Base path `/api/v1/class-arms`.

| Method | Path | Who | Does |
|---|---|---|---|
| GET | `/?section=` | Staff | The school's arms (with `leadCaregiverName`, `leadCaregiverSignedIn`, `leadCaregiverOnLeave`, `room`, `currentEnrollment`, `capacity`) |
| POST | `/` | SA, P, HT | Add an arm: `{ schoolSection, className, armName, capacity, leadCaregiverId?, room? }` |
| PUT | `/{id}` | SA, P, HT | Edit: `{ capacity?, leadCaregiverId?, removeLeadCaregiver?, room?, ... }`. `leadCaregiverId` null keeps the class teacher; `removeLeadCaregiver: true` takes them off; `room: ""` clears the room |
| PUT | `/{id}` with `{ isActive: false }` | SA, P, HT | Deactivate an arm with no learners (`true` reactivates) |
| DELETE | `/{id}` | SA, P | Delete an arm with no learners |
| GET | `/eligible-staff?section=` | SA, P, HT | The class teacher picker: `[{ id, fullName, staffNumber, primaryRoleDisplay, signedIn, onLeave, leadsArmId, leadsArm }]` |
| GET | `/available-arm-names?section=` | SA, P, HT | The preset arm names for the tier |

Rules live in `ClassArmService`: `validateLeadCaregiver` (same school and tier, active or on leave,
one class each), `releaseLeader` (called by `StaffService` when a staff member leaves) and the audit
entries. Table `class_arms` (`lead_caregiver_id`, `room`, `capacity`, `current_enrollment`, `stream`).

Tests: `ClassArmServiceIT`.

---

## Not built yet

- An assistant or stand-in class teacher while the class teacher is on leave.
- A history of a class's past class teachers (today only the audit log keeps it).
- An audit log page for school leaders (today the audit log page is for the Tenant Admin).
