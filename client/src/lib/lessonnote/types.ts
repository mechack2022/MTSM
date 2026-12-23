// Lesson notes: the school's template and due rule, the scheme of work, teachers' weekly notes and their review.
import type { TermRef } from '@/lib/teaching/types'

export interface Section { code: string | null; label: string; hint: string | null; required: boolean }
export type DueRule = 'FRIDAY_BEFORE' | 'MONDAY_OF_WEEK' | 'NONE'
export const DUE_RULES: Record<DueRule, string> = {
  FRIDAY_BEFORE: 'By the Friday before the week',
  MONDAY_OF_WEEK: 'By the Monday of the week',
  NONE: 'No due date',
}
export interface Settings {
  sections: Section[]; dueRule: DueRule; dueRuleLabel: string; defaults: Section[]
  updatedAt: string | null; updatedBy: string | null; canEdit: boolean
}

/** schoolDays 0 = no school that week; due null = no due date. */
export interface Week { number: number; start: string; end: string; schoolDays: number; closedReason: string | null; due: string | null; current: boolean; past: boolean }

export interface SchemeSubject {
  className: string; levelLabel: string; section: string; subjectId: string; subjectName: string; subjectCode: string
  weeks: number; confirmed: number; drafts: number; canEdit: boolean; mine: boolean; icon: string | null
}
/** notice: why a teacher has no subjects this term; suggest: a term to look at instead. */
export interface SchemeOverview { term: TermRef; terms: TermRef[]; subjects: SchemeSubject[]; supervisor: boolean; notice: string | null; suggest: TermRef | null }
export interface SchemeSource { term: TermRef; weeks: number }
export interface SchemeRow {
  week: number; weekStart: string; schoolDays: number; closedReason: string | null; topic: string | null; details: string | null
  status: 'CONFIRMED' | 'DRAFT' | null; updatedBy: string | null; updatedAt: string | null
}
export interface Scheme {
  term: TermRef; className: string; levelLabel: string; subjectId: string; subjectName: string; weeks: SchemeRow[]
  canEdit: boolean; canConfirm: boolean; supervisor: boolean; mine: boolean; otherTerms: SchemeSource[]; readOnlyReason: string | null; icon: string | null
}

export type NoteStatus = 'DRAFT' | 'SUBMITTED' | 'APPROVED' | 'RETURNED'
/** comment: the reviewer's comment when the note was returned. */
export interface NoteCell { week: number; noteId: string | null; status: NoteStatus | null; statusLabel: string | null; late: boolean; topic: string | null; comment: string | null }
/** assigned false = notes kept from a subject the teacher no longer teaches that term (read-only). */
export interface NoteLine { className: string; levelLabel: string; subjectId: string; subjectName: string; arms: string[]; cells: NoteCell[]; assigned: boolean; icon: string | null; subjectCode: string | null }
export interface MyNotes { term: TermRef; terms: TermRef[]; weeks: Week[]; lines: NoteLine[]; dueRuleLabel: string; notice: string | null; suggest: TermRef | null }

export interface Note {
  id: string | null; term: TermRef; week: number; weekStart: string; weekEnd: string; due: string | null
  className: string; levelLabel: string; subjectId: string; subjectName: string; arms: string[]
  staffId: string | null; teacherName: string | null; topic: string | null; subTopic: string | null
  schemeTopic: string | null; schemeDetails: string | null; sections: Section[]; content: Record<string, string>
  status: NoteStatus | null; statusLabel: string; late: boolean; submittedAt: string | null; reviewedAt: string | null
  reviewedBy: string | null; reviewComment: string | null; updatedAt: string | null
  canEdit: boolean; canSubmit: boolean; canWithdraw: boolean; canReview: boolean; readOnlyReason: string | null
  subjectIcon: string | null; weeksInTerm: number; previousTopic: string | null; nextTopic: string | null
}
export interface NoteRequest { topic: string | null; subTopic: string | null; content: Record<string, string> }
export interface EarlierNote { id: string; termName: string; session: string; week: number; levelLabel: string; topic: string | null; status: NoteStatus }

export type ReviewStatus = NoteStatus | 'MISSING'
export interface ReviewRow {
  noteId: string | null; staffId: string; teacherName: string; className: string; levelLabel: string; subjectId: string
  subjectName: string; topic: string | null; status: ReviewStatus; statusLabel: string; late: boolean; submittedAt: string | null
}
export interface ReviewTotals { expected: number; waiting: number; approved: number; returned: number; missing: number; late: number }
/** expected 0 = no school that week; in = submitted, approved or returned. */
export interface WeekCount { week: number; expected: number; in: number; approved: number; noSchool: boolean }
export interface TeacherCount { staffId: string; name: string; expected: number; in: number; approved: number; returned: number; late: number }
export interface ReviewWeek { term: TermRef; terms: TermRef[]; weeks: Week[]; week: Week; rows: ReviewRow[]; totals: ReviewTotals; byWeek: WeekCount[]; teachers: TeacherCount[] }

export const NOTE_STATUS: Record<ReviewStatus, { label: string; cls: string; icon: string }> = {
  DRAFT: { label: 'Draft', cls: 'bg-slate-200 text-slate-700', icon: 'edit_note' },
  SUBMITTED: { label: 'Waiting for review', cls: 'bg-blue-100 text-blue-700', icon: 'schedule' },
  APPROVED: { label: 'Approved', cls: 'bg-teal-100 text-teal-700', icon: 'task_alt' },
  RETURNED: { label: 'Returned', cls: 'bg-amber-100 text-amber-800', icon: 'undo' },
  MISSING: { label: 'Not submitted', cls: 'bg-red-50 text-red-700', icon: 'radio_button_unchecked' },
}

export const notePath = (termId: string, className: string, subjectId: string, week: number) =>
  `/lesson-notes/${termId}/${className}/${subjectId}/${week}`
export const schemePath = (termId: string, className: string, subjectId: string) => `/scheme-of-work/${termId}/${className}/${subjectId}`

const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' })
const DAY_W = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
export const shortDate = (d: string) => DAY.format(new Date(d + 'T00:00:00'))
export const dayDate = (d: string) => DAY_W.format(new Date(d + 'T00:00:00'))
export const weekRange = (w: { start: string; end: string }) => `${shortDate(w.start)} – ${shortDate(w.end)}`
