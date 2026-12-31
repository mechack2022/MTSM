# Announcements and parent email choices

## The school's side: `/announcements`
- **Who:** School Admin, Principal and Head Teacher (menu *Announcements*).
- **Write one:** kind (Important, Academic, Fees, Events, General), title, message, who it is for (whole school, sections or classes), *Email it too*, *Pin it to the top*. Before sending, the form says how many parents it reaches and how many of them by email. An announcement that would reach nobody is refused.
- **Read count:** a parent counts as having read it when they open it in the app (or press *Mark all read*). Reading only the email isn't counted.
- **Edit:** kind, title, message and pin. It isn't emailed again, and who it is for can't change. **Withdraw:** parents no longer see it; the row is kept and sent emails can't be taken back.
- Announcements stay in the lists for a year.

## The parent's side: `/family/announcements` and the dashboard
A parent sees the notices of every school their children attend, matched to each child's class **now** (a child who moves class gets the new class's notices). Pinned ones come first.

## Who gets an email
| | |
|---|---|
| Parent wants announcement emails (the default) | Yes |
| Parent turned them off in Settings | Only *Important* ones |
| Login email not sent yet (`login_email_pending`, held back by the learner import) | No, until the school sends their login |

One email per parent, however many children they have. Emails go in the background after saving; `emails_sent` is the number that really went.

## Parent settings: `/family/settings`
Three switches, for all their schools: absence, report cards, announcements (`guardian_settings`; no row = all on). They are respected by the absence email, *Email all* on the class results page (which lists the learners skipped) and announcements. SMS, WhatsApp and app alerts aren't available.

## Code
Backend module `announcement/` (`/api/v1/announcements`, `/api/v1/family/announcements`); choices in `FamilyService.emailChoices` (`GET`/`PUT /family/settings`). Tables: `announcements`, `announcement_reads`, `guardian_settings`. A new kind of parent email needs a column in `guardian_settings`, a row on the Settings page, and a check where it is sent. Tests: `FamilyServiceIT`, `AnnouncementMailTest`.

Not built: attachments, scheduling for later, and notices from the tenant admin or to staff.
