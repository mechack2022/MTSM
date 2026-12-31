// ============================================================================
// ATTENDANCE - TYPES, STATUS COLOURS AND HELPERS
// ============================================================================
// Mirrors /api/v1/attendance/students (StudentAttendanceController).
// Status colours were checked with the dataviz palette validator (all pairs,
// light surface): teal / amber / red / violet. Amber is below 3:1 on white,
// so a status is never shown by colour alone: always with its icon and label.
// ============================================================================

import type { SchoolSection } from '@/types/class-arm'

export type AttendanceStatus = 'PRESENT' | 'LATE' | 'ABSENT' | 'EXCUSED'

export const STATUSES: AttendanceStatus[] = ['PRESENT', 'LATE', 'ABSENT', 'EXCUSED']

export const STATUS_META: Record<
  AttendanceStatus,
  { label: string; short: string; key: string; icon: string; hex: string; soft: string; text: string; ring: string; solid: string }
> = {
  PRESENT: { label: 'Present', short: 'P', key: 'p', icon: 'check_circle', hex: '#0d9488', soft: 'bg-teal-50', text: 'text-teal-700', ring: 'ring-teal-600', solid: 'bg-teal-600' },
  LATE: { label: 'Late', short: 'L', key: 'l', icon: 'schedule', hex: '#f59e0b', soft: 'bg-amber-50', text: 'text-amber-800', ring: 'ring-amber-500', solid: 'bg-amber-500' },
  ABSENT: { label: 'Absent', short: 'A', key: 'a', icon: 'cancel', hex: '#dc3c3d', soft: 'bg-red-50', text: 'text-red-700', ring: 'ring-red-600', solid: 'bg-red-600' },
  EXCUSED: { label: 'Excused', short: 'E', key: 'e', icon: 'verified', hex: '#8b5cf6', soft: 'bg-violet-50', text: 'text-violet-700', ring: 'ring-violet-500', solid: 'bg-violet-500' },
}

export interface DayInfo {
  date: string
  schoolDay: boolean
  closedReason: string | null
  term: string | null
  session: string | null
  today: boolean
  future: boolean
  previousSchoolDay: string | null
  nextSchoolDay: string | null
}

export interface Counts {
  present: number
  late: number
  absent: number
  excused: number
  marked: number
  /** Attended (present + late) out of marked, 0–100; null when nothing is marked. */
  rate: number | null
}

export interface ArmCard {
  armId: string
  name: string
  section: SchoolSection
  classTeacher: string | null
  students: number
  taken: boolean
  takenBy: string | null
  takenAt: string | null
  day: Counts
  termRate: number | null
}

export interface TrendPoint {
  date: string
  rate: number | null
  marked: number
}

export interface StudentFlag {
  studentId: string
  name: string
  admissionNumber: string
  arm: string | null
  absent: number
  rate: number | null
}

export interface Overview {
  day: DayInfo
  seesAllArms: boolean
  students: number
  armsTaken: number
  today: Counts
  arms: ArmCard[]
  trend: TrendPoint[]
  term: string | null
  termToDate: Counts
  mostAbsent: StudentFlag[]
}

export interface RegisterRow {
  studentId: string
  firstName: string
  lastName: string
  admissionNumber: string
  gender: string | null
  /** null: not marked yet */
  status: AttendanceStatus | null
  reason: string | null
  termRate: number | null
  guardianNotified: boolean
  /** The school approved the parent's request for this day off */
  approvedAway?: { requestNumber: number; from: string; to: string } | null
}

export interface Register {
  day: DayInfo
  armId: string
  arm: string
  section: SchoolSection
  classTeacher: string | null
  canEdit: boolean
  readOnlyReason: string | null
  taken: boolean
  takenBy: string | null
  takenAt: string | null
  updatedBy: string | null
  updatedAt: string | null
  notifiesGuardians: boolean
  rows: RegisterRow[]
}

export interface StudentRecord {
  studentId: string
  name: string
  admissionNumber: string
  arm: string | null
  term: string | null
  termToDate: Counts
  marks: { date: string; status: AttendanceStatus; reason: string | null }[]
  /** School days this term, while in a class here, with no mark: the register wasn't taken. */
  notRecordedDays: number
}

/** A school day a class had learners but nobody took its register. */
export interface MissedRegister {
  armId: string
  arm: string
  section: string | null
  classTeacher: string | null
  date: string
  learners: number
  /** The viewer can still take it (inside their window). */
  canFill: boolean
}

export interface MissedRegisters {
  term: string | null
  from: string | null
  to: string | null
  total: number
  classes: number
  missed: MissedRegister[]
}

/** One day of the date picker. */
export interface CalendarDay {
  date: string
  schoolDay: boolean
  closedReason: string | null
  taken: boolean
}

export interface AttendanceSettings {
  notifyGuardianOnAbsence: boolean
  teacherEditDays: number
  updatedBy: string | null
  updatedAt: string | null
}

/** yyyy-mm-dd in local time. */
export const isoDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export const parseIso = (iso: string) => new Date(`${iso}T00:00:00`)

export const longDate = (iso: string) => parseIso(iso).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

export const shortDay = (iso: string) => parseIso(iso).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })

/** Colour of a rate: blue when healthy, amber under 90%, red under 75% (with a label beside it). */
export const rateTone = (rate: number | null) =>
  rate === null ? { stroke: '#cbd5e1', track: '#f1f5f9', text: 'text-slate-400', label: 'No marks' }
  : rate >= 90 ? { stroke: '#2563eb', track: '#dbeafe', text: 'text-blue-700', label: 'Good' }
  : rate >= 75 ? { stroke: '#f59e0b', track: '#fef3c7', text: 'text-amber-800', label: 'Watch' }
  : { stroke: '#dc3c3d', track: '#fee2e2', text: 'text-red-700', label: 'Low' }

export function attendancePermissions(roleName?: string | null) {
  const role = (roleName ?? '').toUpperCase()
  return {
    isSupervisor: ['SCHOOL_ADMIN', 'PRINCIPAL', 'HEAD_TEACHER'].includes(role),
    canChangeSettings: role === 'SCHOOL_ADMIN',
  }
}
