// ============================================================================
// STAFF ATTENDANCE - TYPES
// ============================================================================
// Mirrors /api/v1/attendance/staff (StaffAttendanceController). Times are
// school time, "HH:mm".
// ============================================================================

import type { SchoolSection } from '@/types/class-arm'
import type { AttendanceStatus, Counts, DayInfo, TrendPoint } from '@/lib/attendance/meta'

export interface StaffRules {
  startTime: string
  graceMinutes: number
  lateAfter: string
  selfSignIn: boolean
  /** How far back Head Teachers and Principals can mark staff, and staff can ask for a correction. */
  editDays: number
  /** When the day closes: those not signed in or marked become absent (on leave: excused). */
  closeTime: string
  autoClose: boolean
}

/** How a record was made: the staff member signed in, entered by hand, or set from an approved request. */
export type EntrySource = 'SELF' | 'OFFICE' | 'REQUEST'

export interface StaffRow {
  staffId: string
  name: string
  staffNumber: string | null
  role: string | null
  section: SchoolSection | null
  status: AttendanceStatus | null
  signInAt: string | null
  signOutAt: string | null
  reason: string | null
  selfSignedIn: boolean
  markedBy: string | null
  updatedBy: string | null
  termRate: number | null
  entry: EntrySource | null
  entryNote: string | null
  enteredLater: boolean
  markedAt: string | null
  updatedAt: string | null
  /** Employment status On leave: marked excused when the day closes. */
  onLeave: boolean
  /** Marked when the day closed (not signed in, nobody marked them). */
  closedBySystem: boolean
  /** Signed in but never signed out, and the day is over. */
  noSignOut: boolean
  /** School days this term (since they started) with no mark at all. */
  notMarkedDays: number
}

export interface StaffClosure {
  closedAt: string
  /** null = closed by itself at the close time. */
  closedBy: string | null
  automatic: boolean
  absent: number
  excused: number
}

export interface StaffFlag {
  staffId: string
  name: string
  role: string | null
  absent: number
  late: number
  rate: number | null
}

export interface StaffDay {
  day: DayInfo
  canEdit: boolean
  readOnlyReason: string | null
  rules: StaffRules
  staff: number
  notMarked: number
  counts: Counts
  rows: StaffRow[]
  trend: TrendPoint[]
  term: string | null
  termToDate: Counts
  mostAbsent: StaffFlag[]
  pendingRequests: number
  closure: StaffClosure | null
  /** Supervisor can close the day now: it is open to them and someone is not marked. */
  canClose: boolean
  noSignOut: number
  onLeave: number
}

export interface StaffDayMark {
  date: string
  status: AttendanceStatus
  signInAt: string | null
  signOutAt: string | null
  reason: string | null
  entry: EntrySource
  enteredLater: boolean
  closedBySystem: boolean
}

export type RequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'WITHDRAWN'

export interface CorrectionRequest {
  id: string
  staffId: string
  staffName: string
  role: string | null
  date: string
  signInAt: string
  signOutAt: string | null
  reason: string
  status: RequestStatus
  requestedAt: string
  decidedBy: string | null
  decidedAt: string | null
  decisionNote: string | null
  /** What is on record for the day now. */
  current: StaffDayMark | null
}

export interface MyAttendance {
  staffId: string | null
  name: string
  role: string | null
  day: DayInfo
  rules: StaffRules
  today: StaffDayMark | null
  markedBy: string | null
  canSignIn: boolean
  canSignOut: boolean
  cannotReason: string | null
  term: string | null
  termToDate: Counts
  marks: StaffDayMark[]
  requests: CorrectionRequest[]
}

export interface StaffRecord {
  staffId: string
  name: string
  role: string | null
  term: string | null
  termToDate: Counts
  marks: StaffDayMark[]
  /** School days this term (since they started) with no mark at all. */
  notMarkedDays: number
}

export interface StaffSettings {
  startTime: string
  graceMinutes: number
  selfSignIn: boolean
  editDays: number
  updatedBy: string | null
  updatedAt: string | null
  closeTime: string
  autoClose: boolean
}

export interface StaffEntry {
  staffId: string
  status: AttendanceStatus
  signInAt: string | null
  signOutAt: string | null
  reason: string | null
  /** Why it is entered by hand. */
  note: string | null
}

export const ENTRY_LABEL: Record<EntrySource, string> = { SELF: 'signed in themselves', OFFICE: 'entered by hand', REQUEST: 'corrected on request' }

/** "07:30" -> "7:30 am" */
export const clockTime = (hm: string | null | undefined) => {
  if (!hm) return '—'
  const [h, m] = hm.split(':').map(Number)
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`
}
