// The school timetable: each section's school day (bell schedule) and each term's lessons.
import type { TermRef } from '@/lib/teaching/types'

export type PeriodKind = 'LESSON' | 'BREAK'

export interface Period {
  id: string
  sequence: number
  label: string
  /** "08:00:00" */
  start: string
  end: string
  kind: PeriodKind
}

export interface DayPeriods {
  day: number
  periods: Period[]
}

export interface SectionDay {
  section: string
  label: string
  /** The usual day */
  periods: Period[]
  /** School days with periods of their own, e.g. a short Friday */
  ownDays?: DayPeriods[]
  /** Lesson periods over all school days */
  lessonsPerWeek: number
}

export interface SchoolDay {
  /** ISO days, Monday = 1 */
  days: number[]
  sections: SectionDay[]
}

export interface Lesson {
  id: string
  armId: string
  day: number
  periodId: string
  subjectId: string
  subject: string
  code: string | null
  staffId: string | null
  teacher: string | null
  locked: boolean
}

export interface TimetableArm {
  armId: string
  name: string
  section: string
  sectionLabel: string
  /** Periods a week its subjects need */
  needed: number
  /** Lesson periods in its week */
  slots: number
  placed: number
}

export interface TimetableTeacher {
  staffId: string
  name: string
  lessons: number
  /** Periods a week from teaching assignments */
  assigned: number
}

export type ProblemKind = 'CLASH' | 'WEEK_FULL' | 'UNPLACED' | 'TOO_MANY' | 'NOT_TAKEN' | 'NO_TEACHER'

export interface Problem {
  kind: ProblemKind
  message: string
  armId: string | null
  subjectId: string | null
  staffId: string | null
}

export interface TimetableOverview {
  term: TermRef
  terms: TermRef[]
  editable: boolean
  readOnlyReason: string | null
  generatedAt: string | null
  generatedBy: string | null
  publishedAt: string | null
  publishedBy: string | null
  schoolDay: SchoolDay
  arms: TimetableArm[]
  teachers: TimetableTeacher[]
  lessons: Lesson[]
  problems: Problem[]
}

export interface GenerateResult {
  placed: number
  unplaced: number
  overview: TimetableOverview
}

export interface MyLesson {
  day: number
  periodId: string
  section: string
  start: string
  end: string
  periodLabel: string
  armId: string
  arm: string
  subject: string
  code: string | null
}

export interface MyTimetable {
  linked: boolean
  published: boolean
  term: TermRef
  schoolDay: SchoolDay
  lessons: MyLesson[]
}

export const DAY_NAMES: Record<number, string> = { 1: 'Monday', 2: 'Tuesday', 3: 'Wednesday', 4: 'Thursday', 5: 'Friday', 6: 'Saturday', 7: 'Sunday' }
export const DAY_SHORT: Record<number, string> = { 1: 'Mon', 2: 'Tue', 3: 'Wed', 4: 'Thu', 5: 'Fri', 6: 'Sat', 7: 'Sun' }

/** Every period of a school day, the usual ones and each day's own, by id. */
export const periodsById = (schoolDay: SchoolDay) => {
  const m = new Map<string, Period>()
  schoolDay.sections.forEach((s) => [s.periods, ...(s.ownDays ?? []).map((d) => d.periods)].flat().forEach((p) => m.set(p.id, p)))
  return m
}

/** Days that share the same periods: the usual days together, then each day with its own. */
export function dayGroups<P>(days: number[], periods: P[], ownDays: { day: number; periods: P[] }[] = []): { days: number[]; periods: P[] }[] {
  const own = ownDays.filter((d) => days.includes(d.day))
  const usual = days.filter((d) => !own.some((o) => o.day === d))
  return [...(usual.length ? [{ days: usual, periods }] : []), ...own.map((o) => ({ days: [o.day], periods: o.periods }))]
}

/** "08:00:00" → "08:00" */
export const hm = (t: string) => t.slice(0, 5)

export const minutes = (t: string) => {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}

export const overlaps = (a: { start: string; end: string }, b: { start: string; end: string }) =>
  minutes(a.start) < minutes(b.end) && minutes(b.start) < minutes(a.end)

export const PROBLEM_META: Record<ProblemKind, { label: string; icon: string; cls: string }> = {
  CLASH: { label: 'Teacher in two places', icon: 'error', cls: 'bg-red-50 text-red-800 border-red-200' },
  WEEK_FULL: { label: 'Week too short', icon: 'event_busy', cls: 'bg-red-50 text-red-800 border-red-200' },
  UNPLACED: { label: 'Not all placed', icon: 'pending', cls: 'bg-amber-50 text-amber-900 border-amber-200' },
  TOO_MANY: { label: 'Too many lessons', icon: 'warning', cls: 'bg-amber-50 text-amber-900 border-amber-200' },
  NOT_TAKEN: { label: 'Subject dropped', icon: 'remove_circle', cls: 'bg-amber-50 text-amber-900 border-amber-200' },
  NO_TEACHER: { label: 'No teacher', icon: 'person_off', cls: 'bg-slate-50 text-slate-700 border-slate-200' },
}

/** A steady colour per subject, so the grid reads at a glance. */
const TONES = [
  'bg-blue-50 border-blue-200 text-blue-900', 'bg-teal-50 border-teal-200 text-teal-900', 'bg-amber-50 border-amber-200 text-amber-900',
  'bg-rose-50 border-rose-200 text-rose-900', 'bg-violet-50 border-violet-200 text-violet-900', 'bg-emerald-50 border-emerald-200 text-emerald-900',
  'bg-sky-50 border-sky-200 text-sky-900', 'bg-orange-50 border-orange-200 text-orange-900', 'bg-indigo-50 border-indigo-200 text-indigo-900',
  'bg-lime-50 border-lime-200 text-lime-900', 'bg-fuchsia-50 border-fuchsia-200 text-fuchsia-900', 'bg-cyan-50 border-cyan-200 text-cyan-900',
]
export function subjectTone(subjectId: string) {
  let h = 0
  for (let i = 0; i < subjectId.length; i++) h = (h * 31 + subjectId.charCodeAt(i)) >>> 0
  return TONES[h % TONES.length]
}
