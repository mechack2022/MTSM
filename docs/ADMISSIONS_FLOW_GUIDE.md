# Admissions Flow Guide
## From tenant set-up to an enrolled student

This guide walks through admission in the order things happen. Each part covers
one person: what they do, where in the app, and what happens next.

The rules behind each step are in [ADMISSIONS_USER_STORIES.md](ADMISSIONS_USER_STORIES.md)
(story numbers such as US-J1 are given in brackets).

| # | Who | Does what |
|---|---|---|
| 1 | Tenant Admin | Sets the admission stages and fills the shared question bank |
| 2 | School Admin / Registrar | Opens an intake with seats per class, registers applicants, builds the entrance test |
| 3 | Guardian | Receives the exam slip and every update by email |
| 4 | Candidate (the child) | Writes the computer-based test at `/exam` |
| 5 | School Admin / Registrar | Handles absences and resits, publishes results, makes offers from the waiting list |
| 6 | Guardian | Accepts or declines the offer by its date, then pays |
| 7 | School Admin | Confirms enrolment: the applicant becomes a student |

```mermaid
sequenceDiagram
  participant TA as Tenant Admin
  participant SA as School Admin / Registrar
  participant SYS as System (hourly job)
  participant G as Guardian
  participant C as Candidate
  TA->>TA: Publish pipeline, approve or import questions
  SA->>SA: Open intake (seats per class), register applicant, check documents
  SA->>SA: Build and schedule the test paper for the class
  SA->>G: Email: exam slip (candidate number + access code)
  Note over SA: Transfer, sibling or staff child?<br/>School Admin can exempt from the test
  C->>C: Sign in at /exam and write the test
  Note over SA,C: Absent? New test date.<br/>Power failure? Resit (School Admin)
  SA->>SA: Close sitting, publish results (final)
  SA->>G: Email: result, then offer of admission (if a seat is free)
  SYS->>G: Reminder 2 days before the answer-by date
  G->>SA: Accepts or declines through the private link
  SYS->>SYS: No answer by the date: offer lapses, seat freed
  SYS->>G: Freed seat offered to the next on the waiting list (if automatic)
  SA->>SA: Record payment, confirm enrolment
  SA->>G: Guardian portal account created
```

---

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
| Enrolled | Now a student | Yes |

---

## 1. Tenant Admin: set up once for all schools

The tenant (the trust or group) does this before any school can admit children.

### 1a. Set the admission pipeline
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

### 1b. Fill the question bank
**Where:** **Entrance Question Bank** (`/tenant-admin/question-bank`)

Every question belongs to a **tier**, a **class** and a **subject**. The class is the
class the child is *applying for*. A JSS 2 test only uses JSS 2 questions.

- **Write one question:** choose the subject, tier, class, type (single choice,
  multiple choice or true/false), options, correct answer, marks and difficulty.
  Questions written by the tenant are approved straight away.
- **Import many:** press **Import**, download the template if needed, and upload an
  Excel or CSV file. Check the preview: each row shows as ready, duplicate or error.
  Then import the ready rows. A ready-made file with 558 questions for Nursery 1 to
  SSS 3 is in `docs/samples/admission-questions-by-class.xlsx`.
- **Review school questions:** questions written by schools wait for approval.
  Approve them one by one, or send them back with a note. To approve many at
  once, press **Approve all** and choose All tiers or one tier. Retire a question to
  stop it being used.

> Only **approved** questions can go into a test.

---

## 2. School Admin or Registrar: before the test

### 2a. Open an intake, with seats per class
**Where:** Admissions → **Intakes** (`/admissions/intakes`)

1. Create the intake for the session (for example 2027/2028). Give it the tiers it
   admits, an opening date and a closing date. Applicants can only be registered
   into an open intake.
2. **Seats per class (optional):** for each class, enter how many places you have.
   Leave a class blank for no limit. *(US-J1)*
3. **Offer freed seats automatically:** switch this on if a seat that becomes free
   should go straight to the next applicant on the waiting list. *(US-J3)*

Each intake card then shows, per class, **seats taken / total**, **free** and
**waiting**.

> A seat is taken by an **accepted** or **enrolled** applicant, and by an **offer still
> waiting for an answer**. A lapsed, declined or withdrawn offer frees its seat.

### 2b. Register each applicant
**Where:** Admissions → **Register Applicant** (`/admissions/new`)

Enter the child's details, the tier and class they are applying for, and the
guardian's name, phone and **email**. The email matters: everything the guardian
receives goes there.

The guardian gets a portal account at enrolment, so their phone and email are
checked **now**: a phone already used by another account (staff, another guardian)
is refused. A guardian who already has an account, for example for an enrolled
brother or sister, is fine: use the email of that account, and it is linked.

The applicant now appears in Admissions → **Applicant Pipeline**
(`/admissions-enrollment`). Open one to see their stages, history and messages.

**Made a mistake?** Press **Edit details** on the application to correct the child's
or guardian's details at any time until the application closes. The class can only
be changed before a test, exemption or offer. Each change is kept in the history.
*(US-D3b)*

### 2c. Check documents
On the application page, tick each document as received (birth certificate,
last report card and so on). Then move the applicant to **Entrance test**.

### 2d. Exempt from the test, when it is not needed *(School Admin, US-L3)*
Some children should not sit the test, for example a **transfer** with report cards
for the class, a **sibling** of a current student, or a **staff member's child**.

On the application, at the entrance test stage, press **Transfer, sibling or staff
child? Exempt from the test**. Choose the reason and write the evidence (for example
"JSS 1 first-term report card from FGC Enugu seen and copied").

The applicant moves straight to **Admission offer**, and shows an **Exempt** card in
place of a result. An exempt applicant has no score, so they come **after the scored
applicants** on the waiting list. This cannot be done once the child has started or
written the test (an absent child can still be exempted).

### 2e. Build the entrance test
**Where:** Admissions → **Entrance Tests** (`/admissions/tests`)

1. **New paper:** choose the intake, tier and **class**, and a name. Choose the
   mode: **CBT** (on computer) or **paper**. For CBT, choose where candidates sit:
   **at school** (supervised, needs a centre PIN) or **remote**. Then set the date,
   start time, duration, pass mark and instructions.
2. **Add subjects.** For each subject, either pick questions from the bank or
   draw a set number at random for each candidate. Only approved questions for
   the paper's class are offered. Press **Save changes**.
3. **Ready to schedule?** The checklist lists anything missing, such as a subject
   with no questions, a question for the wrong class, or too few questions to draw.
   Fix each one, then **Schedule** the paper.
4. **Candidates tab:** add the applicants who are at the entrance-test stage for
   this intake and class. Exempt applicants are not listed.

When a candidate is added to a scheduled paper, the guardian is emailed the
**exam slip** automatically.

> **Tip:** create a second paper for the same class on a later date (a mop-up
> sitting). It is where absent candidates and resits are moved to.

> The centre PIN of a supervised paper is shown only to the Registrar and School
> Admin. Give it to the invigilator on the day, not to candidates.

### 2f. Print exam slips *(US-M2)*
For guardians without email, or to hand out on the day:

- one slip: **Exam slip** at the top of the application,
- every slip for a paper: **Print slips** on the paper's Candidates tab (one per page).

Both open in a new tab. Press **Print or save as PDF**.

---

## 3. Guardian: receive the exam slip

The guardian needs no account during admission. They receive emails. The
**Entrance test exam slip** email contains:

- the test name, date, start time and duration,
- where to sit it: at the school (arrive 30 minutes early with the slip), or
  online from home on the exam page,
- the **candidate number**,
- the **access code**, for computer-based tests only.

If the slip is lost, the school can press **Resend slip (new code)** on the Candidates
tab. This issues a **new access code**, and the old code stops working.

---

## 4. Candidate: write the test
**Where:** `/exam` (no login account is needed)

1. **Sign in to your test:** enter the **Candidate number** and **Access code** from
   the exam slip.
   At a supervised school test, the invigilator also types the **Centre PIN**.
2. **Instructions:** the screen shows the subjects, the number of questions and the
   time allowed. No questions are shown until the candidate presses **Start test**.
3. **Answer the questions.** Every answer is saved as soon as it is chosen. The
   candidate can move between questions and flag any to come back to. The **Time
   left** clock is set by the server, so refreshing the page does not add time.
4. **Do not leave the page.** Switching tabs or windows is recorded and the school
   can see it.
5. **Submit.** Before submitting, the candidate is told how many questions are still
   unanswered. When time runs out, the test is submitted automatically.

If the computer crashes, the candidate signs in again with the same details and
continues. Their answers and deadline are kept.

**Paper tests:** candidates write on paper at the school. Teachers then enter each
subject's score on the paper's results screen.

---

## 5. School Admin or Registrar: after the test

### 5a. Close the sitting
On the paper, press **Open sitting** on the day and **Close sitting** when the test is
over. Use **Mark absent** for candidates who did not come. Candidates still not
started when the sitting closes are marked absent.

### 5b. Absent, or the test went wrong: new date or resit *(US-L1, US-L2)*
Do this **before results are published** for the paper. Each needs a **reason**, and
moves the candidate to **another scheduled paper for the same intake and class**.

| Situation | Button | Who |
|---|---|---|
| Absent, or cannot make the date | **New test date** (application) or **New date** (Candidates tab) | Registrar or School Admin |
| Wrote the test, but a power or network failure stopped a fair attempt | **Allow resit** | School Admin only |
| Was absent and already closed as **Not admitted** when results were published | **Reopen for a new date** (on the closed card) | School Admin only |

What happens:
- the candidate gets a **new candidate number and access code**, and new questions are drawn,
- the guardian is emailed the new exam slip, and the old slip stops working,
- the earlier attempt is kept under **Earlier attempts** on the application
  (paper, number, what happened, the reason, who and when). For a resit, the
  earlier answers and scores are kept with it.

A candidate who is writing the test at that moment cannot be moved.

### 5c. Check and publish results
CBT answers are marked automatically. For paper tests, teachers enter the scores
first. Each candidate's result is the total across subjects, compared with the
pass mark.

Only the **School Admin** can **publish** results. Publishing asks them to type a
confirmation, because **published results are final** and nobody can change them.

On publishing:
- the guardian is emailed the **Entrance test result**,
- candidates who passed move to **Admission offer**,
- candidates who failed or were absent are marked **Not admitted**,
- exempt applicants are not touched.

### 5d. Make offers from the waiting list *(US-H1, US-J2)*
Applicants at **Admission offer** with no offer yet are the **waiting list** for their
class, ranked by **test score** (highest first; equal scores by date applied;
exempt applicants last). The applicant list shows **Waiting list #N**.

On the application, the offer step shows the class's seats, for example
*"JSS 1: 118 of 120 seats taken · 2 free"*, and the applicant's place in the queue.

1. Choose the date the guardian **must answer by** (14 days unless you change it).
2. Press **Issue offer**. The guardian is emailed the offer with a **private link**.

When the class is **full**, **Issue offer** is turned off. The applicant stays on the
waiting list until a seat is freed.

The school does not accept for the guardian. While waiting, the application shows
**Waiting for the guardian** and the answer-by date. If the link is locked, press
**Send a new link**. The old link stops working.

To print the offer, press **Admission letter** at the top of the application
*(US-M1)*.

---

## 6. Guardian: accept the offer, then pay

The guardian still has no account. They answer from the offer email:

1. Open the private link (`/admission-offer/…`).
2. Enter the child's **date of birth** to confirm it is them.
3. Press **Accept the offer** or **Decline the offer** (with an optional reason).

The link works once, expires at the end of the answer-by date, and locks after 5
wrong dates of birth. The guardian is emailed a confirmation. The application then
shows, for example, **"Offer accepted by the guardian (Ada Okafor) online,
13 Dec 2026 10:44"**, in the applicant list, on the application and on the enrolment
form.

- **Accepted:** staff move the applicant on to **Payment**.
- **Declined:** the application is closed as declined, and the **seat is freed**.

**Guardian cannot use the link** (no email, answered in person or in writing): on the
application, open "Guardian cannot use the link?", choose their answer and write how
they gave it. The history shows it was recorded by staff, with your name and note.

The school ticks payment as received when the fees are paid. Online payment comes
later, with the fees module.

The school can message the guardian at any stage from the application page. Every
message is kept in the application's history.

### When the guardian does not answer *(US-K1 to K3)*

| When | What happens |
|---|---|
| 2 days before the answer-by date | The guardian is emailed **one reminder** (not if the offer was issued less than a day ago). The offer step shows when. |
| The day after the answer-by date | The offer **lapses**: the seat is freed and the guardian is emailed that the offer lapsed. The list shows **Offer lapsed: seat released**. |
| A family has a good reason and asks for more time | Press **Extend with a new link** and pick a new date. It needs a free seat in the class. The old link stops working. |
| The family is not coming | **Withdraw** the application, with a reason. |

### When a seat is freed *(US-J3)*
A seat is freed when an offer is **declined**, **lapses**, or an application holding a
seat is **withdrawn**.

- **Automatic offers on:** the top of the waiting list is offered the seat straight
  away (14 days to answer) and the guardian is emailed. The history says the seat was
  freed and offered automatically.
- **Automatic offers off:** staff issue the next offer themselves, in waiting-list order.

---

## 7. School Admin: confirm enrolment

On the application, at **Placement & enrolment**, the School Admin opens the
**Enroll Student** form. It is filled in from the application. The School Admin then:

1. chooses the **class arm** (for example JSS 1 Gold). The tier, class, child's details
   and primary guardian come from the application and cannot be changed,
2. completes any remaining required fields,
3. confirms enrolment.

The applicant is now a **student**, with an admission number and a class seat.
The **guardian gets a portal account**, and the application shows **Enrolled**.

---

## What the system does by itself

| What | When |
|---|---|
| Marks candidates absent who never started | When the sitting is closed |
| Marks CBT answers | When the candidate submits, or time runs out |
| Reminds guardians about unanswered offers | Hourly check, 2 days before the answer-by date |
| Lapses unanswered offers and frees the seat | Hourly check, the day after the answer-by date |
| Offers a freed seat to the next applicant | Straight away, if the intake has automatic offers on |
| Writes each admission decision to the audit log | After the action is saved |

The hourly job can be switched off with `ADMISSIONS_OFFER_JOB_ENABLED=false`.

---

## Who can do what

| Action | Tenant Admin | School Admin | Registrar | Teacher | Guardian | Candidate |
|---|:-:|:-:|:-:|:-:|:-:|:-:|
| Publish the pipeline | ✔ | | | | | |
| Approve questions | ✔ | | | | | |
| Write or import questions | ✔ | ✔ | ✔ | ✔ | | |
| Open intakes, set seats, register applicants, edit their details | | ✔ | ✔ | | | |
| Build and schedule tests, print slips | | ✔ | ✔ | | | |
| Give an absent candidate a new test date | | ✔ | ✔ | | | |
| Allow a resit, reopen an absence, exempt from the test | | ✔ | | | | |
| Enter paper-test scores | | ✔ | ✔ | ✔ ¹ | | |
| Write the CBT test | | | | | | ✔ |
| Publish results | | ✔ | | | | |
| Issue and extend offers, record payment, print letters | | ✔ | ✔ | | | |
| Accept or decline the offer | | | | | ✔ | |
| Confirm enrolment | | ✔ | | | | |

¹ Teachers, class and subject teachers, the Principal and the Head Teacher.
Questions written by anyone at a school wait for Tenant Admin approval.

## Emails the guardian receives

| When | Email |
|---|---|
| The applicant reaches a stage with **Message the guardian** on | The message set in the pipeline |
| The candidate is added to a scheduled test | Entrance test exam slip |
| The slip is resent | Entrance test exam slip (new code) |
| The candidate is moved to a new date | Entrance test: new date and exam slip |
| A resit is allowed | Entrance test resit: new exam slip |
| Results are published | Entrance test result |
| An offer is issued (by staff or automatically) | Offer of admission, with the private link to answer it |
| A new offer link is sent, or the offer is extended | Offer of admission (new link) |
| 2 days before the answer-by date | Reminder: please answer the offer of admission |
| The answer-by date passes with no answer | Offer of admission lapsed |
| The guardian answers | Offer accepted / Offer declined |
| Any time | Messages written by the school |

In local development, emails are caught by MailHog: http://localhost:8025.

## What goes in the audit log *(US-N1)*
**Where:** Audit Logs, filtered by category.

| Category | Entries |
|---|---|
| Admission Decision | Applicant details changed; offer issued (by staff or automatically), extended, accepted, declined, lapsed; payment marked or removed; application withdrawn; enrolled; intake seats set or changed |
| Entrance Test | Exempted from the test, marked absent, moved to a new date, reopened after an absence, resit allowed, results published (with passed, failed and absent counts) |

Each entry records the school, the person and their role (School Admin, Registrar,
guardian or system), the applicant or paper, and the reason given.
