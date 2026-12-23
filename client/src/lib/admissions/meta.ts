// ============================================================================
// ADMISSIONS - TYPES & DISPLAY HELPERS
// ============================================================================
// Shapes returned by the admissions API (/api/v1/admissions, /admission-pipeline,
// /admission-questions, /exam) plus the labels and helpers every screen shares.
// Data itself comes from hooks/use-admissions.ts.
// ============================================================================

import type { SchoolSection } from '@/types/class-arm'
import { formatFullName } from '@/lib/format-name'

// ----------------------------------------------------------------------------
// Reference data
// ----------------------------------------------------------------------------

export const SECTION_LABEL: Record<SchoolSection, string> = {
  EARLY_YEARS: 'Early Years',
  PRIMARY: 'Primary',
  JUNIOR_SECONDARY: 'Junior Secondary',
  SENIOR_SECONDARY: 'Senior Secondary',
}

export const SECTIONS: SchoolSection[] = ['EARLY_YEARS', 'PRIMARY', 'JUNIOR_SECONDARY', 'SENIOR_SECONDARY']

export const CLASS_LEVELS: Record<SchoolSection, string[]> = {
  // Same names as the school's classes (ClassName on the server)
  EARLY_YEARS: ['Crèche', 'Pre-Nursery', 'Nursery 1', 'Nursery 2', 'Reception'],
  PRIMARY: ['Primary 1', 'Primary 2', 'Primary 3', 'Primary 4', 'Primary 5', 'Primary 6'],
  JUNIOR_SECONDARY: ['JSS 1', 'JSS 2', 'JSS 3'],
  SENIOR_SECONDARY: ['SSS 1', 'SSS 2', 'SSS 3'],
}

export interface Subject {
  code: string
  name: string
}

/** Must match QuestionBankService.SUBJECTS on the server. */
export const ADMISSION_SUBJECTS: Subject[] = [
  { code: 'ENG', name: 'English Language' },
  { code: 'MTH', name: 'Mathematics' },
  { code: 'VR', name: 'Verbal Reasoning' },
  { code: 'QR', name: 'Quantitative Reasoning' },
  { code: 'BSC', name: 'Basic Science' },
  { code: 'GK', name: 'General Knowledge' },
  { code: 'RDY', name: 'School Readiness' },
]

export const subjectName = (code: string) => ADMISSION_SUBJECTS.find((s) => s.code === code)?.name ?? code

// ----------------------------------------------------------------------------
// Pipeline
// ----------------------------------------------------------------------------

export type StageType = 'DOCUMENT_REVIEW' | 'ENTRANCE_TEST' | 'INTERVIEW' | 'OFFER' | 'PAYMENT' | 'PLACEMENT' | 'CUSTOM'

export const STAGE_TYPE_META: Record<StageType, { label: string; icon: string; hint: string }> = {
  DOCUMENT_REVIEW: { label: 'Document review', icon: 'fact_check', hint: 'Birth certificate, last report card and passport photo are checked.' },
  ENTRANCE_TEST: { label: 'Entrance test', icon: 'quiz', hint: 'The applicant sits the entrance test. The published result decides pass or fail.' },
  INTERVIEW: { label: 'Interview', icon: 'record_voice_over', hint: 'Applicant and guardian meet the school.' },
  OFFER: { label: 'Admission offer', icon: 'mark_email_read', hint: 'The school issues an offer; the guardian accepts or declines it through a private link in the email.' },
  PAYMENT: { label: 'Payment', icon: 'payments', hint: 'Acceptance or first-term fees, ticked by hand until the fees module exists.' },
  PLACEMENT: { label: 'Placement & enrolment', icon: 'how_to_reg', hint: 'The School Admin picks the class arm and confirms enrolment.' },
  CUSTOM: { label: 'Custom step', icon: 'checklist', hint: 'Any other step the school needs, e.g. medical screening.' },
}

/** Stage types every pipeline must keep switched on. */
export const LOCKED_STAGE_TYPES: StageType[] = ['ENTRANCE_TEST', 'OFFER', 'PLACEMENT']

export interface PipelineStage {
  id: string
  name: string
  type: StageType
  active: boolean
  notifyGuardian: boolean
  /** Emailed to the guardian when an applicant enters this stage. {child} and {school} are filled in. */
  message: string
}

export interface Pipeline {
  id: string
  version: number
  stages: PipelineStage[]
  note: string | null
  publishedAt: string
  publishedByName: string | null
}

export const activeStages = (p: { stages: PipelineStage[] } | undefined) => (p?.stages ?? []).filter((s) => s.active)

// ----------------------------------------------------------------------------
// Intakes
// ----------------------------------------------------------------------------

export type IntakeStatus = 'DRAFT' | 'OPEN' | 'CLOSED'

export interface Intake {
  id: string
  /** Built by the server from session + joining term (+ label), e.g. "2027/2028 First Term Intake – Second batch" */
  name: string
  /** Optional words that tell two intakes of the same term apart */
  label: string | null
  /** The session's name, e.g. "2027/2028" */
  session: string
  /** The calendar session applicants join; null on an intake made before intakes were linked */
  sessionId: string | null
  sessionStatus: 'UPCOMING' | 'CURRENT' | 'ARCHIVED' | null
  /** The term applicants start in */
  termId: string | null
  termName: string | null
  termStart: string | null
  termEnd: string | null
  sections: SchoolSection[]
  /** Null on a legacy intake */
  opensOn: string | null
  closesOn: string | null
  status: IntakeStatus
  /** Records from before the system: closed, no dates, seats or tests */
  legacy: boolean
  /** Seats per class, e.g. { "JSS 1": 120 }. A class left out has no limit. */
  seats: Record<string, number>
  /** Offer a freed seat (declined, lapsed, withdrawn) to the top of the waiting list automatically. */
  autoOffer: boolean
}

/** Seats of one class in an intake. A seat is taken by an accepted or enrolled applicant, or an offer still waiting for an answer. */
export interface ClassSeats {
  section: SchoolSection | null
  level: string
  /** null: no limit */
  seats: number | null
  offered: number
  accepted: number
  enrolled: number
  taken: number
  /** null: no limit */
  free: number | null
  /** Passed (or exempt) applicants at the offer stage without an offer yet */
  waiting: number
}

/** What the intake form sends. */
export interface IntakeInput {
  /** Optional; the name itself is built from the session and term */
  label: string | null
  sessionId: string
  termId: string | null
  sections: SchoolSection[]
  opensOn: string | null
  closesOn: string | null
  status: IntakeStatus
  seats: Record<string, number>
  autoOffer: boolean
  legacy: boolean
}

export interface IntakeSeats {
  intakeId: string
  classes: ClassSeats[]
}

// ----------------------------------------------------------------------------
// Question bank
// ----------------------------------------------------------------------------

/** Objective questions only: every question is marked automatically. */
export type QuestionType = 'SINGLE' | 'MULTIPLE' | 'TRUE_FALSE'

export const QUESTION_TYPE_META: Record<QuestionType, { label: string; icon: string }> = {
  SINGLE: { label: 'Single choice', icon: 'radio_button_checked' },
  MULTIPLE: { label: 'Multiple choice', icon: 'check_box' },
  TRUE_FALSE: { label: 'True / False', icon: 'rule' },
}

export type Difficulty = 'EASY' | 'MEDIUM' | 'HARD'
export type QuestionStatus = 'DRAFT' | 'PENDING' | 'APPROVED' | 'RETIRED'

export interface QuestionOption {
  id: string
  text: string
}

export interface Question {
  id: string
  subject: string
  section: SchoolSection
  /** The class the question is for (the class the child applies to). Older questions may have none. */
  level: string | null
  type: QuestionType
  text: string
  options: QuestionOption[]
  /** Ids of the correct option(s). Staff only; never sent to candidates. */
  correct: string[]
  marks: number
  difficulty: Difficulty
  status: QuestionStatus
  author: string | null
  authorSchoolId: string | null
  /** Set when a school submitted it; null when the tenant wrote it. */
  authorSchool: string | null
  reviewNote: string | null
  createdAt: string
}

export interface SaveQuestionInput {
  subject: string
  section: SchoolSection
  level: string
  type: QuestionType
  text: string
  options: QuestionOption[]
  correct: string[]
  marks: number
  difficulty: Difficulty
  /** Save without sending for approval (schools) or without making it live (tenant). */
  draft: boolean
}

export function correctAnswerOf(q: Pick<Question, 'options' | 'correct'>) {
  return q.options.filter((o) => q.correct.includes(o.id)).map((o) => o.text).join(', ')
}

export interface QuestionImportResult {
  dryRun: boolean
  rowsRead: number
  ready: number
  created: number
  skipped: number
  errors: number
  rows: {
    row: number
    subject: string
    tier: string
    level: string | null
    type: string
    question: string
    action: 'READY' | 'CREATED' | 'SKIPPED' | 'ERROR'
    message: string | null
  }[]
}

// ----------------------------------------------------------------------------
// Test papers
// ----------------------------------------------------------------------------

export interface TestSection {
  id: string
  subject: string
  selection: 'FIXED' | 'RANDOM'
  questionIds: string[]
  randomCount: number
  marksEach: number
  /** Paper tests only: the maximum score teachers enter against. */
  paperMaxMarks: number
}

export type PaperStatus = 'DRAFT' | 'PUBLISHED' | 'IN_PROGRESS' | 'CLOSED' | 'RESULTS_PUBLISHED'
export type PaperMode = 'CBT' | 'PAPER'
export type PaperVenue = 'SCHOOL' | 'REMOTE'

export interface TestPaper {
  id: string
  intakeId: string
  /** Built by the server from class + intake (+ label): "JSS 1 Entrance Test – 2026/2027 First Term" */
  name: string
  /** Optional words that tell two papers of one class and intake apart, e.g. "Resit" */
  label: string | null
  section: SchoolSection
  level: string
  mode: PaperMode
  venue: PaperVenue
  testDate: string
  /** "HH:mm:ss" */
  startTime: string
  durationMinutes: number
  instructions: string | null
  passMark: number
  shuffle: boolean
  status: PaperStatus
  /** Only admissions managers receive it. */
  invigilatorPin: string | null
  sections: TestSection[]
  maxMarks: number
  candidates: number
  /** What still stops a draft from being scheduled (from the server). */
  problems: string[]
  resultsPublishedAt: string | null
  resultsPublishedBy: string | null
}

export type SavePaperInput = Omit<
  TestPaper,
  'id' | 'name' | 'status' | 'invigilatorPin' | 'maxMarks' | 'candidates' | 'problems' | 'resultsPublishedAt' | 'resultsPublishedBy'
>

/** Same as the server (EntranceTestService.paperName). */
export function paperName(level: string, intake: Intake | undefined, label: string | null | undefined) {
  if (!level || !intake) return ''
  const base = `${level} Entrance Test – ${intake.termName ? `${intake.session} ${intake.termName}` : intake.name}`
  const l = (label ?? '').trim().replace(/\s+/g, ' ')
  return l ? `${base} – ${l}` : base
}

/** Problems with a paper's label (the server checks the same). */
export function paperLabelError(label: string, level: string, intake: Intake | undefined) {
  const l = label.trim().toLowerCase()
  if (!l) return undefined
  if (l.length > 60) return 'Keep the label under 60 characters'
  if (/\d{4}\s*\/\s*\d{4}/.test(l)) return "Leave the session out of the label: it's added from the intake."
  if (level && l.replace(/ /g, '').includes(level.toLowerCase().replace(/ /g, ''))) return "Leave the class out of the label: it's added from the class you pick."
  if (intake?.termName && l.includes(intake.termName.toLowerCase())) return "Leave the term out of the label: it's added from the intake."
  return undefined
}

const isoToday = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/**
 * When a test can be held: from today and from when the intake opens, to the end of the term
 * applicants join (the server checks the same). Warnings don't block.
 */
export function paperDateRules(intake: Intake | undefined, holidays: { name: string; startDate: string; endDate: string }[] = []) {
  const today = isoToday()
  const min = intake?.opensOn && intake.opensOn > today ? intake.opensOn : today
  const max = intake?.termEnd ?? undefined
  return {
    min,
    max,
    error(date: string) {
      if (!date) return 'Enter the test date'
      if (date < today) return "The test date can't be in the past."
      if (intake?.opensOn && date < intake.opensOn) return `The test can't be before ${intake.name} opens on ${fmtDate(intake.opensOn)}: no applicant can be registered before then.`
      if (intake?.termEnd && date > intake.termEnd) return `The test must be by the end of ${intake.termName} (${fmtDate(intake.termEnd)}), the term these applicants join.`
      return undefined
    },
    warnings(date: string) {
      if (!date) return [] as string[]
      const out: string[] = []
      if (intake?.closesOn && date > intake.closesOn) out.push(`After applications close (${fmtDate(intake.closesOn)}): only applicants already registered can sit it.`)
      const day = new Date(`${date}T00:00:00`).getDay()
      if (day === 0 || day === 6) out.push(`${day === 0 ? 'Sunday' : 'Saturday'}: check the school is open.`)
      const h = holidays.find((x) => date >= x.startDate && date <= x.endDate)
      if (h) out.push(`${h.name} is a holiday in your calendar.`)
      return out
    },
  }
}

/** Maximum marks of one subject, using the bank for fixed CBT questions. */
export function sectionMax(paper: Pick<TestPaper, 'mode'>, s: TestSection, questions: Question[]) {
  if (paper.mode === 'PAPER') return s.paperMaxMarks
  if (s.selection === 'RANDOM') return s.randomCount * s.marksEach
  return s.questionIds.reduce((t, id) => t + (questions.find((q) => q.id === id)?.marks ?? 0), 0)
}

export const shortTime = (t: string | null | undefined) => (t ? t.slice(0, 5) : '')

// ----------------------------------------------------------------------------
// Applications
// ----------------------------------------------------------------------------

export type SittingStatus = 'SCHEDULED' | 'IN_PROGRESS' | 'SUBMITTED' | 'ABSENT'

export interface Score {
  total: number
  max: number
  pct: number
  pending: boolean
  bySection: { sectionId: string; subject: string; score: number; max: number; pending: boolean }[]
}

export interface Sitting {
  id: string
  paperId: string
  candidateNo: string
  /** Only admissions managers receive it. */
  accessCode: string | null
  status: SittingStatus
  startedAt: string | null
  submittedAt: string | null
  autoSubmitted: boolean
  tabSwitches: number
  paperScores: Record<string, number>
  /** Provisional score (detail and candidate lists only). */
  score: Score | null
  /** Earlier attempts, oldest first, kept when the candidate was moved to another date or allowed a resit. */
  previousAttempts: PreviousAttempt[]
}

export interface PreviousAttempt {
  /** RESCHEDULE: had not written (absent or new date). RESIT: wrote it and was allowed to write again. */
  kind: 'RESCHEDULE' | 'RESIT'
  paperId: string
  paperName: string
  candidateNo: string
  status: SittingStatus
  submittedAt: string | null
  reason: string
  by: string
  at: string
}

export type ExemptionKind = 'TRANSFER' | 'SIBLING' | 'STAFF_CHILD' | 'OTHER'

export const EXEMPTION_KINDS: { id: ExemptionKind; label: string; hint: string }[] = [
  { id: 'TRANSFER', label: 'Transfer with previous results', hint: 'Coming from another school with report cards for this class.' },
  { id: 'SIBLING', label: 'Sibling of a current learner', hint: 'A brother or sister is already in the school.' },
  { id: 'STAFF_CHILD', label: 'Child of a staff member', hint: 'Parent or guardian works at the school.' },
  { id: 'OTHER', label: 'Other reason', hint: 'Explain in the reason below.' },
]

export interface Exemption {
  kind: ExemptionKind
  label: string
  reason: string
  by: string
  at: string
}

/** Final once published. */
export interface TestResult {
  paperId: string
  total: number
  max: number
  pct: number
  passMark: number
  passed: boolean
  bySubject: { subject: string; score: number; max: number }[]
  publishedAt: string
  publishedBy: string
}

export type ApplicationStatus = 'IN_PROGRESS' | 'NOT_ADMITTED' | 'OFFERED' | 'ACCEPTED' | 'DECLINED' | 'WITHDRAWN' | 'ENROLLED'

export const APPLICATION_STATUS_META: Record<ApplicationStatus, { label: string; cls: string }> = {
  IN_PROGRESS: { label: 'In progress', cls: 'bg-blue-100 text-blue-700' },
  NOT_ADMITTED: { label: 'Not admitted', cls: 'bg-red-100 text-red-700' },
  OFFERED: { label: 'Offer issued', cls: 'bg-amber-100 text-amber-800' },
  ACCEPTED: { label: 'Offer accepted', cls: 'bg-teal-100 text-teal-700' },
  DECLINED: { label: 'Offer declined', cls: 'bg-slate-200 text-slate-700' },
  WITHDRAWN: { label: 'Withdrawn', cls: 'bg-slate-200 text-slate-700' },
  ENROLLED: { label: 'Enrolled', cls: 'bg-green-100 text-green-700' },
}

export const CLOSED_STATUSES: ApplicationStatus[] = ['NOT_ADMITTED', 'WITHDRAWN', 'DECLINED', 'ENROLLED']

export interface Guardian {
  firstName: string
  lastName: string
  relationship: string
  phone: string
  email: string
}

export interface Documents {
  birthCertificate: boolean
  reportCard: boolean
  passportPhoto: boolean
}

export interface Application {
  id: string
  ref: string
  intakeId: string
  section: SchoolSection
  level: string
  firstName: string
  lastName: string
  dateOfBirth: string
  gender: string
  priorSchool: string | null
  admissionType: string
  guardian: Guardian
  pipelineId: string
  stageId: string
  stageName: string | null
  stageType: StageType | null
  status: ApplicationStatus
  documents: Documents
  payment: { status: 'PAID' | 'NOT_PAID'; by: string | null; at: string | null; note: string | null }
  result: TestResult | null
  sitting: Sitting | null
  studentId: string | null
  closedReason: string | null
  createdAt: string
  /** Null until an offer is issued. */
  offer: OfferInfo | null
  /** Set when the School Admin exempted the applicant from the entrance test. */
  exemption: Exemption | null
  /** Place on the waiting list for a seat in the class (1 = next); null when not waiting. */
  waitlistPosition: number | null
}

export type OfferLinkState = 'OPEN' | 'ACCEPTED' | 'DECLINED' | 'EXPIRED' | 'LOCKED' | 'CLOSED'

export interface OfferInfo {
  issuedAt: string | null
  /** Last day the guardian can answer through the link. */
  respondBy: string | null
  linkState: OfferLinkState
  failedChecks: number
  answeredAt: string | null
  /** GUARDIAN_LINK: the guardian answered online. STAFF: recorded by the school, with a note. */
  answeredVia: 'GUARDIAN_LINK' | 'STAFF' | null
  answeredBy: string | null
  note: string | null
  /** When the "please answer by" reminder was emailed. */
  reminderSentAt: string | null
  /** When the respond-by date passed without an answer (the seat was freed). */
  lapsedAt: string | null
}

/** An offer whose respond-by date has passed without an answer. It no longer holds a seat. */
export const offerLapsed = (a: Pick<Application, 'status' | 'offer'>) =>
  a.status === 'OFFERED' && (a.offer?.linkState === 'EXPIRED' || !!a.offer?.lapsedAt)

/** What the guardian's private offer link shows (public, no account). */
export interface OfferView {
  schoolName: string
  childFirstName: string
  childLastName: string
  level: string
  intake: string | null
  guardianFirstName: string
  respondBy: string | null
  state: OfferLinkState
  notice: string | null
  answeredAt: string | null
}

export interface AppEvent {
  at: string
  by: string | null
  icon: string
  text: string
}

export interface GuardianMessage {
  id: string
  at: string
  by: string | null
  channel: 'EMAIL' | 'SMS'
  to: string
  subject: string
  body: string
  status: 'SENT' | 'QUEUED' | 'FAILED'
}

export interface ApplicationDetail {
  application: Application
  /** The pipeline version this application follows. */
  stages: PipelineStage[]
  /** Why "Move on" is disabled; null when it is allowed. */
  blocker: string | null
  events: AppEvent[]
  messages: GuardianMessage[]
  /** Seats of the applicant's class in the intake; null when unknown. */
  seats: ClassSeats | null
  /** Why the guardian could not get a portal account at enrolment (e.g. phone used by another account); null when fine. */
  guardianAccountProblem: string | null
}

export interface RegisterApplicantInput {
  intakeId: string
  section: SchoolSection
  level: string
  firstName: string
  lastName: string
  dateOfBirth: string
  gender: string
  priorSchool: string
  admissionType: string
  guardian: Guardian
  documents: Documents
}

/** One row of a paper's candidate list. */
export interface Candidate {
  applicationId: string
  ref: string
  firstName: string
  lastName: string
  applicationStatus: ApplicationStatus
  sitting: Sitting
  result: TestResult | null
}

// ----------------------------------------------------------------------------
// Exam portal
// ----------------------------------------------------------------------------

export interface ExamQuestion {
  id: string
  type: QuestionType
  text: string
  options: QuestionOption[]
  marks: number
}

export interface ExamSession {
  candidateNo: string
  firstName: string
  paperName: string
  level: string
  instructions: string | null
  durationMinutes: number
  status: SittingStatus
  startedAt: string | null
  deadlineAt: string | null
  serverNow: string
  /** Subject codes, known before the test starts. */
  subjects: string[]
  questionCount: number
  sections: { id: string; subject: string; questions: ExamQuestion[] }[]
  answers: Record<string, string[]>
}

// ----------------------------------------------------------------------------
// Helpers
// ----------------------------------------------------------------------------

export const fmtDate = (iso?: string | null) =>
  iso ? new Date(iso.length === 10 ? `${iso}T00:00:00` : iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'
export const fmtDateTime = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'

export function ageOn(dob: string, on = new Date()) {
  const d = new Date(`${dob}T00:00:00`)
  let years = on.getFullYear() - d.getFullYear()
  const m = on.getMonth() - d.getMonth()
  if (m < 0 || (m === 0 && on.getDate() < d.getDate())) years--
  return years
}

/** Display name, formatted consistently (display and search only, never for request bodies) */
export const fullName = (a: { firstName: string; lastName: string }) => formatFullName(a.firstName, a.lastName)
export const guardianName = (a: { guardian: Guardian }) => `${a.guardian.firstName} ${a.guardian.lastName}`

export function errorText(err: unknown, fallback = 'Something went wrong') {
  if (err && typeof err === 'object' && 'message' in err && typeof (err as { message: unknown }).message === 'string') {
    return (err as { message: string }).message
  }
  return fallback
}

/**
 * School roles for admissions; the server enforces the same rules.
 * The registrar runs admissions; only the School Admin builds papers,
 * publishes results and confirms enrolment.
 */
export function admissionsPermissions(roleName?: string | null) {
  const role = (roleName ?? '').toUpperCase()
  const isAdmin = role === 'SCHOOL_ADMIN'
  const isRegistrar = role === 'REGISTRAR'
  return {
    canManage: isAdmin || isRegistrar,
    canConfirmEnrol: isAdmin,
    canPublishResults: isAdmin,
    canBuildPapers: isAdmin,
    canMark: isAdmin || isRegistrar || ['PRINCIPAL', 'HEAD_TEACHER', 'TEACHER', 'CLASS_TEACHER', 'SUBJECT_TEACHER'].includes(role),
    roleLabel: isAdmin ? 'School Admin' : isRegistrar ? 'Registrar' : role ? role.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()) : 'Staff',
  }
}
