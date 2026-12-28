# Learner Import Guide
## Many learners, in any of the school's classes, from one CSV file

**Where:** Learner Directory › **Import Learners**. **Who:** School Admin, Principal, Head Teacher.
One file is for one school (the school you are signed in to) and can fill every class.

---

## 1. The steps

1. **Choose a file**, or first **Download the sample file**: it is built from your own classes, with a
   pair of siblings sharing one parent.
2. **Check.** Every row is read and its problems listed; nothing is saved. Rows show *Ready* or
   *Needs fixing*. **Problems as CSV** downloads the list to fix in Excel.
3. **Import.** Each ready row is enrolled exactly as with *Enrol New Learner* (same rules, admission
   numbers, class counts, history), and its guardians are linked. A row that fails never stops the others.

Learners join the **current session**, in the term running today (in a holiday: the term just
ended; before the first term: the first term), placed in their class from that term's first day.
No current session = the import is refused with who must start one.

## 2. The columns

| Column | Required | Notes |
|---|---|---|
| First name, Surname, Gender, Date of birth | Yes | Dates as 2014-03-21 or 21/03/2014. Age must fit the class's tier |
| Class | Yes | The arm's name as on Configure Streams, e.g. *JSS 1 Gold* (spaces and case don't matter). Must be active and have room, counting earlier rows of the file |
| Admission number | Yes for an existing learner | The number the school already gave them; unique in the school and the file |
| Joining route | | Empty = **Existing learner** (MIGRATED). Or Transfer, Government placement, Returning, Special placement (needs a *Joining note*). Other routes may leave the number empty: one is generated. Applicants come from Admissions, never an import |
| Start date | | **Existing learners only**: the day they started in the class, earlier this term (from the term's first day to today). Their registers and figures start then, so earlier days can be filled in. Empty = the import day. Any other route with a start date is refused |
| Admission type, Nationality, Residential address | Yes | Code list values by label or code (*Fresh Intake*, *Nigerian*) |
| State of origin, LGA | Nigerian learners | By name, e.g. *Lagos*, *Ikeja* |
| Residency, Transport | Not Early Years | *Day* learners need a transport mode |
| Department | SSS | Science, Commercial, Arts / Humanities, Technical |
| Attendance schedule | Early Years | Full Day or Half Day |
| Guardian email, Guardian relationship | Yes | Siblings: use the same email, one parent account covers them |
| Guardian first name, surname, phone | New parents | Leave empty when the email already has a parent account: they come from it |
| Guardian 2 … (same five columns) | | Optional second guardian |
| NIN, Religion, Blood group, Genotype, Emergency phone/relationship, Medical notes | | Optional |
| Different child | | *Yes* for twins or namesakes: same name and date of birth as a learner already in the school (or an earlier row) |

## 3. Guardian logins: held back unless ticked

The footer has **Email guardians their login now**, **unticked by default**:

| Box | What happens |
|---|---|
| Unticked (default) | Learners are enrolled and guardians linked. A new parent's account (login) is made but **nobody is emailed**, not even the "a child was linked to your account" note to an existing parent |
| Ticked | Each new parent is emailed their login as their row is added, as at enrolment |

A parent with several children in the file has one account and gets one email.

**Sending the held-back logins later**

- **Learner Directory banner**: "N parents haven't been sent their login yet" › **Send guardian logins**.
  Pick everyone, a class (class filter + *Tick JSS 1 Gold*) or single learners; the footer counts the
  parents to email. Each parent gets one email, however many of their children are picked.
- **A learner's profile**: the guardian shows *Login not sent* and **Send login email**.

Sending gives the parent a new temporary password in the usual verification email, then the badge
goes. A parent who already got theirs is skipped (*Already had theirs*).

## 4. Fixing and re-importing

Fix the *Needs fixing* rows and import **just those rows** again. A row already enrolled is refused
the second time (its admission number is taken, or it matches a learner with the same name and date
of birth), so nobody is enrolled twice. If a second guardian couldn't be added, the row says so in
amber: add them on the learner's profile.

## 5. What goes in the records

- Each learner's history: *Enrolled into JSS 1 Gold (session, term) · Existing learner…*; the second
  guardian: *Added … as guardian (new account, login not emailed yet)*; later *Login emailed to guardian …*.
- The audit log: *Learners imported from a file* (how many, failures, whether logins were emailed).

## API (for developers)

| Method | Path | Who | What |
|---|---|---|---|
| POST | `/api/v1/students/import` (multipart `file`, `check=true` saves nothing, `sendGuardianLogins`) | SA, P, HT | `StudentImportService`: up to 500 rows, 3 MB |
| POST | `/api/v1/students/guardian-logins/send` `{ studentIds }` | SA, P, HT | `StudentGuardianService.sendPendingLogins` → `{ sent, alreadyHad, failed }` |

Held-back logins: `users.login_email_pending` (true until sent; `GuardianAccountService.findOrCreate(…, sendEmail=false)`,
`sendLogin`). Guardian summaries carry `loginPending`. Tests: `StudentImportServiceTest`, `GuardianLoginHoldTest`.
