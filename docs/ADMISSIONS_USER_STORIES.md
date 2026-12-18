# User Stories
## Admissions & Entrance Test

Companion to [USER_STORIES.md](USER_STORIES.md). For a step-by-step walkthrough by
role, see [ADMISSIONS_FLOW_GUIDE.md](ADMISSIONS_FLOW_GUIDE.md). This file covers how a child goes
from **applicant** to **enrolled student**: a configurable admission pipeline, an
entrance test (written on paper or on computer), the offer, payment, and enrolment.

Each story has an ID, the *As a / I want / so that* form, acceptance criteria, a
MoSCoW priority, and its status (**Built**, or **Planned** if it is not built yet).

Format reminder: **As a** \<role\>, **I want** \<capability\>, **so that** \<benefit\>.

---

## Key ideas

- **Applicants are not students.** An applicant has no class seat, no admission
  number and no guardian portal account. They become a student only when the
  School Admin confirms enrolment through the Enroll Student form.
- **The tenant sets the pipeline.** The tenant (trust) decides the admission stages
  for all its schools. Three stages are always required: Entrance test, Admission
  offer, and Placement & enrolment.
- **The entrance test is required and its result is final.** Scores are kept per
  subject and add up to a total. Only the total counts against the pass mark;
  there is no minimum per subject. Once results are published, nobody can change them.
- **Questions are objective only.** Single choice, multiple choice and true/false,
  all marked automatically. There are no essays or short-answer questions.
- **Guardians are kept informed by email** during admission (SMS later). They get a
  portal account only when the child is enrolled.

## Roles

| Role | What they do in admissions |
|---|---|
| **Tenant Admin** | Sets the admission pipeline. Owns and approves the shared question bank. |
| **Registrar** | Registers applicants, runs stages, builds and schedules test papers, issues offers, records payment, messages guardians. |
| **School Admin** | Everything the Registrar does, plus **publishing test results** and **confirming enrolment** (only the School Admin can do these two). |
| **Teacher / Principal / Head Teacher** | Enters subject scores for paper tests. |
| **Candidate (applicant)** | Writes a computer-based test at `/exam` with the details on the exam slip. Has no account. |
| **Invigilator** | Enters the centre PIN to start each candidate at a supervised school test. |
| **Guardian** | Receives emails about the application, the exam slip, the result and the offer. |

## The flow at a glance

```mermaid
flowchart LR
  R[Register applicant] --> D[Document review]
  D --> T[Entrance test]
  T -- pass --> O[Admission offer]
  T -- fail / absent --> X[Not admitted]
  O -- accepted --> P[Payment]
  O -- declined --> Y[Declined]
  P --> E[Placement & enrolment]
  E -- School Admin confirms --> S[Student record + guardian account]
```

The default pipeline is shown. Interview and custom stages can be switched on by
the tenant. An application can be **withdrawn** at any open stage.

---

## Epic A — Tenant admission pipeline

### US-A1 — Set the admission stages for all schools *(Must · Built)*
**As a** Tenant Admin, **I want** to choose and order the admission stages,
**so that** every school in the trust admits children the same way.

**Acceptance criteria**
- The first time anyone opens the pipeline, the default stages are shown:
  Document review, Entrance test, Interview (switched off), Admission offer,
  Payment, Placement & enrolment.
- I can rename stages, reorder them, switch optional stages on or off, and add
  custom stages.
- Entrance test, Admission offer and Placement & enrolment cannot be switched off.
- Publishing is blocked, with a clear message, if:
  - the entrance test does not come before the offer,
  - placement & enrolment is not the last stage,
  - a payment stage comes before the offer,
  - a required stage type appears more than once, or
  - a stage has no name.
- Publishing creates a new numbered version. Earlier versions stay visible with
  who published them and when.

### US-A2 — Choose which stages email the guardian *(Should · Built)*
**As a** Tenant Admin, **I want** to set, per stage, whether the guardian is emailed
on entering it and what the message says,
**so that** guardians hear about progress without staff writing each email.

**Acceptance criteria**
- Each stage has a "notify guardian" switch and a message.
- `{child}` and `{school}` in the message are replaced with the child's first name
  and the school name.
- The Admission offer stage uses its message when the offer is issued, not when the
  applicant first reaches the stage.

---

## Epic B — Shared question bank

### US-B1 — Write a question *(Must · Built)*
**As a** Tenant Admin or school staff member, **I want** to add an objective or
true/false question,
**so that** it can be used in entrance tests.

**Acceptance criteria**
- A question has a subject, a tier, a **class** (the class the child is applying for,
  e.g. JSS 2; a JSS 2 test only uses JSS 2 questions), a type (single choice, multiple choice or
  true/false), the question text, options, the correct answer, marks (1–20) and a
  difficulty.
- Saving is blocked, with a clear message, if:
  - there are fewer than 2 or more than 6 options,
  - a true/false question does not have exactly 2 options,
  - a single-choice or true/false question does not have exactly one correct option,
  - a multiple-choice question has no wrong option, or
  - the correct answer is not one of the options.
- A question written by the tenant is approved straight away. A question written
  by a school waits for tenant approval.
- Either can be saved as a draft instead.

### US-B2 — Import many questions from Excel or CSV *(Must · Built)*
**As a** Tenant Admin or school staff member, **I want** to upload a spreadsheet of
questions,
**so that** I do not have to type hundreds of questions one at a time.

**Acceptance criteria**
- I can download an Excel template. It has the columns Subject, Tier, Class, Type,
  Question, Option A–F, Correct Answer, Marks and Difficulty, plus example rows,
  dropdowns and an instructions sheet.
- I can upload an Excel (.xlsx) or CSV file of up to 2,000 rows.
- Before anything is saved I see a preview. Each row is marked as ready, duplicate
  (skipped) or error, with the reason, and I can show only the problem rows.
- How the columns are read:
  - Correct Answer can be letters (`B`, or `A,C`). For true/false it can also be
    "True" or "False".
  - Subjects can be codes or names, and tiers can be common names such as "JSS" or "SSS".
  - Class is required and must belong to the tier. Short forms work: `JSS2`, `SS1`, `P3`, `KG`.
  - If Type is empty, it is worked out from the answer. Marks default to 1 and
    difficulty to Medium.
- A question already in the bank for the same class and subject (same wording), or
  repeated in the same file, is skipped and not
  saved twice.
- Only ready rows are imported. A file with some bad rows still imports the good ones.
- Imported questions follow the same approval rule as US-B1. I can choose to import
  them all as drafts.

### US-B3 — Approve, return or retire questions *(Must · Built)*
**As a** Tenant Admin, **I want** to review questions schools submit,
**so that** only good questions reach entrance tests.

**Acceptance criteria**
- I can approve a pending question, or send it back to draft with a note saying
  what to change (the note is required).
- I can **approve all** questions awaiting approval at once, for every tier or for one
  tier (for example only Junior Secondary). The dialog shows how many are waiting in
  each tier. Questions with no class set are left waiting, and I am told how many.
- I can retire an approved question so it is no longer used, and restore it later.
- Retiring a question does not change results that were already published.

### US-B4 — Edit my school's questions *(Should · Built)*
**As a** school staff member, **I want** to edit questions my school wrote,
**so that** I can fix them before or after review.

**Acceptance criteria**
- I can edit my school's draft and pending questions.
- I cannot edit approved questions (I ask the tenant), questions written by other
  schools, or retired questions (they must be restored first).
- Schools see approved questions plus their own; staff see the correct answers,
  candidates never do.

---

## Epic C — Intakes

### US-C1 — Open an intake *(Must · Built)*
**As a** Registrar or School Admin, **I want** to create an intake for a session
with the tiers it admits and its dates,
**so that** applications are grouped and only accepted while it is open.

**Acceptance criteria**
- An intake has a name, a session (two consecutive years, e.g. 2027/2028), the
  tiers it admits, an opening date, a closing date, and a status
  (draft, open or closed).
- The closing date cannot be before the opening date.
- Only tiers the school offers can be chosen.
- Each intake shows how many applications and test papers it has.

---

## Epic D — Applications

### US-D1 — Register an applicant *(Must · Built)*
**As a** Registrar or School Admin, **I want** to record a short application for a
child,
**so that** their admission can start without creating a student record.

**Acceptance criteria**
- I enter:
  - the intake, tier and class applied for,
  - the child's first name, surname, date of birth and gender,
  - the admission type and previous school (optional),
  - the guardian's name, relationship, phone and email,
  - which documents were received.
- Required fields show our own messages (not the browser's), and the form scrolls
  to the first problem.
- Registration is refused if:
  - the intake is not open,
  - the intake does not admit that tier,
  - the child's age is outside the band for the tier,
  - the phone number is not a valid Nigerian number, or
  - the same child (same name and date of birth) already applied in this intake.
- The application gets a reference such as `ADM-2027-0001` and starts at the first
  pipeline stage. The guardian is emailed a confirmation.
- No student record, admission number or guardian account is created.

### US-D1b — Check the guardian's phone and email up front *(Must · Built)*
**As a** Registrar, **I want** a guardian contact clash reported when I register,
**so that** enrolment does not fail at the very end of the journey.

**Acceptance criteria**
- One phone number belongs to one account. Registering or editing an applicant is
  refused if the guardian phone is used by another account, unless the guardian
  email already has an account in this organisation (a sibling's guardian), which
  is linked at enrolment.
- An email that is deactivated or belongs to another organisation is refused.
- An open application that has a clash (for example the number was used by a new
  staff member later) shows **Fix the guardian's contact details before enrolment**
  with an **Edit details** button.
- The same rule applies when staff are created and when a tenant's contact phone
  changes, before any login is created.

### US-D2 — See every applicant by stage *(Must · Built)*
**As a** Registrar or School Admin, **I want** a list of applicants with a tab per
stage,
**so that** I can see where everyone is and what to do next.

**Acceptance criteria**
- I can filter by intake and tier, and search by name, reference or guardian phone.
- There are tabs for All, each stage, Enrolled, and Not admitted / withdrawn, each
  with a count.
- Each row shows the stage, status, entrance test state or result, and payment.
- Summary tiles show applications, awaiting test result, offers outstanding,
  enrolled, and not admitted / withdrawn.

### US-D3 — Move an applicant to the next stage *(Must · Built)*
**As a** Registrar or School Admin, **I want** to move an applicant on when the
current stage is done,
**so that** the admission progresses in the right order.

**Acceptance criteria**
- The application page shows the stages, the current stage and what to do there.
- The system says why the applicant cannot move on yet:
  - Document review: "Tick all required documents first."
  - Entrance test: the result is not published yet, or the applicant did not reach
    the pass mark.
  - Admission offer: the offer has not been issued, or the guardian's answer has
    not been recorded.
  - Payment: the payment has not been marked as received.
- Passing the entrance test moves the applicant on automatically when results are
  published (see US-G3).
- Entering a stage emails the guardian if that stage is set to notify.

### US-D3b — Correct an applicant's details *(Must · Built)*
**As a** Registrar or School Admin, **I want** to fix mistakes after registering,
**so that** a wrong name, date of birth or guardian email does not follow the child.

**Acceptance criteria**
- **Edit details** on the application opens the register form's fields, filled in:
  the child, the admission type, the previous school and the guardian.
- The **class** can be changed only before the applicant is scheduled for a test,
  exempted or offered a place, and only to a tier the intake admits. After that,
  withdraw and register again.
- The same checks as registering apply: age band for the tier, phone, email, code
  sets, and no second application with the same name and date of birth in the intake.
- Not allowed once the application is closed. An enrolled child is changed on the
  student record.
- The history says which fields changed (for example "Details corrected: date of
  birth, guardian email"), and the audit log records who did it. Saving with no
  change adds nothing.
- If the guardian email changes while an offer is waiting, I am told to send a new
  offer link, because the old one went to the old email.

### US-D4 — Withdraw an application *(Must · Built)*
**As a** Registrar or School Admin, **I want** to close an application with a reason,
**so that** a child who is no longer applying leaves the pipeline but stays on record.

**Acceptance criteria**
- A reason is required.
- The application becomes "Withdrawn" and no further steps can be taken.
- The reason is shown on the application and in its timeline.

### US-D5 — See the full history of an application *(Should · Built)*
**As a** Registrar or School Admin, **I want** a timeline of everything that happened
to an application,
**so that** I can answer questions from guardians and staff.

**Acceptance criteria**
- Every action (registered, documents, stage moves, test, result, offer, payment,
  messages, withdrawn, enrolled) is listed with who did it and when.

---

## Epic E — Entrance test papers

### US-E1 — Create a test paper *(Must · Built)*
**As a** Registrar or School Admin, **I want** to create an entrance test for a class
in an intake,
**so that** applicants for that class can sit it.

**Acceptance criteria**
- A paper has:
  - an intake, a tier and a class, and a name,
  - a mode: computer-based (CBT) or paper,
  - for CBT, where candidates sit: at school (supervised) or remote,
  - a date, start time and duration (10–300 minutes),
  - a pass mark (% of the total), candidate instructions, and whether to shuffle
    question order.
- A new paper starts as a draft.
- Supervised CBT papers get a centre PIN generated by the system. Only the
  Registrar and School Admin can see it.

### US-E2 — Add subjects and questions *(Must · Built)*
**As a** Registrar or School Admin, **I want** to add subjects to the paper and
choose their questions,
**so that** the test covers what the school wants to assess.

**Acceptance criteria**
- Each subject can appear only once on a paper.
- Only approved questions for the paper's class can be picked or drawn. A picked
  question for another class is flagged and blocks scheduling.
- For CBT papers, each subject either:
  - uses **chosen questions** from the approved bank (their marks add up), or
  - **draws at random** a set number of approved questions per candidate, each worth
    the same marks.
- For paper tests, each subject has a maximum mark that teachers score against.
- Changes are kept until I press **Save changes**, and I can discard them.
- The paper shows its total marks.

### US-E3 — Schedule a paper only when it is ready *(Must · Built)*
**As a** Registrar or School Admin, **I want** the system to tell me what is
missing before I schedule a paper,
**so that** no candidate gets an incomplete test.

**Acceptance criteria**
- A "Ready to schedule?" list shows the problems, for example: no subjects, a
  subject with no questions, a chosen question that is not approved or is for
  another class, or a random draw that asks for more questions than the bank has
  for that class.
- **Schedule paper** is available only when the list is empty and changes are saved.
- Once scheduled, the paper's settings and questions are locked so every candidate
  writes the same test.
- A scheduled paper can go back to draft only while it has no candidates.

### US-E4 — Schedule candidates and email exam slips *(Must · Built)*
**As a** Registrar or School Admin, **I want** to add applicants to a scheduled paper,
**so that** they know when and how to sit the test.

**Acceptance criteria**
- Applicants at the entrance-test stage for the paper's intake, tier and class, who
  are not yet scheduled, are offered for selection.
- Each candidate gets a candidate number (e.g. `JSS1-0001`). For CBT papers they
  also get a one-time 8-character access code.
- Questions for random-draw subjects are drawn for each candidate when they are
  scheduled.
- The guardian is emailed an exam slip with the date, time, candidate number and,
  for CBT, the access code.
- I can schedule a candidate from the paper or from the application page.

### US-E5 — Resend an exam slip *(Should · Built)*
**As a** Registrar or School Admin, **I want** to send a candidate a new exam slip,
**so that** a lost or leaked access code can be replaced.

**Acceptance criteria**
- Resending creates a new access code, and the old one stops working.
- Resending also clears a lock caused by wrong centre PINs.
- If the candidate is in the middle of the test, they are signed out and sign in
  again with the new code. Their saved answers and deadline are kept.

### US-E6 — Mark a candidate absent *(Must · Built)*
**As a** Registrar or School Admin, **I want** to mark a candidate who did not come
as absent,
**so that** results can be published for everyone else.

**Acceptance criteria**
- Only a candidate who has not started can be marked absent.
- When a CBT sitting is closed, everyone who never started is marked absent
  automatically.

---

## Epic F — Writing a computer-based test (`/exam`)

### US-F1 — Sign in with the exam slip *(Must · Built)*
**As a** candidate, **I want** to sign in with my candidate number and access code,
**so that** I can write my test without an account.

**Acceptance criteria**
- Sign-in works only while the school has the sitting open.
- At a supervised school test, the invigilator must also enter the centre PIN.
  After 5 wrong PINs the candidate is locked out until staff resend the slip.
- Clear messages are shown for a wrong code, a paper test, a closed sitting, or a
  test already submitted.
- The sign-in is kept for the browser tab, so a page refresh does not log the
  candidate out.

### US-F2 — Read the instructions before starting *(Must · Built)*
**As a** candidate, **I want** to see the number of questions, the time allowed, the
subjects and the instructions,
**so that** I know what to expect before the clock starts.

**Acceptance criteria**
- No questions are shown before I press **Start test**.
- The timer starts only when I press Start.

### US-F3 — Answer questions with my work saved *(Must · Built)*
**As a** candidate, **I want** each answer saved as I choose it,
**so that** I lose nothing if the computer or network has a problem.

**Acceptance criteria**
- I can move between questions, see which are answered, and flag questions to review.
- Each answer is saved to the server as soon as I choose it. If a save fails, I am
  told and can try again.
- Correct answers are never sent to the browser.
- After signing in again, my saved answers are still there.

### US-F4 — Stay within the time allowed *(Must · Built)*
**As a** school, **I want** the time limit enforced by the server,
**so that** no candidate gets extra time.

**Acceptance criteria**
- The deadline is fixed by the server when the candidate starts. Changing the
  computer's clock does not change the time left.
- When time runs out the test is submitted automatically.
- The server refuses answers after the deadline (with a 30-second grace period for
  network delay) and submits the test itself.

### US-F5 — Record leaving the test page *(Should · Built)*
**As a** school, **I want** to know when a candidate leaves the test page,
**so that** possible cheating can be reviewed.

**Acceptance criteria**
- Each time the candidate switches tab or leaves the page, it is counted, and the
  candidate sees a warning.
- Staff see the count per candidate on the paper's Candidates tab.

### US-F6 — Submit the test *(Must · Built)*
**As a** candidate, **I want** to submit when I have finished,
**so that** my test is handed in.

**Acceptance criteria**
- Before submitting I am told how many questions are unanswered and how many
  answers are not saved yet.
- After submitting I cannot change my answers. I see a thank-you message, but not
  my score.

---

## Epic G — Marking and results

### US-G1 — Run and close a CBT sitting *(Must · Built)*
**As a** Registrar or School Admin, **I want** to open the sitting at test time and
close it afterwards,
**so that** candidates can only write during the test.

**Acceptance criteria**
- **Open sitting** is possible only for scheduled CBT papers that have candidates.
- While open, the centre PIN is shown to staff for the invigilators.
- **Close sitting** submits everyone still writing with their saved answers and
  marks everyone who never started as absent.

### US-G2 — Enter scores for a paper test *(Must · Built)*
**As a** teacher, Principal or Head Teacher, **I want** to enter each candidate's
score per subject,
**so that** paper tests are marked in the system.

**Acceptance criteria**
- Scores can be entered only after the paper is marked as written (closed), and
  before results are published.
- A score must be a whole number from 0 to the subject's maximum. Scores for absent
  candidates cannot be entered.
- Each score saves when I leave the box. The total and percentage update.
- A candidate counts as marked when every subject has a score.

### US-G3 — Publish final results *(Must · Built)*
**As a** School Admin, **I want** to publish the results of a paper,
**so that** every candidate gets a final outcome and moves on or out of the pipeline.

**Acceptance criteria**
- Only the School Admin can publish, and I must type `PUBLISH` to confirm.
- Publishing is possible only when the paper is closed and every candidate is
  either fully marked or absent.
- Before confirming I see how many will pass, fail and be absent.
- On publishing:
  - candidates at or above the pass mark move to the next stage,
  - candidates below it, and absent candidates, become **Not admitted**,
  - every guardian is emailed the outcome.
- Published results are **final**. They cannot be changed by anyone, and are shown
  with a lock on the paper and on each application.
- Until results are published, staff see provisional scores, and the candidate and
  guardian see nothing.

---

## Epic H — Offer, payment and enrolment

### US-H1 — Issue the admission offer *(Must · Built)*
**As a** Registrar or School Admin, **I want** to issue an offer to an applicant who
passed,
**so that** the guardian can accept or decline the place.

**Acceptance criteria**
- An offer can be issued once, at the Admission offer stage, with an answer-by date
  (default 14 days, at most 90).
- The guardian is emailed the offer with a private link. The link is not stored in the
  message history staff can read.
- I do not answer for the guardian. I see **Waiting for the guardian**, the answer-by date,
  and any wrong date-of-birth attempts. I can send a new link, and the old one stops working.
- Fallback: if the guardian cannot use the link, I can record their answer, but I must
  say how they gave it. The history shows it was recorded by staff.
- Declined closes the application.

### US-H1b — Guardian accepts or declines online *(Must · Built)*
**As a** guardian with no account, **I want** to answer the offer from the email,
**so that** the school knows I accepted, without phoning or visiting.

**Acceptance criteria**
- The private link opens a page showing the school, the child, the class and the intake.
- I confirm with the child's date of birth, then accept or decline (with an optional reason).
- The link works once, expires at the end of the answer-by date, and locks after 5 wrong
  dates of birth.
- I get a confirmation email. The school sees "Offer accepted by the guardian online"
  and the time, on the applicant list, the application and the enrolment form.

### US-H2 — Record payment *(Must · Built)*
**As a** Registrar or School Admin, **I want** to mark the admission payment as
received, with an optional reference,
**so that** the applicant can move to enrolment while there is no fees module.

**Acceptance criteria**
- I can mark it paid with a note (e.g. a bank transfer reference). The page shows
  who marked it and when.
- I can undo the mark if it was a mistake.

### US-H3 — Confirm enrolment *(Must · Built)*
**As a** School Admin, **I want** to enrol an applicant who has accepted the offer,
**so that** they become a student with a class, an admission number and a guardian
portal account.

**Acceptance criteria**
- **Confirm enrol** is available only to the School Admin, at Placement &
  enrolment, for an accepted offer.
- It opens the Enroll Student form filled in with the child's and guardian's
  details from the application, locked: the server rejects any change to the child, the
  class admitted into or the primary guardian. I choose the class arm and complete the rest.
- Saving creates the student, the admission number and the guardian account, and
  marks the application **Enrolled**, all at once. If saving fails, nothing changes.
- The server refuses it if the application is not ready, is already enrolled, or
  the tier on the form differs from the one applied for.
- The application then links to the student profile.

---

## Epic I — Guardian communication

### US-I1 — Email the guardian at key moments *(Must · Built)*
**As a** guardian, **I want** emails when the application is received, when the test
is scheduled, when the result is out and when an offer is made,
**so that** I know what is happening without calling the school.

**Acceptance criteria**
- Emails go to the guardian's email from the application.
- Each email is listed on the application with its status: sent, waiting
  ("queued") or not delivered.
- An email that fails to send does not undo the action that caused it.

### US-I2 — Send the guardian a message *(Should · Built)*
**As a** Registrar or School Admin, **I want** to write to the guardian from the
application,
**so that** I can ask for documents or share information.

**Acceptance criteria**
- A subject and message are required.
- The message is emailed and kept on the application.

### US-I3 — Send SMS as well as email *(Could · Planned)*
**As a** guardian without reliable email, **I want** admission updates by SMS,
**so that** I do not miss them.

**Acceptance criteria**
- When an SMS provider is set up, the same messages can also go to the guardian's
  phone, and their status is shown like emails.

## Epic J — Seats and the waiting list

### US-J1 — Set seats per class for an intake *(Should · Built)*
**As a** School Admin or Registrar, **I want** to set how many seats each class has in
an intake,
**so that** we never offer more places than we can take.

**Acceptance criteria**
- In the intake dialog, each class of the tiers the intake accepts has an optional seat
  number (0 to 5000). A blank class has no limit.
- A seat is taken by an applicant who **accepted** or is **enrolled**, and by an
  **offer still waiting for an answer**. A lapsed offer does not take a seat.
- Each intake card shows, per class with a limit: seats taken out of the total, free
  seats and how many applicants are waiting.
- A seat change is written to the audit log.

### US-J2 — Wait for a seat, ranked by score *(Should · Built)*
**As a** Registrar, **I want** applicants who passed to wait on a list ranked by score,
**so that** the best-placed applicant gets the next free seat.

**Acceptance criteria**
- The waiting list for a class is the applicants at the Admission offer stage with no
  offer yet. The highest test score comes first; equal scores go by date applied.
  Exempt applicants (no score) come after the scored ones.
- The applicant list shows **Waiting list #N**. The application's offer step shows the
  class's seats and the applicant's place in the queue.
- When the class is full, **Issue offer** is turned off and the server refuses it
  with a message saying the applicant stays on the waiting list.

### US-J3 — Offer freed seats automatically *(Could · Built)*
**As a** School Admin, **I want** a freed seat to go straight to the next applicant,
**so that** places are filled without someone watching the list.

**Acceptance criteria**
- The intake has an **Offer freed seats automatically** switch (off by default).
- When it is on and a seat is freed (an offer declined, an offer that lapsed, or an
  application withdrawn while holding a seat), the top of the waiting list is offered
  the seat with the usual 14-day answer-by date, and the guardian is emailed the link.
- The application's history says the seat was freed and offered automatically.
- When it is off, staff issue the offer themselves, in waiting-list order.

## Epic K — Offers that run out

### US-K1 — Remind the guardian before the offer runs out *(Should · Built)*
**As a** guardian, **I want** a reminder before the answer-by date,
**so that** my child does not lose the place because I forgot.

**Acceptance criteria**
- A job runs every hour. Two days before the answer-by date, the guardian is emailed
  one reminder, unless the offer was issued less than a day ago.
- The offer step shows when the reminder was sent.

### US-K2 — Lapse an unanswered offer *(Must · Built)*
**As a** School Admin, **I want** an offer with no answer by its date to lapse,
**so that** the seat goes back to the waiting list.

**Acceptance criteria**
- The day after the answer-by date, the offer is marked lapsed: the seat is freed, the
  guardian is emailed, and the history and audit log record it (by the system).
- The applicant list shows **Offer lapsed: seat released**. Lapsed offers are not
  counted as outstanding offers.
- If automatic offers are on, the freed seat is offered to the next applicant (US-J3).

### US-K3 — Extend a lapsed offer *(Should · Built)*
**As a** Registrar, **I want** to give a guardian more time after the offer lapsed,
**so that** a family with a good reason is not shut out.

**Acceptance criteria**
- **Extend with a new link** sends a new link with a new answer-by date. The old link
  stops working.
- It is refused if every seat in the class has been taken since.
- The history reads "Offer extended" and the audit log records who did it.

## Epic L — New test dates, resits and exemptions

### US-L1 — Give an absent candidate a new test date *(Must · Built)*
**As a** Registrar, **I want** to move a candidate to another paper,
**so that** a child who was ill or could not come can still write the test.

**Acceptance criteria**
- **New test date** (on the application, or **New date** on the paper's Candidates tab)
  works for a candidate who is scheduled or absent, before results are published.
- I pick another scheduled paper for the same intake and class, and must give a reason.
- The candidate gets a new candidate number and access code, and new questions are
  drawn. The guardian is emailed the new exam slip; the old slip stops working.
- The earlier attempt stays on the record (paper, number, status, reason, who, when)
  under **Earlier attempts**.
- If the application was already closed as **Not admitted** for absence, only the
  School Admin can reopen it this way (**Reopen for a new date**).

### US-L2 — Allow a resit *(Should · Built)*
**As a** School Admin, **I want** to let a candidate write the test again,
**so that** a power or network failure does not decide a child's admission.

**Acceptance criteria**
- Only the School Admin can allow a resit, only for a candidate who has submitted, and
  only before the paper's results are published.
- A reason is required. The earlier answers and scores are kept with the earlier
  attempt; the new paper starts clean.
- A candidate who is writing at the moment cannot be moved.

### US-L3 — Exempt a transfer or direct-entry applicant from the test *(Should · Built)*
**As a** School Admin, **I want** to let an applicant skip the entrance test,
**so that** transfers with good records, siblings or staff children are not tested
again.

**Acceptance criteria**
- At the entrance test stage, before a result, I choose why: **transfer with previous
  results**, **sibling of a current student**, **child of a staff member** or
  **other**, and must give the reason and evidence.
- Refused for a candidate who has started or written the test (absent is allowed).
- The applicant moves to the next stage. The application shows an **Exempt** card in
  place of the result; the list shows **Exempt**.
- Exempt applicants are not offered as candidates for papers, are skipped when results
  are published, and come after scored applicants on the waiting list.

## Epic M — Printing

### US-M1 — Print the admission letter *(Should · Built)*
**As a** Registrar, **I want** a printable letter for an offered applicant,
**so that** families who want paper, or need it for records, can have it.

**Acceptance criteria**
- **Admission letter** on the application (offered, accepted or enrolled, not lapsed)
  opens an A4 letter in a new tab: school letterhead, reference, date, guardian, child,
  class and session, the answer-by date if still open, and a signature line for the
  head of school.
- It prints only what the school has on record. No fees are made up.
- **Print or save as PDF** prints the letter without the toolbar.

### US-M2 — Print exam slips *(Should · Built)*
**As a** Registrar, **I want** to print exam slips,
**so that** candidates without email still get their details.

**Acceptance criteria**
- **Exam slip** on the application prints one slip; **Print slips** on a paper's
  Candidates tab prints every candidate still to write it, one per page.
- A slip shows the candidate number, the access code (computer-based tests only), the
  test, date, start time, duration, format and where, plus the paper's instructions.

## Epic N — Audit log

### US-N1 — Record admission decisions in the system audit log *(Must · Built)*
**As a** School Admin or Tenant Admin, **I want** admission decisions in the audit log,
**so that** we can show who decided what, and when.

**Acceptance criteria**
- These are written under **Admission Decision**: offer issued, extended, accepted or
  declined (by staff or the guardian), lapsed (by the system), payment recorded,
  withdrawn, enrolled, and seat changes on an intake.
- These are written under **Entrance Test**: exemptions, absences, new dates, resits
  and results published (with passed, failed and absent counts).
- Each entry has the school, the person and role (School Admin, Registrar, guardian or
  system), the applicant or paper, and the reason given.
- An entry is written only after the action is saved, and a failure to write it never
  undoes the action.

---

## Not built yet / known gaps

- **SMS** is not sent; there is no SMS provider yet (US-I3).
- **Registrar role:** the permission rules include it, but Registrar user accounts
  are not fully set up in Keycloak yet.
- **Fees:** payment is a manual tick until a fees module exists.
- **Online application by guardians:** applications are entered by school staff
  only. A public application form is a possible later story.
- **Document uploads:** documents are ticked as received, not uploaded.
- **Waiting list order** is by score only. Other rules (such as siblings first) are
  not built.
- **Lapse and reminder timing** run on the hourly job, so a lapse can show up to an
  hour after midnight. The reminder is always 2 days before; it is not configurable yet.
- **Printed letter** has no school logo or crest yet (schools have no logo upload).
- **Questions without a class:** questions saved before classes were added show as
  "No class set" and cannot be used until someone edits them and picks a class.

## Suggested test order

1. Tenant Admin publishes the pipeline (Epic A) and approves or imports questions (Epic B).
   A ready-made file is `docs/samples/admission-questions-by-class.xlsx`
   (558 questions, Nursery 1 to SSS 3).
2. School opens an intake (C) and registers an applicant (D1).
3. Tick documents and move to the entrance test (D3).
4. Create, fill and schedule a CBT paper (E1–E3), and schedule the applicant (E4).
5. Open the sitting, write the test at `/exam` with the slip details from MailHog
   (http://localhost:8025) (F), then close the sitting (G1).
6. Publish the results as the School Admin (G3).
7. Issue the offer, record acceptance and payment (H1–H2), then confirm enrolment (H3).
8. Set **seats** of 1 for JSS 1 on the intake with automatic offers on, pass two
   applicants, offer the first, then decline it: the second gets the offer (J).
   Set an offer's answer-by date in the past to watch it lapse on the next hourly run,
   then **Extend with a new link** (K).
9. Mark a candidate absent and give a **New test date**; exempt another as a transfer
   (L). Print a letter and the slips (M), and check **Audit Logs** (N).
10. Repeat with a paper test to try score entry (G2), and with a failing or absent
   candidate to see **Not admitted**.
