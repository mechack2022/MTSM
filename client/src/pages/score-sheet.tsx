// ============================================================================
// SCORE SHEET
// ============================================================================
// One subject, one class, one term. The teacher assigned types each learner's
// marks (A = absent, counts as 0), ticks "doesn't take" for a learner not
// taking the subject, saves as they go and submits when every learner is done.
// Early Years on ratings: a rating and a comment per learner. Leaders can
// correct any sheet or send a submitted one back with a note.
// ============================================================================

import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { AdmissionsShell, Card, Dialog, EmptyState, Pill, btn, inputCls, labelCls } from '@/components/admissions/ui'
import { ConfirmDialog, Icon } from '@/components/subjects/ui'
import { TablePager, usePagination } from '@/components/table/TablePager'
import { useScoreSheet, useSheetAction } from '@/hooks/use-scores'
import { errorText } from '@/lib/admissions/meta'
import { SHEET_STATUS, isAbsent, lineResult, type LearnerRow, type RowRequest, type Sheet } from '@/lib/score/types'

interface Line {
  cells: Record<string, string>
  exempt: boolean
  rating: string
  comment: string
}

const lineOf = (r: LearnerRow, sheet: Sheet): Line => ({
  cells: Object.fromEntries(sheet.rules.components.map((c) => [c.code!, r.absent.includes(c.code!) ? 'A' : r.scores[c.code!] != null ? String(r.scores[c.code!]) : ''])),
  exempt: r.exempt,
  rating: r.rating ?? '',
  comment: r.comment ?? '',
})

const fmt = (n: number | null) => (n == null ? '–' : Number.isInteger(n) ? String(n) : n.toFixed(1))

export default function ScoreSheetPage() {
  const { termId = '', armId = '', subjectId = '' } = useParams()
  const q = useScoreSheet(termId, armId, subjectId)
  const sheet = q.data

  return (
    <AdmissionsShell
      title={sheet ? `${sheet.subjectName} · ${sheet.armName}` : 'Score sheet'}
      subtitle={sheet ? `${sheet.term.name}, ${sheet.term.session}${sheet.teacherName ? ` · Teacher: ${sheet.teacherName}` : ''}` : undefined}
      crumbs={sheet?.supervisor
        ? [{ label: 'Assessments & Results' }, { label: 'Score entry', to: '/score-entry' }, { label: sheet ? `${sheet.armName} ${sheet.subjectName}` : 'Sheet' }]
        : [{ label: 'My Teaching', to: '/teacher/teaching' }, { label: 'Score sheet' }]}
    >
      {q.isError ? (
        <Card><EmptyState icon="block" title="Can't open this score sheet" body={errorText(q.error)} action={<Link to="/teacher/teaching" className={btn.primary}>Back to My Teaching</Link>} /></Card>
      ) : !sheet ? (
        <Card className="p-10 text-center text-sm text-slate-500">Loading…</Card>
      ) : (
        <Editor key={`${sheet.term.id}${sheet.armId}${sheet.subjectId}`} sheet={sheet} />
      )}
    </AdmissionsShell>
  )
}

function Editor({ sheet }: { sheet: Sheet }) {
  const action = useSheetAction()
  const ratings = sheet.rules.mode === 'RATINGS'
  const savedKey = JSON.stringify(sheet.rows)
  const base = useMemo(() => Object.fromEntries(sheet.rows.map((r) => [r.studentId, lineOf(r, sheet)])), [savedKey]) // eslint-disable-line react-hooks/exhaustive-deps
  const [lines, setLines] = useState<Record<string, Line>>(base)
  useEffect(() => setLines(base), [base])
  const [search, setSearch] = useState('')
  const [confirmSubmit, setConfirmSubmit] = useState(false)
  const [sendingBack, setSendingBack] = useState(false)

  const changed = sheet.rows.filter((r) => JSON.stringify(lines[r.studentId]) !== JSON.stringify(base[r.studentId]))
  const results = Object.fromEntries(sheet.rows.map((r) => {
    const l = lines[r.studentId] ?? base[r.studentId]
    return [r.studentId, lineResult(sheet.rules, l.cells, l.exempt, l.rating)]
  }))
  const errors = sheet.rows.filter((r) => results[r.studentId].error)
  const complete = sheet.rows.filter((r) => r.inClass && results[r.studentId].complete).length
  const inClass = sheet.rows.filter((r) => r.inClass).length
  const dirty = changed.length > 0

  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const rows = useMemo(() => {
    const t = search.trim().toLowerCase()
    return sheet.rows.filter((r) => !t || `${r.name} ${r.admissionNumber ?? ''}`.toLowerCase().includes(t))
  }, [sheet.rows, search])
  const pager = usePagination(rows, { pageSize: 50, resetOn: [search] })

  const set = (id: string, patch: Partial<Line>) => setLines((ls) => ({ ...ls, [id]: { ...ls[id], ...patch } }))
  const setCell = (id: string, code: string, v: string) => setLines((ls) => ({ ...ls, [id]: { ...ls[id], cells: { ...ls[id].cells, [code]: v } } }))

  const ids = { termId: sheet.term.id, armId: sheet.armId, subjectId: sheet.subjectId }
  const save = (then?: () => void) => {
    const body: RowRequest[] = changed.map((r) => {
      const l = lines[r.studentId]
      const scores: Record<string, number> = {}
      const absent: string[] = []
      for (const c of sheet.rules.components) {
        const v = (l.cells[c.code!] ?? '').trim()
        if (!v) continue
        if (isAbsent(v)) absent.push(c.code!)
        else scores[c.code!] = Number(v)
      }
      return { studentId: r.studentId, scores, absent, exempt: l.exempt, rating: l.rating || null, comment: l.comment.trim() || null }
    })
    action.mutate({ ...ids, kind: 'save', rows: body }, { onSuccess: () => { toast.success('Scores saved'); then?.() } })
  }
  const submit = () =>
    action.mutate({ ...ids, kind: 'submit' }, { onSuccess: () => { toast.success(`${sheet.armName} ${sheet.subjectName} submitted`); setConfirmSubmit(false) } })

  const st = SHEET_STATUS[sheet.status]
  const outOf = sheet.rules.components.map((c) => `${c.name} /${c.maxScore}`).join(' · ')

  return (
    <div className="flex flex-col gap-4 pb-24">
      <Card className="p-4 flex flex-wrap items-center gap-x-6 gap-y-2">
        <Pill cls={st.cls}><Icon name={st.icon} className="text-[13px]" /> {st.label}</Pill>
        <span className="text-sm text-slate-700">
          {ratings ? `Descriptive ratings: ${sheet.rules.ratingLevels.map((l) => l.label).join(', ')}` : `${outOf} · pass mark ${sheet.rules.passMark}`}
        </span>
        <span className="text-xs text-slate-500 flex items-center gap-1">
          <Icon name={sheet.rules.fixed ? 'lock' : 'info'} className="text-[14px]" />
          {sheet.rules.fixed ? `Rules fixed for ${sheet.term.name}` : `These rules are fixed for ${sheet.term.name} when the first score is saved`}
        </span>
        {sheet.updatedAt && <span className="text-xs text-slate-500 ml-auto">Last saved by {sheet.updatedBy}, {new Date(sheet.updatedAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</span>}
      </Card>

      {sheet.status === 'RETURNED' && sheet.returnNote && (
        <Card className="p-4 bg-amber-50 ring-amber-200 flex gap-3">
          <Icon name="undo" className="text-[20px] text-amber-700" />
          <div className="text-sm text-amber-900">
            <p className="font-semibold">Sent back by {sheet.returnedBy}{sheet.returnedAt ? `, ${new Date(sheet.returnedAt).toLocaleDateString('en-GB', { dateStyle: 'medium' })}` : ''}</p>
            <p className="mt-0.5">{sheet.returnNote}</p>
            <p className="mt-1 text-xs">Make the changes, save, and submit again.</p>
          </div>
        </Card>
      )}
      {!sheet.canEdit && sheet.readOnlyReason && (
        <Card className="p-4 flex items-center gap-3 bg-slate-50">
          <Icon name="lock" className="text-[20px] text-slate-500" />
          <p className="text-sm text-slate-700">{sheet.readOnlyReason}</p>
        </Card>
      )}
      {sheet.status === 'SUBMITTED' && sheet.supervisor && (
        <Card className="p-4 flex items-center gap-3 bg-teal-50/50">
          <Icon name="task_alt" className="text-[20px] text-teal-700" />
          <p className="text-sm text-slate-700 flex-1">
            Submitted by {sheet.submittedBy}{sheet.submittedAt ? `, ${new Date(sheet.submittedAt).toLocaleDateString('en-GB', { dateStyle: 'medium' })}` : ''}. You can still correct it, or send it back to the teacher.
          </p>
        </Card>
      )}

      <Card className="overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-wrap items-center gap-4">
          <div className="relative flex-1 min-w-[220px]">
            <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-slate-400" />
            <label className="sr-only" htmlFor="ss-search">Search learners</label>
            <input id="ss-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name or admission number" className={`${inputCls} pl-10`} />
          </div>
          {!ratings && sheet.canEdit && <p className="text-xs text-slate-500">Type a mark, or <b>A</b> if the learner was absent (counts as 0).</p>}
        </div>
        {sheet.rows.length === 0 ? (
          <EmptyState icon="group_off" title="No learners in this class" body="Learners appear here once they are enrolled in this class." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] font-bold uppercase tracking-wide text-slate-500 bg-slate-50 border-b border-slate-100">
                  <th className="px-4 py-2.5 w-10">#</th>
                  <th className="px-3 py-2.5 min-w-[200px]">Learner</th>
                  {ratings ? (
                    <>
                      <th className="px-3 py-2.5 w-[200px]">Rating</th>
                      <th className="px-3 py-2.5 min-w-[240px]">Comment</th>
                    </>
                  ) : (
                    <>
                      {sheet.rules.components.map((c) => (
                        <th key={c.code} className="px-2 py-2.5 w-[92px] text-center">{c.name}<span className="block font-medium normal-case tracking-normal text-slate-400">out of {c.maxScore}</span></th>
                      ))}
                      <th className="px-3 py-2.5 text-center">Total</th>
                      <th className="px-3 py-2.5 text-center">Grade</th>
                    </>
                  )}
                  <th className="px-3 py-2.5 text-center w-[110px]">Doesn't take</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pager.pageRows.map((r) => {
                  const l = lines[r.studentId] ?? base[r.studentId]
                  const res = results[r.studentId]
                  const n = sheet.rows.indexOf(r) + 1
                  return (
                    <tr key={r.studentId} className={l.exempt ? 'bg-slate-50/70' : res.error ? 'bg-red-50/40' : ''}>
                      <td className="px-4 py-2 text-xs text-slate-400">{n}</td>
                      <td className="px-3 py-2">
                        <p className="font-semibold text-slate-900">{r.name}</p>
                        <p className="text-xs text-slate-500">
                          {r.admissionNumber}
                          {!r.inClass && <span className="ml-1 text-amber-700">· no longer in this class</span>}
                        </p>
                        {res.error && <p className="text-xs text-red-700">{res.error}</p>}
                      </td>
                      {ratings ? (
                        <>
                          <td className="px-3 py-2">
                            <select aria-label={`Rating for ${r.name}`} className={`${inputCls} py-1.5 text-sm`} value={l.rating} disabled={!sheet.canEdit || l.exempt}
                              onChange={(e) => set(r.studentId, { rating: e.target.value })}>
                              <option value="">Choose…</option>
                              {sheet.rules.ratingLevels.map((x) => <option key={x.code} value={x.code!}>{x.label}</option>)}
                            </select>
                          </td>
                          <td className="px-3 py-2">
                            <input aria-label={`Comment for ${r.name}`} className={`${inputCls} py-1.5 text-sm`} value={l.comment} maxLength={300} disabled={!sheet.canEdit || l.exempt}
                              placeholder="What they can do" onChange={(e) => set(r.studentId, { comment: e.target.value })} />
                          </td>
                        </>
                      ) : (
                        <>
                          {sheet.rules.components.map((c) => {
                            const v = l.cells[c.code!] ?? ''
                            const abs = isAbsent(v)
                            const n2 = Number(v)
                            const bad = !!v.trim() && !abs && (Number.isNaN(n2) || n2 < 0 || n2 > c.maxScore || Math.round(n2 * 10) !== n2 * 10)
                            return (
                              <td key={c.code} className="px-2 py-2">
                                <input aria-label={`${c.name} for ${r.name}`} inputMode="decimal" value={abs ? 'A' : v} disabled={!sheet.canEdit || l.exempt}
                                  onChange={(e) => setCell(r.studentId, c.code!, e.target.value)}
                                  className={`w-full text-center px-2 py-1.5 rounded-md border text-sm ${bad ? 'border-red-400 bg-red-50 text-red-800' : abs ? 'border-amber-300 bg-amber-50 text-amber-800 font-semibold' : 'border-slate-300 bg-white'} disabled:bg-slate-100 disabled:text-slate-500`} />
                              </td>
                            )
                          })}
                          <td className="px-3 py-2 text-center font-semibold text-slate-900">{l.exempt ? '' : fmt(res.total)}</td>
                          <td className="px-3 py-2 text-center">
                            {l.exempt ? '' : res.grade ? (
                              <span className={`font-bold ${res.passed ? 'text-slate-900' : 'text-red-700'}`}>{res.grade}</span>
                            ) : <span className="text-slate-300">–</span>}
                          </td>
                        </>
                      )}
                      <td className="px-3 py-2 text-center">
                        <input type="checkbox" aria-label={`${r.name} doesn't take ${sheet.subjectName}`} className="w-4 h-4 rounded" checked={l.exempt} disabled={!sheet.canEdit}
                          onChange={(e) => set(r.studentId, { exempt: e.target.checked })} />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {rows.length === 0 && <p className="px-5 py-8 text-center text-sm text-slate-500">No learners match.</p>}
          </div>
        )}
        <TablePager pager={pager} noun="learners" />
      </Card>

      {(sheet.canEdit || sheet.canReturn) && (
        <div className="fixed bottom-0 left-72 right-0 z-20 bg-white/95 backdrop-blur border-t border-slate-200 pl-8 pr-64 py-3 flex flex-wrap items-center gap-4">
          <p className="text-sm text-slate-700 flex-1">
            <b>{complete}</b> of {inClass} learners done
            {dirty && <span className="ml-2 text-amber-700">· {changed.length} unsaved change{changed.length === 1 ? '' : 's'}</span>}
            {errors.length > 0 && <span className="ml-2 text-red-700">· fix {errors.length} mark{errors.length === 1 ? '' : 's'} first</span>}
          </p>
          {sheet.canReturn && (
            <button type="button" className={btn.secondary} onClick={() => setSendingBack(true)} disabled={action.isPending || dirty}>
              <Icon name="undo" className="text-[18px]" /> Send back
            </button>
          )}
          {sheet.canEdit && (
            <>
              <button type="button" className={btn.secondary} onClick={() => setLines(base)} disabled={!dirty || action.isPending}>Discard</button>
              <button type="button" className={sheet.status === 'SUBMITTED' ? btn.primary : btn.secondary} onClick={() => save()} disabled={!dirty || errors.length > 0 || action.isPending}>
                <Icon name="save" className="text-[18px]" /> {action.isPending ? 'Saving…' : 'Save'}
              </button>
              {sheet.status !== 'SUBMITTED' && (
                <button type="button" className={btn.primary} onClick={() => setConfirmSubmit(true)} disabled={errors.length > 0 || action.isPending || complete < inClass || inClass === 0}
                  title={complete < inClass ? 'Every learner needs a mark (or A, or doesn’t take) first' : undefined}>
                  <Icon name="send" className="text-[18px]" /> Submit
                </button>
              )}
            </>
          )}
        </div>
      )}

      {confirmSubmit && (
        <ConfirmDialog
          title={`Submit ${sheet.armName} ${sheet.subjectName}?`}
          body={<p>{dirty ? 'Your changes are saved first. ' : ''}After you submit, you can't change these scores unless the Head Teacher or Principal sends the sheet back.</p>}
          confirm="Submit"
          busy={action.isPending}
          onClose={() => setConfirmSubmit(false)}
          onConfirm={() => (dirty ? save(submit) : submit())}
        />
      )}
      {sendingBack && <SendBackDialog sheet={sheet} busy={action.isPending} onClose={() => setSendingBack(false)}
        onSend={(note) => action.mutate({ ...ids, kind: 'send-back', note }, { onSuccess: () => { toast.success('Sent back to the teacher'); setSendingBack(false) } })} />}
    </div>
  )
}

function SendBackDialog({ sheet, busy, onClose, onSend }: { sheet: Sheet; busy: boolean; onClose: () => void; onSend: (note: string) => void }) {
  const [note, setNote] = useState('')
  const ok = note.trim().length >= 3
  return (
    <Dialog
      title={`Send ${sheet.armName} ${sheet.subjectName} back`}
      icon="undo"
      tone="amber"
      onClose={onClose}
      footer={
        <>
          <button type="button" className={btn.secondary} onClick={onClose} disabled={busy}>Cancel</button>
          <button type="button" className={btn.warn} onClick={() => onSend(note.trim())} disabled={!ok || busy}>{busy ? 'Sending…' : 'Send back'}</button>
        </>
      }
    >
      <label className={labelCls} htmlFor="sb-note">What needs changing? <span className="text-red-600">*</span></label>
      <textarea id="sb-note" className={inputCls} rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} autoFocus
        placeholder="e.g. Tolu sat the exam late; please enter the score." />
      <p className="mt-1 text-xs text-slate-500">{sheet.teacherName ?? 'The teacher'} sees this note and can change the sheet again.</p>
    </Dialog>
  )
}
