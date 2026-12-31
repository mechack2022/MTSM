# Parent requests

A parent asks their child's school for something and follows it until it is done.

## For a parent (Requests & Applications)
1. Choose what you need: planned absence, early pick-up, change of details, letter, transfer, transport, meal plan or something else.
2. Choose the child, give the dates if it asks for them, and say what you need. A photo of a letter is optional (no PDFs yet).
3. The request gets a number, such as #1001, and goes to **that child's** school.
4. Open it to see each step and the school's answers. You can write back or cancel while it is open.

Only you see your requests: the other parent doesn't. Answers also come by email; turn that off in Settings (**Requests and meetings**).
You can send 10 a day.

## For the school (School Admin, Principal, Head Teacher)
1. **Parent Requests** lists what is waiting for you, longest wait first. The School Admin gets an email for each new one, and sees them in the dashboard queue.
2. Open it and choose: send a message, being handled, approve, done, decline (a reason is needed) or a private note, which the parent never sees.

| Status | Meaning |
|---|---|
| Sent | Nobody has answered yet |
| Being handled | The school is working on it, or asked something |
| Approved | Yes. For an absence or pick-up this is the end; the others still have to be done |
| Done | Finished |
| Declined | No, with the reason |
| Cancelled | The parent cancelled it |

An approved absence or pick-up can be cancelled until its day has passed.

## The flow, step by step

```
Parent sends ──► SENT ──► BEING HANDLED ──► APPROVED ──► DONE
                  │             │               │
                  └─────────────┴───────────────┴──► DECLINED (by the school, with a reason)
                                                └──► CANCELLED (by the parent, from any open step)
```

The school can skip steps, for example approve or finish a new request at once. An absence or early pick-up stops at Approved; it has no Done.

| Step | Who | What happens | Who is told |
|---|---|---|---|
| 1. Send | Parent | Saved as **Sent** under the child's own school, with a number | School Admins by email; the dashboard queue; the To answer tab |
| 2. Message | School | A new request becomes **Being handled** by itself | Parent by email, on their dashboard and with a blue dot |
| 3. Write back | Parent | The request returns to **To answer** | School Admins by email |
| 4. Mark as being handled, no message | School | The parent sees the new step | Parent in the app only, no email |
| 5. Approve, done or decline | School | The new status shows, with the message | Parent by email, on their dashboard and with a blue dot |
| 6. Cancel | Parent | **Cancelled**; the school can read it but no longer answer | School Admins by email, if the school had already acted |
| Private note | School | Kept with the request; whose turn it is doesn't change | Nobody |

- The blue dot goes when the parent opens the request.
- In the School Admin's dashboard queue, a request for today or tomorrow is high priority.
- Once a request is Done, Declined or Cancelled, or an approved day has passed, the parent can't write on it; they send a new one.
- The school's list shows the last 12 months, plus older requests that are still Sent or Being handled.

## Approved absences on the register
1. On an approved day, the learner shows **Absence approved** on the class register and starts as **Excused**, with "Approved by the school (request #1005)" as the reason.
2. The class teacher checks and saves. If the child came after all, they choose Present.
3. If the register was already taken and the learner is marked Absent, **Mark excused** is offered next to them; the teacher then saves.
4. If the parent cancels or the school declines before the register is saved, the learner starts as Present again. A mark already saved stays until someone corrects it.

The class teacher doesn't see why the child is away, because it can be about health. Excused sends no absence email. Closed days have no register, so nothing shows for them.

## Example
1. Halima's mother chooses **Letter or testimonial**, picks Halima and writes "Embassy letter for a UK visa". It becomes #1004 and goes to Halima's school, not her brother's.
2. The School Admin opens it and asks "By what date do you need it?". It is now Being handled, and her mother gets an email.
3. She answers "By 20 January". #1004 is back under To answer.
4. The School Admin adds a private note, "Principal to sign on Monday". Her mother doesn't see it.
5. When the letter is ready, the School Admin chooses **Done** and writes "Ready at the office". Her mother gets an email, and #1004 is finished.

## Rules
- Only for a child linked to the parent and still at the school. If the link ends, the parent no longer sees the request, and the school no longer sees their phone and email.
- Dates start from today and go up to 12 months ahead. One absence covers up to 60 days. An early pick-up needs a time.
- The photo can be JPEG, PNG or WebP, up to 5 MB.
- Decisions go in the school's audit log, and every action goes in the platform activity log, without what was written.

## Try it
1. Restart the backend, so that it creates the `family_requests` and `family_request_entries` tables.
2. Sign in as a parent and send a request. See the School Admin's email in MailHog.
3. In another browser, sign in as that school's School Admin, open **Parent Requests** and answer.
4. Back as the parent, see the answer on the dashboard, open it, and write back or cancel.

## What it doesn't do
- Approving an absence doesn't save a mark by itself: the class teacher confirms it (see *Approved absences on the register*).
- A change of details doesn't change the record: the school edits it on the learner's profile.
- What the parent wrote is never in the email to the school, because it can be about health.

## Code
Module `familyrequest`: `/family/requests` (parents), `/parent-requests` (school). Rules: `RequestRules`. Tests: `FamilyServiceIT`.
