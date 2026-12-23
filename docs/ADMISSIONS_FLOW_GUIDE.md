# Admission and Enrolment Flow Guide
## Every way a learner joins a school, and what happens after

This guide follows a learner from the school's first set-up to their first day, and on to
the day they leave for another school. Each part covers one person: what they do, where in
the app, and what happens next.

The rules behind the admission steps are in [ADMISSIONS_USER_STORIES.md](ADMISSIONS_USER_STORIES.md)
(story numbers such as US-J1 are given in brackets).

There are **two ways in**, and both end in the same place:

| Way in | For | Who confirms | Parts |
|---|---|---|---|
| **Through Admissions** | New applicants: an intake, an entrance test, an offer | School Admin | [Part A](#part-a-through-admissions) |
| **Direct enrolment** | Learners already in the school when it joins the system, transfers, government placements, returning learners, special placements | School Admin, Principal or Head Teacher | [Part B](#part-b-direct-enrolment) |
| *Both* | The learner is **active straight away**, and the parent gets their portal login | | [Part C](#part-c-after-enrolment) |
| *Leaving* | The learner moves to another school, in this group or another one | The parent | [Part D](#part-d-moving-to-another-school) |

```mermaid
flowchart TD
  CAL[Tenant Admin: academic calendar<br/>sessions and terms] --> INT
  PIPE[Tenant Admin: pipeline and question bank] --> INT
  INT[Intake: session + joining term<br/>dates, tiers, seats] --> REG[Register applicant<br/>guardian email checked]
  REG --> DOC[Document review]
  DOC --> EX{Exempt from test?<br/>transfer, sibling, staff child}
  EX -- yes --> OFF
  EX -- no --> TEST[Entrance test<br/>CBT or paper]
  TEST --> RES[Results published: final]
  RES -- failed or absent --> NA[Not admitted]
  RES -- passed --> OFF[Waiting list → offer<br/>if a seat is free]
  OFF --> ANS{Guardian answers<br/>private link}
  ANS -- declines / lapses --> FREE[Seat freed → next on list]
  ANS -- accepts --> PAY[Payment ticked]
  PAY --> ENR[Confirm enrolment<br/>School Admin]
  DIRECT[Direct enrolment<br/>says how the learner joins] --> CHECK[Same child already here?<br/>Restore instead]
  CHECK --> ENR2[Enrol]
  ENR --> ACTIVE[Learner ACTIVE<br/>admission number, class seat<br/>parent portal login]
  ENR2 --> ACTIVE
  ACTIVE --> LEAVE[Parent: transfer pack and<br/>'my child has left']
  LEAVE --> ARCH[School archives the learner]
```

---

## Before anything: the academic calendar

Admissions run on the school's academic calendar, so the calendar comes first.

**Where:** the Tenant Admin keeps the group calendar in Tenant Settings → **Academic Calendar**.
A school that runs its own calendar keeps it in School Settings → **Academic Calendar**
(`/school-settings/academic-calendar`). Which sessions a school uses is decided in one
place: its own sessions where it has them, the tenant's otherwise.

- An intake belongs to a **current or upcoming session** and names the **term** applicants
  join. A session with no terms can't take an intake.
- Score sheets, registers and report cards need a **current** session. An upcoming one must be
  set as current (**Set as current**) when it begins.
- For records from before the school used the system, add past sessions marked **Past session
  (historical)**. They are created archived and are used by **legacy intakes** (below).

---

# Part A: Through Admissions

```mermaid
sequenceDiagram
  participant TA as Tenant Admin
  participant SA as School Admin / Registrar
  participant SYS as System (hourly job)
  participant G as Guardian
  participant C as Candidate
  TA->>TA: Publish pipeline, approve or import questions
  SA->>SA: Open intake (session, joining term, seats per class)
  SA->>SA: Register applicant (guardian email checked), check documents
  SA->>SA: School Admin builds and schedules the test paper
  SA->>G: Email: exam slip (candidate number + access code)
  Note over SA: Transfer, sibling or staff child?<br/>School Admin can exempt from the test
  C->>C: Sign in at /exam and write the test
  Note over SA,C: Absent? New test date.<br/>Power failure? Resit (School Admin)
  SA->>SA: Close sitting, School Admin publishes results (final)
  SA->>G: Email: result, then offer of admission (if a seat is free)
  SYS->>G: Reminder 2 days before the answer-by date
  G->>SA: Accepts or declines through the private link
  SYS->>SYS: No answer by the date: offer lapses, seat freed
  SYS->>G: Freed seat offered to the next on the waiting list (if automatic)
  SA->>SA: Record payment, School Admin confirms enrolment
  SA->>G: Parent portal login created (or child added to their login)
```

## The life of an application

An application has one **status** at a time. While it is **In progress** it also sits
at one **stage** of the pipeline (document review, entrance test, admission offer,
payment, placement).

```mermaid
stateDiagram-v2
  [*] --> InProgress: Registered
  InProgress --> InProgress: Stages (documents, test, waiting for a seat, payment)
  InProgress --> NotAdmitted: Failed, or absent when results were published
  NotAdmitted --> InProgress: School Admin reopens an absence (new test date)
  InProgress --> Offered: Offer issued (a seat is free)
  Offered --> Accepted: Guardian accepts
  Offered --> Declined: Guardian declines (seat freed)
  Offered --> Offered: Lapses with no answer (seat freed), or extended with a new link
  Accepted --> InProgress: Moves on to payment and placement
  InProgress --> Enrolled: School Admin confirms enrolment
  InProgress --> Withdrawn: Withdrawn by staff
  Offered --> Withdrawn: Withdrawn by staff (seat freed)
  Enrolled --> [*]
  Declined --> [*]
  Withdrawn --> [*]
```

| Status | Meaning | Takes a seat? |
|---|---|:-:|
| In progress | Moving through the stages, including waiting for a seat | No |
| Not admitted | Failed the test, or was absent when results were published | No |
| Offered | Offer sent, waiting for the guardian | Yes, until it lapses |
| Offered · lapsed | No answer by the date. Can be extended or withdrawn | No |
| Accepted | Guardian accepted. Payment and placement follow | Yes |
| Declined | Guardian declined. Closed | No |
| Withdrawn | Closed by the school, with a reason | No |
| Enrolled | Now a learner of the school | Yes |

---

## A1. Tenant Admin: set up once for all schools

### Set the admission pipeline
**Where:** Tenant Settings → **Admission Pipeline** (`/tenant-config/admission-pipeline`)

1. Review the stages. The default journey is:
   Register → Document review → **Entrance test** → **Admission offer** → Payment →
   **Placement & enrolment**.
2. The three stages in bold are locked. They cannot be switched off.
3. Optional stages, such as an interview, can be switched on or added, renamed and
   reordered.
4. For each stage, choose whether to **Message the guardian** when an applicant
   reaches it, and write the message.
5. Press **Publish admission pipeline** and say what changed. Schools use the
   published version. Earlier versions are kept under **Published versions**, and
   applications already started stay on the version they began with.

Schools can see the published pipeline under School Settings → Admission Pipeline.

### Fill the question bank
**Where:** **Entrance Question Bank** (`/tenant-admin/question-bank`)

Every question belongs to a **tier**, a **class** and a **subject**. The class is the
class the child is *applying for*. A JSS 2 test only uses JSS 2 questions.

- **Write one question:** choose the subject, tier, class, type (single choice,
  multiple choice or true/false), options, correct answer, marks and difficulty.
  Questions written by the tenant are approved straight away.
- **Import many:** press **Import**, download the template if needed, and upload an
  Excel or CSV file. Check the preview: each row shows as ready, duplicate or error.
  Then import the ready rows. Ready-made files:
  `docs/samples/admission-questions-by-class.xlsx` (558 questions, Nursery 1 to SSS 3) and
  `docs/samples/entrance-question-bank-secondary.xlsx` (208 questions, JSS 1 to SSS 2).
- **Review school questions:** questions written by schools wait for approval.
  Approve them one by one, or send them back with a note. **Approve all** approves many at
  once, for all tiers or one. Retire a question to stop it being used.

> Only **approved** questions can go into a test. A school sees, writes and imports
> questions only for the tiers it offers.

---

## A2. School Admin or Registrar: before the test

### Open an intake
**Where:** Admissions → **Intakes** (`/admissions/intakes`)

1. **Session:** pick it from the school's calendar (current or upcoming). It can't be typed.
2. **Joining term:** the term the applicants start in. First Term is the default; a
   mid-year intake picks Second or Third Term. Terms that already have an intake are marked.
3. **Label (optional):** only to tell two intakes for the same term apart, e.g. *Second batch*.
   The name is built for you and shown as you type:
   **"2027/2028 First Term Intake – Second batch"**. Names are unique in the school, and
   the form warns at once if another intake already has the name.
4. **Opening and closing dates:**
   - opens no earlier than the start of the session before (if the calendar has none: 12
     months before the joining term starts), and no later than the end of the joining term;
   - closes on or after the opening date, and by the end of the joining term;
   - an intake set to **Open** can't have a closing date in the past.
5. **Tiers:** only the tiers the school offers are listed (a secondary school sees only
   Junior and Senior Secondary).
6. **Seats per class (optional):** for each class, how many places you have. Leave blank for
   no limit. *(US-J1)*
7. **Offer freed seats automatically:** switch on if a freed seat should go straight to the
   next applicant on the waiting list. *(US-J3)*

The session and the legacy switch can't be changed once the intake has applicants. Each
intake card shows the joining term and, per class, **seats taken / total**, **free** and
**waiting**.

> A seat is taken by an **accepted** or **enrolled** applicant, and by an **offer still
> waiting for an answer**. A lapsed, declined or withdrawn offer frees its seat.

**Legacy intake:** for applicants admitted before the school used the system. Switch on
**Legacy**: it may use any session (including past ones), is always closed, and has no dates,
seats, tests or new applicants.

### Register each applicant
**Where:** Admissions → **Register Applicant** (`/admissions/new`)

Enter the child's details, the tier and class they are applying for, and the guardian.
**Start with the guardian's email**: as soon as it is typed, the system checks it.

| The email belongs to… | What the form shows |
|---|---|
| A parent who already has a child **in this school** | **Known parent**, their children here (name and class), and their name, phone and relationship filled in |
| A parent with an account but **no child in this school** (another school of the group, or another organisation) | **Existing parent account**. Their name and phone come from their account, so the fields are hidden. **Nothing else is shown**: not their name, phone, children or schools |
| Nobody | The normal form: type the name, phone and relationship |
| A login that can't be a guardian (e.g. a staff login of another organisation) | The reason, and the form won't save |

The check is recorded in the audit log and limited to 40 lookups per 10 minutes per person.
The guardian gets **no portal account during admission**: only emails. Their account is
made (or their existing one linked) at enrolment.

The applicant now appears in Admissions → **Applicant Pipeline** (`/admissions-enrollment`).
When more than one intake is open, the list shows all of them, with a count per intake.

**Made a mistake?** **Edit details** on the application corrects the child's or guardian's
details until the application closes. The class can only be changed before a test,
exemption or offer. Each change is kept in the history. *(US-D3b)*

### Check documents
On the application page, tick each document as received (birth certificate, last report
card and so on). Then move the applicant to **Entrance test**.

### Exempt from the test, when it is not needed *(School Admin, US-L3)*
For example a **transfer** with report cards for the class, a **sibling** of a current
learner, or a **staff member's child**.

On the application, at the entrance test stage, press **Transfer, sibling or staff child?
Exempt from the test**. Choose the reason and write the evidence (e.g. "JSS 1 first-term
report card from FGC Enugu seen and copied").

The applicant moves straight to **Admission offer** and shows an **Exempt** card in place of
a result. With no score, exempt applicants come **after the scored applicants** on the
waiting list. This can't be done once the child has started or written the test (an absent
child can still be exempted).

### Build the entrance test *(School Admin)*
**Where:** Admissions → **Entrance Tests** (`/admissions/tests`)

1. **New paper:** choose the intake (not legacy or closed ones), tier and **class**. The name
   is built for you: **"JSS 1 Entrance Test – 2026/2027 First Term"**, plus an optional label
   (e.g. *Mop-up*). It must be unique in the intake. Choose the mode: **CBT** or **paper**.
   For CBT, choose where candidates sit: **at school** (supervised, centre PIN) or **remote**.
2. **Test date:** not before today, not before the intake opens, not after the joining term
   ends. The form also warns (without blocking) for a date after the intake closes, a
   weekend or a calendar holiday.
3. **Add subjects.** For each subject, pick questions from the bank or draw a set number at
   random for each candidate. Only approved questions for the paper's class are offered.
4. **Ready to schedule?** The checklist lists anything missing. Fix each one, then
   **Schedule** the paper.
5. **Candidates tab** (School Admin or Registrar): add the applicants at the entrance-test
   stage of the **same intake and class**. Exempt applicants are not listed. If applicants are
   waiting in another intake, the tab says so.

When a candidate is added to a scheduled paper, the guardian is emailed the **exam slip**.

**Only drafts can be edited.** A scheduled paper shows why it is locked. If it has no
candidates yet, **Back to draft to edit** reopens it (e.g. to move it to another intake).

> **Tip:** create a second paper for the same class on a later date (a mop-up sitting). It
> is where absent candidates and resits are moved to.

> The centre PIN of a supervised paper is shown only to the Registrar and School Admin.
> Give it to the invigilator on the day, not to candidates.

### Print exam slips *(US-M2)*
- one slip: **Exam slip** at the top of the application,
- every slip for a paper: **Print slips** on the paper's Candidates tab (one per page).

Both open in a new tab. Press **Print or save as PDF**.

---

## A3. Guardian: receive the exam slip

The **Entrance test exam slip** email contains the test name, date, start time and
duration; where to sit it (at the school, 30 minutes early with the slip, or online from
home); the **candidate number**; and, for computer-based tests, the **access code**.

If the slip is lost, **Resend slip (new code)** on the Candidates tab issues a new access
code, and the old code stops working.

## A4. Candidate: write the test
**Where:** `/exam` (no login account is needed)

1. Enter the **Candidate number** and **Access code**. At a supervised school test, the
   invigilator also types the **Centre PIN**.
2. The instructions show the subjects, number of questions and time. No questions appear
   until **Start test**.
3. Every answer is saved as soon as it is chosen. The **Time left** clock is set by the
   server, so refreshing doesn't add time. Questions can be flagged to come back to.
4. Switching tabs or windows is recorded, and the school can see it.
5. **Submit** (the candidate is told how many are unanswered). When time runs out, the test
   is submitted automatically.

If the computer crashes, the candidate signs in again and continues with their answers and
deadline kept. **Paper tests:** teachers enter each subject's score on the paper's results
screen.

---

## A5. After the test

### Close the sitting
**Open sitting** on the day, **Close sitting** when it's over. **Mark absent** for those who
didn't come; anyone not started when the sitting closes is marked absent.

### Absent, or the test went wrong *(US-L1, US-L2)*
Before results are published. Each needs a **reason** and moves the candidate to **another
scheduled paper for the same intake and class**.

| Situation | Button | Who |
|---|---|---|
| Absent, or can't make the date | **New test date** / **New date** | Registrar or School Admin |
| A power or network failure stopped a fair attempt | **Allow resit** | School Admin |
| Already closed as **Not admitted** for being absent | **Reopen for a new date** | School Admin |

The candidate gets a new candidate number and access code, and new questions are drawn; the
guardian is emailed the new slip; the earlier attempt is kept under **Earlier attempts**. A
candidate writing the test at that moment can't be moved.

### Check and publish results *(School Admin)*
CBT answers are marked automatically; paper scores are entered by teachers. The result is the
total across subjects against the pass mark. Publishing asks for a typed confirmation, because
**published results are final**. Then: the guardian is emailed the result, passes move to
**Admission offer**, failures and absences become **Not admitted**, exempt applicants are not
touched.

### Make offers from the waiting list *(US-H1, US-J2)*
Applicants at **Admission offer** with no offer yet are the class's **waiting list**, ranked by
score (highest first; equal scores by date applied; exempt last). The offer step shows the
seats, e.g. *"JSS 1: 118 of 120 seats taken · 2 free"*.

1. Choose the **answer-by** date (14 days by default).
2. **Issue offer**: the guardian is emailed the offer with a **private link**.

When the class is full, **Issue offer** is off. **Admission letter** prints the offer *(US-M1)*.

---

## A6. Guardian: accept the offer, then pay

From the offer email: open the private link (`/admission-offer/…`), enter the child's
**date of birth**, then **Accept** or **Decline** (with an optional reason). The link works
once, expires at the end of the answer-by date, and locks after 5 wrong dates of birth.

- **Accepted:** the application shows who accepted and when; staff move it to **Payment**.
- **Declined:** the application closes and the **seat is freed**.
- **Can't use the link:** staff record the answer under "Guardian cannot use the link?", with
  a note. Staff can also **Send a new link**.

The school ticks payment as received (online payment comes with the fees module).

| When the guardian doesn't answer *(US-K1 to K3)* | What happens |
|---|---|
| 2 days before the answer-by date | One reminder email |
| The day after the answer-by date | The offer **lapses**, the seat is freed, the guardian is told |
| The family asks for more time | **Extend with a new link** (needs a free seat) |
| The family isn't coming | **Withdraw**, with a reason |

**When a seat is freed** (declined, lapsed, withdrawn): with automatic offers on, the top of
the waiting list is offered it at once; otherwise staff issue the next offer in order.

---

## A7. School Admin: confirm enrolment

On the application, at **Placement & enrolment**, **Confirm enrol** opens the **Enrol
Learner** form (`/enroll-student?application=…`), filled in from the application.

1. The tier, class, child's details and primary guardian come from the application and
   **can't be changed**: they are what the guardian applied with and accepted. The session
   must be the intake's session.
2. Choose the **class arm** (e.g. JSS 1 Gold). A full arm is refused.
3. Complete the remaining fields and confirm.

The joining route is recorded as **Through admissions**, a new admission number is made, and
the application shows **Enrolled**. Then [Part C](#part-c-after-enrolment) applies.

---

# Part B: Direct enrolment

Not every learner comes through an intake and a test. Schools enrol directly, every day:

| Joining route | Real-life case | Admission number |
|---|---|---|
| **Existing learner** | Already in the school before it started using the system (most learners, at first) | **Kept**: the school types the number on their file and report cards (required) |
| **Transfer** | Moving in from another school, with a transfer letter or last report card | New |
| **Government placement** | Placed by the ministry or board (common entrance, BECE) | New |
| **Returning learner** | Left the school before and is coming back | Kept if they had one (optional). **If they were archived in the system, use Restore instead** (below) |
| **Special placement** | Placed by the head: staff child, scholarship, exchange | New. **A reason is required** |

**Who:** School Admin, Principal or Head Teacher. (Registrars register applicants but don't
enrol.)

**Where:** Learner Management → **Enrol Learner** (`/enroll-student`)

1. **How is this learner joining?** The first card. The form won't save without an answer.
   Add a note: the previous school, the placement letter, the reason for a special placement.
   New applicants are sent to Admissions (link on the card).
2. **Admission number** (existing and returning learners): type the current number, e.g.
   `FAG/2022/0145`. The form says at once if another learner already has it.
3. **The learner's details, class arm and session.** The school must offer the tier, the
   child's age must suit it, the arm must belong to the school and have space, and the
   session must be one the school runs on.
4. **Is this the same child?** As the name and date of birth are typed, the form checks this
   school's learners, active and archived:
   - an **archived** match: **Bring back with Restore** opens their record with Restore ready,
     keeping their number, class history, attendance and results;
   - an **active** match: **Open their record**;
   - a twin or namesake: tick **It's a different child** to enrol anyway (the server checks
     this too).
5. **Guardian:** the same email check as at registration (see A2). A parent known only
   elsewhere needs no name or phone typed.
6. **Enrol.** The learner is active at once ([Part C](#part-c-after-enrolment)).

**How the number is made:** `<school code>/<year>/<count>`, e.g. `FAG-001/2026/0008`.
Numbers are unique in a school, deleted learners included, and are never reused. A generated
number skips any number already taken (for instance by a kept number).

### Direct enrolments report
**Where:** Learner Management → **Direct Enrolments** (`/direct-enrolments`); the Tenant Admin
has its own menu entry and sees **every school of the group**.

Pick a term (counted from the day after the previous term ended, so holiday enrolments
belong to the term they join), a session, or custom dates. It shows the total, a breakdown by
joining route (special placements flagged), a count per school (group view), and each learner
with class, route, note, date and who enrolled them. Learners enrolled before the route was
recorded show as **Not recorded**.

The report is there to spot unusual numbers, such as many special placements or learners
added to inflate a headcount.

---

# Part C: After enrolment

The moment a learner is enrolled, either way:

- they are **Active**, with an admission number, and appear on class lists, registers and
  score sheets of their class arm;
- their class arm and the school's learner counts go up;
- the **learner history** records the enrolment, e.g. *"Enrolled into JSS 1 Gold (2026/2027,
  First Term) · Transfer from another school: Kings College, Abuja"*; the profile shows **How
  they joined**;
- the **parent**:
  - **new to the system:** gets a parent login (temporary password and a verification email);
  - **already has a login** (a sibling here, or a child at another school or organisation):
    the child is added to it. **One parent, one login**, across every school and tenant;
  - is emailed whenever a **school they weren't linked to before** adds their child, so a
    wrong link is noticed. The email also points them to Part D if the child moved schools;
- in the parent portal (`/family`), the parent sees every child who is active and linked to
  them, in any school.

**Leaving and coming back in the same school:** **Archive** (with an exit reason) takes the
learner off the registers; **Restore** brings them back with the same record and number.
Records are never hard-deleted.

**A parent's own details:** once the parent has signed in, schools can't change their name,
phone or email. The parent keeps them up to date under **My Account**.

---

# Part D: Moving to another school

The system is one app shared by many organisations (tenants), and **no learner record ever
crosses from one school to another**, even inside one group. A new school can't search for,
or read, another school's learners: not even names and dates of birth, because that alone
reveals which children study where.

So a move works the way it does on paper: **the parent carries the records**.

```mermaid
sequenceDiagram
  participant P as Parent
  participant A as Old school (Tenant A)
  participant B as New school (Tenant B)
  P->>A: Family portal: download the transfer pack
  P->>B: Hands over the transfer pack
  B->>B: Enrols the child: Transfer, note "From FAG Secondary"
  Note over B: Guardian email check: "Existing parent account"<br/>B sees nothing of A
  B->>P: Email: B linked your child. Moved schools? Tell the old one
  P->>A: Family portal: "Tell the school my child has left"
  Note over A: A sees the child, the parent and their note,<br/>never where the child went
  A->>A: Archives the learner (reason: Transferred)
```

### The parent
**Where:** parent portal → **Child Profile** → **Moving school?**

- **Transfer pack:** a printable page (print, or save as PDF) of the child's record at that
  school: details, admission number, class, enrolment date, this term's attendance, health
  (blood group, genotype, allergies, conditions), and the report cards the school emailed
  them, to attach. It is made only for the parent, from their own child's record.
- **Tell the school my child has left:** with an optional note (e.g. *We moved to Kano*). The
  school is told the child, the parent and the note, never where the child went. Once sent,
  the card shows when.
- **Is this the same child?** If the parent has a child with the same name and date of birth
  at two schools, the Child Profile asks, and points them to "Tell the school my child has
  left" on the old school's profile. Only the parent sees this.

### The old school
- A banner on the **Learner Directory** lists every open notice, with **Archive**.
- The learner's profile shows the notice, with **Archive learner** (reason preset to
  *Transferred*) or **They haven't left**, which needs a reason (e.g. *the parent confirmed by
  phone it was a mistake*).
- Archiving the learner closes the notice. Until then the learner stays active, and on the
  registers.

### The new school
Enrols the child directly as a **Transfer** ([Part B](#part-b-direct-enrolment)), writing the
previous school in the note, and works from the transfer pack. The child gets the new
school's own admission number: numbers belong to a school.

---

## What the system does by itself

| What | When |
|---|---|
| Marks candidates absent who never started | When the sitting is closed |
| Marks CBT answers | When the candidate submits, or time runs out |
| Reminds guardians about unanswered offers | Hourly, 2 days before the answer-by date |
| Lapses unanswered offers and frees the seat | Hourly, the day after the answer-by date |
| Offers a freed seat to the next applicant | At once, if the intake has automatic offers on |
| Fills a blank guardian name and phone from the parent's account | When an application or enrolment is saved for an existing parent |
| Emails a parent linked to a new school | After the enrolment or added guardian is saved |
| Closes a leaving notice | When the learner is archived |
| Links old intakes to calendar sessions; marks admitted learners "Through admissions" | At backend start-up (one-off fixes) |
| Writes decisions to the audit log | After each action is saved |

The hourly offer job can be switched off with `ADMISSIONS_OFFER_JOB_ENABLED=false`.

---

## Who can do what

| Action | Tenant Admin | School Admin | Registrar | Principal / Head Teacher | Teacher | Parent | Candidate |
|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| Keep the tenant calendar, publish the pipeline, approve questions | ✔ | | | | | | |
| Write or import questions | ✔ | ✔ | ✔ | ✔ | ✔ | | |
| Open intakes, set seats | | ✔ | ✔ | | | | |
| Register applicants, edit their details | | ✔ | ✔ | | | | |
| Guardian email check | | ✔ | ✔ | ✔ | | | |
| Build, schedule and unlock test papers | | ✔ | | | | | |
| Add candidates, print slips, give a new test date | | ✔ | ✔ | | | | |
| Allow a resit, reopen an absence, exempt from the test | | ✔ | | | | | |
| Enter paper-test scores | | ✔ | ✔ | ✔ | ✔ | | |
| Write the CBT test | | | | | | | ✔ |
| Publish results | | ✔ | | | | | |
| Issue and extend offers, record payment, print letters | | ✔ | ✔ | | | | |
| Accept or decline an offer | | | | | | ✔ | |
| Confirm enrolment of an applicant | | ✔ | | | | | |
| Enrol directly, archive, restore | | ✔ | | ✔ | | | |
| See the direct enrolments report | ✔ (all schools) | ✔ | | ✔ | | | |
| Handle leaving notices | | ✔ | | ✔ | | | |
| Download the transfer pack, report a child has left | | | | | | ✔ | |

Questions written by anyone at a school wait for Tenant Admin approval. A school only sees and
uses the tiers it offers.

## Emails the parent receives

| When | Email |
|---|---|
| The applicant reaches a stage with **Message the guardian** on, including the first stage at registration | The message set in the pipeline |
| Added to a scheduled test / slip resent / new date / resit | Entrance test exam slip (new code when re-issued) |
| Results published | Entrance test result |
| Offer issued, new link sent, or extended | Offer of admission, with the private link |
| 2 days before the answer-by date | Reminder: please answer the offer |
| The date passes with no answer | Offer of admission lapsed |
| The guardian answers | Offer accepted / declined |
| Enrolled, as a new parent | Portal login: temporary password and verification email |
| A new school links a child to an existing login | "{School} has linked your child to your account", with the moving-school tips |
| Any time | Messages written by the school |

In local development, emails are caught by MailHog: http://localhost:8025.

## What goes in the audit log *(US-N1)*
**Where:** Audit Logs, filtered by category.

| Category | Entries |
|---|---|
| Admission Decision | Applicant details changed; offer issued, extended, accepted, declined, lapsed; payment marked or removed; withdrawn; enrolled; intake seats set or changed |
| Entrance Test | Exempted, marked absent, new date, reopened after an absence, resit allowed, results published (with counts) |
| Audit trail | Guardian email checked (who checked which email, and the outcome) |

Learner changes (enrolled with route and note, edited, class changed, archived, restored,
guardians linked or changed) are in each learner's **History** tab.

## Not built yet

- **Report card PDFs in the transfer pack:** report cards are built for the school in the
  signed-in user's token and the current session only, so the pack lists the report cards
  emailed to the parent instead. The parent portal's Results page is still on sample data.
- **Online payment:** payment is a manual tick until the fees module exists.
- **SMS:** messages go by email only.
