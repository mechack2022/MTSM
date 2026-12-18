// Results made outside this app: a transferred learner's old report card, or a previous system's records.

import type { Band } from '@/lib/assessment/types'

export type OutsideSource = 'PREVIOUS_SCHOOL' | 'PREVIOUS_SYSTEM'

export interface LineView {
  subjectId: string | null
  subjectName: string
  matched: boolean
  score: number | null
  outOf: number | null
  gradeText: string | null
  /** out of 100; null = kept as written, not counted */
  mark: number | null
  estimated: boolean
  grade: string | null
  remark: string | null
  passed: boolean | null
  counted: boolean
}

export interface OutsideView {
  id: string
  source: OutsideSource
  sourceLabel: string
  sessionName: string
  termNumber: number
  termLabel: string
  inCalendar: boolean
  schoolName: string | null
  className: string | null
  lines: LineView[]
  average: number | null
  counted: number
  estimated: number
  remarks: string | null
  attachmentKey: string | null
  createdAt: string
  createdBy: string | null
  updatedAt: string | null
  updatedBy: string | null
}

export interface LearnerOutside {
  studentId: string
  name: string
  admissionNumber: string | null
  section: string
  sectionLabel: string
  results: OutsideView[]
  subjects: { id: string; name: string; code: string }[]
  bands: Band[]
  passMark: number
  canEdit: boolean
}

export interface LineRequest {
  subjectId: string | null
  subjectName: string | null
  score: number | null
  outOf: number | null
  gradeText: string | null
  grade: string | null
}

export interface OutsideRequest {
  source: OutsideSource
  sessionName: string
  termNumber: number
  schoolName: string | null
  className: string | null
  lines: LineRequest[]
  remarks: string | null
  attachmentKey: string | null
}

export interface ImportProblem { row: number; message: string }
export interface ImportRecord {
  admissionNumber: string
  learnerName: string
  sessionName: string
  termNumber: number
  subjects: number
  counted: number
  estimated: number
  unmatchedSubjects: number
  replaces: boolean
}
export interface ImportResult {
  applied: boolean
  rows: number
  learners: number
  records: ImportRecord[]
  errors: ImportProblem[]
  warnings: ImportProblem[]
}

export interface ResultSettings {
  minTermsForSuggestion: number
  defaultMinTerms: number
  updatedAt: string | null
  updatedBy: string | null
  canEdit: boolean
}

export const TERM_LABEL: Record<number, string> = { 1: 'First Term', 2: 'Second Term', 3: 'Third Term' }

/** The live mark out of 100 for a form row, as the server works it out. */
export function rowMark(score: string, outOf: string, grade: string, bands: Band[]): { mark: number | null; estimated: boolean; error: string | null } {
  const s = score.trim(), o = outOf.trim()
  if (s) {
    const n = Number(s), of = o ? Number(o) : 100
    if (Number.isNaN(n)) return { mark: null, estimated: false, error: 'Not a number' }
    if (Number.isNaN(of) || of <= 0) return { mark: null, estimated: false, error: '"Out of" must be more than 0' }
    if (n < 0) return { mark: null, estimated: false, error: "Can't be below 0" }
    if (n > of) return { mark: null, estimated: false, error: `More than ${of}` }
    return { mark: Math.round((n * 1000) / of) / 10, estimated: false, error: null }
  }
  const b = bands.find((x) => x.grade === grade)
  if (b) return { mark: Math.round(((b.min + b.max) / 2) * 10) / 10, estimated: true, error: null }
  return { mark: null, estimated: false, error: null }
}

export const gradeFor = (mark: number | null, bands: Band[]) => {
  if (mark == null) return null
  const w = Math.round(mark)
  return bands.find((b) => w >= b.min && w <= b.max) ?? null
}

export const IMPORT_TEMPLATE = [
  'Admission Number,Session,Term,Subject,Score,Out Of,Grade,School,Class,Remarks',
  'ADM/2024/001,2024/2025,First,General Mathematics,45,60,,,JSS 1,',
  'ADM/2024/001,2024/2025,First,English Language,72,100,,,JSS 1,',
  'ADM/2024/001,2024/2025,First,French,,,B,,JSS 1,Grade only: counted as the middle of your B',
].join('\n')
