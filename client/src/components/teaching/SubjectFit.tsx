// Teaching assignments × "subjects I can teach": the reason prompt for a subject outside a
// teacher's list, teachers' requests waiting for a leader, the Guide/Strict switch and the
// "By subject" cover view (how many teachers can take each subject).

import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Card, Dialog, Icon, Pill, btn, inputCls } from '@/components/admissions/ui'
import { TablePager, usePagination } from '@/components/table/TablePager'
import { useDecideProposal, usePendingSubjectProposals, useSetSubjectPolicy } from '@/hooks/use-teacher-subjects'
import { SECTION_META, SECTION_ORDER } from '@/lib/subjects/types'
import { OUTSIDE_REASONS, type OutsideReason, type TeacherLoad, type TeachingOverview } from '@/lib/teaching/types'

/** Asked when a leader gives a subject to a teacher who doesn't have it on their list. */
export function ReasonDialog(props: {
  teacher: TeacherLoad
  subject: string
  className: string
  strict: boolean
  busy: boolean
  onClose: () => void
  onConfirm: (reason: OutsideReason, note?: string) => void
}) {
  const choices = props.strict ? OUTSIDE_REASONS.filter((r) => r.code === 'QUALIFIED') : OUTSIDE_REASONS
  const [reason, setReason] = useState<OutsideReason>(choices[0].code)
  const [note, setNote] = useState('')
  const needsNote = reason === 'OTHER' && !note.trim()
  return (
    <Dialog
      title={`${props.subject} isn't one of ${props.teacher.name}'s subjects`}
      icon="rule"
      tone="amber"
      onClose={props.onClose}
      footer={
        <>
          <button type="button" className={btn.secondary} onClick={props.onClose} disabled={props.busy}>Choose someone else</button>
          <button type="button" className={btn.primary} disabled={props.busy || needsNote} onClick={() => props.onConfirm(reason, note.trim() || undefined)}>
            {props.busy ? 'Saving…' : reason === 'QUALIFIED' ? 'Add to their subjects and assign' : `Give ${props.className} ${props.subject} to ${props.teacher.name.split(' ')[0]}`}
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <p className="text-sm text-slate-700">
          {props.teacher.name}
          {props.teacher.role ? ` (${props.teacher.role})` : ''} has {props.teacher.subjectIds.length || 'no'} subject{props.teacher.subjectIds.length === 1 ? '' : 's'} on their list, and{' '}
          {props.subject} isn't one of them.{' '}
          {props.strict
            ? 'This school only gives subjects to teachers who have them on their list.'
            : 'You can still give it to them: say why, and it is marked "Outside their subjects" so it is easy to review.'}
        </p>
        <fieldset className="flex flex-col gap-2">
          <legend className="sr-only">Reason</legend>
          {choices.map((r) => (
            <label key={r.code} className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer ${reason === r.code ? 'border-blue-400 bg-blue-50/60' : 'border-slate-200 hover:bg-slate-50'}`}>
              <input type="radio" name="outside-reason" className="mt-1" checked={reason === r.code} onChange={() => setReason(r.code)} />
              <span>
                <span className="block text-sm font-semibold text-slate-900">{r.label}</span>
                <span className="block text-xs text-slate-500">{r.hint}</span>
              </span>
            </label>
          ))}
        </fieldset>
        {reason !== 'QUALIFIED' && (
          <label className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-slate-700">Note {reason === 'OTHER' ? '(required)' : '(optional)'}</span>
            <input className={inputCls} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Until the new Chemistry teacher starts in January" />
          </label>
        )}
      </div>
    </Dialog>
  )
}

/** The Guide / Strict switch, the outside count and teachers' requests, above the assignments. */
export function SubjectFitBar(props: { overview: TeachingOverview; outsideOnly: boolean; onOutsideOnly: (v: boolean) => void }) {
  const o = props.overview
  const setPolicy = useSetSubjectPolicy()
  const [reviewing, setReviewing] = useState(false)
  const strict = o.subjectPolicy === 'STRICT'
  return (
    <Card className="p-4 flex flex-wrap items-center gap-x-6 gap-y-3">
      <div className="flex items-center gap-3">
        <span className={`w-9 h-9 rounded-lg flex items-center justify-center ${o.totals.outside ? 'bg-amber-50 text-amber-700' : 'bg-teal-50 text-teal-700'}`}>
          <Icon name={o.totals.outside ? 'rule' : 'verified'} className="text-[20px]" />
        </span>
        <div>
          <p className="text-sm font-semibold text-slate-900">
            {o.totals.outside ? `${o.totals.outside} outside the teacher's subjects` : 'Every subject is with a teacher who can teach it'}
          </p>
          <p className="text-xs text-slate-500">Checked against each teacher's "subjects I can teach" on their profile</p>
        </div>
        {o.totals.outside > 0 && (
          <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer ml-2">
            <input type="checkbox" className="w-4 h-4 rounded" checked={props.outsideOnly} onChange={(e) => props.onOutsideOnly(e.target.checked)} />
            Show only these
          </label>
        )}
      </div>

      {o.pendingProposals > 0 && (
        <button type="button" onClick={() => setReviewing(true)} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-violet-50 text-violet-800 text-sm font-semibold hover:bg-violet-100">
          <Icon name="front_hand" className="text-[18px]" /> {o.pendingProposals} teacher request{o.pendingProposals === 1 ? '' : 's'} to review
        </button>
      )}

      <div className="ml-auto flex items-center gap-2">
        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Rule</span>
        <div className="flex gap-1 p-1 rounded-lg bg-slate-100" role="radiogroup" aria-label="How strictly subjects follow teachers' lists">
          {([['GUIDE', 'Guide', 'Allowed with a reason, and flagged'], ['STRICT', 'Strict', 'Only teachers with the subject on their list']] as const).map(([code, label, hint]) => (
            <button key={code} type="button" role="radio" aria-checked={o.subjectPolicy === code} title={hint}
              disabled={!o.canSetPolicy || setPolicy.isPending}
              onClick={() => o.subjectPolicy !== code && setPolicy.mutate(code, { onSuccess: () => toast.success(code === 'STRICT' ? 'Only teachers with the subject on their list can now be chosen' : 'Subjects outside a teacher\'s list are allowed with a reason') })}
              className={`px-3 py-1 rounded-md text-xs font-semibold ${o.subjectPolicy === code ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600'} ${!o.canSetPolicy ? 'cursor-default' : 'hover:text-slate-900'}`}>
              {label}
            </button>
          ))}
        </div>
        {!o.canSetPolicy && <span className="text-[11px] text-slate-400">{strict ? 'Strict' : 'Guide'} · set by the School Admin</span>}
      </div>

      {reviewing && <ProposalsDialog onClose={() => setReviewing(false)} />}
    </Card>
  )
}

/** Teachers' requests to add a subject to their list. */
export function ProposalsDialog({ onClose }: { onClose: () => void }) {
  const q = usePendingSubjectProposals()
  const decide = useDecideProposal()
  const [declining, setDeclining] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const list = q.data ?? []
  return (
    <Dialog title="Teachers' subject requests" icon="front_hand" tone="violet" wide onClose={onClose}
      footer={<button type="button" className={btn.secondary} onClick={onClose}>Close</button>}>
      {q.isLoading ? (
        <p className="text-sm text-slate-500">Loading…</p>
      ) : list.length === 0 ? (
        <p className="text-sm text-slate-600">No requests waiting.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {list.map((p) => (
            <li key={p.id} className="p-3 rounded-lg border border-slate-200">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900">{p.staffName} asks to teach {p.subject.name}</p>
                  <p className="text-xs text-slate-500">{p.subject.sectionLabel} · asked {new Date(p.proposedAt).toLocaleDateString()}</p>
                  {p.note && <p className="text-sm text-slate-700 mt-1">"{p.note}"</p>}
                  <Link to={`/edit-staff/${p.staffId}`} className="text-xs text-blue-700 hover:underline">Open their profile</Link>
                </div>
                {declining !== p.id && (
                  <div className="flex gap-2 shrink-0">
                    <button type="button" className={btn.secondary} disabled={decide.isPending} onClick={() => { setDeclining(p.id); setNote('') }}>Decline</button>
                    <button type="button" className={btn.primary} disabled={decide.isPending}
                      onClick={() => decide.mutate({ id: p.id, approve: true }, { onSuccess: () => toast.success(`${p.subject.name} added to ${p.staffName}'s subjects`) })}>
                      Approve
                    </button>
                  </div>
                )}
              </div>
              {declining === p.id && (
                <div className="mt-3 flex gap-2">
                  <input className={inputCls} autoFocus maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Why, so they know (e.g. Needs a Chemistry qualification first)" />
                  <button type="button" className={btn.secondary} onClick={() => setDeclining(null)}>Cancel</button>
                  <button type="button" className={btn.warn} disabled={!note.trim() || decide.isPending}
                    onClick={() => decide.mutate({ id: p.id, approve: false, note }, { onSuccess: () => { setDeclining(null); toast.success('Request declined') } })}>
                    Decline
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  )
}

interface CoverRow {
  subjectId: string
  name: string
  code: string
  section: string
  classes: number
  assigned: number
  outside: number
  qualified: TeacherLoad[]
}

/** "By subject": for each subject the classes take, how many teachers can teach it. */
export function SubjectCover({ overview }: { overview: TeachingOverview }) {
  const [gapsOnly, setGapsOnly] = useState(false)
  const rows = useMemo(() => {
    const by = new Map<string, CoverRow>()
    for (const a of overview.arms) {
      for (const s of a.slots) {
        const r = by.get(s.subjectId) ?? { subjectId: s.subjectId, name: s.name, code: s.code, section: a.section, classes: 0, assigned: 0, outside: 0, qualified: [] }
        r.classes++
        if (s.staffId) r.assigned++
        if (s.outside) r.outside++
        by.set(s.subjectId, r)
      }
    }
    for (const r of by.values()) r.qualified = overview.teachers.filter((t) => t.assignable && t.subjectIds.includes(r.subjectId))
    return [...by.values()]
      .filter((r) => !gapsOnly || r.qualified.length === 0 || r.outside > 0)
      .sort((x, y) => SECTION_ORDER.indexOf(x.section as never) - SECTION_ORDER.indexOf(y.section as never) || x.qualified.length - y.qualified.length || x.name.localeCompare(y.name))
  }, [overview, gapsOnly])
  const pager = usePagination(rows, { pageSize: 15, resetOn: [gapsOnly, overview.term.id] })
  const none = rows.filter((r) => r.qualified.length === 0).length

  return (
    <Card className="overflow-hidden">
      <div className="p-4 border-b border-slate-100 flex flex-wrap items-center gap-4">
        <p className="text-sm text-slate-700 flex-1 min-w-[240px]">
          How many active teachers have each subject on their list.{' '}
          {none > 0 ? <b className="text-red-700">{none} subject{none === 1 ? ' has' : 's have'} nobody who can teach {none === 1 ? 'it' : 'them'}.</b> : 'Every subject has someone.'}
        </p>
        <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
          <input type="checkbox" className="w-4 h-4 rounded" checked={gapsOnly} onChange={(e) => setGapsOnly(e.target.checked)} />
          Only gaps
        </label>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[11px] font-bold uppercase tracking-wide text-slate-500 bg-slate-50 border-b border-slate-100">
              <th className="px-5 py-2.5">Subject</th>
              <th className="px-3 py-2.5">Classes</th>
              <th className="px-3 py-2.5">Can teach it</th>
              <th className="px-5 py-2.5">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {pager.pageRows.map((r) => (
              <tr key={r.subjectId} className={r.qualified.length === 0 ? 'bg-red-50/30' : ''}>
                <td className="px-5 py-3">
                  <p className="font-semibold text-slate-900">{r.name}</p>
                  <p className="text-xs text-slate-500 flex items-center gap-1">
                    <Icon name={SECTION_META[r.section as keyof typeof SECTION_META]?.icon ?? 'school'} className="text-[14px]" />
                    {SECTION_META[r.section as keyof typeof SECTION_META]?.title ?? r.section} · {r.code}
                  </p>
                </td>
                <td className="px-3 py-3 text-slate-700">{r.assigned} of {r.classes} assigned</td>
                <td className="px-3 py-3">
                  {r.qualified.length === 0 ? (
                    <span className="text-xs text-red-700">Nobody</span>
                  ) : (
                    <div className="flex flex-wrap gap-1">
                      {r.qualified.slice(0, 4).map((t) => (
                        <Link key={t.staffId} to={`/edit-staff/${t.staffId}`} className="px-2 py-0.5 rounded-md bg-slate-100 text-xs text-slate-700 hover:bg-blue-50">
                          {t.name} <span className="text-slate-400">· {t.periods}p</span>
                        </Link>
                      ))}
                      {r.qualified.length > 4 && <span className="text-xs text-slate-500">+{r.qualified.length - 4} more</span>}
                    </div>
                  )}
                </td>
                <td className="px-5 py-3">
                  {r.qualified.length === 0 ? (
                    <Pill cls="bg-red-50 text-red-700">Add it to a teacher's subjects</Pill>
                  ) : r.outside > 0 ? (
                    <Pill cls="bg-amber-50 text-amber-800">{r.outside} outside their subjects</Pill>
                  ) : r.qualified.length === 1 ? (
                    <Pill cls="bg-amber-50 text-amber-800">Only one teacher</Pill>
                  ) : (
                    <Pill cls="bg-teal-50 text-teal-700">Covered</Pill>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <p className="px-5 py-8 text-center text-sm text-slate-500">No gaps: every subject has teachers who can take it.</p>}
      </div>
      <TablePager pager={pager} noun="subjects" />
    </Card>
  )
}
