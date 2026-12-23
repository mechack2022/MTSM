# Staff Attendance Flow Guide
## From signing in on arrival to a staff member's term record

This guide walks through daily staff attendance in the order things happen.
Each part covers one person: what they do, where in the app, and what happens next.

Staff attendance uses the same school calendar, the same four marks and the same
rate rules as learner attendance ([ATTENDANCE_FLOW_GUIDE.md](ATTENDANCE_FLOW_GUIDE.md)).

| # | Who | Does what |
|---|---|---|
| 1 | School Admin | Sets when staff are due, the grace minutes, and whether staff sign themselves in |
| 2 | Every staff member | Signs in on arrival and signs out when leaving |
| 3 | School Admin, Head Teacher, Principal | Keep the staff register: see who is in, mark the rest |
| 4 | Staff member | Forgot to sign in, or the time is wrong? Asks for a correction |
| 5 | School Admin, Head Teacher, Principal | Approve or reject requests; enter or correct past days, saying why |
| 6 | Everyone | Sees attendance: their own term, or the whole staff for supervisors |

```mermaid
sequenceDiagram
  participant SA as School Admin
  participant ST as Staff member
  participant SYS as System
  participant SUP as Supervisor (Admin / Head Teacher / Principal)
  SA->>SA: Settings: due 07:30, 10 grace minutes, self sign-in on
  ST->>SYS: Sign in (on a school day)
  SYS->>SYS: In by 07:40? Present. After? Late
  ST->>SYS: Sign out (once, after signing in)
  SUP->>SUP: Opens the staff register for the day
  SUP->>SYS: Marks those not signed in (absent, excused with a reason)
  Note over SUP: Wrong mark or time? Correct it, any past school day
  SYS->>SYS: Correction written to the audit log (old → new)
```

---

## The marks and the late rule

| Mark | Counts as attended | Times | Reason |
|---|---|---|---|
| **Present** | Yes | sign-in, sign-out | none |
| **Late** | Yes | sign-in, sign-out | optional, e.g. "traffic" |
| **Absent** | No | none | optional ("if known") |
| **Excused** | No | none | **required**, e.g. "annual leave", "sick leave approved" |

**Late rule.** Staff are due at the **start time**. Signing in after the
**start time + grace minutes** is late.
With the defaults (07:30 and 10 minutes), 07:40 is on time and 07:41 is late.

**Rate** = (Present + Late) ÷ staff marked, as a whole percentage
(blue 90% or more, amber 75–89%, red under 75%).

Times are school time (West Africa Time).

**Which days count.** Staff sign in and are marked only on school days, from the
academic calendar (inside a term, Monday to Friday, not mid-term, not a holiday that
closes the school). On other days the page says why, e.g. "Weekend: no school."

**Who is on the staff register.** Staff of the school whose employment status is
**Active** or **On leave** (on leave stays on the register, to be marked excused),
from their **start date** (date of employment; if none was given, the day they were added).
A register for a day before someone started does not list them. Inactive, suspended and
terminated staff are left out.

**Closing the day.** Each school day closes, by itself at the **close time** (default 16:00,
School Admin setting, can be turned off) or when a supervisor presses **Close the day** on the
register (any open day, e.g. a past day left open). Everyone on that day's register who has not
signed in and was not marked becomes **Absent**; staff **On leave** become **Excused, "On leave"**.
Those marks show "day closed" and can still be corrected (with a note), and a staff member
who was there asks for a correction as usual. If the server was down at the close time, the
missed days (up to five school days back) close the next time the job runs. A day nobody
marked or closed is not in anyone's rate, so each staff row and record shows **days not marked**.

**Forgotten sign-out.** Once a day is over (past, or closed), anyone who signed in but never
signed out is flagged **no sign-out** on the register. No time is made up for them.

---

## 1. School Admin: staff attendance settings

*Staff Management → Staff Attendance*, **Staff attendance settings** card at the bottom
(School Admin only).

| Setting | Default | Meaning |
|---|---|---|
| Staff are due at | 07:30 | The start time |
| Grace minutes | 10 | 0 to 120. The card shows the result, e.g. "late after 7:40 am" |
| Staff sign themselves in | on | When off, only the School Admin, Head Teacher or Principal mark the staff register |
| Back-fill window | 7 days | How far back Head Teachers and Principals can mark or correct staff, and staff can ask for a correction (0 to 60). The School Admin can go back any day |

A change applies to sign-ins from then on; marks already made stay as they are.
Every change is recorded in the audit log.

---

## 2. Staff member: sign in and sign out

*Staff Management → Staff Attendance*

The top card shows a live clock, today's date, a greeting and the late rule
("Staff are due at 7:30 am. Signing in after 7:40 am is late.").

1. On arrival, click **Sign in**. The time is recorded, and the card shows
   **Present** or **Late** with "Signed in at …".
2. When leaving, click **Sign out**. The card shows "signed out at …" and
   **Done for today**.

Sign-in is for **today only**, and each step happens once. **The time is the server's**: it cannot be typed or
picked, so a teacher who clicks at 7:50 am is recorded at 7:50 am.

| Case | What the card says |
|---|---|
| The school is closed today | The closed reason, e.g. "Weekend: no school." |
| Already signed in | "You signed in at 07:40." |
| The office already marked you absent or excused | "The school office has marked you absent today. Ask them to change it." |
| The school turned self sign-in off | "Signing in is done by the school office. Ask them to mark you." |
| Signing out before signing in | "Sign in first. You have not signed in today." |
| Signing out twice | "You signed out at 15:05." |
| The login is not linked to a staff record at this school | "Your login is not linked to a staff record at this school, so there is nothing to sign in to." |

A login is linked to a staff record when the staff member's account was created from
*Add Staff* (the staff record holds the login id). A School Admin who is not on the
staff list does not see the sign-in card.

**My attendance this term** (below the card): the rate, the count of each mark,
one coloured square per school day marked (oldest first; point at one for the time
and reason), and the list of days late or away with sign-in times and reasons.

---

### Forgot to sign in, or the time is wrong: ask for a correction

Under the sign-in button: **Forgot to sign in, or the time is wrong? Ask for a correction**.

1. Pick the day (today or up to the back-fill window, default 7 days back; school days only).
2. Give the **time you arrived** (and, if you like, the time you left). The form says whether that counts as late.
3. Say **what happened**, e.g. "My phone was off and I forgot to sign in. I was at the 7:30 briefing."
4. Click **Send request**.

The request shows under **My correction requests** as *Waiting*, then *Approved* or *Rejected*
(with the supervisor's note). A waiting request can be **withdrawn**. One waiting request per day.

| Case | Message |
|---|---|
| A future day | "That day has not come yet." |
| A closed day | The closed reason |
| Older than the back-fill window | "Corrections can be asked for up to 7 days back. Speak to the School Admin about older days." |
| Today, a time later than now | "The time you arrived cannot be later than now." |
| A request for that day is already waiting | "You have already asked for … to be corrected. Wait for the answer, or withdraw it first." |

## 3. Supervisors: the staff register

School Admin, Head Teacher and Principal. *Staff Management → Staff Attendance*

Pick the day with the date at the top. A month calendar opens: school days can be
picked, closed and future days are greyed (point at one to see why), and a green dot
marks days when staff were marked.

**The day at a glance:**

| Part | Shows |
|---|---|
| Rate ring | The day's rate, staff in (e.g. 4 of 7), how many have not signed in yet, the rule, the term rate so far |
| Four tiles | Present, Late, Absent and Excused, each with its share of the staff |
| Staff attendance rate by school day | The last 10 school days. A dashed mark means nobody was marked. Click a bar to open that day |
| Most absent or late this term | Top 5: absences first, then late arrivals. Click one for their record |

**The staff register** lists every staff member on the roll with:
their role and staff number, the term rate, **self** if they signed in themselves,
sign-in and sign-out times, the four mark buttons, and a reason box for late,
absent and excused.

To mark the staff:

1. Filter with **All**, **Not signed in**, **Late**, **Absent or excused**, or search by name, role or staff number.
2. For each person not signed in, pick a mark, or type a sign-in time.
   A time sets **Present** or **Late** by the school's rule (a late time shows amber).
3. Or click **Mark N not signed in as absent** to mark them all at once
   (it takes effect only when you save).
4. Excused needs a reason.
5. Click **Save register** in the bar at the bottom. **Undo** restores the saved marks.

Only the staff you changed are saved; everyone else is left as they are.

Absent and excused have no times. The sign-out time must be after the sign-in time.

### Entries made by hand say why

A box **"Why is this entered by hand? (required)"** opens, and saving is refused without it, when:

- the day is a **past day** (anything entered or changed);
- a **sign-in or sign-out time is typed** by hand (on any day);
- a **staff member's own sign-in** (or an approved request) is changed.

Marking someone absent or excused **today**, without times, needs no note.

On today's register a typed time **cannot be later than now**
("Musa Bello's sign-in time cannot be later than now (08:00).").

### How each record was made

Each row is tagged:

| Tag | Meaning |
|---|---|
| **self** | The staff member signed in themselves; the time is the server's |
| **by hand** | Entered or changed by a supervisor (with the note shown under the row) |
| **on request** | Set from the staff member's correction request, approved by a supervisor |
| **entered later** (amber) | Entered or last changed on a later day than the day it is for (point at it for when) |

The line under a row says who marked, corrected or approved it, and the note.

### Correction requests

When requests are waiting, a **Correction requests · N waiting** card appears above the register:
the staff member, the day, what is on record now, the times asked for, and what happened.

- **Approve** sets the day from the request: present or late by the school's rule, tagged *on request*.
- **Reject** needs a note; the staff member sees it.
- Nobody answers their own request ("Someone else must answer your own correction request.").
- A Head Teacher or Principal can approve only within the back-fill window; the School Admin any day.

---

## 4. Correcting a past day

Pick the day, change the mark, the times or the reason, and save.

- The **School Admin** can enter or correct **any past school day**.
- **Head Teachers and Principals** can go back as far as the back-fill window (default 7 days):
  "Head Teachers and Principals can mark or correct staff up to 7 days back. Ask the School Admin to change this one."
- Every past-day entry or change needs a note saying why, and shows as **entered later**.
- Future days and closed days cannot be marked
  ("This day has not come yet. The staff register is kept on the day.").
- A staff member who signed in themselves can be corrected too.
- Every save is written to the audit log, saying when the entry was made for a past day.

A staff member who has left the school since keeps their marks on days already marked.

---

## 5. One staff member's record

Click a name on the staff register or in *Most absent or late*: the term rate, the
count of each mark, one square per school day, and the days late or away with
times and reasons.

Each staff member can open only their own record; supervisors can open anyone's.

---

## Who can do what

| Action | Staff member | Head Teacher / Principal | School Admin |
|---|---|---|---|
| Sign in and out (today) | Yes, if self sign-in is on | Yes, if on the staff list | Yes, if on the staff list |
| See own term | Yes | Yes | Yes |
| See the staff register and figures | — | Yes | Yes |
| Mark staff and enter past days (with a note) | — | Within the back-fill window | Any day |
| Ask for a correction of own day | Yes | Yes | Yes |
| Approve or reject correction requests | — | Yes (not their own; within the window) | Yes (not their own) |
| Open another staff member's record | — | Yes | Yes |
| Close a day (not signed in = absent) | — | Yes, within the back-fill window | Yes, any day |
| Change staff attendance settings | — | — | Yes |

---

## What goes in the audit log

Category **Attendance**:

| Entry | When | Details |
|---|---|---|
| Staff attendance entered by hand | A supervisor saves new marks | The date (and "entered later, on …" for a past day), each entry with its note, e.g. "Musa Bello: Present in 07:20 (Forgot to sign in, seen at assembly)" |
| Staff attendance corrected | A supervisor changes a mark already made | Each change with its note, e.g. "Musa Bello: Present → Late, in 07:20 → 07:55 (Gate book shows 07:55)" |
| Staff attendance corrected on request | A supervisor approves a request | Before → after, and the reason the staff member gave |
| Staff correction request rejected | A supervisor rejects a request | The times asked for and why it was rejected |
| Staff day closed | The day closes by itself (user "System") or a supervisor closes it | "Monday 7 December 2026: 3 not signed in marked absent, 1 on leave marked excused." |
| Staff attendance settings changed | The School Admin saves the settings | "Staff are due at 07:30, late after 07:40; staff can sign themselves in." |

Signing in is not an audit entry; the record keeps the server time and that it was self-made.

---

## API (for developers)

Base path `/api/v1/attendance/staff`. Times are `HH:mm`, school time.

| Method | Path | Who | Does |
|---|---|---|---|
| GET | `/me` | Any signed-in user | Today's mark, whether sign-in or sign-out is possible (and why not), the rule, the term |
| POST | `/me/sign-in` | Any signed-in staff member | Sign in now: present or late by the rule |
| POST | `/me/sign-out` | Any signed-in staff member | Sign out now |
| GET | `/register?date=YYYY-MM-DD` | Supervisors | The staff register and figures for a day, with `canEdit` and `readOnlyReason` |
| PUT | `/register?date=` | Supervisors | Mark staff: `{ "entries": [{ "staffId", "status", "signInAt", "signOutAt", "reason", "note" }] }` (only those given; `note` = why it is entered by hand) |
| POST | `/me/requests` | Staff member | Ask for a correction: `{ "date", "signInAt", "signOutAt", "reason" }` |
| POST | `/me/requests/{id}/withdraw` | Staff member | Withdraw a waiting request |
| GET | `/requests` | Supervisors | Waiting correction requests |
| POST | `/requests/{id}/approve` | Supervisors | Approve (optional `{ "note" }`): sets the day from the request |
| POST | `/requests/{id}/reject` | Supervisors | Reject: `{ "note" }` required |
| POST | `/register/close?date=` | Supervisors | Close the day: those not marked become absent (on leave: excused). Returns `{ absent, excused, day }` |
| GET | `/calendar?month=YYYY-MM` | Supervisors | The date picker's month: open or closed (with reason), staff marked |
| GET | `/members/{staffId}` | Self or supervisors | A staff member's term record |
| GET | `/settings` | Supervisors | The staff attendance settings |
| PUT | `/settings` | School Admin | `{ "startTime": "07:30", "graceMinutes": 10, "selfSignIn": true, "editDays": 7, "closeTime": "16:00", "autoClose": true }` (close time after the late time) |

Supervisors are the roles `SCHOOL_ADMIN`, `HEAD_TEACHER` and `PRINCIPAL`.

Tables: `staff_attendance` (one row per staff member per day: mark, sign-in and
sign-out times, who marked it, `entry` = SELF / OFFICE / REQUEST, `entry_note`,
`auto_closed` when made by closing the day), `staff_attendance_requests` (correction requests and their
answers), `staff_day_closures` (one row per school per closed day: when, by whom or automatic, how many
marked), and the staff columns of `attendance_settings` (`staff_start_time`, `staff_grace_minutes`,
`staff_self_sign_in`, `staff_edit_days`, `staff_close_time`, `staff_auto_close`).
The job is `StaffDayCloseJob` (every 10 minutes, `app.attendance.staff-close.enabled`).

Tests: `StaffAttendanceIT` (run with `-Dtest=StaffAttendanceIT`).

---

## Not built yet

- **Leave requests and approval:** a staff member asks for leave (sick, casual, annual,
  official duty) for a date range; the School Admin or Principal approves; those days are
  marked excused automatically.
- A daily summary for the School Admin: who is absent without leave, who came late.
- **A check that sign-in happens at school.** Today a staff member can sign in from anywhere
  (the time is still the server's). Planned after launch feedback: a rotating QR code at the gate,
  with a location check as the backup.
- Closing a month (lock records, e.g. for payroll).
- Staff attendance reports and export (by month, per staff member).
