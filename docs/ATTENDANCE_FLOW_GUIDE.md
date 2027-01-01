# Learner Attendance Flow Guide
## From the school calendar to a learner's term record

This guide walks through daily learner attendance in the order things happen.
Each part covers one person: what they do, where in the app, and what happens next.

The app says **learner** throughout, because a school has both pupils (primary)
and students (secondary). Code and API names still say `student`.

Staff attendance uses the same calendar and marks: see [STAFF_ATTENDANCE_FLOW_GUIDE.md](STAFF_ATTENDANCE_FLOW_GUIDE.md).

| # | Who | Does what |
|---|---|---|
| 1 | Tenant Admin / School Admin | Keeps the academic calendar (terms, mid-term, holidays) and sets class teachers |
| 2 | School Admin | Chooses the attendance settings: absence emails, how far back teachers can edit |
| 3 | Class teacher | Takes the register of their class every school day |
| 4 | Guardian | Gets one email when their child is marked absent today (if turned on) |
| 5 | Class teacher / School Admin | Corrects a register when a mark was wrong |
| 6 | School Admin, Head Teacher, Principal | Follow the whole school: rates, registers not yet taken, learners most absent |

```mermaid
sequenceDiagram
  participant SA as School Admin
  participant CT as Class teacher
  participant SYS as System
  participant G as Guardian
  SA->>SA: Calendar has the term; class arms have class teachers
  SA->>SA: Settings: absence emails on, edit window (default 7 days)
  CT->>CT: Opens Learner Attendance (today), clicks "Take register"
  CT->>CT: Everyone starts Present: marks only Late / Absent / Excused
  CT->>SYS: Save register
  SYS->>G: Email: "<child> was marked absent today" (once per child per day)
  Note over CT,SA: Wrong mark? Open the register again and save the change
  SYS->>SYS: Correction written to the audit log (old → new)
  SA->>SA: Sees today's rate, registers taken, last 10 school days, most absent
```

---

## The four marks

| Mark | Counts as attended | Reason |
|---|---|---|
| **Present** | Yes | none |
| **Late** | Yes | optional, e.g. "traffic" |
| **Absent** | No | optional ("if known") |
| **Excused** | No | **required**, e.g. "hospital note seen" |

Every mark is shown with its icon and label as well as its colour:
teal for present, amber for late, red for absent, violet for excused.

**Attendance rate** = (Present + Late) ÷ learners marked, as a whole percentage.

| Rate | Colour | Label |
|---|---|---|
| 90% or more | blue | Good |
| 75–89% | amber | Watch |
| under 75% | red | Low |
| nothing marked | grey | — |

---

## 1. Before the first register: calendar and class teachers

**Which days are school days** comes from the academic calendar
(*Academic Calendar* pages). A day is a school day when it:

- falls inside a term's start and end dates;
- is Monday to Friday;
- is not inside the term's mid-term break;
- is not a holiday that closes the school.

| Holiday type | School open? |
|---|---|
| Public holiday, State holiday, School break | **Closed** |
| School event, Exam period | Open (registers are taken) |

A school can have its own calendar. If a school term covers a date, it wins over
the tenant's term for that date.

On a closed day, the register cannot be taken, and the page says why:

- "Weekend: no school."
- "Mid-term break."
- "\<Holiday name>: no school."
- "Not in a term: the school is on holiday between terms."

**Class teachers.** A class arm's class teacher is its *lead teacher* in class setup
(*Classes*). Only the class teacher (and the supervisors below) can take that
class's register. A class arm without learners gets no register card.

---

## 2. School Admin: attendance settings

*Learner Management → Attendance*, **Attendance settings** card at the bottom
(School Admin only).

| Setting | Default | Meaning |
|---|---|---|
| Email guardians when a child is absent | off | See part 4 |
| How far back class teachers can take or correct a register | 7 days | 0 = today only, at most 60 |

Every change is recorded in the audit log.

---

## 3. Class teacher: take the register

1. Open **Learner Management → Attendance**. Today is already picked.
   - To pick another day, click the date. A month calendar opens: school days can be
     picked, closed and future days are greyed (point at one to see why), and a
     small green dot marks days with a register taken.
   - The small arrows beside the date jump to the previous or next school day.
2. On your class's card, click **Take register**.
3. **Everyone starts as Present.** Mark only the exceptions:
   click **Late**, **Absent** or **Excused** on a learner's row.
   - Keyboard: click a row, then press **P**, **L**, **A** or **E**; **↑ / ↓** move between learners.
   - **Mark all present** resets the whole list.
   - A reason box opens for late, absent and excused. Excused cannot be saved without a reason.
   - A learner whose day off the school approved (a parent's request) starts as Excused, tagged **Absence approved**. Check it, and choose Present if they came. See `PARENT_REQUESTS_GUIDE.md`.
4. The bar at the top counts each mark and the rate as you go.
5. Click **Save register** in the bar at the bottom.

The register must cover every learner in the class **on that day**. A day's register lists
the learners who were in the class then, from their class history (enrolment, class changes,
archiving): a learner who joined today is not on last week's register, and a learner who moved
to another class stays on their old class's registers for the days they were there.
(Learners enrolled before class history was kept are on every register of their current class.)

**A learner's attendance starts on the day they are enrolled**, never earlier in the term (or on
the term's first day, if they are enrolled before it starts). This holds for every way of joining:
admissions, Enrol New Learner and the learner import. So they are not on registers before that day
and can't be marked there, and every figure counts them only from then: the class and school rates,
"most absent", the learner's record and its "not recorded" days, missed registers, results and
report cards, the teacher's class list and the family pages. Marks dated before a learner was
enrolled (possible before this rule) stay in the database but are not shown or counted.

**Existing learners can start earlier, within the term.** A school joining the system mid-term may
say an *existing learner* (joining route "Existing learner") was in the class since an earlier day
of the term they join: the **Start date** column of the learner import, *In this class since* on
Enrol New Learner, or **Change** beside *In class since* on the learner's profile (only while they
are still in the class they joined; up to the day they were enrolled). From the term's first day,
never earlier: past terms stay in the school's old records. Their registers then start that day, so
the earlier days can be filled in (and show in Missed registers until they are), and every figure
counts from it. Other routes (transfer, placements, returning) always start on the enrolment day.
The class card now shows the class's rate and "Taken by …".

**What a class teacher cannot do** (the page says why):

| Case | Message |
|---|---|
| Another teacher's class | "Only the class teacher of … or the School Admin can take this register." |
| A day older than the edit window | "Class teachers can take or correct registers up to N day(s) back. Ask the School Admin to change this one." |
| A future day | "This day has not come yet. Registers are taken on the day." |
| A closed day | the closed reason (part 1) |

A teacher who is not class teacher of any class with learners sees an empty page that
explains this.

---

## 4. Guardian: the absence email

When **Email guardians when a child is absent** is on, each linked guardian with an
email receives:

> **Subject:** \<First name> was marked absent today
>
> Dear \<guardian>, \<First name Last name> (\<class>) was marked absent at \<school>
> today, \<date>. If you know the reason, please let the class teacher or the school office know.

Rules:

- Only for **today's** register. Filling in a past day later sends nothing.
- Only **Absent**. Excused, late and present send nothing.
- **Once per child per day.** Saving again, or marking the child absent again, sends no second email.
- The email goes after the register is saved. If sending fails, the register is still saved.
- The register then shows "guardian emailed" under the learner's name.

To check the setting works: open today's register, change a learner to **Absent**, and save.

---

## 5. Correcting a register

Open the register again (the class card now says **View register**), change the
marks, and click **Save changes**. **Undo** in the bar restores the saved marks.

| Who | Can correct |
|---|---|
| Class teacher | Own class, within the edit window |
| School Admin, Head Teacher, Principal | Any class, any past school day |

The register shows who took it and who last corrected it, with times.
Each correction of a taken register is written to the audit log
(see *What goes in the audit log*).

A learner who has left the class since keeps their mark on the days already taken.

---

## 6. Following attendance

*Learner Management → Attendance*

| Part of the page | Shows |
|---|---|
| Rate ring | The day's rate, learners marked out of the total, registers taken (e.g. 5 of 7), the term rate so far |
| Four tiles | Present, Late, Absent and Excused counts for the day, with their share |
| Attendance rate by school day | The last 10 school days. A dashed mark means no register was taken. Click a bar to open that day |
| Most absent this term | Top 5 learners by absences. Click one to open their record |
| Class registers | One card per class with learners that day: rate ring, a bar split by mark, the term rate. Filter by All / Not taken / Taken, or search by class or teacher |
| Missed registers | Every school day this term (up to yesterday) a class had learners but nobody took its register: the day, class, class teacher and learners, with **Take register** while it is inside the viewer's back-fill window. Nobody is marked absent for these days (a register not taken says nothing about who came), and they are not in any rate |

**A learner's record** (click a learner's name on a register or in *Most absent*):
the term rate, the count of each mark, one coloured square per school day marked
(oldest first), the list of days not present with their reasons, and **not recorded**:
school days in a class here whose register wasn't taken.

A class teacher sees all of this for their own classes only, and can only open the
records of learners in those classes.

---

## Who can do what

| Action | Class teacher | Head Teacher / Principal | School Admin |
|---|---|---|---|
| See classes | Own classes | All | All |
| Take today's register | Own classes | All | All |
| Take or correct a past day | Own classes, within the edit window | Any day | Any day |
| Open a learner's record | Learners in own classes | All | All |
| Change attendance settings | — | — | Yes |

Other teaching roles (Teacher, Subject Teacher) see the page only for classes they are
class teacher of.

---

## What goes in the audit log

Category **Attendance**:

| Entry | When | Details |
|---|---|---|
| Attendance register corrected | A taken register is saved again with changes | Class, date, and each change, e.g. "Ada Okafor: Absent → Present" |
| Attendance settings changed | The School Admin saves the settings | Absence emails on or off; the edit window in days |

Taking a register for the first time is not an audit entry; the register itself keeps
who took it and when.

---

## API (for developers)

Base path `/api/v1/attendance/students`. All need a staff login; the School Admin,
Head Teacher and Principal see the whole school.

| Method | Path | Does |
|---|---|---|
| GET | `/overview?date=YYYY-MM-DD` | The attendance page for a day |
| GET | `/calendar?month=YYYY-MM` | The date picker's month: open or closed (with reason), register taken |
| GET | `/arms/{armId}/register?date=` | A class's register for a day, with `canEdit` and `readOnlyReason` |
| PUT | `/arms/{armId}/register?date=` | Save the register: `{ "entries": [{ "studentId", "status", "reason" }] }` |
| GET | `/students/{studentId}` | A learner's term record (with `notRecordedDays`) |
| GET | `/missed` | Registers not taken this term up to yesterday: `{ term, total, classes, missed: [{ armId, arm, classTeacher, date, learners, canFill }] }` (supervisors: every class; class teachers: their own) |
| GET | `/settings` | The attendance settings |
| PUT | `/settings` | Change them (School Admin): `{ "notifyGuardianOnAbsence", "teacherEditDays" }` |

Tables: `student_attendance_registers` (one per class arm per day),
`student_attendance_marks` (one per learner per register), `attendance_settings`
(one per school).

Tests: `StudentAttendanceIT` (run with `-Dtest=StudentAttendanceIT`).

---

## Not built yet

- Attendance reports and export (by class, by month, per learner)
- Real attendance figures on the dashboards
- Absence follow-up (e.g. flag a learner absent 3 days in a row)
