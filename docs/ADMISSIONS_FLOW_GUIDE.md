# Admissions Flow Guide
## From tenant set-up to an enrolled student

This guide walks through admission in the order things happen. Each part covers
one person: what they do, where in the app, and what happens next.

The rules behind each step are in [ADMISSIONS_USER_STORIES.md](ADMISSIONS_USER_STORIES.md).

| # | Who | Does what |
|---|---|---|
| 1 | Tenant Admin | Sets the admission stages and fills the shared question bank |
| 2 | School Admin / Registrar | Opens an intake, registers applicants, builds the entrance test |
| 3 | Guardian | Receives the exam slip and every update by email |
| 4 | Candidate (the child) | Writes the computer-based test at `/exam` |
| 5 | School Admin / Registrar | Closes the test, publishes results, makes offers |
| 6 | Guardian | Accepts the offer and pays |
| 7 | School Admin | Confirms enrolment: the applicant becomes a student |

```mermaid
sequenceDiagram
  participant TA as Tenant Admin
  participant SA as School Admin / Registrar
  participant G as Guardian
  participant C as Candidate
  TA->>TA: Publish pipeline, approve or import questions
  SA->>SA: Open intake, register applicant, check documents
  SA->>SA: Build and schedule the test paper for the class
  SA->>G: Email: exam slip (candidate number + access code)
  C->>C: Sign in at /exam and write the test
  SA->>SA: Close sitting, publish results
  SA->>G: Email: result, then offer of admission
  G->>SA: Accepts offer and pays
  SA->>SA: Confirm enrolment
  SA->>G: Guardian portal account created
```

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
   published version. Earlier versions are kept under **Published versions**.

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
  once, press **Approve all** and choose All tiers or one tier. Retire a question to stop it being
  used.

> Only **approved** questions can go into a test.

---

## 2. School Admin or Registrar: before the test

### 2a. Open an intake
**Where:** Admissions → **Intakes** (`/admissions/intakes`)

Create the intake for the session (for example 2027/2028). Give it the tiers it
admits, an opening date and a closing date. Applicants can only be registered
into an open intake.

### 2b. Register each applicant
**Where:** Admissions → **Register Applicant** (`/admissions/new`)

Enter the child's details, the tier and class they are applying for, and the
guardian's name, phone and **email**. The email matters: everything the guardian
receives goes there.

The applicant now appears in Admissions → **Applicant Pipeline**
(`/admissions-enrollment`). Open one to see their stages, history and messages.

### 2c. Check documents
On the application page, tick each document as received (birth certificate,
last report card and so on). Then move the applicant to **Entrance test**.

### 2d. Build the entrance test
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
   this intake and class.

When a candidate is added to a scheduled paper, the guardian is emailed the
**exam slip** automatically.

> The centre PIN of a supervised paper is shown only to the Registrar and School
> Admin. Give it to the invigilator on the day, not to candidates.

---

## 3. Guardian: receive the exam slip

The guardian needs no account during admission. They receive emails. The
**Entrance test exam slip** email contains:

- the test name, date, start time and duration,
- where to sit it: at the school (arrive 30 minutes early with the slip), or
  online from home on the exam page,
- the **candidate number**,
- the **access code**, for computer-based tests only.

If the slip is lost, the school can press **Resend slip (new code)** on the Candidates tab.
This issues a **new access code**, and the old code stops working.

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
over. Use **Mark absent** for candidates who did not come.

### 5b. Check and publish results
CBT answers are marked automatically. For paper tests, teachers enter the scores
first. Each candidate's result is the total across subjects, compared with the
pass mark.

Only the **School Admin** can **publish** results. Publishing asks them to type a
confirmation, because **published results are final** and nobody can change them.

On publishing:
- the guardian is emailed the **Entrance test result**,
- candidates who passed move to **Admission offer**,
- candidates who failed or were absent are marked **Not admitted**.

### 5c. Issue the offer
On the application, choose the date the guardian **must answer by** (14 days unless
you change it), then press **Issue offer**. The guardian is emailed the offer with a
**private link**.

The school does not accept for the guardian. While waiting, the application shows
**Waiting for the guardian** and the answer-by date. If the link expires or is locked,
press **Send a new link**. The old link stops working.

---

## 6. Guardian: accept the offer, then pay

The guardian still has no account. They answer from the offer email:

1. Open the private link (`/admission-offer/…`).
2. Enter the child's **date of birth** to confirm it is them.
3. Press **Accept the offer** or **Decline the offer** (with an optional reason).

The link works once, expires at the end of the answer-by date, and locks after 5
wrong dates of birth. The guardian is emailed a confirmation. The application then shows,
for example, **"Offer accepted by the guardian (Ada Okafor) online, 13 Dec 2026 10:44"**,
in the applicant list, on the application and on the enrolment form.

- **Accepted:** staff move the applicant on to **Payment**.
- **Declined:** the application is closed as declined.

**Guardian cannot use the link** (no email, answered in person or in writing): on the
application, open "Guardian cannot use the link?", choose their answer and write how they
gave it. The history shows it was recorded by staff, with your name and note.

The school ticks payment as received when the fees are paid. Online payment comes
later, with the fees module.

The school can message the guardian at any stage from the application page. Every
message is kept in the application's history.

---

## 7. School Admin: confirm enrolment

On the application, at **Placement & enrolment**, the School Admin opens the
**Enroll Student** form. It is filled in from the application. The School Admin then:

1. chooses the **class arm** (for example JSS 1 Gold). The tier, class, child's details and
   primary guardian come from the application and cannot be changed,
2. completes any remaining required fields,
3. confirms enrolment.

The applicant is now a **student**, with an admission number and a class seat.
The **guardian gets a portal account**, and the application shows **Enrolled**.

---

## Who can do what

| Action | Tenant Admin | School Admin | Registrar | Teacher | Guardian | Candidate |
|---|:-:|:-:|:-:|:-:|:-:|:-:|
| Publish the pipeline | ✔ | | | | | |
| Approve questions | ✔ | | | | | |
| Write or import questions | ✔ | ✔ | ✔ | ✔ | | |
| Open intakes, register applicants | | ✔ | ✔ | | | |
| Build and schedule tests | | ✔ | ✔ | | | |
| Enter paper-test scores | | ✔ | ✔ | ✔ ¹ | | |
| Write the CBT test | | | | | | ✔ |
| Publish results | | ✔ | | | | |
| Issue offers, record payment | | ✔ | ✔ | | | |
| Confirm enrolment | | ✔ | | | | |
| Receive emails | | | | | ✔ | |

¹ Teachers, class and subject teachers, the Principal and the Head Teacher.
Questions written by anyone at a school wait for Tenant Admin approval.

## Emails the guardian receives

| When | Email |
|---|---|
| The applicant reaches a stage with **Message the guardian** on | The message set in the pipeline |
| The candidate is added to a scheduled test | Entrance test exam slip |
| The slip is resent | Entrance test exam slip (new code) |
| Results are published | Entrance test result |
| An offer is issued | Offer of admission, with the private link to answer it |
| A new offer link is sent | Offer of admission (new link) |
| The guardian answers online | Offer accepted / Offer declined |
| Any time | Messages written by the school |

In local development, emails are caught by MailHog: http://localhost:8025.
