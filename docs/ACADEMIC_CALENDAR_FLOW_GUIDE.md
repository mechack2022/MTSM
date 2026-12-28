# Academic Calendar Flow Guide
## From the Tenant Admin's group calendar to every person who depends on it

The academic calendar is the first thing a group sets up and the thing almost every other
module reads. It says which **session** (school year) is running, which **terms** it has,
when the **mid-term breaks** and **holidays** fall, and so which days are school days.

This guide follows the calendar down the chain: the Tenant Admin builds it, each School
Admin follows it or runs their own, and then every other role works inside it. The API
itself is described in [ACADEMIC_CALENDAR_API.md](ACADEMIC_CALENDAR_API.md).

| Who | What they do with the calendar | Where | Part |
|---|---|---|---|
| **Tenant Admin** | Builds the group calendar; decides whether schools may run their own | Tenant Configuration › Academic Calendar Management (`/tenant-config/academic-calendar`) | [Part A](#part-a-tenant-admin-the-group-calendar) |
| **School Admin** | Follows the group calendar, or adds the school's own sessions | School Settings › Academic Calendar (`/school-settings/academic-calendar`) | [Part B](#part-b-school-admin-follow-the-group-or-run-your-own) |
| **The system** | Starts sessions on their start date; warns when one is overdue | Nightly job + banners | [Part C](#part-c-what-the-system-does-by-itself) |
| **Everyone else** | Admissions, enrolment, classes, subjects, teaching, attendance, lesson notes, results, the parent portal | Their own pages | [Part D](#part-d-everyone-who-works-inside-the-calendar) |

```mermaid
flowchart TD
  TA[Tenant Admin<br/>group calendar: sessions, terms,<br/>mid-terms, holidays] --> POL{Calendar policy}
  POL -- ALLOW --> CH{School Admin:<br/>follow or own?}
  POL -- ENFORCE --> GRP[School uses the group calendar]
  CH -- follow --> GRP
  CH -- own sessions --> OWN[School's own calendar<br/>for the dates it covers]
  OWN -- Return to group calendar --> GRP
  GRP --> SCOPE[CalendarScope:<br/>the sessions this school runs on]
  OWN --> SCOPE
  JOB[Nightly 00:05: start sessions<br/>whose start date has come] --> SCOPE
  SCOPE --> ADM[Admissions intakes<br/>and test dates]
  SCOPE --> ENR[Enrolment, class arms,<br/>placements]
  SCOPE --> SUB[Class subjects and<br/>teaching assignments]
  SCOPE --> ATT[School days:<br/>learner and staff attendance]
  SCOPE --> LN[Lesson notes:<br/>weeks of each term]
  SCOPE --> RES[Scores, results,<br/>report cards]
  SCOPE --> FAM[Parent portal:<br/>this term's attendance]
```

---

## The words used

| Word | Meaning |
|---|---|
| **Session** | One school year, named by its two years: `2026/2027`. It can carry a short label. |
| **Term** | A part of a session (usually three: First, Second, Third Term), each with an optional **mid-term break**. |
| **Holiday** | A dated closure or event inside a session: public holiday, state holiday, school break, school event, exam period. |
| **Group calendar** | The Tenant Admin's sessions (`school_id` empty). Every school uses it unless it has its own. |
| **Own calendar** | Sessions a School Admin adds for their school only. |
| **Status** | `UPCOMING` (not started), `CURRENT` (running now), `ARCHIVED` (finished, read-only). One session at a time is current in each calendar. |
| **Past session** | A session for records from before the school joined the system ("historical"). It is created already archived and must have ended. |

---

# Part A: Tenant Admin, the group calendar

Page: **Tenant Configuration › Academic Calendar Management**.

Everything on this page is real data. It shows how many schools are in the group, how many
follow the group calendar, learners in each session, and who closed each archived session.

## A1. Add a session

**Add Academic Session** opens the session form.

1. **Name.** Type the two years (`2026/2027`). The second year must follow the first. A
   session name can only be used once in a calendar.
2. **Dates.** The session's start and end must fall in its two years (1 Jan of the first to
   31 Dec of the second). The end must come after the start. It **may not overlap** another
   session of the same calendar.
3. **Terms.** The form suggests term dates that fill the session: equal terms with a holiday
   between each pair (about 6.5% of the session, one to four weeks). Inner terms start on a
   Monday and end on a Friday. These are only suggestions; change any date. The rules:
   - each term starts after the previous one ends;
   - the first term can't start before the session, and none may end after it.
4. **Mid-term break** *(optional)*. The form suggests the Monday-to-Friday week around the
   middle of each term (none for a term shorter than three weeks). Give both dates or neither.
   The break must sit inside its term.
5. **Statutory holidays.** Leave "Inherit State & National Statutory Holidays" on to add the
   Nigerian public holidays that fall inside the session.
6. **Make current now** *(optional)*. Use this for the session that is already running. If you
   don't, the session starts by itself on its start date (see [Part C](#part-c-what-the-system-does-by-itself)).
7. **Set as default calendar** *(optional)*. Also saves the **calendar policy** (A4).

The form checks the dates as you type. The server checks them again with the same rules
(`CalendarRules`) and puts any error under the field it is about.

**A past session** (records from before the system): tick it as a past session. It must have
ended before today and is created archived. It has no holidays, and can still be edited so its
dates can be corrected.

## A2. Holidays

Open a session's details to add, edit or remove holidays. Each holiday must fall inside its
session, and its end must not be before its start.

| Type | School open? |
|---|---|
| Public holiday | Closed |
| State holiday | Closed |
| School break | Closed |
| School event (sports day, PTA day) | Open: registers are taken |
| Exam period | Open: registers are taken |

**Add statutory holidays** fills in any missing public holidays for the session. Running it
twice adds nothing new.

## A3. The life of a session

```mermaid
stateDiagram-v2
  [*] --> UPCOMING: added
  UPCOMING --> CURRENT: Set as current,<br/>or its start date comes
  CURRENT --> ARCHIVED: another session<br/>is set as current
  UPCOMING --> ARCHIVED: Archive
  UPCOMING --> [*]: Delete (never used)
  [*] --> ARCHIVED: past session
```

| Action | Rule |
|---|---|
| **Set as current** | The session that was current is archived at the same moment. An archived session can't be made current again. |
| **Edit** | Upcoming and current sessions; past sessions too. A normal archived session is read-only. |
| **Archive** | Not the current one: set another session as current instead, which archives it. |
| **Delete** | Only a session that was **never current** and that **nothing uses**: no intake, learner or class arm refers to it. Otherwise the message says what uses it; archive it instead. |

Each archived session on the page shows a snapshot: learners and schools in it, who closed
it, and a **SHA-256 fingerprint** of its dates, terms and holidays. Two copies with the same
fingerprint have the same dates.

## A4. May schools run their own calendar? (the policy)

In the **School Adoption** panel, pick a policy:

| Policy | Meaning |
|---|---|
| **Allow** *(default)* | A School Admin may add their own sessions. Schools that don't keep following the group. |
| **Enforce** | Every school uses the group calendar. Turning it on **moves every school with its own calendar back to the group**: its used sessions are archived (never deleted), unused ones are removed. Schools can't add their own sessions until you allow it again. You are asked to confirm first when any school would be moved. |

The panel's **Schools** tab lists every school: *Inheriting* (follows the group) or *Custom*
(runs its own, with its session and number of learners). **Calendar Overrides** on the current
session card jumps to it.

There is nothing to push to schools. Schools read the group calendar directly, so a change is
seen at once. **Sync Calendar to All Campuses** reloads the page's data and confirms how many
schools are on the group calendar.

---

# Part B: School Admin, follow the group or run your own

Page: **School Settings › Academic Calendar**.

The page shows the sessions **your school runs on**, each marked as the group's or your own,
with the group calendar beside them for reference.

## B1. Follow the group calendar *(the usual case)*

Do nothing. The group's sessions, terms and holidays are your school's. Only the Tenant Admin
can change them: if a date is wrong, or a session has started without being set as current,
ask the Tenant Admin.

## B2. Run your own calendar *(only when the policy is Allow)*

Use this when your school's year really differs from the group's, for example a school that
starts in January.

1. **Add session** opens the same form and rules as the Tenant Admin's, without the
   group-wide options. Your sessions may not overlap each other, but they may cover the same
   dates as a group session: **yours wins for the dates it covers**.
2. Set it as current, or let it start on its start date.
3. You can also add past sessions for your school's own records.

How the two calendars combine (`CalendarScope`, the only rule every module uses):

- your own sessions count for the dates they cover;
- the group's sessions count for every other stretch of time;
- the group's **current** session stays your current one until you make one of your own current.

## B3. Go back to the group calendar

**Return to group calendar**:

- own sessions that were never used are removed;
- the one in use is archived and marked *returned*, so the group's session for those dates
  applies again;
- earlier, finished sessions stay: they describe past years.

When the Tenant Admin **enforces** the group calendar, the same thing happens for you
automatically.

---

# Part C: What the system does by itself

## Sessions start on their start date

Every night at **00:05 (Lagos time)**, and each time the backend starts, the system looks for
an *Upcoming* session whose start date has come and which has not yet ended. It makes that
session current, as if someone had pressed **Set as current**, and writes it to the audit log
("Academic session started automatically").

It does this **only when nothing else is current** in that calendar. A school's own session
never pushes the group's current session aside, and an unfinished current session is never
closed by the job. The job is on by default (`CALENDAR_AUTO_START_ENABLED`). It makes one
check a night, not frequent calls.

## The "session has started" banner

When a session's start date has passed but another one is still current, the job leaves it
alone and a banner explains it instead. The banner appears on the calendar pages, the
dashboards and the enrolment form. Whoever owns that calendar sees **Start it now**: the
Tenant Admin for the group calendar, the School Admin for their own.

## "There is no current academic session"

Pages that need a running session (class subjects, teaching assignments, score sheets) refuse
politely when there isn't one. The message says why and who must act, for example:

- "*2026/2027* started on 20 Nov 2026 but was never set as current. The Tenant Admin can set it
  in Tenant Configuration › Academic Calendar."
- "The next session, *2027/2028*, starts on 7 Sep 2027."
- "No session has been added yet."

---

# Part D: Everyone who works inside the calendar

Every module asks `CalendarScope` for the school's sessions, so they always agree, whether the
school follows the group or runs its own.

| Role | Uses the calendar for | Needs |
|---|---|---|
| **School Admin, Registrar** | **Admissions.** An intake belongs to a session and a joining term; its name is built from them ("2027/2028 First Term Intake"). It opens no earlier than the start of the session before (or 12 months before the term) and closes by the end of its joining term. **Entrance test dates** run from today and the intake's opening to the end of the joining term; the form warns about weekends and calendar holidays. | A current or upcoming session |
| **School Admin, Principal, Head Teacher, Registrar** | **Enrolment.** The learner is placed in a session and term; archived sessions can't be picked. A class arm belongs to one session, so the learner's arm must be in that session. Moving to another session is a promotion, not a move. A new learner counts in their class from the start of the term they join. | A current or upcoming session |
| **School Admin, leaders** | **Class subjects.** Which subjects each class level takes is set per session. | The **current** session |
| **School Admin, leaders** | **Teaching assignments.** Who teaches each subject to each arm, term by term. | The **current** session |
| **Teachers, class teachers** | **Attendance.** Registers can be taken only on school days: inside a term; not a weekend, the mid-term break or a closing holiday. On other days the page says why ("Not in a term: the school is on holiday between terms"). Staff attendance uses the same days. | Any session covering the day |
| **Teachers; Head Teacher, Principal** | **Lesson notes.** The scheme of work and weekly notes follow the weeks of each term; a term with 12 weeks has no week 13. Notes can be copied from the same term of the previous session. | The term's dates |
| **Subject teachers; Head Teacher, Principal** | **Scores and results.** Score sheets are for terms of the current session, and a term that hasn't started can't take scores. Term results count attendance this term up to today. Report cards print the date the next term starts, taken from the calendar. | The **current** session |
| **School Admin** | **Outside results** (a transferred learner's old report card). The session and term on each row are matched to the school's calendar. | Any session |
| **Parents (guardians)** | **The parent portal** shows each child's attendance this term, counted the same way as the school's own pages. Each child's school calendar is used, even for children in different schools. | Read only |
| **Everyone signed in** | The current session and term in page headers and on dashboards (`/academic-calendar/summary`). | Read only |

---

## Who can do what

| Action | Tenant Admin | School Admin | Others |
|---|---|---|---|
| See sessions, terms, holidays and the summary | ✓ | ✓ | ✓ (read only) |
| Add, edit, start, archive or delete a **group** session; its holidays | ✓ | | |
| Set the calendar policy (Allow / Enforce) | ✓ | | |
| See the group overview (schools, learners per session) | ✓ | | |
| Add, edit, start, archive or delete **their school's own** session; its holidays | | ✓ (only when the policy is Allow) | |
| Return the school to the group calendar | | ✓ | |

The server enforces this. A School Admin who tries to change a group session is told "This
session belongs to the tenant calendar. Only the tenant admin can change it". A Tenant Admin
can't change a school's own session either.

---

## What goes in the audit log

- A session started automatically by the nightly job.
- The changes to the calendar themselves are recorded on each session: who created it, who
  last changed it and when (`revision`), when it became current, who archived it and when, and
  the day a school returned it to the group calendar.

---

## Not built yet

- **Promotion at session end.** Moving learners to the next class when a new session starts is
  not automatic. The archive snapshot's pass rate shows *Pending* until promotion results exist.
- **Notifying schools** by email when the group calendar changes. Schools see the change at
  once, but nobody is told.
- **Per-holiday choices for own-calendar schools.** A school with its own calendar keeps its
  own holidays; it can't take single holidays from the group's.
