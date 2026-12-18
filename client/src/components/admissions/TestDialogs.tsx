// ============================================================================
// ADMISSIONS - ENTRANCE TEST DIALOGS
// ============================================================================
// Shared by the application page and a paper's Candidates tab:
//  - RescheduleDialog: move a candidate to another scheduled paper (a new
//    date), allow a resit, or reopen an applicant closed for absence. The
//    earlier attempt is kept; the guardian is emailed the new exam slip.
//  - ExemptDialog: School Admin lets an applicant skip the test (transfer,
//    sibling, staff child, other), with a reason.
// The server enforces who may do what; these dialogs only explain it.
// ============================================================================

import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useExemptApplicant, usePapers, useRescheduleCandidate } from '@/hooks/use-admissions'
import { Dialog, Icon, Req, btn, inputCls, labelCls } from '@/components/admissions/ui'
import { EXEMPTION_KINDS, errorText, fmtDate, fullName, shortTime, type Application, type ExemptionKind } from '@/lib/admissions/meta'
import { formatPersonName } from '@/lib/format-name'

/** What moving the candidate means, from the sitting's state. */
export type RescheduleMode = 'reschedule' | 'resit' | 'reopen'

const MODE_TEXT: Record<RescheduleMode, { title: string; icon: string; lead: (name: string) => string; button: string; done: string; placeholder: string }> = {
  reschedule: {
    title: 'New test date',
    icon: 'event_repeat',
    lead: (n) => `${n} has not written the test. Pick another scheduled paper for the same class.`,
    button: 'Move to this paper',
    done: 'Moved. The new exam slip is emailed to the guardian.',
    placeholder: 'e.g. Ill on the test day (hospital note seen)',
  },
  resit: {
    title: 'Allow a resit',
    icon: 'replay',
    lead: (n) => `${n} wrote the test but the result is not published yet. A resit is for something that stopped a fair attempt, such as a power or network failure.`,
    button: 'Allow resit',
    done: 'Resit arranged. The new exam slip is emailed to the guardian.',
    placeholder: 'e.g. Power failure 20 minutes into the test',
  },
  reopen: {
    title: 'Reopen for a new test date',
    icon: 'restart_alt',
    lead: (n) => `${n} was absent and the application was closed when results were published. Reopening gives a new test date.`,
    button: 'Reopen and move',
    done: 'Application reopened. The new exam slip is emailed to the guardian.',
    placeholder: 'e.g. Road closed by flooding on the test day',
  },
}

export function RescheduleDialog({
  a,
  fromPaperId,
  mode,
  onClose,
}: {
  a: Pick<Application, 'id' | 'firstName' | 'lastName' | 'intakeId' | 'section' | 'level'>
  fromPaperId: string
  mode: RescheduleMode
  onClose: () => void
}) {
  const navigate = useNavigate()
  const { data: papers = [] } = usePapers()
  const move = useRescheduleCandidate(fromPaperId)
  const [paperId, setPaperId] = useState('')
  const [reason, setReason] = useState('')
  const [tried, setTried] = useState(false)
  const t = MODE_TEXT[mode]
  const options = papers.filter(
    (p) => p.id !== fromPaperId && p.status === 'PUBLISHED' && p.intakeId === a.intakeId && p.section === a.section && p.level.toLowerCase() === a.level.toLowerCase(),
  )

  return (
    <Dialog
      title={t.title}
      icon={t.icon}
      onClose={onClose}
      footer={
        <>
          <button type="button" className={btn.secondary} onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className={btn.primary}
            disabled={move.isPending || options.length === 0}
            onClick={() => {
              setTried(true)
              if (!paperId || !reason.trim()) return
              move.mutate(
                { applicationId: a.id, paperId, reason: reason.trim() },
                {
                  onSuccess: () => {
                    toast.success(t.done)
                    onClose()
                  },
                  onError: (e) => toast.error(errorText(e)),
                },
              )
            }}
          >
            <Icon name={t.icon} className="text-[18px]" />
            {move.isPending ? 'Saving…' : t.button}
          </button>
        </>
      }
    >
      <p>{t.lead(formatPersonName(a.firstName))}</p>
      {options.length === 0 ? (
        <p className="text-amber-800 bg-amber-50 rounded-lg p-3 text-xs">
          There is no other scheduled {a.level} paper for this intake. Create one and schedule it first.{' '}
          <button type="button" className="font-semibold underline" onClick={() => navigate('/admissions/tests')}>
            Open test papers
          </button>
        </p>
      ) : (
        <div>
          <label className={labelCls}>
            New test paper <Req />
          </label>
          <select value={paperId} onChange={(e) => setPaperId(e.target.value)} className={`${inputCls}${tried && !paperId ? ' ring-2 ring-red-500' : ''}`}>
            <option value="">Select a scheduled paper</option>
            {options.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} · {fmtDate(p.testDate)} {shortTime(p.startTime)} · {p.mode === 'CBT' ? 'Computer-based' : 'Paper'}
              </option>
            ))}
          </select>
        </div>
      )}
      <div>
        <label className={labelCls}>
          Reason <Req />
        </label>
        <input value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} placeholder={t.placeholder} className={`${inputCls}${tried && !reason.trim() ? ' ring-2 ring-red-500' : ''}`} />
      </div>
      <p className="text-xs text-slate-500 flex items-start gap-1.5">
        <Icon name="history" className="text-[15px] mt-px" />
        The earlier attempt stays in {fullName(a)}'s record with your reason. A new candidate number and access code are issued; the old slip stops working.
      </p>
    </Dialog>
  )
}

export function ExemptDialog({ a, onClose }: { a: Pick<Application, 'id' | 'firstName' | 'lastName'>; onClose: () => void }) {
  const exempt = useExemptApplicant(a.id)
  const [kind, setKind] = useState<ExemptionKind | ''>('')
  const [reason, setReason] = useState('')
  const [tried, setTried] = useState(false)
  return (
    <Dialog
      title="Exempt from the entrance test"
      icon="verified_user"
      onClose={onClose}
      footer={
        <>
          <button type="button" className={btn.secondary} onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className={btn.primary}
            disabled={exempt.isPending}
            onClick={() => {
              setTried(true)
              if (!kind || !reason.trim()) return
              exempt.mutate(
                { kind, reason: reason.trim() },
                {
                  onSuccess: () => {
                    toast.success(`${formatPersonName(a.firstName)} is exempt and moves to the next step`)
                    onClose()
                  },
                  onError: (e) => toast.error(errorText(e)),
                },
              )
            }}
          >
            <Icon name="verified_user" className="text-[18px]" />
            {exempt.isPending ? 'Saving…' : 'Exempt and move on'}
          </button>
        </>
      }
    >
      <p>
        {fullName(a)} will skip the entrance test and move to the next step. With no test score, they are placed after the scored applicants on the waiting list.
      </p>
      <div>
        <label className={labelCls}>
          Why is the test not needed? <Req />
        </label>
        <div className="grid grid-cols-2 gap-2">
          {EXEMPTION_KINDS.map((k) => (
            <label
              key={k.id}
              className={`flex items-start gap-2 p-2.5 rounded-lg ring-1 cursor-pointer ${kind === k.id ? 'ring-blue-600 bg-blue-50/50' : tried && !kind ? 'ring-red-400' : 'ring-slate-200'}`}
            >
              <input type="radio" name="exempt-kind" checked={kind === k.id} onChange={() => setKind(k.id)} className="mt-0.5 accent-blue-600" />
              <span>
                <span className="block text-sm font-medium text-slate-900">{k.label}</span>
                <span className="block text-[11px] text-slate-500">{k.hint}</span>
              </span>
            </label>
          ))}
        </div>
      </div>
      <div>
        <label className={labelCls}>
          Reason and evidence <Req />
        </label>
        <input
          value={reason}
          maxLength={500}
          onChange={(e) => setReason(e.target.value)}
          placeholder="e.g. JSS 1 first-term report card from FGC Enugu seen and copied"
          className={`${inputCls}${tried && !reason.trim() ? ' ring-2 ring-red-500' : ''}`}
        />
      </div>
      <p className="text-xs text-slate-500">Your name, the reason and the time are kept in the history and the audit log.</p>
    </Dialog>
  )
}
