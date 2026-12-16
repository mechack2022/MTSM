// The signed-in teacher's own pages: GET /api/v1/teacher/...
import type { AttendanceStatus, DayInfo } from '@/lib/attendance/meta'
import type { SchoolSection } from '@/types/class-arm'

export interface TeacherProfile {
  staffId: string
  firstName: string
  lastName: string
  staffNumber: string | null
  email: string | null
  phone: string | null
  role: string | null
  section: SchoolSection | null
  department: string | null
  qualification: string | null
  trcnNumber: string | null
  trcnVerified: boolean
  dateOfBirth: string | null
  gender: string | null
  employmentType: string | null
  employmentStatus: string | null
  dateOfEmployment: string | null
  school: string | null
}

/** A class arm the teacher is class teacher of. */
export interface MyClass {
  armId: string
  name: string
  section: SchoolSection
  learners: number
}

export interface TermInfo {
  term: string
  session: string | null
  start: string
  end: string
  /** School days left, today included */
  schoolDaysLeft: number
  nextBreak: string | null
  nextBreakReason: string | null
}

export interface TeacherHome {
  /** null when the login has no staff record at this school */
  profile: TeacherProfile | null
  classes: MyClass[]
  today: DayInfo
  term: TermInfo | null
}

export interface LearnerRow {
  studentId: string
  firstName: string
  lastName: string
  admissionNumber: string
  gender: string | null
  dateOfBirth: string | null
  today: AttendanceStatus | null
  termRate: number | null
  absences: number
  guardianName: string | null
  guardianRelationship: string | null
  guardianPhone: string | null
  guardianEmail: string | null
  medicalNeeds: boolean
}

export interface ClassLearners {
  armId: string
  arm: string
  section: SchoolSection
  term: string | null
  registerTaken: boolean
  learners: LearnerRow[]
}

export const TEACHER_ROLES = ['TEACHER', 'CLASS_TEACHER', 'SUBJECT_TEACHER']
export const isTeacherRole = (role?: string | null) => !!role && TEACHER_ROLES.includes(role.toUpperCase())

export function age(dob: string | null): number | null {
  if (!dob) return null
  const d = new Date(dob)
  const n = new Date()
  let a = n.getFullYear() - d.getFullYear()
  if (n.getMonth() < d.getMonth() || (n.getMonth() === d.getMonth() && n.getDate() < d.getDate())) a--
  return a
}

export const titleCase = (s: string | null | undefined) =>
  s ? s.toLowerCase().replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : ''
