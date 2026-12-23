// ============================================================================
// ACADEMIC CALENDAR — types mirroring backend /api/v1/academic-calendar
// ============================================================================
// Dates are ISO strings "YYYY-MM-DD". Term status, weeks, progress and the
// current term are computed by the server from today's date (Africa/Lagos).
// ============================================================================

export type SessionStatus = 'UPCOMING' | 'CURRENT' | 'ARCHIVED'
export type TermStatus = 'UPCOMING' | 'ACTIVE' | 'COMPLETED'
export type HolidayType = 'PUBLIC_HOLIDAY' | 'STATE_HOLIDAY' | 'SCHOOL_BREAK' | 'SCHOOL_EVENT' | 'EXAM_PERIOD'

export interface AcademicTerm {
  id: string
  sequence: number
  name: string
  startDate: string
  endDate: string
  midTermStart: string | null
  midTermEnd: string | null
  weeks: number
  status: TermStatus
  /** Week within the term while ACTIVE, else null */
  currentWeek: number | null
}

export interface AcademicSession {
  id: string
  /** null = tenant calendar; set = the school's own session */
  schoolId: string | null
  /** "2026/2027" */
  name: string
  /** "2026/2027 Academic Session" */
  label: string
  startDate: string
  endDate: string
  status: SessionStatus
  inheritStatutoryHolidays: boolean
  notes: string | null
  totalWeeks: number
  /** CURRENT sessions only */
  currentWeek: number | null
  /** 0–100, CURRENT sessions only */
  progressPercent: number | null
  /** Active term, or the next one during a break (CURRENT sessions only) */
  currentTermId: string | null
  /** Between terms or in a mid-term break (CURRENT sessions only) */
  onBreak: boolean | null
  holidayCount: number
  terms: AcademicTerm[]
  activatedAt: string | null
  archivedAt: string | null
  archivedBy: string | null
  /** A past session added for records from before the system (archived, editable) */
  historical: boolean | null
  /** School sessions only: the day the school went back to the tenant calendar */
  returnedToTenantOn: string | null
  revision: number
  createdAt: string
  updatedAt: string
}

export interface CalendarHoliday {
  id: string
  name: string
  startDate: string
  endDate: string
  type: HolidayType
  /** Generated from the Federal public holiday list */
  statutory: boolean
  days: number
  notes: string | null
}

export interface CalendarSummary {
  currentSession: AcademicSession | null
  currentTerm: AcademicTerm | null
  /** Which calendar the current session comes from */
  source: 'TENANT' | 'SCHOOL'
  upcomingCount: number
  archivedCount: number
  totalSessions: number
  /** A session that has begun but is still Upcoming (null when there is none) */
  startDue: SessionStartDue | null
}

export interface SessionStartDue {
  sessionId: string
  name: string
  startDate: string
  /** On the group (tenant) calendar: only the Tenant Admin can set it as current */
  groupCalendar: boolean
  /** Another session still current: why it wasn't started automatically */
  currentName: string | null
  currentEnds: string | null
}

export interface TermInput {
  /** Optional; defaults to First/Second/Third Term */
  name?: string
  startDate: string
  endDate: string
  /** Both or neither */
  midTermStart?: string | null
  midTermEnd?: string | null
}

export interface SessionInput {
  /** "2026/2027" */
  name: string
  label?: string
  /** Required; the end is after the start */
  startDate: string
  endDate: string
  terms: TermInput[]
  /** Create only: a past session for records from before the system (must have ended) */
  historical?: boolean
  /** Create only: generate Nigerian public holidays (default true) */
  inheritStatutoryHolidays?: boolean
  /** Create only: make it current immediately (archives the previous current) */
  makeCurrent?: boolean
  notes?: string
}

export interface HolidayInput {
  name: string
  startDate: string
  /** Defaults to startDate */
  endDate?: string
  type: HolidayType
  notes?: string
}

export const HOLIDAY_TYPE_LABELS: Record<HolidayType, string> = {
  PUBLIC_HOLIDAY: 'Public holiday',
  STATE_HOLIDAY: 'State holiday',
  SCHOOL_BREAK: 'School break',
  SCHOOL_EVENT: 'School event',
  EXAM_PERIOD: 'Exam period',
}

/** School Settings → Academic Calendar */
export interface SchoolCalendar {
  schoolId: string
  /** true while the school has its own current or upcoming session */
  usesOwnCalendar: boolean
  /** Sessions the school runs on, newest first: its own (schoolId set) and the tenant's */
  sessions: AcademicSession[]
  /** The tenant calendar as the tenant admin made it */
  tenantSessions: AcademicSession[]
  /** The school's own past sessions, including any it returned to the tenant */
  ownArchived: AcademicSession[]
}
