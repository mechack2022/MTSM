// Score entry: one sheet per term, class arm and subject.

import type { AssessmentMode, Band, Component, RatingLevel } from '@/lib/assessment/types'
import type { TermRef } from '@/lib/teaching/types'

export type SheetStatus = 'NOT_STARTED' | 'DRAFT' | 'SUBMITTED' | 'RETURNED'

export interface Rules {
  mode: AssessmentMode
  passMark: number
  components: Component[]
  bands: Band[]
  ratingLevels: RatingLevel[]
  /** Copied for this term when the first score was saved */
  fixed: boolean
}

export interface LearnerRow {
  studentId: string
  name: string
  admissionNumber: string | null
  gender: string | null
  /** false: has scores here but has left the class */
  inClass: boolean
  scores: Record<string, number>
  absent: string[]
  exempt: boolean
  rating: string | null
  comment: string | null
  total: number | null
  grade: string | null
  remark: string | null
  passed: boolean | null
  complete: boolean
}

export interface Sheet {
  term: TermRef
  armId: string
  armName: string
  section: string
  sectionLabel: string
  subjectId: string
  subjectName: string
  subjectCode: string
  teacherName: string | null
  status: SheetStatus
  statusLabel: string
  submittedAt: string | null
  submittedBy: string | null
  returnedAt: string | null
  returnedBy: string | null
  returnNote: string | null
  canEdit: boolean
  canSubmit: boolean
  canReturn: boolean
  readOnlyReason: string | null
  supervisor: boolean
  rules: Rules
  rows: LearnerRow[]
  learners: number
  complete: number
  updatedAt: string | null
  updatedBy: string | null
}

export interface RowRequest {
  studentId: string
  scores: Record<string, number>
  absent: string[]
  exempt: boolean
  rating: string | null
  comment: string | null
}

export interface SheetSummary {
  armId: string
  armName: string
  levelLabel: string
  section: string
  subjectId: string
  subjectName: string
  subjectCode: string
  teacherId: string | null
  teacherName: string | null
  status: SheetStatus
  statusLabel: string
  learners: number
  complete: number
  updatedAt: string | null
}

export interface MySheets {
  linked: boolean
  term: TermRef | null
  sheets: SheetSummary[]
}

export interface Progress {
  term: TermRef
  terms: TermRef[]
  sheets: SheetSummary[]
  totals: { sheets: number; notStarted: number; inProgress: number; submitted: number; returned: number }
}

export const SHEET_STATUS: Record<SheetStatus, { label: string; cls: string; icon: string }> = {
  NOT_STARTED: { label: 'Not started', cls: 'bg-slate-100 text-slate-600', icon: 'radio_button_unchecked' },
  DRAFT: { label: 'In progress', cls: 'bg-blue-50 text-blue-700', icon: 'edit_note' },
  SUBMITTED: { label: 'Submitted', cls: 'bg-teal-50 text-teal-800', icon: 'task_alt' },
  RETURNED: { label: 'Sent back', cls: 'bg-amber-50 text-amber-800', icon: 'undo' },
}

export const sheetPath = (termId: string, armId: string, subjectId: string) => `/scores/${termId}/${armId}/${subjectId}`

/** What one learner's line adds up to, the same way the server works it out. */
export function lineResult(rules: Rules, cells: Record<string, string>, exempt: boolean, rating: string) {
  if (exempt) return { total: null as number | null, grade: null as string | null, passed: null as boolean | null, complete: true, error: null as string | null }
  if (rules.mode === 'RATINGS') {
    const l = rules.ratingLevels.find((x) => x.code === rating)
    return { total: null, grade: l?.label ?? null, passed: null, complete: !!l, error: null }
  }
  let total = 0
  let any = false
  let complete = true
  let error: string | null = null
  for (const c of rules.components) {
    const v = (cells[c.code!] ?? '').trim()
    if (!v) { complete = false; continue }
    any = true
    if (isAbsent(v)) continue
    const n = Number(v)
    if (Number.isNaN(n)) { error = `${c.name}: type a mark, or A for absent`; complete = false; continue }
    if (n < 0 || n > c.maxScore) { error = `${c.name} is out of ${c.maxScore}`; complete = false; continue }
    if (Math.round(n * 10) !== n * 10) { error = `${c.name}: one decimal place at most`; complete = false; continue }
    total += n
  }
  if (!any) return { total: null, grade: null, passed: null, complete: false, error }
  total = Math.round(total * 10) / 10
  if (!complete) return { total, grade: null, passed: null, complete: false, error }
  const whole = Math.round(total)
  const b = rules.bands.find((x) => whole >= x.min && whole <= x.max)
  return { total, grade: b?.grade ?? null, passed: whole >= rules.passMark, complete: true, error }
}

export const isAbsent = (v: string) => /^(a|abs|absent)$/i.test(v.trim())
