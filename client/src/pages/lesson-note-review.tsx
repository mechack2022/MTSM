// ============================================================================
// REVIEW LESSON NOTES (HEAD TEACHER / PRINCIPAL / SCHOOL ADMIN)
// ============================================================================
// The term week by week (how many notes came in), then one week: every
// teacher's note for every subject and class level they teach — waiting,
// approved, returned or not submitted — and how each teacher is doing.
// ============================================================================

import { useMemo, useState, type CSSProperties } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AttendanceShell, Card, CardHeader, CountUp, EmptyState, Icon, Initials, Rise, btn, inputCls } from '@/components/attendance/ui'
import { TablePager, usePagination } from '@/components/table/TablePager'
import { TermSelect } from '@/components/lessonnotes/TermSelect'
import { DueBadge, Figure, NoteStatusPill, ProgressRing } from '@/components/lessonnotes/ui'
import { useReviewWeek } from '@/hooks/use-lesson-notes'
import { errorText } from '@/lib/admissions/meta'
import { shortDate, weekRange, type ReviewStatus, type ReviewWeek, type Week, type WeekCount } from '@/lib/lessonnote/types'

export default function LessonNoteReviewPage() {
  const [params, setParams] = useSearchParams()
  const termId = params.get('term')
  const weekNo = params.get('week') ? Number(params.get('week')) : null
  const q = useReviewWeek(termId, weekNo)
  const r = q.data
  const go = (t: string, w: number | null) => setParams(w ? { term: t, week: String(w) } : { term: t }, { replace: true })

  return (
    <AttendanceShell
      title="Review lesson notes"
      subtitle={r ? `${r.term.name}, ${r.term.session} · Approve each teacher's note, or return it with a comment.` : "Approve each teacher's note, or return it with a comment."}
      crumbs={[{ label: 'Lesson Notes' }, { label: 'Review' }]}
      actions={r && <TermSelect id="rv-term" terms={r.terms} value={r.term.id} onChange={(t) => go(t, null)} />}
    >
      {q.isLoading && !r ? (
        <div className="flex flex-col gap-6"><div className="h-52 rounded-xl bg-slate-200/60 animate-pulse" /><div className="h-80 rounded-xl bg-slate-200/60 animate-pulse" /></div>
      ) : q.isError && !r ? (
        <Card><EmptyState icon="event_busy" title="Can't show lesson notes" body={errorText(q.error)} action={<button className={btn.primary} onClick={() => q.refetch()}>Try again</button>} /></Card>
      ) : !r ? null : (
        <Body r={r} pick={(w) => go(r.term.id, w)} />
      )}
    </AttendanceShell>
  )
}

function Body({ r, pick }: { r: ReviewWeek; pick: (week: number) => void }) {
  const [status, setStatus] = useState<ReviewStatus | ''>('')
  const [teacher, setTeacher] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const w = r.week
  const noSchool = w.schoolDays === 0
  const t = r.totals
  const inCount = t.waiting + t.approved + t.returned

  const rows = useMemo(() => {
    const s = search.trim().toLowerCase()
    return r.rows.filter((x) => !status || x.status === status).filter((x) => !teacher || x.staffId === teacher)
      .filter((x) => !s || `${x.teacherName} ${x.subjectName} ${x.levelLabel} ${x.topic ?? ''}`.toLowerCase().includes(s))
  }, [r, status, search, teacher])
  const pager = usePagination(rows, { pageSize: 20, resetOn: [status, search, teacher, r.term.id, w.number] })

  return (
    <div className="flex flex-col gap-6">
      {/* the term, week by week */}
      <Rise>
        <Card>
          <CardHeader icon="bar_chart" title="Notes in, week by week" subtitle="Each bar is one week: the share of expected notes that were sent. Pick a week to review it." />
          <div className="px-5 pt-4 pb-5"><WeekBars weeks={r.weeks} counts={r.byWeek} selected={w.number} onPick={pick} /></div>
        </Card>
      </Rise>

      {/* the chosen week */}
      <Rise i={1}>
        <Card className="p-5 flex flex-wrap items-center gap-6">
          <ProgressRing done={inCount} total={t.expected} size={88} stroke={8} label={`Week ${w.number} notes in`}>
            <span className="text-xl font-bold text-slate-900 tabular-nums"><CountUp value={inCount} /></span>
            <span className="text-[10px] text-slate-500 mt-0.5">of {t.expected} in</span>
          </ProgressRing>
          <div className="flex-1 min-w-[220px]">
            <div className="flex items-center gap-1">
              <button className={btn.ghost} disabled={w.number <= 1} onClick={() => pick(w.number - 1)} aria-label="Previous week"><Icon name="chevron_left" className="text-[20px]" /></button>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{w.current ? 'This week' : w.past ? 'Earlier week' : 'Coming week'}</p>
                <p className="text-xl font-bold text-slate-900">Week {w.number} <span className="font-medium text-slate-500 text-base">· {weekRange(w)}</span></p>
              </div>
              <button className={btn.ghost} disabled={w.number >= r.weeks.length} onClick={() => pick(w.number + 1)} aria-label="Next week"><Icon name="chevron_right" className="text-[20px]" /></button>
            </div>
            <p className="text-sm text-slate-600 mt-1 pl-11 flex items-center gap-2 flex-wrap">
              {noSchool ? (w.closedReason ?? 'No school this week') : <>{w.schoolDays} school day{w.schoolDays === 1 ? '' : 's'} <DueBadge due={w.due} done={t.missing === 0} /></>}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-x-8 gap-y-4">
            <Figure icon="schedule" label="Waiting for you" value={<CountUp value={t.waiting} />} hint={t.waiting ? 'Review them below' : 'Nothing to review'} />
            <Figure icon="task_alt" tone="teal" label="Approved" value={<CountUp value={t.approved} />} hint={t.late ? `${t.late} sent late` : 'None sent late'} />
            <Figure icon="undo" tone={t.returned ? 'amber' : 'slate'} label="Returned" value={t.returned} hint="With the teacher" />
            <Figure icon="radio_button_unchecked" tone={t.missing ? 'red' : 'slate'} label="Not submitted" value={t.missing} hint={noSchool ? 'No school this week' : 'Not started or a draft'} />
          </div>
        </Card>
      </Rise>

      {/* by teacher */}
      {r.teachers.length > 0 && (
        <Rise i={2}>
          <Card>
            <CardHeader icon="groups" title="By teacher" subtitle={`Week ${w.number} · pick a teacher to see only their notes`}
              right={teacher && <button className={btn.ghost} onClick={() => setTeacher(null)}>Show everyone</button>} />
            <div className="p-4 grid sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-3">
              {r.teachers.map((x) => {
                const done = x.expected ? x.in / x.expected : 0
                const sel = teacher === x.staffId
                return (
                  <button key={x.staffId} onClick={() => setTeacher(sel ? null : x.staffId)} aria-pressed={sel}
                    className={`text-left rounded-xl border px-3 py-2.5 flex items-center gap-3 transition-colors ${sel ? 'border-blue-500 bg-blue-50' : 'border-slate-200 hover:border-blue-300 hover:bg-slate-50'}`}>
                    <Initials name={x.name} className="w-9 h-9 text-xs" />
                    <span className="flex-1 min-w-0">
                      <span className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900 truncate">{x.name}</span>
                        <span className={`ml-auto text-xs font-semibold tabular-nums ${x.in >= x.expected ? 'text-teal-700' : x.in === 0 ? 'text-red-700' : 'text-slate-600'}`}>{x.in}/{x.expected}</span>
                      </span>
                      <span className="mt-1.5 block h-1.5 rounded-full bg-slate-100 overflow-hidden">
                        <span className={`block h-full rounded-full transition-[width] duration-700 ${done >= 1 ? 'bg-teal-600' : 'bg-blue-600'}`} style={{ width: `${Math.round(done * 100)}%` }} />
                      </span>
                      <span className="mt-1 block text-[11px] text-slate-500 truncate">
                        {[x.in - x.approved - x.returned > 0 && `${x.in - x.approved - x.returned} waiting`, x.approved && `${x.approved} approved`, x.returned && `${x.returned} returned`, x.late && `${x.late} late`, x.in < x.expected && `${x.expected - x.in} not in`].filter(Boolean).join(' · ') || 'Nothing sent yet'}
                      </span>
                    </span>
                  </button>
                )
              })}
            </div>
          </Card>
        </Rise>
      )}

      <div>
        {/* the notes */}
        <Rise i={3}>
          <Card className="overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[220px]">
                <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-slate-400" />
                <label className="sr-only" htmlFor="rv-search">Search</label>
                <input id="rv-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by teacher, subject, class or topic" className={`${inputCls} pl-10`} />
              </div>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Status">
                {([['', 'All', r.rows.length], ['SUBMITTED', 'Waiting', t.waiting], ['MISSING', 'Not in', t.missing], ['RETURNED', 'Returned', t.returned], ['APPROVED', 'Approved', t.approved]] as const).map(([k, label, n]) => (
                  <button key={k} onClick={() => setStatus(k)} aria-pressed={status === k}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${status === k ? 'bg-blue-600 border-blue-600 text-white' : 'bg-white border-slate-200 text-slate-700 hover:border-blue-300'}`}>
                    {label} <span className={status === k ? 'text-blue-100' : 'text-slate-400'}>{n}</span>
                  </button>
                ))}
              </div>
            </div>
            {teacher && (
              <div className="px-4 py-2 bg-blue-50 border-b border-blue-100 text-sm text-blue-900 flex items-center gap-2">
                <Icon name="filter_alt" className="text-[16px]" /> Showing {r.teachers.find((x) => x.staffId === teacher)?.name}'s notes
                <button className="ml-auto text-xs font-semibold hover:underline" onClick={() => setTeacher(null)}>Show everyone</button>
              </div>
            )}
            {r.rows.length === 0 ? (
              <EmptyState icon="menu_book" title="No lesson notes expected" body={`Nobody is assigned to teach a subject in ${r.term.name} ${r.term.session}, and no notes were written.`} />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-[11px] font-bold uppercase tracking-wide text-slate-500 bg-slate-50 border-b border-slate-100">
                      <th className="px-5 py-2.5">Teacher</th>
                      <th className="px-3 py-2.5">Subject and class</th>
                      <th className="px-3 py-2.5">Topic</th>
                      <th className="px-3 py-2.5">Status</th>
                      <th className="px-3 py-2.5">Sent</th>
                      <th className="px-5 py-2.5" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pager.pageRows.map((x) => (
                      <tr key={`${x.staffId}|${x.className}|${x.subjectId}`} className={`hover:bg-slate-50/60 ${x.status === 'SUBMITTED' ? 'bg-blue-50/30' : ''}`}>
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-2.5"><Initials name={x.teacherName} className="w-8 h-8 text-[11px]" /><span className="font-semibold text-slate-900 whitespace-nowrap">{x.teacherName}</span></div>
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap"><div className="text-slate-900">{x.subjectName}</div><div className="text-xs text-slate-500">{x.levelLabel}</div></td>
                        <td className="px-3 py-3 text-slate-700 max-w-[280px] truncate" title={x.topic ?? ''}>{x.topic ?? <span className="text-slate-400">—</span>}</td>
                        <td className="px-3 py-3"><NoteStatusPill status={x.status} late={x.late} label={x.status === 'MISSING' ? x.statusLabel : undefined} /></td>
                        <td className="px-3 py-3 text-slate-500 whitespace-nowrap">{x.submittedAt ? new Date(x.submittedAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—'}</td>
                        <td className="px-5 py-3 text-right whitespace-nowrap">
                          {x.noteId && x.status !== 'MISSING' && (
                            x.status === 'SUBMITTED'
                              ? <Link to={`/lesson-notes/view/${x.noteId}`} className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 inline-flex items-center gap-1"><Icon name="rate_review" className="text-[15px]" /> Review</Link>
                              : <Link to={`/lesson-notes/view/${x.noteId}`} className="text-sm text-slate-600 hover:text-blue-700 hover:underline">Open</Link>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {rows.length === 0 && <p className="p-6 text-center text-sm text-slate-500">No notes match.</p>}
              </div>
            )}
            <TablePager pager={pager} noun="notes" />
          </Card>
        </Rise>

      </div>
    </div>
  )
}

/** Share of expected notes sent each week (approved and other sent, stacked); the bars are the week picker. */
function WeekBars({ weeks, counts, selected, onPick }: { weeks: Week[]; counts: WeekCount[]; selected: number; onPick: (n: number) => void }) {
  const [hover, setHover] = useState<number | null>(null)
  return (
    <div>
      <div className="flex items-center gap-4 text-[11px] text-slate-600 mb-3">
        <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-teal-600" /> Approved</span>
        <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-blue-600" /> Sent, not yet approved</span>
        <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundImage: 'repeating-linear-gradient(45deg, #cbd5e1 0 2px, transparent 2px 4px)' }} /> No school</span>
      </div>
      <div className="relative h-36 pl-9">
        {[100, 50, 0].map((g) => (
          <div key={g} className="absolute left-9 right-0" style={{ bottom: `${g}%` }}>
            <span className="absolute -left-9 w-7 text-right text-[10px] text-slate-400 tabular-nums -translate-y-1/2">{g}%</span>
            <div className={`w-full h-px ${g === 0 ? 'bg-slate-300' : 'bg-slate-100'}`} />
          </div>
        ))}
        <div className="absolute inset-0 left-9 flex items-end gap-1.5">
          {weeks.map((w, i) => {
            const c = counts[i]
            const share = c && c.expected ? c.in / c.expected : 0
            const appr = c && c.expected ? c.approved / c.expected : 0
            const sel = selected === w.number
            const dim = hover !== null && hover !== i && !sel
            const label = `Week ${w.number}, ${weekRange(w)}: ${c?.noSchool ? 'no school' : `${c?.in ?? 0} of ${c?.expected ?? 0} notes sent, ${c?.approved ?? 0} approved`}`
            return (
              <button key={w.number} type="button" onClick={() => onPick(w.number)} aria-label={label} aria-pressed={sel}
                onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)}
                className={`relative flex-1 h-full flex flex-col justify-end items-center rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${sel ? 'bg-blue-50' : ''}`}>
                {c?.noSchool ? (
                  <span className="w-full max-w-[30px] h-full rounded-t-[4px] opacity-60" style={{ backgroundImage: 'repeating-linear-gradient(45deg, #e2e8f0 0 3px, transparent 3px 6px)' }} />
                ) : share === 0 ? (
                  <span className="w-full max-w-[30px] h-1 rounded-full border border-dashed border-slate-300" />
                ) : (
                  <span className="att-grow w-full max-w-[30px] flex flex-col justify-end gap-[2px] transition-opacity" style={{ height: `${Math.max(share * 100, 3)}%`, opacity: dim ? 0.45 : 1, '--d': `${i * 35}ms` } as CSSProperties}>
                    {share - appr > 0 && <span className="w-full bg-blue-600 rounded-t-[4px]" style={{ flexGrow: share - appr }} />}
                    {appr > 0 && <span className={`w-full bg-teal-600 ${share - appr > 0 ? '' : 'rounded-t-[4px]'}`} style={{ flexGrow: appr }} />}
                  </span>
                )}
                {hover === i && (
                  <span className="absolute z-10 bottom-full mb-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-slate-900 text-white text-[11px] px-2.5 py-1.5 shadow-lg pointer-events-none">
                    <b>Week {w.number}</b> · {shortDate(w.start)}<br />
                    {c?.noSchool ? (w.closedReason ?? 'No school') : `${c?.in ?? 0} of ${c?.expected ?? 0} sent · ${c?.approved ?? 0} approved`}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </div>
      <div className="pl-9 mt-1.5 flex gap-1.5" aria-hidden="true">
        {weeks.map((w) => (
          <span key={w.number} className={`flex-1 text-center text-[10px] ${selected === w.number ? 'text-blue-700 font-bold' : w.current ? 'text-blue-600' : 'text-slate-500'}`}>W{w.number}</span>
        ))}
      </div>
    </div>
  )
}
