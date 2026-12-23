// ============================================================================
// SCORE ENTRY (LEADERS)
// ============================================================================
// Every score sheet of the term: which subjects of which classes are not
// started, in progress, submitted or sent back. Open any sheet to check it,
// correct it, or send it back to the teacher.
// ============================================================================

import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AdmissionsShell, Card, EmptyState, Pill, Stat, btn, inputCls } from '@/components/admissions/ui'
import { Icon } from '@/components/subjects/ui'
import { TablePager, usePagination } from '@/components/table/TablePager'
import { useScoreProgress } from '@/hooks/use-scores'
import { errorText } from '@/lib/admissions/meta'
import { SHEET_STATUS, sheetPath, type SheetStatus } from '@/lib/score/types'
import { TERM_STATUS_LABEL } from '@/lib/teaching/types'

export default function ScoreEntryPage() {
  const [termId, setTermId] = useState<string | null>(null)
  const [status, setStatus] = useState<SheetStatus | ''>('')
  const [search, setSearch] = useState('')
  const q = useScoreProgress(termId)
  const p = q.data

  const rows = useMemo(() => {
    const t = search.trim().toLowerCase()
    return (p?.sheets ?? [])
      .filter((s) => !status || s.status === status)
      .filter((s) => !t || `${s.armName} ${s.subjectName} ${s.teacherName ?? ''}`.toLowerCase().includes(t))
  }, [p, status, search])
  const pager = usePagination(rows, { pageSize: 20, resetOn: [status, search, p?.term.id] })

  return (
    <AdmissionsShell
      title="Score entry"
      subtitle={p ? `${p.term.name}, ${p.term.session} · Each subject of each class, as its teacher enters the scores.` : 'Each subject of each class, as its teacher enters the scores.'}
      crumbs={[{ label: 'Assessments & Results' }, { label: 'Score entry' }]}
      actions={p && (
        <>
          <label className="sr-only" htmlFor="se-term">Term</label>
          <select id="se-term" className="px-3 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900" value={p.term.id} onChange={(e) => setTermId(e.target.value)}>
            {p.terms.map((t) => <option key={t.id} value={t.id}>{t.name} ({TERM_STATUS_LABEL[t.status]})</option>)}
          </select>
        </>
      )}
    >
      {q.isError && !p ? (
        <Card><EmptyState icon="event_busy" title="Can't show score entry" body={errorText(q.error)} action={<button className={btn.primary} onClick={() => q.refetch()}>Try again</button>} /></Card>
      ) : !p ? (
        <Card className="p-10 text-center text-sm text-slate-500">Loading…</Card>
      ) : (
        <div className="flex flex-col gap-6">
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
            <Stat icon="task_alt" label="Submitted" tone="teal" value={p.totals.submitted} hint={`of ${p.totals.sheets} subject sheets`} />
            <Stat icon="edit_note" label="In progress" value={p.totals.inProgress} hint="Teachers are entering scores" />
            <Stat icon="undo" label="Sent back" tone={p.totals.returned ? 'amber' : 'slate'} value={p.totals.returned} hint="Waiting for the teacher" />
            <Stat icon="radio_button_unchecked" label="Not started" tone="slate" value={p.totals.notStarted} hint="No scores yet" />
          </div>

          <Card className="overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[220px]">
                <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-slate-400" />
                <label className="sr-only" htmlFor="se-search">Search</label>
                <input id="se-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by class, subject or teacher" className={`${inputCls} pl-10`} />
              </div>
              <label className="sr-only" htmlFor="se-status">Status</label>
              <select id="se-status" className="px-3 py-2.5 rounded-lg border border-slate-300 bg-white text-sm" value={status} onChange={(e) => setStatus(e.target.value as SheetStatus | '')}>
                <option value="">Every status</option>
                {(Object.keys(SHEET_STATUS) as SheetStatus[]).map((k) => <option key={k} value={k}>{SHEET_STATUS[k].label}</option>)}
              </select>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[11px] font-bold uppercase tracking-wide text-slate-500 bg-slate-50 border-b border-slate-100">
                    <th className="px-5 py-2.5">Class</th>
                    <th className="px-3 py-2.5">Subject</th>
                    <th className="px-3 py-2.5">Teacher</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5">Learners done</th>
                    <th className="px-5 py-2.5 text-right" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pager.pageRows.map((s) => (
                    <tr key={s.armId + s.subjectId}>
                      <td className="px-5 py-2.5 font-semibold text-slate-900">{s.armName}</td>
                      <td className="px-3 py-2.5">{s.subjectName}</td>
                      <td className="px-3 py-2.5">{s.teacherName ?? <span className="text-amber-700">No teacher assigned</span>}</td>
                      <td className="px-3 py-2.5"><Pill cls={SHEET_STATUS[s.status].cls}><Icon name={SHEET_STATUS[s.status].icon} className="text-[13px]" /> {SHEET_STATUS[s.status].label}</Pill></td>
                      <td className="px-3 py-2.5 text-slate-700">{s.complete} of {s.learners}</td>
                      <td className="px-5 py-2.5 text-right">
                        {p.term.status !== 'UPCOMING' && (
                          <Link to={sheetPath(p.term.id, s.armId, s.subjectId)} className={btn.ghost}><Icon name="open_in_new" className="text-[16px]" /> Open</Link>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {rows.length === 0 && <p className="px-5 py-8 text-center text-sm text-slate-500">{p.sheets.length === 0 ? 'No class takes any subject yet. Set them up in Subjects per Class.' : 'Nothing matches.'}</p>}
            </div>
            <TablePager pager={pager} noun="sheets" />
          </Card>
        </div>
      )}
    </AdmissionsShell>
  )
}
