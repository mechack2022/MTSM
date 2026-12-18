// Term results per class: built from the score sheets, with remarks, ratings and publishing.

import type { AssessmentMode, Band, Component, RatingLevel } from '@/lib/assessment/types'
import type { TermRef } from '@/lib/teaching/types'
import type { SheetStatus } from '@/lib/score/types'

export interface SubjectColumn {
  subjectId: string
  name: string
  code: string
  teacherName: string | null
  compulsory: boolean
  sheetStatus: SheetStatus
  average: number | null
  highest: number | null
  lowest: number | null
  /** learners with a full score */
  scored: number
  passed: number
}

export interface SubjectResult {
  subjectId: string
  scores: Record<string, number>
  absent: string[]
  exempt: boolean
  total: number | null
  grade: string | null
  remark: string | null
  passed: boolean | null
  rating: string | null
  comment: string | null
  complete: boolean
}

export interface Attendance {
  present: number
  late: number
  absent: number
  excused: number
  marked: number
  /** (present + late) ÷ marked, whole percent */
  rate: number | null
}

export interface LearnerResult {
  studentId: string
  name: string
  admissionNumber: string | null
  gender: string | null
  subjects: Record<string, SubjectResult>
  total: number | null
  average: number | null
  taken: number
  passed: number
  attendance: Attendance
  classTeacherRemark: string | null
  headRemark: string | null
  traits: Record<string, number>
}

export interface Readiness {
  subjects: number
  submitted: number
  learners: number
  classTeacherRemarks: number
  headRemarks: number
  problems: string[]
}

export interface Trait { code: string; label: string; group: string }
export interface Level { value: number; label: string }

export interface ClassResult {
  term: TermRef
  armId: string
  armName: string
  levelLabel: string
  section: string
  sectionLabel: string
  classTeacher: string | null
  mode: AssessmentMode
  passMark: number
  components: Component[]
  bands: Band[]
  ratingLevels: RatingLevel[]
  subjects: SubjectColumn[]
  learners: LearnerResult[]
  classAverage: number | null
  published: boolean
  publishedAt: string | null
  publishedBy: string | null
  unpublishedAt: string | null
  unpublishedBy: string | null
  unpublishReason: string | null
  readiness: Readiness
  canClassRemark: boolean
  canHeadRemark: boolean
  canPublish: boolean
  canUnpublish: boolean
  classTeacherView: boolean
  supervisor: boolean
  traits: Trait[]
  scale: Level[]
}

/** null = leave unchanged, '' = clear. traits: code → 1–5, null clears one. */
export interface RemarkRow {
  studentId: string
  classTeacherRemark?: string | null
  headRemark?: string | null
  traits?: Record<string, number | null> | null
}

export interface ClassSummary {
  armId: string
  armName: string
  levelLabel: string
  section: string
  classTeacher: string | null
  learners: number
  subjects: number
  submitted: number
  classTeacherRemarks: number
  headRemarks: number
  published: boolean
  publishedAt: string | null
  ready: boolean
  classAverage: number | null
}

export interface ResultsOverview {
  term: TermRef | null
  terms: TermRef[]
  classes: ClassSummary[]
  supervisor: boolean
}

export const resultPath = (armId: string, termId?: string) => `/results/${armId}${termId ? `?term=${termId}` : ''}`

export const fmt = (n: number | null | undefined) => (n == null ? '–' : Number.isInteger(n) ? String(n) : Number(n).toFixed(1))

/** Short remarks a teacher can start from; they can still type their own. */
export const REMARK_STARTERS = [
  'An excellent result. Keep it up.',
  'A very good performance. Well done.',
  'A good result; there is room to do even better.',
  'A fair result. More effort is needed next term.',
  'Can do much better with more hard work and attention in class.',
  'A hardworking and well-behaved learner.',
  'Should read more and ask questions in class.',
]
