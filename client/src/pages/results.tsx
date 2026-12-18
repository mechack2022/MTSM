// ============================================================================
// RESULTS
// ============================================================================
// Every class's term results and how close each is to being published:
// subjects submitted, remarks written, published or not. Leaders see every
// class; a class teacher sees the classes they lead.
// ============================================================================

import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AdmissionsShell, Card, EmptyState, Pill, Stat, btn, inputCls } from '@/components/admissions/ui'
import { Icon } from '@/components/subjects/ui'
import { TablePager, usePagination } from '@/components/table/TablePager'
import { useResultsOverview } from '@/hooks/use-results'
import { errorText } from '@/lib/admissions/meta'
import { fmt, resultPath, type ClassSummary } from '@/lib/result/types'
import { TERM_STATUS_LABEL } from '@/lib/teaching/types'

type Filter = '' | 'published' | 'ready' | 'waiting'
const stateOf = (c: ClassSummary): Exclude<Filter, ''> => (c.published ? 'published' : c.ready ? 'ready' : 'waiting')
const STATE = {
  published: { label: 'Published', cls: 'bg-teal-50 text-teal-800 ring-1 ring-teal-200', icon: 'verified' },
  ready: { label: 'Ready to publish', cls: 'bg-blue-50 text-blue-800 ring-1 ring-blue-200', icon: 'task_alt' },
  waiting: { label: 'Not ready', cls: 'bg-slate-100 text-slate-700 ring-1 ring-slate-200', icon: 'pending_actions' },
}

export default function ResultsPage() {
  const [termId, setTermId] = useState<string | null>(null)
  const [filter, setFilter] = useState<Filter>('')
  const [search, setSearch] = useState('')
  const q = useResultsOverview(termId)
  const o = q.data

  const rows = useMemo(() => {
    const t = search.trim().toLowerCase()
    return (o?.classes ?? [])
      .filter((c) => !filter || stateOf(c) === filter)
      .filter((c) => !t || `${c.armName} ${c.classTeacher ?? ''}`.toLowerCase().includes(t))
  }, [o, filter, search])
  const pager = usePagination(rows, { pageSize: 20, resetOn: [filter, search, o?.term?.id] })
  const count = (s: Exclude<Filter, ''>) => (o?.classes ?? []).filter((c) => stateOf(c) === s).length

  return (
    <AdmissionsShell
      title="Results"
      subtitle={o?.term ? `${o.term.name}, ${o.term.session} · Each class's results, from the submitted score sheets. Learners are not ranked.` : 'Each class’s term results.'}
      crumbs={o?.supervisor ? [{ label: 'Assessments & Results' }, { label: 'Results' }] : [{ label: 'My Class' }, { label: 'Results' }]}
      actions={o?.term && (
        <>
          <label className="sr-only" htmlFor="rs-term">Term</label>
          <select id="rs-term" className="px-3 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900" value={o.term.id} onChange={(e) => setTermId(e.target.value)}>
            {o.terms.map((t) => <option key={t.id} value={t.id}>{t.name} ({TERM_STATUS_LABEL[t.status]})</option>)}
          </select>
        </>
      )}
    >
      {q.isError && !o ? (
        <Card><EmptyState icon="assignment" title="No results to show" body={errorText(q.error)} /></Card>
      ) : !o ? (
        <Card className="p-10 text-center text-sm text-slate-500">Loading…</Card>
      ) : (
        <div className="flex flex-col gap-6">
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
            <Stat icon="classes" label="Classes" value={o.classes.length} hint="With learners or subjects" />
            <Stat icon="verified" label="Published" tone="teal" value={count('published')} hint="Final for this term" />
            <Stat icon="task_alt" label="Ready to publish" value={count('ready')} hint="Everything is in" />
            <Stat icon="pending_actions" label="Not ready" tone={count('waiting') ? 'amber' : 'slate'} value={count('waiting')} hint="Scores or remarks missing" />
          </div>
          <Card className="overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[220px]">
                <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-slate-400" />
                <label className="sr-only" htmlFor="rs-search">Search</label>
                <input id="rs-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by class or class teacher" className={`${inputCls} pl-10`} />
              </div>
              <label className="sr-only" htmlFor="rs-filter">Status</label>
              <select id="rs-filter" className="px-3 py-2.5 rounded-lg border border-slate-300 bg-white text-sm" value={filter} onChange={(e) => setFilter(e.target.value as Filter)}>
                <option value="">Every class</option>
                <option value="published">Published</option>
                <option value="ready">Ready to publish</option>
                <option value="waiting">Not ready</option>
              </select>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[11px] font-bold uppercase tracking-wide text-slate-500 bg-slate-50 border-b border-slate-100">
                    <th className="px-5 py-2.5">Class</th>
                    <th className="px-3 py-2.5">Class teacher</th>
                    <th className="px-3 py-2.5 text-right">Learners</th>
                    <th className="px-3 py-2.5">Subjects submitted</th>
                    <th className="px-3 py-2.5">Remarks</th>
                    <th className="px-3 py-2.5 text-right">Class average</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-5 py-2.5" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pager.pageRows.map((c) => {
                    const st = STATE[stateOf(c)]
                    return (
                      <tr key={c.armId}>
                        <td className="px-5 py-2.5 font-semibold text-slate-900">{c.armName}</td>
                        <td className="px-3 py-2.5">{c.classTeacher ?? <span className="text-amber-700">None set</span>}</td>
                        <td className="px-3 py-2.5 text-right">{c.learners}</td>
                        <td className="px-3 py-2.5">
                          <Bar done={c.submitted} of={c.subjects} />
                        </td>
                        <td className="px-3 py-2.5 text-xs text-slate-700">
                          Class teacher {c.classTeacherRemarks}/{c.learners}<br />Head {c.headRemarks}/{c.learners}
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold">{fmt(c.classAverage)}</td>
                        <td className="px-3 py-2.5"><Pill cls={st.cls}><Icon name={st.icon} className="text-[13px]" /> {st.label}</Pill></td>
                        <td className="px-5 py-2.5 text-right">
                          <Link to={resultPath(c.armId, o.term!.id)} className={btn.ghost}><Icon name="open_in_new" className="text-[16px]" /> Open</Link>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              {rows.length === 0 && <p className="px-5 py-8 text-center text-sm text-slate-500">{o.classes.length === 0 ? 'No classes this term.' : 'Nothing matches.'}</p>}
            </div>
            <TablePager pager={pager} noun="classes" />
          </Card>
        </div>
      )}
    </AdmissionsShell>
  )
}

function Bar({ done, of }: { done: number; of: number }) {
  const pct = of ? Math.round((done * 100) / of) : 0
  return (
    <div className="flex items-center gap-2 min-w-[130px]">
      <div className="h-1.5 flex-1 rounded-full bg-slate-100 overflow-hidden">
        <div className={`h-full rounded-full ${done === of && of > 0 ? 'bg-teal-600' : 'bg-blue-600'}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs text-slate-700 w-10 text-right">{done}/{of}</span>
    </div>
  )
}
