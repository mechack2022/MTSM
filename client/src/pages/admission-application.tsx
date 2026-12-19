// ============================================================================
// ADMISSIONS - APPLICATION DETAIL
// ============================================================================
// One applicant's journey: stage stepper, the action for the current stage,
// the (final) entrance test result, guardian messages and the full timeline.
// Registrar or School Admin run the stages and issue offers; only the School
// Admin can confirm enrolment, which opens the real Enroll Student form
// pre-filled from this application.
// Data: /api/v1/admissions/applications/{id}. The server decides what may happen
// next (blocker) and sends the guardian emails.
// ============================================================================

import { useState, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useAuth } from '@/store'
import {
  useAdvanceApplication,
  useApplication,
  useIntakes,
  useIssueOffer,
  useResendOfferLink,
  useMessageGuardian,
  usePapers,
  useRecordOfferAnswer,
  useResendSlip,
  useScheduleCandidates,
  useSetDocuments,
  useSetPayment,
  useWithdrawApplication,
} from '@/hooks/use-admissions'
import { displayPhone } from '@/lib/validations/phone'
import { CodeSetLabel } from '@/components/code-sets/CodeSetField'
import {
  AdmissionsShell,
  Card,
  CardHeader,
  Dialog,
  EmptyState,
  Icon,
  Pill,
  Req,
  StageStepper,
  StatusPill,
  btn,
  inputCls,
  labelCls,
} from '@/components/admissions/ui'
import {
  SECTION_LABEL,
  STAGE_TYPE_META,
  CLOSED_STATUSES,
  activeStages,
  admissionsPermissions,
  ageOn,
  errorText,
  fmtDate,
  fmtDateTime,
  fullName,
  guardianName,
  shortTime,
  subjectName,
  offerLapsed,
  type Application,
  type ClassSeats,
  type PipelineStage,
} from '@/lib/admissions/meta'
import { formatPersonName } from '@/lib/format-name'
import { ExemptDialog, RescheduleDialog, type RescheduleMode } from '@/components/admissions/TestDialogs'
import { EditApplicantDialog } from '@/components/admissions/EditApplicantDialog'

/** Runs a mutation with the usual success / error toasts. */
function useRun() {
  return <T,>(m: { mutate: (v: T, o: { onSuccess: () => void; onError: (e: unknown) => void }) => void }, vars: T, done: string, after?: () => void) =>
    m.mutate(vars, {
      onSuccess: () => {
        if (done) toast.success(done)
        after?.()
      },
      onError: (e) => toast.error(errorText(e)),
    })
}

export default function AdmissionApplicationPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const perms = admissionsPermissions(user?.roleName)
  const { data: detail, isLoading, error } = useApplication(id)
  const { data: intakes = [] } = useIntakes()
  const advanceMutation = useAdvanceApplication(id ?? '')
  const run = useRun()
  const [messaging, setMessaging] = useState(false)
  const [withdrawing, setWithdrawing] = useState(false)
  const [reopening, setReopening] = useState(false)
  const [editing, setEditing] = useState(false)

  if (!detail) {
    return (
      <AdmissionsShell
        title={isLoading ? 'Loading application…' : 'Application not found'}
        crumbs={[{ label: 'Admissions', to: '/admissions-enrollment' }, { label: isLoading ? '…' : 'Not found' }]}
      >
        <Card>
          {isLoading ? (
            <EmptyState icon="hourglass_empty" title="Loading application…" />
          ) : (
            <EmptyState
              icon="search_off"
              title="This application does not exist"
              body={error ? errorText(error) : undefined}
              action={
                <button className={btn.primary} onClick={() => navigate('/admissions-enrollment')}>
                  Back to admissions
                </button>
              }
            />
          )}
        </Card>
      </AdmissionsShell>
    )
  }

  const a = detail.application
  const stages = activeStages(detail)
  const stage = detail.stages.find((s) => s.id === a.stageId)
  const blocker = detail.blocker
  const closed = CLOSED_STATUSES.includes(a.status)
  const isLast = stages[stages.length - 1]?.id === a.stageId
  const next = stages[stages.findIndex((s) => s.id === a.stageId) + 1]

  const advance = () =>
    run(advanceMutation, undefined, `Moved to ${next?.name}${next?.notifyGuardian && next.type !== 'OFFER' ? '. The guardian is emailed.' : ''}`)

  return (
    <AdmissionsShell
      title={fullName(a)}
      subtitle={`${a.ref} · applying for ${a.level} (${SECTION_LABEL[a.section]}) · ${intakes.find((i) => i.id === a.intakeId)?.name ?? ''}`}
      crumbs={[{ label: 'Admissions', to: '/admissions-enrollment' }, { label: a.ref }]}
      actions={
        <>
          <StatusPill status={a.status} />
          {perms.canManage && (
            <button type="button" className={btn.secondary} onClick={() => setMessaging(true)}>
              <span className="flex items-center gap-2">
                <Icon name="mail" className="text-[18px]" />
                Message guardian
              </span>
            </button>
          )}
          {(a.status === 'OFFERED' || a.status === 'ACCEPTED' || a.status === 'ENROLLED') && !offerLapsed(a) && (
            <button type="button" className={btn.ghost} title="Opens a printable letter (Print or Save as PDF)" onClick={() => window.open(`/admissions/applications/${a.id}/print/letter`, '_blank')}>
              <Icon name="print" className="text-[18px]" />
              Admission letter
            </button>
          )}
          {a.sitting && (a.sitting.status === 'SCHEDULED' || a.sitting.status === 'IN_PROGRESS') && !a.result && (
            <button type="button" className={btn.ghost} title="Opens a printable exam slip" onClick={() => window.open(`/admissions/applications/${a.id}/print/slip`, '_blank')}>
              <Icon name="print" className="text-[18px]" />
              Exam slip
            </button>
          )}
          {perms.canManage && !closed && (
            <button type="button" className={btn.ghost} title="Correct the child's or guardian's details" onClick={() => setEditing(true)}>
              <Icon name="edit" className="text-[18px]" />
              Edit details
            </button>
          )}
          {perms.canManage && !closed && (
            <button type="button" className={btn.ghost} onClick={() => setWithdrawing(true)}>
              <Icon name="block" className="text-[18px]" />
              Withdraw
            </button>
          )}
          {a.status === 'ENROLLED' && a.studentId && (
            <button type="button" className={btn.primary} onClick={() => navigate(`/students/${a.studentId}`)}>
              <Icon name="badge" className="text-[18px]" />
              Open learner profile
            </button>
          )}
        </>
      }
    >
      <Card className="px-5 py-6">
        <StageStepper stages={stages} currentId={a.stageId} done={a.status === 'ENROLLED'} />
      </Card>

      <div className="grid lg:grid-cols-[1fr_340px] gap-6 items-start">
        <div className="flex flex-col gap-6">
          {/* ---- Current step ---- */}
          {a.offer?.answeredAt && (closed || stage?.type !== 'OFFER') && (
            <Card>
              <div className="px-5 py-3">
                <OfferAnswerLine a={a} />
              </div>
            </Card>
          )}
          {!closed && stage && (
            <Card>
              <CardHeader icon={STAGE_TYPE_META[stage.type].icon} title={`Current step: ${stage.name}`} subtitle={STAGE_TYPE_META[stage.type].hint} />
              <div className="p-5 flex flex-col gap-4 text-sm">
                <StageAction
                  a={a}
                  stage={stage}
                  seats={detail.seats}
                  canManage={perms.canManage}
                  canConfirm={perms.canConfirmEnrol}
                  onConfirm={() => navigate(`/enroll-student?application=${a.id}`)}
                />
                {!isLast && (
                  <div className="flex items-center justify-between gap-4 pt-4 border-t border-slate-100">
                    <p className={`text-xs ${blocker ? 'text-amber-700' : 'text-slate-500'} flex items-center gap-1.5`}>
                      <Icon name={blocker ? 'info' : 'arrow_forward'} className="text-[16px]" />
                      {blocker ?? `Next: ${next?.name}${next?.notifyGuardian ? ' (the guardian will be emailed)' : ''}`}
                    </p>
                    {perms.canManage && stage.type !== 'ENTRANCE_TEST' && (
                      <button type="button" className={btn.primary} disabled={!!blocker || advanceMutation.isPending} onClick={advance}>
                        Move to {next?.name}
                        <Icon name="arrow_forward" className="text-[18px]" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            </Card>
          )}

          {closed && a.status !== 'ENROLLED' && (
            <Card className="p-5 flex items-start gap-3 text-sm">
              <Icon name="block" className="text-[22px] text-slate-500" />
              <div>
                <p className="font-semibold text-slate-900">This application is closed: {a.status === 'NOT_ADMITTED' ? 'not admitted' : a.status === 'DECLINED' ? 'the guardian declined the offer' : 'withdrawn'}.</p>
                <p className="text-slate-600 mt-0.5">
                  {a.closedReason ? `${a.closedReason}. ` : ''}
                  {a.status === 'NOT_ADMITTED' && a.result
                    ? 'Entrance test results are final once published.'
                    : a.status === 'NOT_ADMITTED' && a.sitting?.status === 'ABSENT'
                      ? 'The School Admin can reopen it with a new test date if the absence had a good reason.'
                      : 'No further steps can be taken.'}
                </p>
              </div>
              {a.status === 'NOT_ADMITTED' && a.sitting?.status === 'ABSENT' && !a.result && perms.canConfirmEnrol && (
                <button type="button" className={`${btn.secondary} ml-auto shrink-0`} onClick={() => setReopening(true)}>
                  <span className="flex items-center gap-2">
                    <Icon name="restart_alt" className="text-[18px]" />
                    Reopen for a new date
                  </span>
                </button>
              )}
            </Card>
          )}

          {/* ---- Guardian contact clash: caught now, not at enrolment ---- */}
          {detail.guardianAccountProblem && (
            <Card className="p-5 flex items-start gap-3 ring-1 ring-amber-200 bg-amber-50">
              <Icon name="contact_phone" className="text-[22px] text-amber-700" />
              <div className="text-sm flex-1">
                <p className="font-semibold text-amber-900">Fix the guardian's contact details before enrolment</p>
                <p className="text-amber-900/80 mt-0.5">{detail.guardianAccountProblem}</p>
              </div>
              {perms.canManage && (
                <button type="button" className={`${btn.secondary} shrink-0`} onClick={() => setEditing(true)}>
                  <span className="flex items-center gap-2">
                    <Icon name="edit" className="text-[18px]" />
                    Edit details
                  </span>
                </button>
              )}
            </Card>
          )}

          {/* ---- Exemption ---- */}
          {a.exemption && (
            <Card>
              <CardHeader
                icon="verified_user"
                title="Entrance test: exempt"
                subtitle={`${a.exemption.label} · by ${a.exemption.by} on ${fmtDateTime(a.exemption.at)}`}
                right={<Pill cls="bg-teal-100 text-teal-700">No test</Pill>}
              />
              <p className="px-5 py-4 text-sm text-slate-700">{a.exemption.reason}</p>
            </Card>
          )}

          {/* ---- Result ---- */}
          {a.result && (
            <Card>
              <CardHeader
                icon="workspace_premium"
                title="Entrance test result"
                subtitle={`Published ${fmtDateTime(a.result.publishedAt)} by ${a.result.publishedBy} · pass mark ${a.result.passMark}%`}
                right={
                  <Pill cls="bg-slate-100 text-slate-700">
                    <Icon name="lock" className="text-[12px]" />
                    Final
                  </Pill>
                }
              />
              <div className="p-5">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-slate-500 uppercase tracking-wide">
                      <th className="pb-2">Subject</th>
                      <th className="pb-2 text-right">Score</th>
                      <th className="pb-2 w-1/3" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {a.result.bySubject.map((s) => (
                      <tr key={s.subject}>
                        <td className="py-2 font-medium text-slate-800">{subjectName(s.subject)}</td>
                        <td className="py-2 text-right tabular-nums">
                          {s.score} / {s.max}
                        </td>
                        <td className="py-2 pl-4">
                          <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                            <div className="h-full bg-blue-600" style={{ width: `${s.max ? (s.score / s.max) * 100 : 0}%` }} />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="font-bold text-slate-900">
                      <td className="pt-3">Total</td>
                      <td className="pt-3 text-right tabular-nums">
                        {a.result.total} / {a.result.max} ({a.result.pct}%)
                      </td>
                      <td className="pt-3 pl-4">
                        <Pill cls={a.result.passed ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}>{a.result.passed ? 'Passed' : 'Below pass mark'}</Pill>
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </Card>
          )}

          {/* ---- Messages ---- */}
          <Card>
            <CardHeader
              icon="mail"
              title="Messages to the guardian"
              subtitle={`Sent to ${a.guardian.email}. SMS will be added once a provider is configured.`}
              right={
                perms.canManage ? (
                  <button type="button" className={btn.ghost} onClick={() => setMessaging(true)}>
                    <Icon name="edit" className="text-[18px]" />
                    New message
                  </button>
                ) : undefined
              }
            />
            {detail.messages.length === 0 ? (
              <EmptyState icon="mail" title="No messages yet" />
            ) : (
              <ul className="divide-y divide-slate-100">
                {[...detail.messages].reverse().map((m) => (
                  <li key={m.id} className="px-5 py-3 text-sm">
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-semibold text-slate-900">{m.subject}</p>
                      <span className="text-xs text-slate-500 whitespace-nowrap">{fmtDateTime(m.at)}</span>
                    </div>
                    <p className="text-slate-600 mt-1">{m.body}</p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      {m.channel} to {m.to} ·{' '}
                      <span className={m.status === 'FAILED' ? 'text-red-600 font-semibold' : m.status === 'QUEUED' ? 'text-amber-700' : ''}>
                        {m.status === 'FAILED' ? 'not delivered' : m.status.toLowerCase()}
                      </span>{' '}
                      · by {m.by ?? 'System'}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        {/* ---- Side panel ---- */}
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader icon="child_care" title="Applicant" />
            <dl className="p-5 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <Info label="Date of birth" value={`${fmtDate(a.dateOfBirth)} (${ageOn(a.dateOfBirth)} yrs)`} />
              <Info label="Gender" value={<CodeSetLabel codeSet="GENDER" value={a.gender} />} />
              <Info label="Applying for" value={a.level} />
              <Info label="Admission type" value={<CodeSetLabel codeSet="ADMISSION_TYPE" value={a.admissionType} />} />
              <Info label="Previous school" value={a.priorSchool ?? '—'} wide />
            </dl>
          </Card>
          <Card>
            <CardHeader icon="family_restroom" title="Guardian" right={<Pill cls="bg-slate-100 text-slate-600">No account yet</Pill>} />
            <dl className="p-5 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <Info label="Name" value={guardianName(a)} />
              <Info label="Relationship" value={<CodeSetLabel codeSet="RELATIONSHIP" value={a.guardian.relationship} />} />
              <Info label="Phone" value={displayPhone(a.guardian.phone)} />
              <Info label="Email" value={a.guardian.email} wide />
            </dl>
          </Card>
          <Card>
            <CardHeader icon="history" title="Timeline" />
            <ol className="p-5 flex flex-col gap-4">
              {[...detail.events].reverse().map((e, i) => (
                <li key={i} className="flex gap-3 text-sm">
                  <div className="w-7 h-7 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
                    <Icon name={e.icon} className="text-[15px]" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-slate-800">{e.text}</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {fmtDateTime(e.at)} · {e.by ?? 'System'}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>

      {messaging && <MessageDialog a={a} onClose={() => setMessaging(false)} />}
      {editing && <EditApplicantDialog a={a} onClose={() => setEditing(false)} />}
      {reopening && a.sitting && <RescheduleDialog a={a} fromPaperId={a.sitting.paperId} mode="reopen" onClose={() => setReopening(false)} />}
      {withdrawing && <WithdrawDialog a={a} onClose={() => setWithdrawing(false)} />}
    </AdmissionsShell>
  )
}

function Info({ label, value, wide }: { label: string; value: ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? 'col-span-2' : ''}>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="font-medium text-slate-900 break-words">{value}</dd>
    </div>
  )
}

/** The controls for whatever stage the applicant is on. */
function StageAction({
  a,
  stage,
  seats,
  canManage,
  canConfirm,
  onConfirm,
}: {
  a: Application
  stage: PipelineStage
  seats: ClassSeats | null
  canManage: boolean
  /** School Admin: confirm enrolment, exempt from the test, allow resits */
  canConfirm: boolean
  onConfirm: () => void
}) {
  const navigate = useNavigate()
  const run = useRun()
  const { data: papers = [] } = usePapers()
  const [paperId, setPaperId] = useState('')
  const [payNote, setPayNote] = useState('')
  const [showCode, setShowCode] = useState(false)
  const setDocuments = useSetDocuments(a.id)
  const setPayment = useSetPayment(a.id)
  const schedule = useScheduleCandidates(paperId)
  const resend = useResendSlip(a.sitting?.paperId ?? '')
  const [exempting, setExempting] = useState(false)
  const [moving, setMoving] = useState<RescheduleMode | null>(null)

  switch (stage.type) {
    case 'DOCUMENT_REVIEW':
      return (
        <div className="grid sm:grid-cols-3 gap-3">
          {(
            [
              ['birthCertificate', 'Birth certificate'],
              ['reportCard', 'Last report card'],
              ['passportPhoto', 'Passport photograph'],
            ] as const
          ).map(([k, label]) => (
            <label key={k} className={`flex items-center gap-3 p-3 rounded-lg ring-1 ${canManage ? 'cursor-pointer' : ''} ${a.documents[k] ? 'ring-green-500 bg-green-50' : 'ring-slate-200'}`}>
              <input
                type="checkbox"
                disabled={!canManage || setDocuments.isPending}
                checked={a.documents[k]}
                onChange={(e) => run(setDocuments, { ...a.documents, [k]: e.target.checked }, '')}
                className="w-4 h-4 accent-green-600"
              />
              <span className="font-medium text-slate-800">{label}</span>
            </label>
          ))}
        </div>
      )

    case 'ENTRANCE_TEST': {
      const paper = a.sitting ? papers.find((p) => p.id === a.sitting!.paperId) : undefined
      if (!a.sitting) {
        // Candidates can be added while a paper is scheduled (not yet open)
        const options = papers.filter(
          (p) => p.section === a.section && p.intakeId === a.intakeId && p.level.toLowerCase() === a.level.toLowerCase() && p.status === 'PUBLISHED',
        )
        return (
          <div className="flex flex-col gap-3">
            <p className="text-slate-700">Schedule {formatPersonName(a.firstName)} for an entrance test. The guardian is emailed an exam slip with the candidate number and access code.</p>
            {options.length === 0 ? (
              <p className="text-amber-800 bg-amber-50 rounded-lg p-3 text-xs">
                There is no scheduled {a.level} test paper for this intake (drafts must be scheduled first).{' '}
                <button type="button" className="font-semibold underline" onClick={() => navigate('/admissions/tests')}>
                  Create one
                </button>
                .
              </p>
            ) : (
              <div className="flex items-end gap-3">
                <div className="flex-1">
                  <label className={labelCls}>Test paper</label>
                  <select value={paperId} onChange={(e) => setPaperId(e.target.value)} className={inputCls}>
                    <option value="">Select a test paper</option>
                    {options.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} · {fmtDate(p.testDate)} {shortTime(p.startTime)} · {p.mode === 'CBT' ? 'Computer-based' : 'Paper'}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  className={btn.primary}
                  disabled={!paperId || !canManage || schedule.isPending}
                  onClick={() => run(schedule, [a.id], 'Scheduled. The exam slip is emailed to the guardian.')}
                >
                  <Icon name="event_available" className="text-[18px]" />
                  Schedule
                </button>
              </div>
            )}
            {canConfirm && (
              <ExemptLink onClick={() => setExempting(true)} />
            )}
            {exempting && <ExemptDialog a={a} onClose={() => setExempting(false)} />}
          </div>
        )
      }
      return (
        <div className="flex flex-col gap-3">
          <div className="grid sm:grid-cols-4 gap-3">
            <Box label="Test" value={paper?.name ?? '—'} />
            <Box label="Date" value={paper ? `${fmtDate(paper.testDate)} · ${shortTime(paper.startTime)}` : '—'} />
            <Box label="Candidate no." value={<span className="font-mono">{a.sitting.candidateNo}</span>} />
            <Box
              label="Access code"
              value={
                paper?.mode === 'PAPER' ? (
                  <span className="text-slate-400">Not needed</span>
                ) : a.sitting.accessCode ? (
                  <button type="button" className="font-mono text-blue-700" onClick={() => setShowCode((v) => !v)}>
                    {showCode ? a.sitting.accessCode : '••••••••'}
                  </button>
                ) : (
                  <span className="text-slate-400">Hidden</span>
                )
              }
            />
          </div>
          <p className="text-slate-700">
            {a.result
              ? a.result.passed
                ? 'Passed. The result is final.'
                : 'Did not reach the pass mark. The result is final.'
              : a.sitting.status === 'SCHEDULED'
                ? paper?.mode === 'CBT'
                  ? `Waiting for the test. ${paper.venue === 'SCHOOL' ? 'The candidate signs in on a school computer at /exam with the invigilator present.' : 'The candidate signs in at /exam.'}`
                  : 'Waiting for the paper test. Teachers enter subject scores afterwards.'
                : a.sitting.status === 'IN_PROGRESS'
                  ? 'Writing the test now.'
                  : a.sitting.status === 'ABSENT'
                    ? 'Marked absent.'
                    : 'Test written. The result appears here when the School Admin publishes the results.'}
          </p>
          <div className="flex items-center gap-2 flex-wrap">
            {paper && (
              <button type="button" className={btn.ghost} onClick={() => navigate(`/admissions/tests/${paper.id}`)}>
                <Icon name="open_in_new" className="text-[18px]" />
                Open test paper
              </button>
            )}
            {canManage && (a.sitting.status === 'SCHEDULED' || a.sitting.status === 'IN_PROGRESS') && paper && (
              <button
                type="button"
                className={btn.ghost}
                disabled={resend.isPending}
                title="Emails a new exam slip. The old access code stops working."
                onClick={() => run(resend, a.id, 'New exam slip emailed. The old access code no longer works.')}
              >
                <Icon name="forward_to_inbox" className="text-[18px]" />
                Resend slip (new code)
              </button>
            )}
            {!a.result && canManage && (a.sitting.status === 'SCHEDULED' || a.sitting.status === 'ABSENT') && (
              <button type="button" className={btn.ghost} title="Move to another scheduled paper. The earlier attempt is kept." onClick={() => setMoving('reschedule')}>
                <Icon name="event_repeat" className="text-[18px]" />
                New test date
              </button>
            )}
            {!a.result && canConfirm && a.sitting.status === 'SUBMITTED' && (
              <button type="button" className={btn.ghost} title="School Admin: for a power or network failure, before results are published" onClick={() => setMoving('resit')}>
                <Icon name="replay" className="text-[18px]" />
                Allow resit
              </button>
            )}
            {!a.result && canConfirm && a.sitting.status === 'ABSENT' && <ExemptLink onClick={() => setExempting(true)} />}
          </div>
          {a.sitting.previousAttempts.length > 0 && <PreviousAttempts attempts={a.sitting.previousAttempts} />}
          {moving && <RescheduleDialog a={a} fromPaperId={a.sitting.paperId} mode={moving} onClose={() => setMoving(null)} />}
          {exempting && <ExemptDialog a={a} onClose={() => setExempting(false)} />}
        </div>
      )
    }

    case 'OFFER':
      return <OfferStep a={a} seats={seats} canManage={canManage} />

    case 'PAYMENT':
      return a.payment.status === 'PAID' ? (
        <div className="flex items-center justify-between gap-4">
          <p className="text-slate-700">
            <span className="font-semibold text-green-700">Paid.</span> Marked by {a.payment.by} on {fmtDateTime(a.payment.at)}
            {a.payment.note ? ` (${a.payment.note})` : ''}.
          </p>
          {canManage && (
            <button type="button" className={btn.ghost} disabled={setPayment.isPending} onClick={() => run(setPayment, { paid: false }, 'Payment mark removed')}>
              Undo
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-slate-700">There is no fees module yet, so payment is recorded by hand once the school has confirmed it.</p>
          <div className="flex items-end gap-3">
            <div className="flex-1">
              <label className={labelCls}>Reference or note (optional)</label>
              <input value={payNote} onChange={(e) => setPayNote(e.target.value)} placeholder="e.g. Bank transfer, ref TRF-1234" className={inputCls} />
            </div>
            <button
              type="button"
              className={btn.primary}
              disabled={!canManage || setPayment.isPending}
              onClick={() => run(setPayment, { paid: true, note: payNote.trim() || undefined }, 'Payment marked as received')}
            >
              <Icon name="payments" className="text-[18px]" />
              Mark as paid
            </button>
          </div>
        </div>
      )

    case 'PLACEMENT':
      return (
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="text-slate-700 max-w-xl">
            <p>
              Ready to enrol. Confirming opens the Enroll Learner form filled in from this application; there you choose the class arm and complete the remaining details.
              Saving it creates the learner record, admission number and the guardian's portal account.
            </p>
            {!canConfirm && <p className="text-xs text-amber-700 mt-2">Only the School Admin can confirm enrolment.</p>}
          </div>
          <button type="button" className={btn.primary} disabled={!canConfirm} onClick={onConfirm}>
            <Icon name="how_to_reg" className="text-[18px]" />
            Confirm enrol
          </button>
        </div>
      )

    default:
      return <p className="text-slate-700">Complete this step, then move the applicant on.</p>
  }
}

function Box({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-lg bg-slate-50 p-3">
      <p className="text-[11px] text-slate-500 uppercase tracking-wide">{label}</p>
      <p className="font-semibold text-slate-900 mt-0.5 truncate">{value}</p>
    </div>
  )
}

function ExemptLink({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="self-start text-xs font-semibold text-slate-500 hover:text-slate-800 underline" onClick={onClick}>
      Transfer, sibling or staff child? Exempt from the test
    </button>
  )
}

/** Earlier attempts kept when the candidate was moved to another date or allowed a resit. */
function PreviousAttempts({ attempts }: { attempts: NonNullable<Application['sitting']>['previousAttempts'] }) {
  return (
    <div className="rounded-lg ring-1 ring-slate-200">
      <p className="px-3 py-2 text-[11px] font-semibold text-slate-500 uppercase tracking-wide border-b border-slate-100">Earlier attempts</p>
      <ul className="divide-y divide-slate-100">
        {[...attempts].reverse().map((p, i) => (
          <li key={i} className="px-3 py-2 text-xs flex items-start gap-2">
            <Icon name={p.kind === 'RESIT' ? 'replay' : 'event_repeat'} className="text-[15px] text-slate-500 mt-px" />
            <div className="min-w-0">
              <p className="text-slate-800">
                <b>{p.paperName}</b> as <span className="font-mono">{p.candidateNo}</span> ·{' '}
                {p.status === 'ABSENT' ? 'absent' : p.status === 'SUBMITTED' ? 'written' : 'not written'} ·{' '}
                {p.kind === 'RESIT' ? 'resit allowed' : 'moved to a new date'}
              </p>
              <p className="text-slate-500 mt-0.5">
                “{p.reason}” · {p.by}, {fmtDateTime(p.at)}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** "12 of 40 seats taken · 3 waiting" for the applicant's class. */
function SeatLine({ seats, position }: { seats: ClassSeats | null; position: number | null }) {
  if (!seats || seats.seats === null) {
    return position ? <p className="text-xs text-slate-500">Waiting list position {position} (no seat limit set for {seats?.level ?? 'this class'}).</p> : null
  }
  const full = (seats.free ?? 0) <= 0
  return (
    <div className={`rounded-lg p-3 text-sm flex items-center gap-3 ${full ? 'bg-amber-50 text-amber-900' : 'bg-slate-50 text-slate-700'}`}>
      <Icon name={full ? 'event_seat' : 'chair'} className="text-[20px]" />
      <div className="flex-1">
        <p>
          <b>{seats.level}:</b> {seats.taken} of {seats.seats} seats taken ({seats.accepted + seats.enrolled} accepted or enrolled, {seats.offered} offer
          {seats.offered === 1 ? '' : 's'} waiting for an answer) · {seats.free} free
        </p>
        {position && (
          <p className="text-xs mt-0.5">
            Waiting list position <b>{position}</b> of {seats.waiting}
            {full ? '. An offer can be issued when a seat is freed (declined, lapsed or withdrawn).' : '.'}
          </p>
        )}
      </div>
    </div>
  )
}

function MessageDialog({ a, onClose }: { a: Application; onClose: () => void }) {
  const send = useMessageGuardian(a.id)
  const run = useRun()
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [tried, setTried] = useState(false)
  return (
    <Dialog
      title={`Message ${formatPersonName(a.guardian.firstName)} ${formatPersonName(a.guardian.lastName)}`}
      icon="mail"
      onClose={onClose}
      footer={
        <>
          <button type="button" className={btn.secondary} onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className={btn.primary}
            disabled={send.isPending}
            onClick={() => {
              setTried(true)
              if (!subject.trim() || !body.trim()) return
              run(send, { subject: subject.trim(), body: body.trim() }, 'Message sent', onClose)
            }}
          >
            <Icon name="send" className="text-[18px]" />
            Send email
          </button>
        </>
      }
    >
      <p className="text-xs text-slate-500">
        To {a.guardian.email}. The guardian has no portal account yet, so admission updates go by email.
      </p>
      <div>
        <label className={labelCls}>
          Subject <Req />
        </label>
        <input value={subject} onChange={(e) => setSubject(e.target.value)} className={`${inputCls}${tried && !subject.trim() ? ' ring-2 ring-red-500' : ''}`} />
      </div>
      <div>
        <label className={labelCls}>
          Message <Req />
        </label>
        <textarea rows={5} value={body} onChange={(e) => setBody(e.target.value)} className={`${inputCls}${tried && !body.trim() ? ' ring-2 ring-red-500' : ''}`} />
      </div>
    </Dialog>
  )
}

function WithdrawDialog({ a, onClose }: { a: Application; onClose: () => void }) {
  const withdraw = useWithdrawApplication(a.id)
  const run = useRun()
  const [reason, setReason] = useState('')
  return (
    <Dialog
      title="Withdraw application"
      icon="block"
      tone="amber"
      onClose={onClose}
      footer={
        <>
          <button type="button" className={btn.secondary} onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className={btn.warn}
            disabled={!reason.trim() || withdraw.isPending}
            onClick={() => run(withdraw, reason.trim(), 'Application withdrawn', onClose)}
          >
            Withdraw
          </button>
        </>
      }
    >
      <p>
        {fullName(a)}'s application will be closed and cannot continue. It stays in the records with your reason.
      </p>
      <div>
        <label className={labelCls}>
          Reason <Req />
        </label>
        <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Guardian chose another school" className={inputCls} />
      </div>
    </Dialog>
  )
}

// ----------------------------------------------------------------------------
// Offer: the guardian answers through a private link in the offer email
// ----------------------------------------------------------------------------

const isoIn = (days: number) => {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

/** "Accepted by Mrs Ada Obi online, 13 Dec 2026 10:44" — who answered the offer, and how. */
export function OfferAnswerLine({ a }: { a: Application }) {
  const o = a.offer
  if (!o?.answeredAt || (a.status !== 'ACCEPTED' && a.status !== 'DECLINED' && a.status !== 'ENROLLED')) return null
  const accepted = a.status !== 'DECLINED'
  return (
    <p className={`text-sm ${accepted ? 'text-teal-800' : 'text-slate-700'}`}>
      <Icon name={accepted ? 'thumb_up' : 'thumb_down'} className="text-[16px] align-[-3px] mr-1" />
      <b>{accepted ? 'Offer accepted' : 'Offer declined'}</b>{' '}
      {o.answeredVia === 'GUARDIAN_LINK' ? (
        <>by the guardian ({o.answeredBy}) online, {fmtDateTime(o.answeredAt)}</>
      ) : (
        <>
          for the guardian, recorded by {o.answeredBy} on {fmtDateTime(o.answeredAt)}
          {o.note ? <>: “{o.note}”</> : null}
        </>
      )}
      {!accepted && o.answeredVia === 'GUARDIAN_LINK' && o.note ? <> · reason: “{o.note}”</> : null}
    </p>
  )
}

function OfferStep({ a, seats, canManage }: { a: Application; seats: ClassSeats | null; canManage: boolean }) {
  const run = useRun()
  const issueOffer = useIssueOffer(a.id)
  const resendLink = useResendOfferLink(a.id)
  const offerAnswer = useRecordOfferAnswer(a.id)
  const [respondBy, setRespondBy] = useState(isoIn(14))
  const [newBy, setNewBy] = useState('')
  const [manual, setManual] = useState(false)
  const [manualAccepted, setManualAccepted] = useState<boolean | null>(null)
  const [manualNote, setManualNote] = useState('')
  const o = a.offer

  if (a.status === 'IN_PROGRESS') {
    const full = seats?.seats != null && (seats.free ?? 0) <= 0
    return (
      <div className="flex flex-col gap-3">
        <SeatLine seats={seats} position={a.waitlistPosition} />
        <p className="text-slate-700">
          {formatPersonName(a.firstName)} {a.exemption ? 'is exempt from the entrance test' : 'passed the entrance test'}. Issue the offer of admission: the guardian is emailed a private link to <b>accept or decline it
          themselves</b>, confirming with {formatPersonName(a.firstName)}'s date of birth. No account is needed.
        </p>
        <div className="flex items-end gap-3 flex-wrap">
          <div>
            <label className={labelCls}>Guardian must answer by</label>
            <input type="date" value={respondBy} min={isoIn(0)} max={isoIn(90)} onChange={(e) => setRespondBy(e.target.value)} className={inputCls} />
          </div>
          <button
            type="button"
            className={btn.primary}
            disabled={!canManage || !respondBy || issueOffer.isPending || full}
            title={full ? 'Every seat in this class is taken' : undefined}
            onClick={() => run(issueOffer, respondBy, `Offer emailed to ${a.guardian.email}`)}
          >
            <Icon name="mark_email_read" className="text-[18px]" />
            Issue offer
          </button>
        </div>
      </div>
    )
  }

  if (a.status === 'OFFERED') {
    const state = o?.linkState ?? 'OPEN'
    return (
      <div className="flex flex-col gap-3">
        <div className={`rounded-lg p-3 text-sm ${state === 'OPEN' ? 'bg-amber-50 text-amber-900' : 'bg-red-50 text-red-800'}`}>
          {state === 'OPEN' && (
            <p>
              <Icon name="hourglass_top" className="text-[16px] align-[-3px] mr-1" />
              <b>Waiting for the guardian.</b> {formatPersonName(a.guardian.firstName)} {formatPersonName(a.guardian.lastName)} was emailed a private link
              {o?.issuedAt ? ` on ${fmtDateTime(o.issuedAt)}` : ''} and can answer until <b>{fmtDate(o?.respondBy ?? '')}</b>. This page updates when they answer.
            </p>
          )}
          {state === 'EXPIRED' && (
            <p>
              <Icon name="event_busy" className="text-[16px] align-[-3px] mr-1" />
              <b>The offer lapsed</b>: no answer by {fmtDate(o?.respondBy ?? '')}. The seat was released{o?.lapsedAt ? ' and the guardian was told' : ''}. To extend it,
              send a new link with a new date (a seat must be free), or withdraw the application.
            </p>
          )}
          {state === 'LOCKED' && (
            <p>
              <Icon name="lock" className="text-[16px] align-[-3px] mr-1" />
              <b>The link is locked</b> after {o?.failedChecks} wrong dates of birth. Check the date of birth with the guardian, then send a new link.
            </p>
          )}
          {state === 'OPEN' && (o?.failedChecks ?? 0) > 0 && (
            <p className="mt-1 text-xs">{o?.failedChecks} wrong date-of-birth attempt(s) on the link so far.</p>
          )}
          {state === 'OPEN' && (
            <p className="mt-1 text-xs">
              {o?.reminderSentAt
                ? `A reminder was emailed on ${fmtDateTime(o.reminderSentAt)}.`
                : 'A reminder is emailed automatically 2 days before the date. Unanswered offers lapse after it and free the seat.'}
            </p>
          )}
        </div>

        {canManage && (
          <div className="flex items-end gap-3 flex-wrap">
            <div>
              <label className={labelCls}>New answer-by date (optional)</label>
              <input type="date" value={newBy} min={isoIn(0)} max={isoIn(90)} onChange={(e) => setNewBy(e.target.value)} className={inputCls} />
            </div>
            <button
              type="button"
              className={btn.secondary}
              disabled={resendLink.isPending}
              onClick={() => run(resendLink, newBy || null, 'A new link was emailed to the guardian. The old link no longer works.', () => setNewBy(''))}
            >
              <span className="flex items-center gap-2">
                <Icon name="forward_to_inbox" className="text-[18px]" />
                {state === 'EXPIRED' ? 'Extend with a new link' : 'Send a new link'}
              </span>
            </button>
            <button type="button" className="text-xs font-semibold text-slate-500 hover:text-slate-800 underline ml-auto" onClick={() => setManual((v) => !v)}>
              Guardian cannot use the link?
            </button>
          </div>
        )}

        {manual && canManage && (
          <div className="rounded-lg ring-1 ring-slate-200 p-3 flex flex-col gap-3">
            <p className="text-xs text-slate-600">
              Only if the guardian has no email or answered in person or in writing. Your name and note are saved in the history.
            </p>
            <div className="flex gap-2">
              {[
                [true, 'The guardian accepted'],
                [false, 'The guardian declined'],
              ].map(([v, label]) => (
                <label key={String(v)} className={`flex items-center gap-2 px-3 py-2 rounded-lg ring-1 cursor-pointer text-sm ${manualAccepted === v ? 'ring-blue-600 bg-blue-50/50' : 'ring-slate-200'}`}>
                  <input type="radio" name="manual-answer" checked={manualAccepted === v} onChange={() => setManualAccepted(v as boolean)} />
                  {label as string}
                </label>
              ))}
            </div>
            <div>
              <label className={labelCls}>
                How did the guardian answer? <Req />
              </label>
              <input value={manualNote} onChange={(e) => setManualNote(e.target.value)} maxLength={500} className={inputCls} placeholder="e.g. Signed the acceptance form at the school office on 14 Dec" />
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                className={btn.primary}
                disabled={manualAccepted === null || !manualNote.trim() || offerAnswer.isPending}
                onClick={() =>
                  run(offerAnswer, { accepted: manualAccepted as boolean, note: manualNote.trim() }, manualAccepted ? 'Recorded: the guardian accepted' : 'Recorded: the guardian declined', () => setManual(false))
                }
              >
                Record the guardian's answer
              </button>
            </div>
          </div>
        )}
      </div>
    )
  }

  return a.offer?.answeredAt ? <OfferAnswerLine a={a} /> : <p className="text-slate-700">The guardian accepted the offer.</p>
}
