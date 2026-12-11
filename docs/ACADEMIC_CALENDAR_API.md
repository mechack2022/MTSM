# Academic Calendar API

> Backend for **Tenant Settings → Academic Calendar** (`client/src/pages/tenant-config-academic-calendar.tsx`).
> Base path: `/api/v1/academic-calendar`. Tenant (and school) always come from the login token.

| Layer | Location |
|---|---|
| Backend module | `backend/src/main/java/com/school/attendance/academiccalendar/` |
| Migration | `V10__create_academic_calendar_tables.sql` (tables are also created by Hibernate while Flyway is off) |
| Tests | `CalendarMathTest` (weeks, term status, progress, Easter, public holidays, current term / break) |
| Frontend types | `client/src/types/academic-calendar.ts` |
| Frontend hooks | `client/src/hooks/use-academic-calendar.ts` |

---

## Model

```
AcademicSession  (e.g. 2026/2027)            ← its id is the "academic year" other modules store
 ├─ AcademicTerm × 1–4  (First/Second/Third Term, optional mid-term break)
 └─ CalendarHoliday × n (public holidays, breaks, events, exam periods)
```

| Concept | Rule |
|---|---|
| Session name | `YYYY/YYYY`, consecutive years, unique per calendar |
| Session status | `UPCOMING` (planned/draft) → `CURRENT` (one at a time) → `ARCHIVED` (read-only) |
| Set as current | Archives the previous current session automatically |
| Delete | Only sessions that were **never current**; otherwise archive |
| Dates | Terms in order, non-overlapping, inside the session; mid-term inside its term; sessions in the same calendar can't overlap; session dates must fall within the two named years |
| Session dates | Optional on input — default to first term start / last term end |
| Computed on read | term `status` (UPCOMING/ACTIVE/COMPLETED), `weeks`, `currentWeek`, session `totalWeeks`, `currentWeek`, `progressPercent`, `currentTermId`, `onBreak` (all relative to today, Africa/Lagos) |
| Public holidays | With `inheritStatutoryHolidays: true` (default) the session gets Nigerian Federal holidays: New Year, Good Friday, Easter Monday, Workers' Day, Children's Day, Democracy Day, Independence Day, Christmas, Boxing Day. **Eid-el-Fitr / Eid-el-Kabir / Eid-el-Maulud are lunar and declared yearly — add them manually.** |
| Calendar scope | `schoolId = null` → tenant default calendar (v1 manages this). School-specific calendars are supported in the schema; `/summary` already prefers a school's own current session if one exists |
| Sync | `revision` bumps on every change to a session, its terms or holidays |

---

## Endpoints

| Method & path | Who | Purpose |
|---|---|---|
| `GET /summary` | any signed-in user | Current session + current term + counts (header, dashboards) |
| `GET /sessions?status=` | any signed-in user | All sessions, newest first |
| `GET /sessions/{id}` | any signed-in user | One session with terms |
| `POST /sessions` | tenant admin | Create (optionally `makeCurrent`) |
| `PUT /sessions/{id}` | tenant admin | Update details and **replace** terms (not archived) |
| `POST /sessions/{id}/activate` | tenant admin | Set as current (archives previous) |
| `POST /sessions/{id}/archive` | tenant admin | Archive (not the current one) |
| `DELETE /sessions/{id}` | tenant admin | Delete a never-current session |
| `GET /sessions/{id}/holidays` | any signed-in user | Holidays of a session |
| `POST /sessions/{id}/holidays` | tenant admin | Add holiday / break / event / exam period |
| `PUT /sessions/{id}/holidays/{hid}` | tenant admin | Edit |
| `DELETE /sessions/{id}/holidays/{hid}` | tenant admin | Remove |
| `POST /sessions/{id}/holidays/statutory` | tenant admin | Add missing Nigerian public holidays (idempotent) |

Errors: `400` business rule (message explains), `403` not allowed, `404` not found (or another tenant's id), `409` duplicate name or concurrent edit.

### Create a session

`POST /api/v1/academic-calendar/sessions`

```json
{
  "name": "2026/2027",
  "label": "2026/2027 Academic Session",
  "startDate": "2026-09-07",
  "endDate": "2027-07-23",
  "terms": [
    { "startDate": "2026-09-07", "endDate": "2026-12-18", "midTermStart": "2026-10-26", "midTermEnd": "2026-10-30" },
    { "startDate": "2027-01-11", "endDate": "2027-04-09", "midTermStart": "2027-02-22", "midTermEnd": "2027-02-26" },
    { "name": "Third Term (Promotional)", "startDate": "2027-04-26", "endDate": "2027-07-23" }
  ],
  "inheritStatutoryHolidays": true,
  "makeCurrent": false
}
```

### Session response

```json
{
  "id": "6d0c…",
  "schoolId": null,
  "name": "2024/2025",
  "label": "2024/2025 Academic Session",
  "startDate": "2024-09-02",
  "endDate": "2025-07-25",
  "status": "CURRENT",
  "inheritStatutoryHolidays": true,
  "totalWeeks": 47,
  "currentWeek": 21,
  "progressPercent": 44,
  "currentTermId": "a1b2…",
  "onBreak": false,
  "holidayCount": 9,
  "terms": [
    { "id": "…", "sequence": 1, "name": "First Term", "startDate": "2024-09-02", "endDate": "2024-12-13",
      "midTermStart": "2024-10-28", "midTermEnd": "2024-10-31", "weeks": 15, "status": "COMPLETED", "currentWeek": null },
    { "id": "a1b2…", "sequence": 2, "name": "Second Term", "startDate": "2025-01-06", "endDate": "2025-04-11",
      "midTermStart": null, "midTermEnd": null, "weeks": 14, "status": "ACTIVE", "currentWeek": 6 }
  ],
  "activatedAt": "2024-08-20T10:00:00", "archivedAt": null, "revision": 4
}
```

### Summary response

```json
{
  "currentSession": { "...": "SessionResponse" },
  "currentTerm": { "...": "TermResponse" },
  "source": "TENANT",
  "upcomingCount": 2,
  "archivedCount": 5,
  "totalSessions": 8
}
```

---

## Frontend hooks

| Hook | Use |
|---|---|
| `useCalendarSummary()` | Header pill, dashboards, defaulting "current session/term" selects |
| `useAcademicSessions(status?)` | Session registry list / filter tabs |
| `useAcademicSession(id)` | Detail |
| `useCreateSession()`, `useUpdateSession()` | New Session modal / edit |
| `useActivateSession()`, `useArchiveSession()`, `useDeleteSession()` | Row actions |
| `useSessionHolidays(id)`, `useAddHoliday()`, `useUpdateHoliday()`, `useDeleteHoliday()`, `useGenerateStatutoryHolidays()` | Holidays panel |

All mutations refresh every calendar query (activation changes two sessions at once).

## Mapping the current page (dummy data → API)

| Page today (`tenant-config-academic-calendar.tsx`) | API |
|---|---|
| `INITIAL_SESSIONS` | `useAcademicSessions()` |
| `session.status` `current / upcoming / archived` | `CURRENT / UPCOMING / ARCHIVED` |
| `session.progress { percent, week, totalWeeks }` | `progressPercent`, `currentWeek`, `totalWeeks` |
| `term.status completed / active / upcoming`, `currentWeek`, `weeks` | `status` `COMPLETED / ACTIVE / UPCOMING`, `currentWeek`, `weeks` |
| `term.midTerm` (free text "Oct 28–31") | `midTermStart` / `midTermEnd` dates (format for display) |
| `activateSession(id)` | `useActivateSession()` |
| `deleteDraft(id)` | `useDeleteSession()` (never-current sessions only) |
| New Session modal → `onCreate` | `useCreateSession()`; "Set as Current Active" → `makeCurrent: true`; "Inherit statutory holidays" → `inheritStatutoryHolidays` |
| Metric "Statutory Holidays" | `holidayCount` / `useSessionHolidays()` |
| `session.enrolled`, `archive` snapshot (pass rate, checksum) | **Not in the API** — those belong to enrollment/results modules |
| Term `notes` / `action` (CA concluded, etc.) | **Not in the API** — dummy display content |

## Next steps

- Wire `tenant-config-academic-calendar.tsx` to these hooks (replace `INITIAL_SESSIONS`).
- Use `useCalendarSummary()` for the "2024/2025 Session • Term 2 Active" header and as the default in Enroll Student / Schools / Academic Records session & term selects.
- School-specific calendars + tenant override policy (allow / enforce) — schema ready (`school_id`), endpoints to add.
