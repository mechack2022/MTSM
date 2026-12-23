// ============================================================================
// MY LESSON NOTES (TEACHER)
// ============================================================================
// This week and next week at a glance (each subject and class, its scheme
// topic and the note's state), what needs attention (returned or overdue
// notes), and the whole term as a grid of weeks.
// ============================================================================

import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AttendanceShell, Card, CardHeader, CountUp, EmptyState, Icon, Rise, btn } from '@/components/attendance/ui'
import { TablePager, usePagination } from '@/components/table/TablePager'
import { TermSelect } from '@/components/lessonnotes/TermSelect'
import { DueBadge, Figure, NoteStatusPill, ProgressRing, SubjectTile, WeekStrip, daysUntil } from '@/components/lessonnotes/ui'
import { useMyNotes } from '@/hooks/use-lesson-notes'
import { errorText } from '@/lib/admissions/meta'
import { NOTE_STATUS, dayDate, notePath, schemePath, shortDate, weekRange, type MyNotes, type NoteCell, type NoteLine, type Week } from '@/lib/lessonnote/types'
import { TERM_STATUS_LABEL } from '@/lib/teaching/types'

const isIn = (c?: NoteCell) => c?.status === 'SUBMITTED' || c?.status === 'APPROVED'
const STATUS_HEX = { APPROVED: '#0d9488', SUBMITTED: '#2563eb', RETURNED: '#f59e0b', DRAFT: '#94a3b8' } as const

export default function LessonNotesPage() {
  const [termId, setTermId] = useState<string | null>(null)
  const q = useMyNotes(termId)
  const m = q.data

  return (
    <AttendanceShell
      title="My lesson notes"
      subtitle={m ? `${m.term.name}, ${m.term.session} · ${TERM_STATUS_LABEL[m.term.status]} · Notes are due ${m.dueRuleLabel.replace(/^By/, 'by')}` : 'One note a week for each subject and class you teach'}
      crumbs={[{ label: 'My Teaching', to: '/teacher/teaching' }, { label: 'Lesson notes' }]}
      actions={m && (
        <>
          <Link to="/scheme-of-work" className={btn.ghost}><Icon name="view_list" className="text-[18px]" /> Scheme of work</Link>
          <TermSelect id="ln-term" terms={m.terms} value={m.term.id} onChange={setTermId} />
        </>
      )}
    >
      {q.isLoading && !m ? (
        <div className="flex flex-col gap-6">
          <div className="h-40 rounded-xl bg-slate-200/60 animate-pulse" />
          <div className="grid lg:grid-cols-3 gap-6"><div className="lg:col-span-2 h-72 rounded-xl bg-slate-200/60 animate-pulse" /><div className="h-72 rounded-xl bg-slate-200/60 animate-pulse" /></div>
        </div>
      ) : q.isError && !m ? (
        <Card><EmptyState icon="event_busy" title="Can't show your lesson notes" body={errorText(q.error)} action={<button className={btn.primary} onClick={() => q.refetch()}>Try again</button>} /></Card>
      ) : !m ? null : m.lines.length === 0 ? (
        <Rise>
          <Card>
            <EmptyState icon="menu_book" title={`No subjects for you in ${m.term.name} ${m.term.session}`} body={m.notice ?? undefined}
              action={<div className="flex flex-wrap gap-2 justify-center">
                {m.suggest && <button className={btn.primary} onClick={() => setTermId(m.suggest!.id)}><Icon name="history" className="text-[18px]" /> See {m.suggest.name} {m.suggest.session}</button>}
                <Link to="/scheme-of-work" className={btn.secondary}>Read the scheme of work</Link>
              </div>} />
          </Card>
        </Rise>
      ) : (
        <Body key={m.term.id} m={m} />
      )}
    </AttendanceShell>
  )
}

function Body({ m }: { m: MyNotes }) {
  const navigate = useNavigate()
  const lines = m.lines.filter((l) => l.assigned)
  const current = m.weeks.find((w) => w.current) ?? m.weeks.find((w) => !w.past) ?? m.weeks[m.weeks.length - 1]
  const next = m.weeks.find((w) => w.number === current.number + 1)
  // Once this week's notes are past due, the teacher is preparing next week's
  const [focus, setFocus] = useState<'this' | 'next'>(() => (next && current.due && daysUntil(current.due) < 0 ? 'next' : 'this'))
  const week = focus === 'next' && next ? next : current
  const cells = (w: Week) => lines.map((l) => l.cells[w.number - 1])

  const all = useMemo(() => lines.flatMap((l) => l.cells.map((c) => ({ l, c, w: m.weeks[c.week - 1] }))), [lines, m.weeks])
  const expected = all.filter((x) => x.w.schoolDays > 0).length
  const approved = all.filter((x) => x.c.status === 'APPROVED').length
  const waiting = all.filter((x) => x.c.status === 'SUBMITTED').length
  const late = all.filter((x) => x.c.late).length
  const attention = useMemo(() => {
    const out: { l: NoteLine; c: NoteCell; why: 'returned' | 'overdue' }[] = []
    if (m.term.status === 'COMPLETED') return out
    for (const x of all) {
      if (x.c.status === 'RETURNED') out.push({ l: x.l, c: x.c, why: 'returned' })
      else if (!isIn(x.c) && x.w.schoolDays > 0 && !x.w.past && x.w.due && daysUntil(x.w.due) < 0) out.push({ l: x.l, c: x.c, why: 'overdue' })
    }
    return out
  }, [all, m.term.status])
  const returned = attention.filter((a) => a.why === 'returned').length
  const thisIn = cells(current).filter(isIn).length
  const thisTotal = current.schoolDays > 0 ? lines.length : 0

  return (
    <div className="flex flex-col gap-6">
      {m.notice && (
        <div className="rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm text-blue-900 flex gap-3"><Icon name="info" className="text-[20px]" /> {m.notice} Notes you wrote earlier are below, read-only.</div>
      )}

      {/* hero: this week */}
      <Rise>
        <Card className="p-5 flex flex-col gap-5">
          <div className="flex flex-wrap items-center gap-6">
            <ProgressRing done={thisIn} total={thisTotal} size={88} stroke={8} label={`Week ${current.number} notes in`}>
              <span className="text-xl font-bold text-slate-900 tabular-nums"><CountUp value={thisIn} /></span>
              <span className="text-[10px] text-slate-500 mt-0.5">of {thisTotal} in</span>
            </ProgressRing>
            <div className="flex-1 min-w-[240px]">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{current.current ? 'This week' : current.past ? 'Last week of term' : 'First week of term'}</p>
              <p className="text-xl font-bold text-slate-900">Week {current.number} <span className="font-medium text-slate-500 text-base">· {weekRange(current)}</span></p>
              <p className="text-sm text-slate-600 mt-0.5">
                {current.schoolDays === 0 ? current.closedReason ?? 'No school this week'
                  : thisIn === lines.length ? 'Every note for this week is in.'
                  : `${lines.length - thisIn} note${lines.length - thisIn === 1 ? '' : 's'} still to send for this week.`}
              </p>
              {next && next.schoolDays > 0 && (
                <p className="text-sm text-slate-600 mt-1.5 flex items-center gap-2 flex-wrap">Next week's notes <DueBadge due={next.due} done={cells(next).every(isIn)} /></p>
              )}
            </div>
            <div className="grid grid-cols-2 gap-x-8 gap-y-4">
              <Figure icon="task_alt" tone="teal" label="Approved" value={<CountUp value={approved} />} hint="this term" />
              <Figure icon="schedule" label="Waiting" value={<CountUp value={waiting} />} hint="for review" />
              <Figure icon="undo" tone={returned ? 'amber' : 'slate'} label="Returned" value={returned} hint="to change" />
              <Figure icon="alarm" tone={late ? 'amber' : 'slate'} label="Sent late" value={late} hint={`of ${expected} this term`} />
            </div>
          </div>
          <WeekStrip weeks={m.weeks} selected={week.number}
            fill={(w) => (lines.length ? cells(w).filter(isIn).length / lines.length : 0)}
            onPick={(n) => {
              if (n === current.number) setFocus('this')
              else if (next && n === next.number) setFocus('next')
              else document.getElementById('ln-grid')?.scrollIntoView({ behavior: 'smooth' })
            }} />
        </Card>
      </Rise>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* the week's notes */}
        <Rise i={1} className="lg:col-span-2">
          <Card>
            <CardHeader icon="edit_note" title={`Week ${week.number} notes`} subtitle={`${weekRange(week)}${week.due ? ` · due ${dayDate(week.due)}` : ''}`}
              right={next && (
                <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs" role="group" aria-label="Which week">
                  {(['this', 'next'] as const).map((k) => (
                    <button key={k} onClick={() => setFocus(k)} aria-pressed={focus === k}
                      className={`px-3 py-1.5 rounded-md font-semibold ${focus === k ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}>
                      {k === 'this' ? 'This week' : 'Next week'}
                    </button>
                  ))}
                </div>
              )} />
            {week.schoolDays === 0 ? (
              <EmptyState icon="beach_access" title="No school this week" body={week.closedReason ?? undefined} />
            ) : (
              <ul className="divide-y divide-slate-100">
                {lines.map((l, i) => {
                  const c = l.cells[week.number - 1]
                  const to = notePath(m.term.id, l.className, l.subjectId, week.number)
                  const write = !c.status || c.status === 'DRAFT' || c.status === 'RETURNED'
                  const action = !c.status ? 'Write note' : c.status === 'DRAFT' ? 'Continue' : c.status === 'RETURNED' ? 'Change and resend' : 'View'
                  return (
                    <li key={`${l.className}|${l.subjectId}`} className="att-slide px-5 py-4 flex items-center gap-4 hover:bg-slate-50/60" style={{ animationDelay: `${i * 50}ms` }}>
                      <SubjectTile icon={l.icon} name={l.subjectName} />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-slate-900">{l.subjectName} <span className="font-normal text-slate-500">· {l.levelLabel}</span></p>
                        <p className="text-xs text-slate-500 truncate">{l.arms.join(', ')}</p>
                        <p className={`text-sm mt-1 truncate flex items-center gap-1 ${c.topic ? 'text-slate-700' : 'text-slate-400 italic'}`}>
                          <Icon name="bookmark" className="text-[15px] text-slate-400 shrink-0" />{c.topic ?? 'No topic in the scheme of work for this week'}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-2 shrink-0">
                        <NoteStatusPill status={c.status} late={c.late} />
                        <button className={write ? 'px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 flex items-center gap-1' : `${btn.ghost} !text-xs`} onClick={() => navigate(to)}>
                          {write && <Icon name="edit_note" className="text-[16px]" />}{action}
                        </button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>
        </Rise>

        {/* side: attention + term */}
        <div className="flex flex-col gap-6">
          <Rise i={2}>
            <Card>
              <CardHeader icon="notification_important" title="Needs your attention" />
              {attention.length === 0 ? (
                <div className="px-5 py-8 flex flex-col items-center text-center">
                  <div className="att-pop w-12 h-12 rounded-full bg-teal-50 text-teal-700 flex items-center justify-center mb-2"><Icon name="task_alt" className="text-[26px]" /></div>
                  <p className="text-sm font-semibold text-slate-900">Nothing waiting on you</p>
                  <p className="text-xs text-slate-500">No returned or overdue notes.</p>
                </div>
              ) : (
                <ul className="divide-y divide-slate-100 max-h-[360px] overflow-y-auto">
                  {attention.map((a, i) => (
                    <li key={i} className="att-slide" style={{ animationDelay: `${i * 60}ms` }}>
                      <Link to={notePath(m.term.id, a.l.className, a.l.subjectId, a.c.week)} className="px-5 py-3 flex gap-3 hover:bg-slate-50">
                        <span className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${a.why === 'returned' ? 'bg-amber-50 text-amber-700' : 'bg-red-50 text-red-700'}`}>
                          <Icon name={a.why === 'returned' ? 'undo' : 'alarm'} className="text-[18px]" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold text-slate-900">{a.l.subjectName} · {a.l.levelLabel} · Week {a.c.week}</span>
                          <span className="block text-xs text-slate-600 line-clamp-2">{a.why === 'returned' ? (a.c.comment ? `“${a.c.comment}”` : 'Returned for changes') : 'Past its due date and not sent yet'}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </Rise>
          <Rise i={3}>
            <Card className="p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-3">This term's notes</p>
              <TermBar m={m} lines={lines} />
              <p className="text-xs text-slate-500 mt-4 pt-3 border-t border-slate-100">{shortDate(m.term.start)} – {shortDate(m.term.end)} · {m.weeks.length} weeks · {lines.length} subject{lines.length === 1 ? '' : 's'} and class{lines.length === 1 ? '' : 'es'}</p>
            </Card>
          </Rise>
        </div>
      </div>

      <Rise i={4}><TermGrid m={m} /></Rise>
    </div>
  )
}

function TermBar({ m, lines }: { m: MyNotes; lines: NoteLine[] }) {
  const cells = lines.flatMap((l) => l.cells).filter((c) => m.weeks[c.week - 1].schoolDays > 0)
  const parts = (['APPROVED', 'SUBMITTED', 'RETURNED', 'DRAFT'] as const).map((s) => ({ s, n: cells.filter((c) => c.status === s).length }))
  const none = cells.filter((c) => !c.status).length
  return (
    <>
      <div className="h-2.5 flex gap-[2px] rounded-full overflow-hidden bg-slate-100" role="img"
        aria-label={parts.map((p) => `${NOTE_STATUS[p.s].label}: ${p.n}`).join(', ') + `, not started: ${none}`}>
        {parts.map((p) => p.n > 0 && (
          <div key={p.s} className="h-full transition-[flex-grow] duration-500" title={`${NOTE_STATUS[p.s].label}: ${p.n}`} style={{ flexGrow: p.n, background: STATUS_HEX[p.s] }} />
        ))}
        {none > 0 && <div className="h-full" style={{ flexGrow: none }} />}
      </div>
      <ul className="mt-3 flex flex-col gap-1.5 text-xs text-slate-700">
        {parts.map((p) => (
          <li key={p.s} className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full" style={{ background: STATUS_HEX[p.s] }} />
            {NOTE_STATUS[p.s].label}<b className="tabular-nums ml-auto">{p.n}</b>
          </li>
        ))}
        <li className="flex items-center gap-2"><span className="w-2 h-2 rounded-full bg-slate-200" /> Not started<b className="tabular-nums ml-auto">{none}</b></li>
      </ul>
    </>
  )
}

function TermGrid({ m }: { m: MyNotes }) {
  const pager = usePagination(m.lines, { pageSize: 20, resetOn: [m.term.id] })
  return (
    <div id="ln-grid" className="scroll-mt-24">
      <Card className="overflow-hidden">
        <CardHeader icon="calendar_view_week" title="The whole term" subtitle="Open any week's note. Point at a week for its dates and due day." />
        <div className="overflow-x-auto">
          <table className="text-sm border-separate border-spacing-0 min-w-full">
            <thead>
              <tr className="text-left text-[11px] font-bold uppercase tracking-wide text-slate-500 bg-slate-50">
                <th className="sticky left-0 z-10 bg-slate-50 px-5 py-2.5 border-b border-slate-100 min-w-[240px]">Subject and class</th>
                {m.weeks.map((w) => (
                  <th key={w.number} className={`px-1 py-2.5 border-b border-slate-100 text-center min-w-[50px] ${w.current ? 'text-blue-700 bg-blue-50' : ''}`} title={`${weekRange(w)}${w.due ? ` · due ${dayDate(w.due)}` : ''}`}>
                    <div>W{w.number}</div>
                    <div className="font-medium normal-case tracking-normal text-[10px] text-slate-400">{shortDate(w.start)}</div>
                  </th>
                ))}
                <th className="px-3 py-2.5 border-b border-slate-100" />
              </tr>
            </thead>
            <tbody>
              {pager.pageRows.map((l) => (
                <tr key={`${l.className}|${l.subjectId}`} className="group">
                  <td className="sticky left-0 z-10 bg-white group-hover:bg-slate-50 px-5 py-2.5 border-b border-slate-100">
                    <div className="flex items-center gap-3">
                      <SubjectTile icon={l.icon} name={l.subjectName} size="sm" />
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 truncate">{l.subjectName}</div>
                        <div className="text-xs text-slate-500 truncate">{l.levelLabel}{l.arms.length ? ` · ${l.arms.join(', ')}` : ''}{!l.assigned && ' · no longer assigned'}</div>
                      </div>
                    </div>
                  </td>
                  {l.cells.map((c) => <Cell key={c.week} cell={c} week={m.weeks[c.week - 1]} readOnly={!l.assigned}
                    to={l.assigned ? notePath(m.term.id, l.className, l.subjectId, c.week) : c.noteId ? `/lesson-notes/view/${c.noteId}` : null} />)}
                  <td className="px-3 py-2.5 border-b border-slate-100 whitespace-nowrap group-hover:bg-slate-50">
                    <Link to={schemePath(m.term.id, l.className, l.subjectId)} className="text-xs font-semibold text-blue-700 hover:underline">Scheme</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <TablePager pager={pager} noun="rows" />
        <div className="px-5 py-3 border-t border-slate-100 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-600">
          {(['DRAFT', 'SUBMITTED', 'APPROVED', 'RETURNED'] as const).map((s) => (
            <span key={s} className="flex items-center gap-1.5"><span className={`w-5 h-5 rounded-md flex items-center justify-center ${NOTE_STATUS[s].cls}`}><Icon name={NOTE_STATUS[s].icon} className="text-[13px]" /></span>{NOTE_STATUS[s].label}</span>
          ))}
          <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Sent after the due date</span>
          <span className="flex items-center gap-1.5"><span className="text-slate-400">—</span> No school that week</span>
        </div>
      </Card>
    </div>
  )
}

function Cell({ cell, week, to, readOnly }: { cell: NoteCell; week: Week; to: string | null; readOnly: boolean }) {
  const base = `px-1 py-2.5 border-b border-slate-100 text-center group-hover:bg-slate-50 ${week.current ? 'bg-blue-50/60' : ''}`
  if (!to || (readOnly && !cell.status)) return <td className={`${base} text-slate-300`}>—</td>
  if (week.schoolDays === 0 && !cell.status) return <td className={`${base} text-slate-300`} title={week.closedReason ?? 'No school'}>—</td>
  const st = cell.status ? NOTE_STATUS[cell.status] : null
  const label = `Week ${cell.week}: ${st ? st.label : 'not started'}${cell.late ? ', sent late' : ''}${cell.topic ? ` · ${cell.topic}` : ''}`
  return (
    <td className={base}>
      <Link to={to} title={label} aria-label={label}
        className={`relative inline-flex items-center justify-center w-8 h-8 rounded-lg transition-transform hover:scale-110 ${st ? st.cls : 'border border-dashed border-slate-300 text-slate-400 hover:border-blue-400 hover:text-blue-600'}`}>
        <Icon name={st ? st.icon : 'add'} className="text-[16px]" />
        {cell.late && <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-amber-500 ring-2 ring-white" />}
      </Link>
    </td>
  )
}
