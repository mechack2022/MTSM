// Teaching assignments: who teaches each subject to each class arm, per term.

export type TermStatus = 'UPCOMING' | 'ACTIVE' | 'COMPLETED'

export interface TermRef {
  id: string
  name: string
  session: string
  start: string
  end: string
  status: TermStatus
}

/** One subject an arm takes; staffId null = no teacher yet. */
export interface Slot {
  subjectId: string
  code: string
  name: string
  icon: string | null
  compulsory: boolean
  periodsPerWeek: number
  staffId: string | null
  staffName: string | null
  /** The teacher's employment status (ACTIVE, ON_LEAVE, or another once they have left) */
  staffStatus: string | null
}

export interface ArmPlan {
  armId: string
  name: string
  className: string
  levelLabel: string
  section: string
  sectionLabel: string
  stream: string | null
  streamLabel: string | null
  /** An SSS arm with no stream: it has no subjects until it gets one */
  needsStream: boolean
  classTeacher: string | null
  slots: Slot[]
  open: number
}

export interface TeacherLine {
  armId: string
  armName: string
  subjectId: string
  subjectName: string
  periodsPerWeek: number
}

export interface TeacherLoad {
  staffId: string
  name: string
  staffNumber: string | null
  role: string | null
  section: string | null
  status: string
  /** Active or on leave: can be given classes */
  assignable: boolean
  periods: number
  lines: TeacherLine[]
}

export interface Totals {
  slots: number
  assigned: number
  open: number
  teachers: number
  overloaded: number
  needsAttention: number
}

export interface TeachingOverview {
  session: string
  terms: TermRef[]
  term: TermRef
  editable: boolean
  readOnlyReason: string | null
  arms: ArmPlan[]
  teachers: TeacherLoad[]
  totals: Totals
  maxTeacherPeriods: number
  previous: TermRef | null
  previousCount: number
}

export interface CopyResult {
  copied: number
  skipped: number
  overview: TeachingOverview
}

export interface MyLine {
  armId: string
  armName: string
  levelLabel: string
  subjectId: string
  subjectName: string
  code: string
  icon: string | null
  compulsory: boolean
  periodsPerWeek: number
  learners: number
}

export interface MyTeaching {
  linked: boolean
  term: TermRef | null
  lines: MyLine[]
  periods: number
  maxTeacherPeriods: number
}

export const TERM_STATUS_LABEL: Record<TermStatus, string> = {
  UPCOMING: 'Upcoming',
  ACTIVE: 'In progress',
  COMPLETED: 'Ended',
}

export const statusLabel = (s: string | null) =>
  !s ? '' : s === 'ON_LEAVE' ? 'On leave' : s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, ' ')
