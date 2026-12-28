# Timetable and teaching load

How a school sets how many periods each subject gets, keeps every teacher within their weekly limit, and builds a clash-free timetable.

## 1. The pieces, in order

| Step | Where | Who |
|---|---|---|
| 1. Periods a week per subject | Subjects Offered (school-wide), then **Subjects per Class** (per class level) | School Admin |
| 2. Teaching limit | Teaching Assignments (school limit; a teacher's own limit under *By teacher*) | School Admin (school limit); School Admin, Principal, Head Teacher (a teacher's own) |
| 3. Who teaches what | Teaching Assignments | School Admin, Principal, Head Teacher |
| 4. School day per section | Timetable › School day | School Admin, Principal, Head Teacher |
| 5. Build, adjust, publish | Timetable | School Admin, Principal, Head Teacher |
| 6. My timetable | My Timetable (`/teacher/timetable`) | Every teacher, once published |

## 2. Periods a week

- A subject has the school's periods a week (Subjects Offered, else the group's default).
- A **class level** can have its own number (e.g. JSS 3 Maths 6 while JSS 1 has 5): on Subjects per Class, type it in the box next to a subject the level takes. Every arm of the level shares it. Empty means the school's number. Range 1–20.
- Stored on `class_subjects.periods_per_week` (null = school's). `ClassSubjectService.periodsOf` gives the number in use. Teaching loads, the timetable and the level's weekly total all use it.

## 3. Teaching limit (enforced)

- The school's limit is `schools.max_teacher_periods` (null = 30, range 5–60). A teacher may have their own (`staff.max_periods_per_week`, 1–60; null = the school's).
- **Assigning a subject that takes a teacher past their limit is refused**, e.g. *"Wale Teacher already teaches 28 of their 30 periods a week; JSS 2 Gold Mathematics adds 5 (33). Give it to another teacher, take something off them, or raise their limit."* Re-assigning a subject the teacher already has doesn't count it twice.
- The teacher picker shows each teacher's `periods/limit` and marks the ones who are **full** (can't be picked).
- **Copy from the previous term** skips any copy that would take a teacher past their limit.
- A teacher's own limit can't be set below what they already teach this term. Lowering the **school** limit is allowed: teachers already above it keep their classes, show amber ("over their limit"), and can't be given more.
- Endpoints: `PUT /teaching-assignments/limits/school {maxPeriods}` (School Admin), `PUT /teaching-assignments/limits/staff/{staffId} {maxPeriods|null}` (leaders).

## 4. School day (bell schedule)

- Each section the school offers has its own day: rows of **lesson periods** and **breaks**, each with a start and end, the same every school day (`timetable_periods`) unless a day has its own.
- **A different day (e.g. a short Friday):** in the section's card, *+ Different day* › Friday starts from a copy of the usual day; change the times, breaks (e.g. Jumu'ah prayer) and number of periods, then save. Each section has its own. Stored as rows with `day_of_week` set (null = the usual day); `TimetablePeriod.on(rows, day)` gives a day's rows. Changing the usual day never touches a different day.
  - The first save moves that day's lessons over by place (the 3rd lesson stays the 3rd); lessons past the end of a shorter day come off. Build again to place them on other days.
  - *Make Friday the same as the usual day* deletes its own times and moves the lessons back by place.
  - The grid by class and the parents' week show a different day apart, with its own times.
- School days of the week: Monday–Friday by default; Saturday can be added (`schools.timetable_days`).
- Rules: at least one lesson period; a lesson period is 20–120 minutes; rows in time order without overlapping.
- Editing keeps lessons by place (period 3 stays period 3). Lessons in a removed period, a period turned into a break, or a day taken away are removed from the timetable.
- "Start from a typical day" fills 8 lessons (40 minutes; 35 for Early Years and Primary) with a short and a long break.

## 5. Building the timetable

`POST /timetable/terms/{termId}/generate` places every subject of every class arm for its periods a week, from the teaching assignments.

**Never broken:**
- A class has one lesson at a time.
- **A teacher is never in two lessons at once.** This is checked by clock time, so a teacher in JSS and Primary (different bells) can't be double-booked when the periods overlap.
- A subject gets no more lessons than its periods a week.

**Aimed for:** a subject spread across the week (5 periods → one a day), a teacher's lessons spread over days, the same subject not twice in a row.

How it works (`TimetableGenerator`): the busiest teachers and biggest subjects go first; each lesson goes to the best free period; if none fits, one blocking lesson is moved elsewhere (repair); up to 30 attempts with different tie-breaks (about 4 seconds at most), keeping the best. Lessons it can't place are reported with the reason ("the class's week is full" or "the teacher is busy in every free period of this class").

- **Locked lessons** stay where they are when building again. Building again replaces every unlocked lesson. A locked lesson is removed when its class is no longer active, its class no longer takes the subject, or the subject now has fewer periods a week than it has locked lessons (the extra ones go, from the end of the week).
- Subjects with no teacher yet are still placed (no clash check), and listed under *No teacher*.

## 6. Adjusting by hand

- On *By class*, click a lesson, then click where it should go. Green periods are allowed. Moving onto another lesson **swaps** them.
- A move is refused if either teacher would then be in two places at once, or the lesson there is locked (`PUT /timetable/lessons/{id}/move {day, periodId}`).
- 🔒 locks or unlocks a lesson (`PUT /timetable/lessons/{id}/lock`).

## 7. What needs attention

| Kind | Meaning | Fix |
|---|---|---|
| Teacher in two places | A teacher has two overlapping lessons (after a teacher change in Teaching Assignments) | Move one, or build again |
| Week too short | A class's subjects need more periods than its school day has | Fewer periods for some subjects, or more lesson periods |
| Not all placed | Some of a subject's periods couldn't be placed | Move lessons, change teachers, or build again |
| Too many lessons | A subject has more lessons than its periods (its periods were lowered) | Build again or move |
| Subject dropped | A lesson for a subject the class no longer takes | Build again |
| No teacher | A subject has no teacher in Teaching Assignments | Assign one |

When a teacher is changed in Teaching Assignments, that subject's lessons follow the new teacher at once (`TeachingChangeListener`), and any clash shows here.

## 8. Publishing

- **Publish** makes the term's timetable visible to teachers on **My Timetable** (today's lessons, what's next, and the week). Before that they see "The timetable isn't out yet".
- Unpublish hides it again; nothing is deleted. **Clear** removes every lesson of the term (locked ones too) and unpublishes it.
- A term that has ended is read-only.

## 9. Code map

| Piece | File |
|---|---|
| Limits | `teaching/service/TeachingAssignmentService` (`schoolLimit`, `setSchoolLimit`, `setTeacherLimit`, check in `assign`) |
| Per-level periods | `subject/entity/ClassSubject.periodsPerWeek`, `ClassSubjectService.periodsOf` |
| Timetable | `timetable/` (`TimetableService`, `TimetableGenerator`, entities `TimetablePeriod`, `TimetableLesson`, `TimetableRun`) |
| API | `/api/v1/timetable` (`school-day`, `school-day/days`, `school-day/{section}`, `school-day/{section}/days/{day}` (PUT, DELETE), `terms/{id}/generate`, `publish`, `lessons`, `mine`) |
| Frontend | `pages/timetable.tsx`, `pages/teacher-timetable.tsx`, `components/timetable/*`, `hooks/use-timetable.ts`, `lib/timetable/types.ts` |
| Tests | `TimetableGeneratorTest`, `TimetableServiceIT`, `ClassSubjectServiceIT.aClassLevelCanHaveItsOwnPeriodsForASubject` |

Not done yet: guardians' view of their child's timetable (`/family/timetable` is still sample data), double periods (two lessons in a row on purpose), rooms, and a teacher's unavailable times.
