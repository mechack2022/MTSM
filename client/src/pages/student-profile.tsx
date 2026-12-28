// ============================================================================
// STUDENT PROFILE (view a learner + record actions)
// ============================================================================
// Shows everything on the learner's record, their guardians (current + past) and
// the history of changes. Actions depend on role:
//   Edit / Change class / Archive / Restore: School Admin, Principal, Head Teacher
//   Guardians: School Admin, Principal       Delete: School Admin
// The server enforces the same rules.
// ============================================================================

import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { UnifiedSidebar } from '@/components/layout/UnifiedSidebar'
import { CodeSetLabel } from '@/components/code-sets/CodeSetField'
import { ArchiveModal, ChangeClassModal, DeleteStudentModal, RestoreModal } from '@/components/students/StudentModals'
import { AddGuardianModal, EditGuardianModal, RemoveGuardianModal, ReplaceGuardianModal } from '@/components/students/GuardianModals'
import { useDismissLeavingNotice, useLeavingNotices, useMakePrimaryGuardian, useSendGuardianLogins, useChangeClassStart, useStudent, useStudentGuardians, useStudentHistory } from '@/hooks/use-students'
import { useReferenceData } from '@/hooks/use-locations'
import { useSessionOptions } from '@/hooks/use-academic-calendar'
import { useAuth } from '@/store'
import toast from 'react-hot-toast'
import type { Student, StudentFieldChange, StudentGuardianSummary, StudentHistoryAction } from '@/types/student'

import { PageHeader } from '@/components/layout/PageHeader'
import { PageFooter } from '@/components/layout/PageFooter'
import { formatPersonName } from '@/lib/format-name'
import { OutsideResultsCard } from '@/components/results/OutsideResults'
type ModalState =
  | null
  | { kind: 'class' | 'archive' | 'restore' | 'delete' | 'addGuardian' }
  | { kind: 'replaceGuardian' | 'editGuardian' | 'removeGuardian'; guardian: StudentGuardianSummary }

const SECTION_LABEL: Record<string, string> = {
  EARLY_YEARS: 'Early Years',
  PRIMARY: 'Primary',
  JUNIOR_SECONDARY: 'Junior Secondary',
  SENIOR_SECONDARY: 'Senior Secondary',
}

export function useStudentPermissions() {
  const { user } = useAuth()
  const role = (user?.roleName ?? '').toUpperCase()
  return {
    isAdmin: role === 'SCHOOL_ADMIN',
    canManage: ['SCHOOL_ADMIN', 'PRINCIPAL', 'HEAD_TEACHER'].includes(role),
    canManageGuardians: ['SCHOOL_ADMIN', 'PRINCIPAL'].includes(role),
  }
}

const fmtDate = (iso: string | null | undefined, withTime = false) => {
  if (!iso) return '—'
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso)
  if (Number.isNaN(d.getTime())) return iso
  return withTime
    ? d.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

const ageOf = (iso: string) => {
  const dob = new Date(`${iso}T00:00:00`)
  const now = new Date()
  let age = now.getFullYear() - dob.getFullYear()
  if (now.getMonth() < dob.getMonth() || (now.getMonth() === dob.getMonth() && now.getDate() < dob.getDate())) age--
  return Number.isNaN(age) ? '' : `${age} yr${age === 1 ? '' : 's'}`
}

const initials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .join('')
    .substring(0, 2)
    .toUpperCase()

// ----------------------------------------------------------------------------

function Card({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="bg-white rounded-xl shadow-sm p-6 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xs font-bold text-gray-900 uppercase tracking-wider">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}

/**
 * An existing learner's first day in class: registers and figures count from it. The school may
 * move it within the term they joined, up to the day they were enrolled.
 */
function InClassSince({ student: s, canEdit }: { student: Student; canEdit: boolean }) {
  const [open, setOpen] = useState(false)
  const [date, setDate] = useState(s.inClassSince ?? '')
  const [reason, setReason] = useState('')
  const change = useChangeClassStart(s.id)
  const editable = canEdit && !!s.inClassSinceEarliest && !!s.inClassSinceLatest
  if (!open) {
    return (
      <span className="flex items-center gap-2 flex-wrap">
        {fmtDate(s.inClassSince)}
        {editable && (
          <button
            onClick={() => {
              setDate(s.inClassSince ?? '')
              setOpen(true)
            }}
            className="text-xs font-semibold text-blue-600 hover:underline"
          >
            Change
          </button>
        )}
      </span>
    )
  }
  const bad = !date || date < (s.inClassSinceEarliest ?? '') || date > (s.inClassSinceLatest ?? '')
  return (
    <span className="flex flex-col gap-2 mt-1">
      <input
        type="date"
        value={date}
        min={s.inClassSinceEarliest ?? undefined}
        max={s.inClassSinceLatest ?? undefined}
        onChange={(e) => setDate(e.target.value)}
        className="px-3 py-2 rounded-lg border border-gray-200 bg-white text-sm"
      />
      <input
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        maxLength={300}
        placeholder="Why (optional), e.g. in the class since resumption"
        className="px-3 py-2 rounded-lg border border-gray-200 bg-white text-sm font-normal"
      />
      <span className="text-[11px] text-gray-500 font-normal">
        Between {fmtDate(s.inClassSinceEarliest)} (the term began) and {fmtDate(s.inClassSinceLatest)}. Their registers from that day can then be filled in.
      </span>
      <span className="flex gap-2">
        <button
          disabled={bad || change.isPending}
          onClick={() =>
            change.mutate(
              { date, reason: reason.trim() || undefined },
              {
                onSuccess: () => {
                  toast.success('Start date saved')
                  setOpen(false)
                },
                onError: (err: any) => toast.error(err?.message || 'Could not change the start date'),
              }
            )
          }
          className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-50"
        >
          {change.isPending ? 'Saving…' : 'Save'}
        </button>
        <button onClick={() => setOpen(false)} className="px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-semibold">
          Cancel
        </button>
      </span>
    </span>
  )
}

function Field({ label, children, locked }: { label: string; children: ReactNode; locked?: string }) {
  return (
    <div className="flex flex-col bg-gray-50 p-3 rounded-lg min-w-0">
      <span className="text-gray-500 text-[11px] font-medium flex items-center gap-1">
        {label}
        {locked && (
          <span title={locked} className="text-gray-400" aria-label={locked}>
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
          </span>
        )}
      </span>
      <span className="font-semibold text-gray-900 text-sm break-words">{children}</span>
    </div>
  )
}

function CodeList({ codeSet, values }: { codeSet: string; values: string[] }) {
  if (!values?.length) return <>None recorded</>
  return (
    <span className="flex flex-wrap gap-1.5">
      {values.map((v) => (
        <span key={v} className="px-2 py-0.5 rounded-full bg-white text-gray-800 text-xs font-semibold">
          <CodeSetLabel codeSet={codeSet} value={v} />
        </span>
      ))}
    </span>
  )
}

const ACTION_STYLE: Record<StudentHistoryAction, string> = {
  ENROLLED: 'bg-green-500',
  PROFILE_UPDATED: 'bg-blue-500',
  IDENTITY_CORRECTED: 'bg-purple-500',
  CLASS_CHANGED: 'bg-indigo-500',
  ARCHIVED: 'bg-orange-500',
  RESTORED: 'bg-green-600',
  DELETED: 'bg-red-600',
  GUARDIAN_LINKED: 'bg-teal-500',
  GUARDIAN_UNLINKED: 'bg-red-400',
  GUARDIAN_REPLACED: 'bg-orange-400',
  GUARDIAN_PRIMARY_CHANGED: 'bg-teal-600',
  GUARDIAN_UPDATED: 'bg-blue-400',
}

function ChangeValue({ change, value }: { change: StudentFieldChange; value: string | null }) {
  const { data: reference } = useReferenceData()
  if (!value) return <span className="text-gray-400 italic">empty</span>
  if (change.field === 'stateOfOriginId') return <>{reference?.states.find((s) => s.id === value)?.name ?? value}</>
  if (change.field === 'lgaId') return <>{reference?.localGovernments.find((l) => l.id === value)?.name ?? value}</>
  if (change.codeSet) {
    return (
      <>
        {value.split(', ').map((v, i) => (
          <span key={v}>
            {i > 0 && ', '}
            <CodeSetLabel codeSet={change.codeSet!} value={v} />
          </span>
        ))}
      </>
    )
  }
  if (change.field === 'status') return <>{value === 'ACTIVE' ? 'Active' : 'Archived'}</>
  return <>{value}</>
}

// ----------------------------------------------------------------------------

export default function StudentProfilePage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const perms = useStudentPermissions()
  const { data: student, isLoading, isError, error } = useStudent(id)
  const { data: guardianLinks = [] } = useStudentGuardians(id)
  const { data: history = [] } = useStudentHistory(id)
  const { data: reference } = useReferenceData()
  const { sessions } = useSessionOptions()
  const makePrimary = useMakePrimaryGuardian(id ?? '')
  const sendLogins = useSendGuardianLogins()
  const onSendLogin = (g: StudentGuardianSummary) =>
    sendLogins.mutate([id ?? ''], {
      onSuccess: (r) => {
        // Sends every held-back login of this learner's guardians
        if (r.sent) toast.success(r.sent === 1 ? `Login emailed to ${formatPersonName(g.fullName)}` : `${r.sent} guardian logins emailed`)
        else if (r.failed.length) toast.error(r.failed[0])
        else toast.success('Their login had already been sent.')
      },
    })
  const [modal, setModal] = useState<ModalState>(null)
  const [showPastGuardians, setShowPastGuardians] = useState(false)
  // A parent said the learner has left (family portal)
  const { data: leavingNotices = [] } = useLeavingNotices()
  const leaving = leavingNotices.find((n) => n.studentId === id)
  const dismissLeaving = useDismissLeavingNotice()
  const [dismissNote, setDismissNote] = useState<string | null>(null)
  // ?restore=1 (from the enrolment form) or ?archive=1 (from a leaving notice) opens that action
  const [params, setParams] = useSearchParams()
  useEffect(() => {
    if (!student || !perms.canManage) return
    const want = params.get('restore') ? 'restore' : params.get('archive') ? 'archive' : null
    if (!want) return
    if ((want === 'restore') === (student.status === 'ARCHIVED')) setModal({ kind: want })
    setParams({}, { replace: true })
  }, [student, params, perms.canManage, setParams])

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }
  if (isError || !student) {
    return (
      <div className="min-h-screen bg-gray-50">
        <UnifiedSidebar />
        <div className="pl-72 p-10">
          <div className="bg-white rounded-xl shadow-sm p-8 text-center space-y-3">
            <p className="text-gray-900 font-semibold">{(error as any)?.message || 'Learner not found.'}</p>
            <button onClick={() => navigate('/student-directory')} className="px-4 py-2 rounded-lg bg-blue-600 text-white font-medium">
              Back to Learner Directory
            </button>
          </div>
        </div>
      </div>
    )
  }

  const s: Student = student
  const archived = s.status === 'ARCHIVED'
  const session = sessions.find((x) => x.id === s.academicSessionId)
  const term = session?.terms.find((t) => t.id === s.academicTermId)
  const state = reference?.states.find((x) => x.id === s.stateOfOriginId)?.name
  const lga = reference?.localGovernments.find((x) => x.id === s.lgaId)?.name
  const current = guardianLinks.filter((g) => !g.unlinkedAt)
  const past = guardianLinks.filter((g) => g.unlinkedAt)
  const ey = s.schoolSection === 'EARLY_YEARS'
  const close = () => setModal(null)
  const lockedAtAdmission = 'Fixed at admission'

  const onMakePrimary = (g: StudentGuardianSummary) =>
    makePrimary.mutate(g.linkId, {
      onSuccess: () => toast.success(`${formatPersonName(g.fullName)} is now the primary guardian`),
      onError: (err: any) => toast.error(err?.message || 'Could not change primary guardian'),
    })

  return (
    <div className="min-h-screen bg-gray-50">
      <UnifiedSidebar />
      <div className="pl-72 pt-16">
        <PageHeader />
        <main className="px-8 py-6 w-full">
          <div className="max-w-[1280px] mx-auto space-y-6 pb-12">
            {/* Breadcrumb */}
            <div className="flex items-center gap-2 text-gray-600 text-sm">
              <button onClick={() => navigate('/student-directory')} className="hover:text-blue-600">
                Learner Directory
              </button>
              <span>›</span>
              <span className="text-blue-600 font-semibold">{formatPersonName(s.fullName)}</span>
            </div>

            {/* Header */}
            <div className="bg-white rounded-xl shadow-sm p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="flex items-center gap-5 min-w-0">
                {s.photoUrl ? (
                  <img src={s.photoUrl} alt={formatPersonName(s.fullName)} className="w-24 h-24 rounded-2xl object-cover shadow-md flex-shrink-0" />
                ) : (
                  <div className="w-24 h-24 rounded-2xl bg-blue-600 text-white flex items-center justify-center text-3xl font-bold shadow-md flex-shrink-0">
                    {initials(s.fullName)}
                  </div>
                )}
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-3 flex-wrap">
                    <h1 className="text-2xl font-bold text-gray-900">{formatPersonName(s.fullName)}</h1>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${archived ? 'bg-orange-100 text-orange-700' : 'bg-green-100 text-green-700'}`}
                    >
                      {archived ? 'Archived' : 'Active'}
                    </span>
                  </div>
                  <p className="text-sm text-blue-600 font-semibold font-mono">{s.admissionNumber}</p>
                  <p className="text-sm text-gray-600">
                    {s.classArmName ?? 'No class arm'} • {SECTION_LABEL[s.schoolSection]}
                  </p>
                  {archived && (
                    <p className="text-sm text-orange-700">
                      Archived {fmtDate(s.archivedAt)}: <CodeSetLabel codeSet="EXIT_REASON" value={s.archiveReason} />
                      {s.archiveNote ? ` — ${s.archiveNote}` : ''}
                    </p>
                  )}
                  {leaving && !archived && (
                    <div className="mt-3 rounded-xl bg-amber-50 ring-1 ring-amber-200 px-4 py-3 text-sm text-amber-900 max-w-2xl">
                      <p className="font-semibold flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[18px]">logout</span>
                        {leaving.reportedBy ? formatPersonName(leaving.reportedBy) : 'A parent'} says {formatPersonName(s.firstName)} has left the school
                      </p>
                      <p className="mt-0.5">
                        Reported in the parent portal on {new Date(leaving.reportedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                        {leaving.note ? `: "${leaving.note}"` : '.'} Archive the learner so they leave the registers, or dismiss this if they haven't left.
                      </p>
                      {perms.canManage && (
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <button onClick={() => setModal({ kind: 'archive' })} className="px-3 py-1.5 rounded-lg bg-orange-600 text-white font-semibold hover:bg-orange-700">
                            Archive learner
                          </button>
                          {dismissNote === null ? (
                            <button onClick={() => setDismissNote('')} className="px-3 py-1.5 rounded-lg bg-white ring-1 ring-amber-300 font-medium hover:bg-amber-100">
                              They haven't left
                            </button>
                          ) : (
                            <>
                              <input
                                value={dismissNote}
                                onChange={(e) => setDismissNote(e.target.value)}
                                maxLength={500}
                                placeholder="Why? e.g. parent confirmed by phone it was a mistake"
                                className="flex-1 min-w-[240px] px-3 py-1.5 rounded-lg ring-1 ring-amber-300 bg-white"
                              />
                              <button
                                disabled={!dismissNote.trim() || dismissLeaving.isPending}
                                onClick={() =>
                                  dismissLeaving.mutate(
                                    { id: leaving.id, note: dismissNote.trim() },
                                    { onSuccess: () => { setDismissNote(null); toast.success('Notice dismissed') } }
                                  )
                                }
                                className="px-3 py-1.5 rounded-lg bg-amber-700 text-white font-semibold disabled:opacity-50"
                              >
                                Dismiss
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {perms.canManage && (
                <div className="flex flex-wrap gap-2">
                  {!archived && (
                    <>
                      <button
                        onClick={() => navigate(`/students/${s.id}/edit`)}
                        className="px-4 py-2.5 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700 shadow-md"
                      >
                        Edit Profile
                      </button>
                      <button onClick={() => setModal({ kind: 'class' })} className="px-4 py-2.5 rounded-lg bg-gray-100 text-gray-700 font-medium hover:bg-gray-200">
                        Change Class
                      </button>
                      <button
                        onClick={() => setModal({ kind: 'archive' })}
                        className="px-4 py-2.5 rounded-lg bg-orange-50 text-orange-700 font-medium hover:bg-orange-100"
                      >
                        Archive
                      </button>
                    </>
                  )}
                  {archived && (
                    <button onClick={() => setModal({ kind: 'restore' })} className="px-4 py-2.5 rounded-lg bg-green-600 text-white font-semibold hover:bg-green-700 shadow-md">
                      Restore
                    </button>
                  )}
                  {perms.isAdmin && (
                    <button onClick={() => setModal({ kind: 'delete' })} className="px-4 py-2.5 rounded-lg bg-red-50 text-red-700 font-medium hover:bg-red-100">
                      Delete
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
              <div className="xl:col-span-2 space-y-6">
                <Card title="Admission & Placement">
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                    <Field label="Admission number" locked="Generated by the system; never changes">
                      <span className="font-mono">{s.admissionNumber}</span>
                    </Field>
                    <Field label="Tier" locked="Changes through promotion">
                      {SECTION_LABEL[s.schoolSection]}
                    </Field>
                    <Field label="Class arm" locked="Use Change Class">
                      {s.classArmName ?? '—'}
                    </Field>
                    <Field label="Admission session" locked={lockedAtAdmission}>
                      {session?.name ?? '—'}
                    </Field>
                    <Field label="Admission term" locked={lockedAtAdmission}>
                      {term?.name ?? '—'}
                    </Field>
                    <Field label="Admission type" locked={lockedAtAdmission}>
                      <CodeSetLabel codeSet="ADMISSION_TYPE" value={s.admissionType} />
                    </Field>
                    <Field label="How they joined" locked={lockedAtAdmission}>
                      {s.joiningRouteLabel ?? 'Not recorded'}
                      {s.joiningNote && <span className="block text-xs text-gray-500 font-normal mt-0.5">{s.joiningNote}</span>}
                    </Field>
                    <Field label="Enrolled on" locked={lockedAtAdmission}>
                      {fmtDate(s.createdAt)}
                    </Field>
                    {s.inClassSince && (
                      <Field label="In class since (attendance counts from)">
                        <InClassSince student={s} canEdit={perms.canManage} />
                      </Field>
                    )}
                    <Field label="Residency">
                      <CodeSetLabel codeSet="RESIDENCY_STATUS" value={s.residencyStatus} />
                    </Field>
                    {s.transportMode && (
                      <Field label="Transport">
                        <CodeSetLabel codeSet="TRANSPORT_MODE" value={s.transportMode} />
                      </Field>
                    )}
                    {s.schoolSection === 'SENIOR_SECONDARY' && (
                      <Field label="SSS department">
                        <CodeSetLabel codeSet="SSS_DEPARTMENT" value={s.sssDepartment} />
                      </Field>
                    )}
                    {ey && (
                      <>
                        <Field label="Meal plan">
                          <CodeSetLabel codeSet="MEAL_PLAN" value={s.mealPlan} />
                        </Field>
                        <Field label="Nap schedule">
                          <CodeSetLabel codeSet="NAP_SCHEDULE" value={s.napSchedule} />
                        </Field>
                        <Field label="Attendance schedule">
                          <CodeSetLabel codeSet="ATTENDANCE_SCHEDULE" value={s.attendanceSchedule} />
                        </Field>
                      </>
                    )}
                  </div>
                </Card>

                <Card title="Bio-data">
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                    <Field label="First name" locked="School Admin correction only">
                      {formatPersonName(s.firstName)}
                    </Field>
                    <Field label="Surname" locked="School Admin correction only">
                      {formatPersonName(s.lastName)}
                    </Field>
                    <Field label="Gender" locked="School Admin correction only">
                      <CodeSetLabel codeSet="GENDER" value={s.gender} />
                    </Field>
                    <Field label="Date of birth" locked="School Admin correction only">
                      {fmtDate(s.dateOfBirth)} ({ageOf(s.dateOfBirth)})
                    </Field>
                    <Field label="NIN" locked={s.nin ? 'School Admin correction only' : undefined}>
                      <span className="font-mono">{s.nin ?? 'Not provided'}</span>
                    </Field>
                    <Field label="State of origin (LGA)">{state ? `${state}${lga ? ` (${lga})` : ''}` : '—'}</Field>
                    <Field label="Nationality">
                      <CodeSetLabel codeSet="NATIONALITY" value={s.nationality} />
                    </Field>
                    <Field label="Religion">
                      <CodeSetLabel codeSet="RELIGION" value={s.religion} />
                    </Field>
                  </div>
                </Card>

                <Card title="Medical">
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                    <Field label="Blood group">
                      <CodeSetLabel codeSet="BLOOD_GROUP" value={s.bloodGroup} />
                    </Field>
                    <Field label="Genotype">
                      <CodeSetLabel codeSet="GENOTYPE" value={s.genotype} />
                    </Field>
                    <div className="col-span-2 md:col-span-1" />
                    <div className="col-span-2 md:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-2">
                      <Field label="Medical conditions">
                        <CodeList codeSet="MEDICAL_CONDITION" values={s.medicalConditions} />
                      </Field>
                      <Field label="Allergies">
                        <CodeList codeSet="ALLERGY" values={s.allergies} />
                      </Field>
                      {ey && (
                        <Field label="Immunizations">
                          <CodeList codeSet="IMMUNIZATION" values={s.immunizations} />
                        </Field>
                      )}
                      <Field label="Medical notes">{s.medicalNotes || 'None'}</Field>
                    </div>
                  </div>
                </Card>

                <Card title="Contacts">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                    <Field label="Residential address">{s.residentialAddress || '—'}</Field>
                    <Field label="Emergency phone">{s.emergencyContactPhone || '—'}</Field>
                    <Field label="Emergency contact relationship">
                      <CodeSetLabel codeSet="RELATIONSHIP" value={s.emergencyContactRelationship} />
                    </Field>
                  </div>
                </Card>
              </div>

              <div className="space-y-6">
                <Card
                  title={`Guardians (${current.length})`}
                  action={
                    perms.canManageGuardians &&
                    !archived && (
                      <button onClick={() => setModal({ kind: 'addGuardian' })} className="text-sm font-semibold text-blue-600 hover:underline">
                        + Add guardian
                      </button>
                    )
                  }
                >
                  <div className="space-y-3">
                    {current.map((g) => (
                      <div key={g.linkId} className="bg-gray-50 rounded-xl p-4 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-bold text-gray-900 truncate">{formatPersonName(g.fullName)}</p>
                            <p className="text-xs text-gray-600">
                              <CodeSetLabel codeSet="RELATIONSHIP" value={g.relationship} fallback="Guardian" />
                              {g.primary && ' • Primary'}
                            </p>
                          </div>
                          {g.loginPending ? (
                            <span
                              className="px-2 py-0.5 rounded text-[11px] font-bold flex-shrink-0 bg-amber-100 text-amber-800"
                              title="Their account was made by an import but their login hasn't been emailed yet"
                            >
                              Login not sent
                            </span>
                          ) : (
                            <span
                              className={`px-2 py-0.5 rounded text-[11px] font-bold flex-shrink-0 ${
                                g.emailVerified ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'
                              }`}
                              title={g.emailVerified ? 'Email verified; can sign in' : 'Has not confirmed the verification email yet'}
                            >
                              {g.emailVerified ? 'Verified' : 'Pending verification'}
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-gray-700 break-all">{g.email}</p>
                        <p className="text-sm text-gray-700">{g.phone ?? '—'}</p>
                        {g.loginPending && perms.canManage && !archived && (
                          <button
                            onClick={() => onSendLogin(g)}
                            disabled={sendLogins.isPending}
                            className="w-full mt-1 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold disabled:opacity-50"
                          >
                            {sendLogins.isPending ? 'Sending…' : 'Send login email'}
                          </button>
                        )}
                        {perms.canManageGuardians && !archived && (
                          <div className="flex flex-wrap gap-x-3 gap-y-1 pt-1 text-xs font-semibold">
                            <button onClick={() => setModal({ kind: 'editGuardian', guardian: g })} className="text-blue-600 hover:underline">
                              Edit
                            </button>
                            {!g.primary && (
                              <button onClick={() => onMakePrimary(g)} disabled={makePrimary.isPending} className="text-teal-700 hover:underline">
                                Make primary
                              </button>
                            )}
                            <button onClick={() => setModal({ kind: 'replaceGuardian', guardian: g })} className="text-orange-700 hover:underline">
                              Replace
                            </button>
                            {!g.primary && current.length > 1 && (
                              <button onClick={() => setModal({ kind: 'removeGuardian', guardian: g })} className="text-red-600 hover:underline">
                                Remove
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                    {current.length === 0 && <p className="text-sm text-gray-500">No current guardians.</p>}
                  </div>
                  {past.length > 0 && (
                    <div className="pt-1">
                      <button onClick={() => setShowPastGuardians((v) => !v)} className="text-xs font-semibold text-gray-600 hover:text-gray-900">
                        {showPastGuardians ? '▾' : '▸'} Past guardians ({past.length})
                      </button>
                      {showPastGuardians && (
                        <ul className="mt-2 space-y-2">
                          {past.map((g) => (
                            <li key={g.linkId} className="text-xs text-gray-600 bg-gray-50 rounded-lg p-3">
                              <span className="font-semibold text-gray-800">{formatPersonName(g.fullName)}</span> (
                              <CodeSetLabel codeSet="RELATIONSHIP" value={g.relationship} fallback="Guardian" />) • {fmtDate(g.linkedAt)} –{' '}
                              {fmtDate(g.unlinkedAt)}
                              {g.unlinkReason && <span className="block text-gray-500 mt-0.5">Reason: {g.unlinkReason}</span>}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </Card>

                {perms.canManage && student && <OutsideResultsCard studentId={student.id} />}

                <Card title="Record History">
                  <ol className="relative border-l-2 border-gray-100 ml-1.5 space-y-5">
                    {history.map((h) => (
                      <li key={h.id} className="pl-5 relative">
                        <span className={`absolute -left-[7px] top-1 w-3 h-3 rounded-full ${ACTION_STYLE[h.action] ?? 'bg-gray-400'}`} />
                        <p className="text-sm font-semibold text-gray-900">{h.summary}</p>
                        <p className="text-xs text-gray-500">
                          {fmtDate(h.createdAt, true)} • {h.actorName || 'System'}
                        </p>
                        {h.reason && <p className="text-xs text-gray-700 mt-1">Reason: {h.reason}</p>}
                        {h.changes.length > 0 && (
                          <ul className="mt-1.5 space-y-0.5">
                            {h.changes.map((c) => (
                              <li key={c.field} className="text-xs text-gray-600">
                                <span className="font-medium text-gray-800">{c.label}:</span> <ChangeValue change={c} value={c.from} /> →{' '}
                                <ChangeValue change={c} value={c.to} />
                              </li>
                            ))}
                          </ul>
                        )}
                      </li>
                    ))}
                    {history.length === 0 && <li className="pl-5 text-sm text-gray-500">No history yet.</li>}
                  </ol>
                </Card>
              </div>
            </div>
          </div>
        </main>
        <PageFooter />
      </div>

      {modal?.kind === 'class' && <ChangeClassModal student={s} onClose={close} />}
      {modal?.kind === 'archive' && <ArchiveModal student={s} onClose={close} defaultReason={leaving ? 'TRANSFERRED' : ''} />}
      {modal?.kind === 'restore' && <RestoreModal student={s} onClose={close} />}
      {modal?.kind === 'delete' && <DeleteStudentModal student={s} onClose={close} onDeleted={() => navigate('/student-directory')} />}
      {modal?.kind === 'addGuardian' && <AddGuardianModal student={s} onClose={close} />}
      {modal?.kind === 'replaceGuardian' && <ReplaceGuardianModal student={s} guardian={modal.guardian} onClose={close} />}
      {modal?.kind === 'editGuardian' && <EditGuardianModal student={s} guardian={modal.guardian} onClose={close} />}
      {modal?.kind === 'removeGuardian' && <RemoveGuardianModal student={s} guardian={modal.guardian} onClose={close} />}
    </div>
  )
}
