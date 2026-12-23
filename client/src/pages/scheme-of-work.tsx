// ============================================================================
// SCHEME OF WORK
// ============================================================================
// /scheme-of-work — every subject and class level taught this term, and how
// much of its scheme is written. Leaders see all; a teacher sees their own.
// /scheme-of-work/:termId/:className/:subjectId — the topic for each week.
// A leader's weeks are confirmed straight away; a teacher's are drafts until
// a leader confirms them. Rows can be pasted in from a spreadsheet.
// ============================================================================

import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { AttendanceShell as AdmissionsShell, Card, CardHeader, CountUp, Dialog, EmptyState, Icon, Pill, Rise, btn, inputCls, labelCls } from '@/components/attendance/ui'
import { Figure, ProgressRing, SubjectTile, WeekStrip } from '@/components/lessonnotes/ui'
import { TermSelect } from '@/components/lessonnotes/TermSelect'
import { TablePager, usePagination } from '@/components/table/TablePager'
import { useScheme, useSchemeAction, useSchemeOverview } from '@/hooks/use-lesson-notes'
import { errorText } from '@/lib/admissions/meta'
import { schemePath, shortDate, type Scheme, type SchemeRow, type SchemeSubject } from '@/lib/lessonnote/types'

const SHORT: Record<string, string> = { CRECHE: 'CR', PRE_NURSERY: 'PN', NURSERY_1: 'N1', NURSERY_2: 'N2', RECEPTION: 'RC' }
/** The page's subjects, grouped by class level in school order (the list comes sorted). */
function groups(items: SchemeSubject[]) {
  const out: { className: string; levelLabel: string; short: string; items: SchemeSubject[] }[] = []
  for (const x of items) {
    const g = out.find((y) => y.className === x.className)
    if (g) g.items.push(x)
    else out.push({ className: x.className, levelLabel: x.levelLabel, short: SHORT[x.className] ?? x.levelLabel.replace(/^(Primary|JSS|SSS)\s*/, (_, p: string) => (p === 'Primary' ? 'P' : p === 'JSS' ? 'J' : 'S')).slice(0, 3), items: [x] })
  }
  return out
}

export default function SchemeOfWorkPage() {
  const [termId, setTermId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [show, setShow] = useState<'' | 'empty' | 'drafts' | 'done'>('')
  const [scope, setScope] = useState<'mine' | 'all' | null>(null)
  const q = useSchemeOverview(termId)
  const o = q.data
  const hasMine = !!o?.subjects.some((s) => s.mine)
  // Teachers start on their own subjects; leaders (or a teacher with none this term) on all
  const view = scope ?? (o && !o.supervisor && hasMine ? 'mine' : 'all')

  const rows = useMemo(() => {
    const t = search.trim().toLowerCase()
    return (o?.subjects ?? [])
      .filter((s) => view === 'all' || s.mine)
      .filter((s) => !t || `${s.subjectName} ${s.levelLabel}`.toLowerCase().includes(t))
      .filter((s) => !show || (show === 'empty' ? s.confirmed + s.drafts === 0 : show === 'drafts' ? s.drafts > 0 : s.confirmed >= s.weeks))
  }, [o, search, show, view])
  const pager = usePagination(rows, { pageSize: 50, resetOn: [search, show, view, o?.term.id] })
  const subjects = (o?.subjects ?? []).filter((s) => view === 'all' || s.mine)

  return (
    <AdmissionsShell
      title="Scheme of work"
      subtitle={o ? `${o.term.name}, ${o.term.session} · The topic for each week, per subject and class level. Lesson notes start from it.` : 'The topic for each week, per subject and class level.'}
      crumbs={[{ label: 'Lesson Notes' }, { label: 'Scheme of work' }]}
      actions={o && (
        <>
          {!o.supervisor && (
            <div className="flex rounded-lg border border-slate-300 bg-white p-0.5 text-sm" role="group" aria-label="Which subjects">
              {(['mine', 'all'] as const).map((k) => (
                <button key={k} onClick={() => setScope(k)} aria-pressed={view === k}
                  className={`px-3 py-2 rounded-md font-semibold ${view === k ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
                  {k === 'mine' ? 'My subjects' : 'All subjects'}
                </button>
              ))}
            </div>
          )}
          <TermSelect id="sw-term" terms={o.terms} value={o.term.id} onChange={(t) => { setTermId(t); setScope(null) }} />
        </>
      )}
    >
      {q.isError && !o ? (
        <Card><EmptyState icon="event_busy" title="Can't show the scheme of work" body={errorText(q.error)} action={<button className={btn.primary} onClick={() => q.refetch()}>Try again</button>} /></Card>
      ) : !o ? (
        <div className="flex flex-col gap-6"><div className="h-36 rounded-xl bg-slate-200/60 animate-pulse" /><div className="grid md:grid-cols-2 gap-6"><div className="h-64 rounded-xl bg-slate-200/60 animate-pulse" /><div className="h-64 rounded-xl bg-slate-200/60 animate-pulse" /></div></div>
      ) : subjects.length === 0 && (o.subjects.length === 0 || view === 'mine') ? (
        <Card><EmptyState icon="view_list" title={`No subjects ${view === 'mine' ? 'for you ' : ''}in ${o.term.name} ${o.term.session}`}
          body={o.notice ?? (o.supervisor ? `No class has a subject list for ${o.term.name} yet. Set them under Subjects per Class.` : `Nothing was written for ${o.term.name}.`)}
          action={<div className="flex flex-wrap gap-2 justify-center">
            {o.suggest && <button className={btn.primary} onClick={() => { setTermId(o.suggest!.id); setScope(null) }}>See {o.suggest.name} {o.suggest.session}</button>}
            {o.subjects.length > 0 && <button className={btn.secondary} onClick={() => setScope('all')}>See all subjects</button>}
          </div>} /></Card>
      ) : (
        <div className="flex flex-col gap-6">
          {o.notice && view === 'all' && (
            <div className="rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm text-blue-900 flex flex-wrap items-center gap-3">
              <Icon name="info" className="text-[20px]" /> <span className="flex-1">{o.notice} You can still read every subject's scheme.</span>
              {o.suggest && <button className={btn.ghost} onClick={() => { setTermId(o.suggest!.id); setScope(null) }}>See {o.suggest.name} {o.suggest.session}</button>}
            </div>
          )}
          <Rise>
            <Card className="p-5 flex flex-wrap items-center gap-6">
              <ProgressRing done={subjects.reduce((a, x) => a + x.confirmed + x.drafts, 0)} total={subjects.reduce((a, x) => a + x.weeks, 0)} size={88} stroke={8} label="Weeks written">
                <span className="text-lg font-bold text-slate-900 tabular-nums">{subjects.reduce((a, x) => a + x.weeks, 0) ? Math.round((subjects.reduce((a, x) => a + x.confirmed + x.drafts, 0) / subjects.reduce((a, x) => a + x.weeks, 0)) * 100) : 0}%</span>
                <span className="text-[10px] text-slate-500">written</span>
              </ProgressRing>
              <div className="flex-1 min-w-[220px]">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{view === 'mine' ? 'Your subjects' : 'Whole school'}</p>
                <p className="text-xl font-bold text-slate-900">{subjects.length} subject{subjects.length === 1 ? '' : 's'} across {new Set(subjects.map((x) => x.className)).size} class level{new Set(subjects.map((x) => x.className)).size === 1 ? '' : 's'}</p>
                <p className="text-sm text-slate-600 mt-0.5">{subjects[0]?.weeks ?? 0} weeks this term, Monday to Friday. Lesson notes start from the topic set for each week.</p>
              </div>
              <div className="grid grid-cols-2 gap-x-8 gap-y-4">
                <Figure icon="task_alt" tone="teal" label="Complete" value={<CountUp value={subjects.filter((x) => x.confirmed >= x.weeks).length} />} hint="every week confirmed" />
                <Figure icon="edit_note" tone={subjects.some((x) => x.drafts) ? 'amber' : 'slate'} label="To confirm" value={<CountUp value={subjects.reduce((a, x) => a + x.drafts, 0)} />} hint="weeks drafted by teachers" />
                <Figure icon="hourglass_top" label="In progress" value={subjects.filter((x) => x.confirmed + x.drafts > 0 && x.confirmed < x.weeks).length} hint="some weeks written" />
                <Figure icon="radio_button_unchecked" tone="slate" label="Not started" value={subjects.filter((x) => x.confirmed + x.drafts === 0).length} hint="no weeks yet" />
              </div>
            </Card>
          </Rise>

          <Rise i={1}>
            <Card className="p-4 flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[220px]">
                <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-slate-400" />
                <label className="sr-only" htmlFor="sw-search">Search</label>
                <input id="sw-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by subject or class" className={`${inputCls} pl-10`} />
              </div>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Show">
                {([['', 'All'], ['empty', 'Not started'], ['drafts', 'Drafts to confirm'], ['done', 'Complete']] as const).map(([k, label]) => (
                  <button key={k} onClick={() => setShow(k)} aria-pressed={show === k}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${show === k ? 'bg-blue-600 border-blue-600 text-white' : 'bg-white border-slate-200 text-slate-700 hover:border-blue-300'}`}>{label}</button>
                ))}
              </div>
            </Card>
          </Rise>

          {rows.length === 0 ? <Card><EmptyState icon="search_off" title="Nothing matches" body="Try another search or filter." /></Card> : (
            <div className="grid md:grid-cols-2 gap-6">
              {groups(pager.pageRows).map((g, gi) => (
                <Rise key={g.className} i={gi + 2}>
                  <Card className="overflow-hidden h-full">
                    <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-3">
                      <span className="w-10 h-10 rounded-lg bg-slate-900 text-white text-xs font-bold flex items-center justify-center shrink-0">{g.short}</span>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-slate-900">{g.levelLabel}</p>
                        <p className="text-xs text-slate-500">{g.items.length} subject{g.items.length === 1 ? '' : 's'} · {g.items.filter((x) => x.confirmed >= x.weeks).length} complete</p>
                      </div>
                      <ProgressRing done={g.items.reduce((a, x) => a + x.confirmed + x.drafts, 0)} total={g.items.reduce((a, x) => a + x.weeks, 0)} size={44} stroke={5} label={`${g.levelLabel} weeks written`}>
                        <span className="text-[10px] font-bold text-slate-700 tabular-nums">{g.items.reduce((a, x) => a + x.weeks, 0) ? Math.round((g.items.reduce((a, x) => a + x.confirmed + x.drafts, 0) / g.items.reduce((a, x) => a + x.weeks, 0)) * 100) : 0}%</span>
                      </ProgressRing>
                    </div>
                    <ul className="divide-y divide-slate-100">
                      {g.items.map((x) => {
                        const pc = x.weeks ? (x.confirmed / x.weeks) * 100 : 0
                        const pd = x.weeks ? (x.drafts / x.weeks) * 100 : 0
                        return (
                          <li key={x.subjectId}>
                            <Link to={schemePath(o.term.id, x.className, x.subjectId)} className="px-5 py-3 flex items-center gap-3 hover:bg-slate-50 group">
                              <SubjectTile icon={x.icon} name={x.subjectName} size="sm" />
                              <span className="flex-1 min-w-0">
                                <span className="flex items-center gap-2">
                                  <span className="text-sm font-semibold text-slate-900 truncate">{x.subjectName}</span>
                                  {x.mine && !o.supervisor && view === 'all' && <Pill cls="bg-blue-100 text-blue-700">Yours</Pill>}
                                  {x.drafts > 0 && <Pill cls="bg-amber-100 text-amber-800">{x.drafts} to confirm</Pill>}
                                  <span className="ml-auto text-xs text-slate-500 tabular-nums whitespace-nowrap">{x.confirmed + x.drafts}/{x.weeks}</span>
                                </span>
                                <span className="mt-1.5 flex h-1.5 rounded-full bg-slate-100 overflow-hidden gap-[2px]" role="img" aria-label={`${x.confirmed} confirmed, ${x.drafts} drafts, of ${x.weeks} weeks`}>
                                  {pc > 0 && <span className="h-full bg-teal-600 rounded-l-full transition-[width] duration-700" style={{ width: `${pc}%` }} />}
                                  {pd > 0 && <span className="h-full bg-amber-400" style={{ width: `${pd}%` }} />}
                                </span>
                              </span>
                              <span className="text-xs font-semibold text-blue-700 opacity-0 group-hover:opacity-100 transition-opacity w-10 text-right">{x.canEdit ? 'Open' : 'Read'}</span>
                            </Link>
                          </li>
                        )
                      })}
                    </ul>
                  </Card>
                </Rise>
              ))}
            </div>
          )}
          <Card className="overflow-hidden"><TablePager pager={pager} noun="subjects" /></Card>
          <p className="text-xs text-slate-500 flex items-center gap-4">
            <span className="flex items-center gap-1.5"><span className="w-3 h-2 rounded-full bg-teal-600" /> Confirmed by a leader</span>
            <span className="flex items-center gap-1.5"><span className="w-3 h-2 rounded-full bg-amber-400" /> Draft from a teacher</span>
          </p>
        </div>
      )}
    </AdmissionsShell>
  )
}

// ---------------------------------------------------------------------------- one subject

type Draft = { topic: string; details: string }

export function SchemeSubjectPage() {
  const { termId = '', className = '', subjectId = '' } = useParams()
  const q = useScheme(termId, className, subjectId)
  const s = q.data
  return (
    <AdmissionsShell
      title={s ? `${s.subjectName} · ${s.levelLabel}` : 'Scheme of work'}
      subtitle={s ? `${s.term.name}, ${s.term.session} · The topic for each week.${s.canEdit && !s.supervisor ? ' Weeks you write are drafts until the Head Teacher or Principal confirms them.' : ''}` : undefined}
      crumbs={[{ label: 'Scheme of work', to: '/scheme-of-work' }, { label: s ? `${s.subjectName} · ${s.levelLabel}` : '…' }]}
    >
      {q.isError && !s ? (
        <Card><EmptyState icon="event_busy" title="Can't open this scheme of work" body={errorText(q.error)} action={<button className={btn.primary} onClick={() => q.refetch()}>Try again</button>} /></Card>
      ) : !s ? (
        <Card className="p-10 text-center text-sm text-slate-500">Loading…</Card>
      ) : (
        <SchemeEditor scheme={s} />
      )}
    </AdmissionsShell>
  )
}

const toDrafts = (rows: SchemeRow[]) => Object.fromEntries(rows.map((r) => [r.week, { topic: r.topic ?? '', details: r.details ?? '' }])) as Record<number, Draft>

function SchemeEditor({ scheme: s }: { scheme: Scheme }) {
  const [rows, setRows] = useState<Record<number, Draft>>(() => toDrafts(s.weeks))
  const [pasting, setPasting] = useState(false)
  const action = useSchemeAction()
  useEffect(() => setRows(toDrafts(s.weeks)), [s])

  const changed = s.weeks.filter((w) => (w.topic ?? '') !== rows[w.week].topic.trim() || (w.details ?? '') !== rows[w.week].details.trim())
  const dirty = changed.length > 0
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const ids = { termId: s.term.id, className: s.className, subjectId: s.subjectId }
  const drafts = s.weeks.filter((w) => w.status === 'DRAFT').length
  const empty = s.weeks.every((w) => !w.topic)
  const save = () => action.mutate({ ...ids, kind: 'save', weeks: changed.map((w) => ({ week: w.week, topic: rows[w.week].topic.trim(), details: rows[w.week].details.trim() || null })) },
    { onSuccess: () => toast.success(s.supervisor ? 'Scheme of work saved' : 'Saved. A leader will confirm your weeks.') })
  const set = (week: number, patch: Partial<Draft>) => setRows((r) => ({ ...r, [week]: { ...r[week], ...patch } }))
  const pager = usePagination(s.weeks, { pageSize: 20, resetOn: [s.term.id] })
  const locked = (w: SchemeRow) => !s.canEdit || (!s.supervisor && w.status === 'CONFIRMED')

  const written = s.weeks.filter((w) => w.topic).length
  const schoolWeeks = s.weeks.filter((w) => w.schoolDays > 0).length
  const asWeeks = s.weeks.map((w) => ({ number: w.week, start: w.weekStart, end: w.weekStart, schoolDays: w.schoolDays, closedReason: w.closedReason, due: null, current: false, past: false }))

  return (
    <div className="flex flex-col gap-6 pb-24">
      <Rise>
        <Card className="p-5 flex flex-col gap-5">
          <div className="flex flex-wrap items-center gap-5">
            <SubjectTile icon={s.icon} name={s.subjectName} size="lg" />
            <div className="flex-1 min-w-[220px]">
              <p className="text-lg font-bold text-slate-900">{s.subjectName} <span className="font-medium text-slate-500">· {s.levelLabel}</span></p>
              <p className="text-sm text-slate-600">{s.term.name}, {s.term.session} · {s.weeks.length} weeks{schoolWeeks < s.weeks.length ? ` (${s.weeks.length - schoolWeeks} with no school)` : ''}</p>
              <div className="flex flex-wrap gap-2 mt-2">
                {s.mine && <Pill cls="bg-blue-100 text-blue-700"><Icon name="person" className="text-[13px]" /> You teach this</Pill>}
                {drafts > 0 && <Pill cls="bg-amber-100 text-amber-800"><Icon name="edit_note" className="text-[13px]" /> {drafts} draft week{drafts === 1 ? '' : 's'}</Pill>}
                {!s.canEdit && <Pill cls="bg-slate-100 text-slate-600"><Icon name="visibility" className="text-[13px]" /> Read only</Pill>}
              </div>
            </div>
            <ProgressRing done={written} total={s.weeks.length} size={76} stroke={7} label="Weeks with a topic">
              <span className="text-base font-bold text-slate-900 tabular-nums">{written}</span>
              <span className="text-[10px] text-slate-500">of {s.weeks.length}</span>
            </ProgressRing>
            {s.canEdit && (
              <div className="flex flex-col gap-2">
                <button className={btn.secondary} onClick={() => setPasting(true)}><Icon name="content_paste" className="text-[18px]" /> Paste weeks</button>
                {s.canConfirm && drafts > 0 && (
                  <button className={btn.primary} disabled={action.isPending || dirty} title={dirty ? 'Save your changes first' : undefined} onClick={() => action.mutate({ ...ids, kind: 'confirm' }, { onSuccess: () => toast.success('Drafts confirmed') })}>
                    <Icon name="task_alt" className="text-[18px]" /> Confirm {drafts} draft{drafts === 1 ? '' : 's'}
                  </button>
                )}
              </div>
            )}
          </div>
          <WeekStrip weeks={asWeeks} fill={(w) => { const r = s.weeks[w.number - 1]; return r.status === 'CONFIRMED' ? 1 : r.status === 'DRAFT' ? 0.5 : 0 }}
            label={(w) => { const r = s.weeks[w.number - 1]; return `Week ${w.number}: ${r.topic ?? (w.schoolDays === 0 ? w.closedReason ?? 'no school' : 'no topic yet')}` }}
            onPick={(n) => document.getElementById(`sw-week-${n}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })} />
        </Card>
      </Rise>
      {!s.canEdit && s.readOnlyReason && <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-700 flex gap-3"><Icon name="visibility" className="text-[20px] text-slate-400" /> {s.readOnlyReason}</div>}
      {empty && s.canEdit && <p className="text-sm text-slate-600">Type a topic for each week, paste them from a spreadsheet, or copy another term's on the right.</p>}

      <div className="grid xl:grid-cols-3 gap-6 items-start">
      <Rise i={1} className="xl:col-span-2">
      <Card className="overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[11px] font-bold uppercase tracking-wide text-slate-500 bg-slate-50 border-b border-slate-100">
              <th className="px-5 py-2.5 w-28">Week</th>
              <th className="px-3 py-2.5">Topic</th>
              <th className="px-3 py-2.5">Details (optional)</th>
              <th className="px-5 py-2.5 w-36">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {pager.pageRows.map((w) => {
              const d = rows[w.week]
              const noSchool = w.schoolDays === 0
              return (
                <tr key={w.week} id={`sw-week-${w.week}`} className={`scroll-mt-24 ${noSchool ? 'bg-slate-50/70' : ''}`}>
                  <td className="px-5 py-2.5 align-top">
                    <div className="font-semibold text-slate-900">Week {w.week}</div>
                    <div className="text-xs text-slate-500">{shortDate(w.weekStart)}</div>
                  </td>
                  <td className="px-3 py-2 align-top">
                    {locked(w) ? <p className="py-1.5 text-slate-800">{w.topic ?? <span className="text-slate-400">{noSchool ? w.closedReason ?? 'No school' : '—'}</span>}</p> : (
                      <input aria-label={`Week ${w.week} topic`} className={inputCls} value={d.topic} maxLength={300} placeholder={noSchool ? (w.closedReason ?? 'No school') : ''}
                        onChange={(e) => set(w.week, { topic: e.target.value })} />
                    )}
                  </td>
                  <td className="px-3 py-2 align-top">
                    {locked(w) ? <p className="py-1.5 text-slate-600">{w.details ?? ''}</p> : (
                      <input aria-label={`Week ${w.week} details`} className={inputCls} value={d.details} maxLength={1000} onChange={(e) => set(w.week, { details: e.target.value })} />
                    )}
                  </td>
                  <td className="px-5 py-2.5 align-top">
                    {w.status === 'CONFIRMED' && <Pill cls="bg-teal-100 text-teal-700"><Icon name="task_alt" className="text-[13px]" /> Confirmed</Pill>}
                    {w.status === 'DRAFT' && <Pill cls="bg-amber-100 text-amber-800"><Icon name="edit_note" className="text-[13px]" /> Draft</Pill>}
                    {w.updatedBy && <div className="text-[11px] text-slate-400 mt-1 truncate" title={w.updatedBy}>{w.updatedBy}</div>}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        <TablePager pager={pager} noun="weeks" />
      </Card>
      </Rise>
      <div className="flex flex-col gap-6">
      {s.otherTerms.length > 0 && (
        <Rise i={2}><Card>
          <CardHeader icon="history" title="Other terms" subtitle={`${s.subjectName} for ${s.levelLabel} in earlier or later terms.${s.canEdit ? ' Copying fills only the empty weeks here.' : ''}`} />
          <ul className="divide-y divide-slate-100">
            {s.otherTerms.map((x) => (
              <li key={x.term.id} className="px-5 py-3 flex flex-wrap items-center gap-3 text-sm">
                <span className="font-semibold text-slate-900">{x.term.name} {x.term.session}</span>
                <span className="text-slate-500">{x.weeks} week{x.weeks === 1 ? '' : 's'} written</span>
                <span className="ml-auto flex items-center gap-2">
                  <Link to={schemePath(x.term.id, s.className, s.subjectId)} className={btn.ghost}>Read</Link>
                  {s.canEdit && (
                    <button className={btn.ghost} disabled={action.isPending || dirty} title={dirty ? 'Save your changes first' : undefined}
                      onClick={() => action.mutate({ ...ids, kind: 'copy', fromTermId: x.term.id }, { onSuccess: () => toast.success(`Empty weeks filled from ${x.term.name} ${x.term.session}`) })}>
                      <Icon name="content_copy" className="text-[18px]" /> Copy into {s.term.name}
                    </button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </Card></Rise>
      )}

        <Rise i={3}>
          <Card className="p-5 text-sm text-slate-600 flex flex-col gap-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">How it works</p>
            <p className="flex gap-2"><Icon name="task_alt" className="text-[18px] text-teal-600 shrink-0" /> Weeks a leader writes or confirms are final; teachers can't change them.</p>
            <p className="flex gap-2"><Icon name="edit_note" className="text-[18px] text-amber-600 shrink-0" /> Weeks a teacher writes are drafts until the Head Teacher or Principal confirms them.</p>
            <p className="flex gap-2"><Icon name="menu_book" className="text-[18px] text-blue-600 shrink-0" /> Each week's topic fills in the teacher's lesson note for that week.</p>
          </Card>
        </Rise>
      </div>
      </div>

      {s.canEdit && (
        <div className="fixed bottom-0 left-72 right-0 z-30 bg-white/95 backdrop-blur border-t border-slate-200 pl-8 pr-64 py-3 flex items-center gap-3">
          <span className="text-sm text-slate-600 mr-auto">{dirty ? `${changed.length} week${changed.length === 1 ? '' : 's'} changed` : 'No changes'}</span>
          <button className={btn.secondary} disabled={!dirty} onClick={() => setRows(toDrafts(s.weeks))}>Undo changes</button>
          <button className={btn.primary} disabled={!dirty || action.isPending} onClick={save}>Save</button>
        </div>
      )}

      {pasting && <PasteDialog weeks={s.weeks.length} onClose={() => setPasting(false)} onApply={(list) => {
        setRows((r) => {
          const next = { ...r }
          for (const x of list) {
            const w = s.weeks[x.week - 1]
            if (w && !locked(w)) next[x.week] = { topic: x.topic, details: x.details }
          }
          return next
        })
        setPasting(false)
        toast.success(`${list.length} week${list.length === 1 ? '' : 's'} filled in. Check them, then save.`)
      }} />}
    </div>
  )
}

/** One line per week: "topic", or "week<TAB>topic<TAB>details" pasted from a spreadsheet. */
function parsePaste(text: string, weeks: number) {
  const out: { week: number; topic: string; details: string }[] = []
  let next = 1
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) continue
    const cells = line.split('\t').map((c) => c.trim())
    const m = /^(?:week|wk|w)?\s*(\d{1,2})\s*[:.)-]?\s*(.*)$/i.exec(cells[0])
    let week = next
    let topic = cells[0]
    let details = cells[1] ?? ''
    if (m && cells.length > 1 && m[2] === '') { week = Number(m[1]); topic = cells[1]; details = cells[2] ?? '' }
    else if (m && m[2] !== '' && /^(week|wk|w)/i.test(cells[0])) { week = Number(m[1]); topic = m[2]; details = cells[1] ?? '' }
    if (/^topic$/i.test(topic)) continue // a header row
    if (week >= 1 && week <= weeks && topic) out.push({ week, topic: topic.slice(0, 300), details: details.slice(0, 1000) })
    next = week + 1
  }
  return out
}

function PasteDialog({ weeks, onClose, onApply }: { weeks: number; onClose: () => void; onApply: (l: { week: number; topic: string; details: string }[]) => void }) {
  const [text, setText] = useState('')
  const list = parsePaste(text, weeks)
  return (
    <Dialog title="Paste weeks" icon="content_paste" wide onClose={onClose}
      footer={<><button className={btn.secondary} onClick={onClose}>Cancel</button><button className={btn.primary} disabled={!list.length} onClick={() => onApply(list)}>Fill in {list.length || ''} week{list.length === 1 ? '' : 's'}</button></>}>
      <p className="text-sm text-slate-600 mb-3">
        One week per line, starting at week 1. Or copy columns from a spreadsheet: <b>Week</b>, <b>Topic</b>, and <b>Details</b> if you have them.
        Confirmed weeks you can't change are skipped.
      </p>
      <label className={labelCls} htmlFor="paste-box">Weeks</label>
      <textarea id="paste-box" rows={10} className={`${inputCls} font-mono text-xs`} value={text} onChange={(e) => setText(e.target.value)}
        placeholder={'Whole numbers\nFractions\nDecimals\n\nor\n\n1\tWhole numbers\tPlace value\n2\tFractions\tProper and improper'} autoFocus />
      {list.length > 0 && (
        <ul className="mt-3 max-h-40 overflow-y-auto text-xs text-slate-700 border border-slate-200 rounded-lg divide-y divide-slate-100">
          {list.map((x) => <li key={x.week} className="px-3 py-1.5"><b>Week {x.week}:</b> {x.topic}{x.details && <span className="text-slate-500"> · {x.details}</span>}</li>)}
        </ul>
      )}
    </Dialog>
  )
}
