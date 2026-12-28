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
  /** The teacher doesn't have this subject on their "subjects I can teach" list */
  outside: boolean
  /** Why it was given anyway, e.g. "Covering an absence" */
  outsideReason: string | null
  outsideNote: string | null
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
  /** Their "subjects I can teach" */
  subjectIds: string[]
  /** Their most periods a week: their own, else the school's. More is refused. */
  limit: number
  /** Set for them alone (null: the school's limit) */
  ownLimit: number | null
}

export interface Totals {
  slots: number
  assigned: number
  open: number
  teachers: number
  overloaded: number
  needsAttention: number
  /** Assignments to a teacher without the subject on their list */
  outside: number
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
  /** GUIDE: a subject outside a teacher's list needs a reason and is flagged. STRICT: only teachers with it on their list */
  subjectPolicy: 'GUIDE' | 'STRICT'
  /** The School Admin may change the policy */
  canSetPolicy: boolean
  /** Teachers' requests to add a subject, waiting for a leader */
  pendingProposals: number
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

/** Why a subject goes to a teacher without it on their list. QUALIFIED adds it to their list. */
export const OUTSIDE_REASONS = [
  { code: 'QUALIFIED', label: 'They can teach it: add it to their subjects', hint: 'Their list just wasn\'t up to date. Not flagged.' },
  { code: 'COVER', label: 'Covering an absence', hint: 'Flagged as outside their subjects.' },
  { code: 'SHORTAGE', label: 'No qualified teacher free', hint: 'Flagged as outside their subjects.' },
  { code: 'OTHER', label: 'Other reason', hint: 'Add a short note. Flagged.' },
] as const
export type OutsideReason = (typeof OUTSIDE_REASONS)[number]['code']
