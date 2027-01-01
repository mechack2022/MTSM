# Parent meetings

A parent books half an hour with a teacher or the school's leaders, and the school confirms it.

## For a parent (Meetings & Appointments)
1. Choose **Book a meeting** and the child it is about.
2. Choose who to meet: the class teacher, one of the child's subject teachers, the counsellor, the Principal or Head Teacher, or **The school's leaders** (the school office).
3. Choose in person, video call or phone call, then one of the free times, and say what it is about.
4. Wait for the answer. If the school suggests another time, **Accept** it or choose **Change** to ask for a different one.

**Change** also has the option to cancel. A confirmed meeting has **Add to calendar**, and a video call has **Join**. Only you see your meetings: the other parent doesn't. You can have 5 waiting for an answer at once.

## For teachers and leaders (Parent Meetings)
- **Teachers** see the meetings asked with them, and a reminder on their Today page.
- **School Admin, Principal and Head Teacher** see every meeting at the school (tick **Only mine** to narrow it) and can answer for a colleague, who is then told by email.

| Choice | When | What it needs |
|---|---|---|
| Confirm | A new request | A link starting with https:// for a video call. The place is optional for one in person |
| Suggest another time | Any time before the meeting | One of the times you are both free. The parent has to accept it |
| Decline | Before it is confirmed | A reason |
| Cancel the meeting | Once confirmed | A reason |
| Share notes | After the meeting | What you agreed. The parent reads it under Earlier meetings |

## The flow

```
Parent asks ──► WAITING ──► CONFIRMED ──► (time passes) ──► DONE ──► notes shared
                 │   ▲          │
     school      ▼   │ parent asks for another time
  suggests a time    │          │
              NEW TIME SUGGESTED┘──► parent accepts ──► CONFIRMED
```

The parent can cancel at any point before the meeting. The school can decline, or cancel one it confirmed. If the time comes before both sides agree, it shows as **Not agreed in time**.

| Step | Who is told |
|---|---|
| Parent asks, changes, accepts or cancels | The teacher by email; the School Admins when it is for the school's leaders |
| School confirms, suggests, declines, cancels or shares notes | The parent by email, unless they turned off **Requests and meetings** in Settings |
| New request | The teacher's Today page. The School Admin's dashboard queue, if it is for the leaders or is for tomorrow and unanswered |
| New time suggested, called off by the school, or confirmed for today or tomorrow | The parent's dashboard |

## Which times are offered
- School days only, from tomorrow, for the next 8 days with a free time. In a holiday these are the first days of the next term.
- Half-hours between the staff start and close times in the attendance settings (07:30 to 16:00 unless changed).
- Not during the teacher's lessons in the timetable, and not when they, or the parent, already have a meeting.
- Break times are offered: the teacher can suggest another time.
- With no timetable for the term, every half-hour of the day is offered.

Two parents can't take the same time: the second is asked to choose another.

## Rules
- Only for a child linked to the parent and still at the school. If the link ends, the parent no longer sees the meeting and the school no longer sees their phone number.
- Staff who are on leave, suspended or gone can't be booked.
- What the parent wants to talk about is never in the email to the school, because it can be private.
- Every action goes in the platform activity log, and the school's answers in its audit log, without what was written.

## Try it
1. Restart the backend, so that it creates the `parent_meetings` table.
2. Sign in as a parent and book the class teacher. See the teacher's email in MailHog.
3. In another browser, sign in as that teacher (or the School Admin), open **Parent Meetings** and suggest another time.
4. Back as the parent, accept it.

## What it doesn't do
- It doesn't create the video call: the teacher pastes a link from Google Meet, Zoom or similar.
- No reminder email the day before.
- Whole-school meetings such as the PTA aren't here: put them in the academic calendar or an announcement.
- A teacher can't block out times they don't want.

## Code
Module `meeting`. Who and when: `MeetingPeople`. Steps: `MeetingRules`. Tests: `FamilyServiceIT`.
