// ============================================================================
// TIMETABLE
// ============================================================================
// Each section's school day (lesson periods and breaks) and each term's
// timetable. The system builds it from Teaching Assignments (every class's
// subjects, their periods a week and teachers); leaders move or lock lessons,
// then publish it so teachers see their week. Never broken: a class has one
// lesson at a time, a teacher is never in two classes at once (by clock time,
// across sections with different school days).
// ============================================================================

import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { AdmissionsShell, Card, EmptyState, Icon, Pill, Stat, btn } from '@/components/admissions/ui'
import { ConfirmDialog } from '@/components/subjects/ui'
import { TablePager, usePagination } from '@/components/table/TablePager'
import { SchoolDayEditor } from '@/components/timetable/SchoolDayEditor'
import { WeekByDay, type DayItem } from '@/components/timetable/WeekByDay'
import { useClearTimetable, useGenerateTimetable, useLockLesson, useMoveLesson, usePublishTimetable, useTimetable } from '@/hooks/use-timetable'
import { errorText } from '@/lib/admissions/meta'
import { SECTION_META, SECTION_ORDER } from '@/lib/subjects/types'
import { TERM_STATUS_LABEL } from '@/lib/teaching/types'
import {
  DAY_NAMES, DAY_SHORT, PROBLEM_META, dayGroups, hm, overlaps, periodsById, subjectTone,
  type Lesson, type Period, type Problem, type TimetableArm, type TimetableOverview,
} from '@/lib/timetable/types'

type Tab = 'class' | 'teacher' | 'day'

export default function TimetablePage() {
  const [termId, setTermId] = useState<string | null>(null)
  const [tab, setTab] = useState<Tab>('class')
  const [confirm, setConfirm] = useState<'generate' | 'clear' | 'unpublish' | null>(null)
  const q = useTimetable(termId)
  const generate = useGenerateTimetable()
  const publish = usePublishTimetable()
  const clear = useClearTimetable()
  const o = q.data

  const dayMissing = !!o && o.schoolDay.sections.some((s) => s.periods.length === 0 && o.arms.some((a) => a.section === s.section && a.needed > 0))
  useEffect(() => {
    if (o && o.lessons.length === 0 && o.schoolDay.sections.every((s) => s.periods.length === 0)) setTab('day')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [o?.term.id])

  const run = () =>
    generate.mutate(o!.term.id, {
      onSuccess: (r) => {
        setConfirm(null)
        setTab('class')
        if (r.unplaced) toast(`${r.placed} lessons placed; ${r.unplaced} couldn't be placed. See what needs attention.`, { icon: '⚠️' })
        else toast.success(`Timetable built: ${r.placed} lessons, no clashes`)
      },
    })

  const counts = useMemo(() => {
    const p = o?.problems ?? []
    return {
      blocking: p.filter((x) => x.kind === 'CLASH' || x.kind === 'WEEK_FULL' || x.kind === 'UNPLACED').length,
      noTeacher: p.filter((x) => x.kind === 'NO_TEACHER').length,
      complete: (o?.arms ?? []).filter((a) => a.needed > 0 && a.placed >= a.needed).length,
      withSubjects: (o?.arms ?? []).filter((a) => a.needed > 0).length,
    }
  }, [o])

  return (
    <AdmissionsShell
      title="Timetable"
      subtitle={o ? `${o.term.name}, ${o.term.session} · Built from teaching assignments; no teacher is ever in two classes at once.` : 'The school week, built from teaching assignments.'}
      crumbs={[{ label: 'Staff Management' }, { label: 'Timetable' }]}
      actions={
        o && (
          <>
            <label className="sr-only" htmlFor="tt-term">Term</label>
            <select id="tt-term" className="px-3 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500" value={o.term.id} onChange={(e) => setTermId(e.target.value)}>
              {o.terms.map((t) => <option key={t.id} value={t.id}>{t.name} ({TERM_STATUS_LABEL[t.status]})</option>)}
            </select>
            {o.editable && (
              <button type="button" className={btn.primary + ' flex items-center gap-2'} disabled={generate.isPending || dayMissing}
                title={dayMissing ? 'Set the school day first' : undefined}
                onClick={() => (o.lessons.length ? setConfirm('generate') : run())}>
                <Icon name="auto_awesome" className="text-[18px]" /> {generate.isPending ? 'Building…' : o.lessons.length ? 'Build again' : 'Build timetable'}
              </button>
            )}
            {o.lessons.length > 0 && (o.publishedAt ? (
              <button type="button" className={btn.secondary} onClick={() => setConfirm('unpublish')}>Unpublish</button>
            ) : (
              <button type="button" className={btn.secondary + ' flex items-center gap-2'} disabled={publish.isPending}
                onClick={() => publish.mutate({ termId: o.term.id, publish: true }, { onSuccess: () => toast.success('Published: teachers can see their week') })}>
                <Icon name="campaign" className="text-[18px]" /> Publish
              </button>
            ))}
          </>
        )
      }
    >
      {q.isError && !o ? (
        <Card><EmptyState icon="event_busy" title="Can't show the timetable" body={errorText(q.error)} action={<button className={btn.primary} onClick={() => q.refetch()}>Try again</button>} /></Card>
      ) : !o ? (
        <Card className="p-10 text-center text-sm text-slate-500">Loading…</Card>
      ) : (
        <div className="flex flex-col gap-6">
          {!o.editable && o.readOnlyReason && (
            <Card className="p-4 flex items-center gap-3 bg-slate-50"><Icon name="lock" className="text-[20px] text-slate-500" /><p className="text-sm text-slate-700">{o.readOnlyReason}</p></Card>
          )}
          <Hero o={o} complete={counts.complete} withSubjects={counts.withSubjects} />
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
            <Stat icon="view_week" label="Lessons placed" value={o.lessons.length} hint={`${o.arms.reduce((n, a) => n + a.needed, 0)} needed a week`} />
            <Stat icon="meeting_room" label="Classes complete" tone="teal" value={`${counts.complete}/${counts.withSubjects}`} hint="Every subject has all its periods" />
            <Stat icon="report" label="Needs attention" tone={counts.blocking ? 'red' : 'slate'} value={counts.blocking} hint="Clashes, short weeks, lessons not placed" />
            <Stat icon="person_off" label="Subjects without a teacher" tone={counts.noTeacher ? 'amber' : 'slate'} value={counts.noTeacher} hint="Placed, but no teacher to check" />
          </div>

          <div className="flex gap-1 p-1 rounded-lg bg-slate-100 w-fit" role="tablist">
            {([['class', 'By class', 'meeting_room'], ['teacher', 'By teacher', 'person'], ['day', 'School day', 'schedule']] as const).map(([id, label, icon]) => (
              <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
                className={`px-4 py-1.5 rounded-md text-sm font-semibold flex items-center gap-1.5 ${tab === id ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}>
                <Icon name={icon} className="text-[18px]" /> {label}
              </button>
            ))}
          </div>

          {tab === 'day' ? (
            <SchoolDayEditor schoolDay={o.schoolDay} editable={o.editable} />
          ) : o.arms.length === 0 ? (
            <Card><EmptyState icon="meeting_room" title="No classes yet" body="Create class arms and choose their subjects first." /></Card>
          ) : tab === 'class' ? (
            <ClassView o={o} />
          ) : (
            <TeacherView o={o} />
          )}

          {tab !== 'day' && o.problems.length > 0 && <Problems o={o} />}
          {o.editable && o.lessons.length > 0 && tab !== 'day' && (
            <div className="flex justify-end">
              <button type="button" className="text-xs font-semibold text-red-700 hover:underline" onClick={() => setConfirm('clear')}>Clear this term's timetable</button>
            </div>
          )}
        </div>
      )}

      {confirm === 'generate' && o && (
        <ConfirmDialog title="Build the timetable again?" confirm="Build again" busy={generate.isPending} onClose={() => setConfirm(null)} onConfirm={run}
          body={<p>Every lesson is placed again from the teaching assignments, except the ones you locked. Moves you made by hand to unlocked lessons are lost.{o.publishedAt ? ' Teachers see the new week at once.' : ''}</p>} />
      )}
      {confirm === 'clear' && o && (
        <ConfirmDialog title="Clear the timetable?" confirm="Clear" busy={clear.isPending} onClose={() => setConfirm(null)}
          onConfirm={() => clear.mutate(o.term.id, { onSuccess: () => { setConfirm(null); toast.success('Timetable cleared') } })}
          body={<p>All {o.lessons.length} lessons of {o.term.name}, locked ones too, are removed and it is unpublished. The school day and teaching assignments stay.</p>} />
      )}
      {confirm === 'unpublish' && o && (
        <ConfirmDialog title="Unpublish the timetable?" confirm="Unpublish" busy={publish.isPending} onClose={() => setConfirm(null)}
          onConfirm={() => publish.mutate({ termId: o.term.id, publish: false }, { onSuccess: () => { setConfirm(null); toast.success('Unpublished') } })}
          body={<p>Teachers stop seeing their week until you publish again. Nothing is deleted.</p>} />
      )}
    </AdmissionsShell>
  )
}

function Hero({ o, complete, withSubjects }: { o: TimetableOverview; complete: number; withSubjects: number }) {
  const pct = withSubjects ? Math.round((complete * 100) / withSubjects) : 0
  const r = 30, c = 2 * Math.PI * r
  const status = o.publishedAt ? 'Published' : o.lessons.length ? 'Draft' : 'Not built yet'
  return (
    <div className="rounded-2xl bg-gradient-to-br from-blue-800 to-indigo-900 text-white p-6 flex flex-wrap items-center gap-6 shadow-sm">
      <svg width="76" height="76" viewBox="0 0 76 76" className="shrink-0" aria-hidden>
        <circle cx="38" cy="38" r={r} fill="none" stroke="rgba(255,255,255,.18)" strokeWidth="8" />
        <circle cx="38" cy="38" r={r} fill="none" stroke="#5eead4" strokeWidth="8" strokeLinecap="round" strokeDasharray={c}
          strokeDashoffset={c - (c * pct) / 100} transform="rotate(-90 38 38)" style={{ transition: 'stroke-dashoffset .8s ease' }} />
        <text x="38" y="43" textAnchor="middle" className="fill-white text-[15px] font-bold">{pct}%</text>
      </svg>
      <div className="flex-1 min-w-[240px]">
        <div className="flex items-center gap-2">
          <h2 className="text-xl font-bold">{o.term.name} timetable</h2>
          <Pill cls={o.publishedAt ? 'bg-teal-400/20 text-teal-100' : 'bg-white/15 text-white'}>{status}</Pill>
        </div>
        <p className="text-sm text-blue-100 mt-1">
          {o.generatedAt ? `Built ${new Date(o.generatedAt).toLocaleString()}${o.generatedBy ? ` by ${o.generatedBy}` : ''}` : 'Set each section’s school day, then build it.'}
          {o.publishedAt ? ` · Published ${new Date(o.publishedAt).toLocaleDateString()}${o.publishedBy ? ` by ${o.publishedBy}` : ''}` : ''}
        </p>
        <p className="text-xs text-blue-200 mt-2">
          Periods a week come from Subjects per Class; teachers from <Link to="/teaching-assignments" className="underline">Teaching Assignments</Link>, which keeps every teacher within their limit.
        </p>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- by class

function ClassView({ o }: { o: TimetableOverview }) {
  const [armId, setArmId] = useState<string | null>(null)
  useEffect(() => {
    if (!armId || !o.arms.some((a) => a.armId === armId)) setArmId(o.arms[0]?.armId ?? null)
  }, [o, armId])
  const arm = o.arms.find((a) => a.armId === armId) ?? null
  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      <div className="xl:col-span-3 flex flex-col gap-4">
        {SECTION_ORDER.map((section) => {
          const list = o.arms.filter((a) => a.section === section)
          if (!list.length) return null
          return (
            <Card key={section} className="overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-2">
                <Icon name={SECTION_META[section].icon} className="text-[18px] text-blue-700" />
                <h2 className="text-xs font-bold uppercase tracking-wide text-slate-600">{SECTION_META[section].title}</h2>
              </div>
              <ul className="divide-y divide-slate-100">
                {list.map((a) => <li key={a.armId}><ArmButton a={a} active={a.armId === armId} onClick={() => setArmId(a.armId)} /></li>)}
              </ul>
            </Card>
          )
        })}
      </div>
      <div className="xl:col-span-9">{arm && <ArmGrid key={arm.armId + o.term.id} o={o} arm={arm} />}</div>
    </div>
  )
}

function ArmButton({ a, active, onClick }: { a: TimetableArm; active: boolean; onClick: () => void }) {
  const pct = a.needed ? Math.min(100, Math.round((a.placed * 100) / a.needed)) : 0
  const done = a.needed > 0 && a.placed >= a.needed
  return (
    <button type="button" onClick={onClick} aria-current={active ? 'true' : undefined}
      className={`w-full text-left px-4 py-3 transition-colors ${active ? 'bg-blue-50' : 'hover:bg-slate-50'}`}>
      <div className="flex items-center gap-2">
        <p className={`flex-1 text-sm font-semibold ${active ? 'text-blue-800' : 'text-slate-900'}`}>{a.name}</p>
        {done && <Icon name="check_circle" className="text-[16px] text-teal-600" />}
      </div>
      {a.needed === 0 ? (
        <p className="text-xs text-slate-400">No subjects</p>
      ) : (
        <>
          <p className={`text-xs ${a.needed > a.slots && a.slots > 0 ? 'text-red-700' : 'text-slate-500'}`}>{a.placed}/{a.needed} periods · week has {a.slots}</p>
          <div className="mt-1.5 h-1 rounded-full bg-slate-100 overflow-hidden"><div className={`h-full ${done ? 'bg-teal-500' : 'bg-blue-600'}`} style={{ width: `${pct}%` }} /></div>
        </>
      )}
    </button>
  )
}

function ArmGrid({ o, arm }: { o: TimetableOverview; arm: TimetableArm }) {
  const move = useMoveLesson()
  const lock = useLockLesson()
  const [picked, setPicked] = useState<string | null>(null)
  const section = o.schoolDay.sections.find((s) => s.section === arm.section)
  const periods = section?.periods ?? []
  const groups = dayGroups(o.schoolDay.days, periods, section?.ownDays)
  const periodById = useMemo(() => periodsById(o.schoolDay), [o.schoolDay])
  const mine = o.lessons.filter((l) => l.armId === arm.armId)
  const at = (day: number, periodId: string) => mine.find((l) => l.day === day && l.periodId === periodId)
  const sel = mine.find((l) => l.id === picked) ?? null

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setPicked(null)
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [])

  /** Is this teacher teaching anywhere else at that day and period (the given lessons left out)? */
  const busy = (staffId: string | null, day: number, p: Period, skip: string[]) => {
    if (!staffId) return null
    return o.lessons.find((l) => l.staffId === staffId && l.day === day && !skip.includes(l.id) && periodById.get(l.periodId) && overlaps(periodById.get(l.periodId)!, p)) ?? null
  }
  const armName = (id: string) => o.arms.find((a) => a.armId === id)?.name ?? 'another class'

  /** Can the picked lesson go here? (A lesson already here swaps into the picked one's place.) */
  const target = (day: number, p: Period): { ok: boolean; why?: string } => {
    if (!sel) return { ok: false }
    if (sel.day === day && sel.periodId === p.id) return { ok: false }
    const there = at(day, p.id)
    const skip = [sel.id, ...(there ? [there.id] : [])]
    const b1 = busy(sel.staffId, day, p, skip)
    if (b1) return { ok: false, why: `${sel.teacher} is teaching ${armName(b1.armId)} then` }
    if (there) {
      if (there.locked) return { ok: false, why: `${there.subject} is locked here` }
      const from = periodById.get(sel.periodId)
      const b2 = from ? busy(there.staffId, sel.day, from, skip) : null
      if (b2) return { ok: false, why: `${there.teacher} is teaching ${armName(b2.armId)} at ${sel.subject}'s time` }
    }
    return { ok: true }
  }

  const drop = (day: number, p: Period) => {
    if (!sel) return
    const t = target(day, p)
    if (!t.ok) return t.why && toast.error(t.why)
    move.mutate({ lessonId: sel.id, day, periodId: p.id }, { onSuccess: () => { setPicked(null); toast.success(`${sel.subject} moved to ${DAY_NAMES[day]} ${p.label}`) } })
  }

  const subjects = useMemo(() => {
    const m = new Map<string, { name: string; code: string | null; teacher: string | null; n: number }>()
    mine.forEach((l) => {
      const e = m.get(l.subjectId) ?? { name: l.subject, code: l.code, teacher: l.teacher, n: 0 }
      e.n++
      m.set(l.subjectId, e)
    })
    return [...m.entries()].sort((a, b) => b[1].n - a[1].n)
  }, [mine])

  if (!section || periods.length === 0) {
    return <Card><EmptyState icon="schedule" title={`${arm.sectionLabel} has no school day yet`} body="Set its lesson periods and breaks under School day, then build the timetable." /></Card>
  }

  return (
    <Card className="overflow-hidden">
      <div className="p-5 border-b border-slate-100 flex flex-wrap items-start gap-3">
        <div className="flex-1 min-w-[220px]">
          <h2 className="text-lg font-bold text-slate-900">{arm.name}</h2>
          <p className="text-xs text-slate-500">{arm.sectionLabel} · {arm.placed} of {arm.needed} periods placed · its week has {arm.slots}</p>
        </div>
        {o.editable && mine.length > 0 && (
          <p className="text-xs text-slate-600 max-w-sm">
            {sel ? <>Moving <b>{sel.subject}</b>: pick a green period. <button type="button" className="text-blue-700 font-semibold hover:underline" onClick={() => setPicked(null)}>Cancel</button></>
              : 'Click a lesson to move it, then click where it should go. A lesson already there swaps places.'}
          </p>
        )}
      </div>
      {/* One table for the usual days; a day with its own periods stands beside it with its own times */}
      <div className="overflow-x-auto flex items-start">
        {groups.map(({ days, periods }, gi) => (
        <table key={days.join()} className={`text-sm border-collapse ${gi > 0 ? 'border-l-4 border-slate-200' : ''} ${days.length > 1 || groups.length === 1 ? 'flex-1' : ''}`}
          style={{ minWidth: 110 + days.length * 130 }}>
          <thead>
            <tr className="bg-slate-50 border-b border-slate-100">
              <th className="px-3 py-2 text-left text-[11px] font-bold uppercase tracking-wide text-slate-500 w-[110px]">Period</th>
              {days.map((d) => <th key={d} className="px-2 py-2 text-left text-[11px] font-bold uppercase tracking-wide text-slate-500 min-w-[130px]">{DAY_SHORT[d]}</th>)}
            </tr>
          </thead>
          <tbody>
            {periods.map((p) =>
              p.kind === 'BREAK' ? (
                <tr key={p.id} className="bg-amber-50/60">
                  <td className="px-3 py-1 text-[11px] text-amber-800 font-semibold">{hm(p.start)}–{hm(p.end)}</td>
                  <td colSpan={days.length} className="px-2 py-1 text-[11px] text-amber-800 font-semibold tracking-wide uppercase text-center">{p.label}</td>
                </tr>
              ) : (
                <tr key={p.id} className="border-b border-slate-100">
                  <td className="px-3 py-1.5 align-top">
                    <p className="text-xs font-semibold text-slate-800">{p.label}</p>
                    <p className="text-[11px] text-slate-500 tabular-nums">{hm(p.start)}–{hm(p.end)}</p>
                  </td>
                  {days.map((d) => {
                    const l = at(d, p.id)
                    const t = sel ? target(d, p) : null
                    const clash = l && l.staffId ? busy(l.staffId, d, p, [l.id]) : null
                    return (
                      <td key={d} className="px-1.5 py-1.5 align-top">
                        <Cell l={l} p={p} day={d} picked={picked === l?.id} target={t} clash={!!clash} editable={o.editable}
                          onPick={() => (sel && t ? drop(d, p) : l && !l.locked ? setPicked(l.id) : undefined)}
                          onLock={l ? () => lock.mutate({ lessonId: l.id, locked: !l.locked }) : undefined} />
                      </td>
                    )
                  })}
                </tr>
              ),
            )}
          </tbody>
        </table>
        ))}
      </div>
      {subjects.length > 0 && (
        <div className="p-4 border-t border-slate-100 flex flex-wrap gap-2">
          {subjects.map(([id, s]) => (
            <span key={id} className={`px-2 py-1 rounded-md border text-xs ${subjectTone(id)}`}>
              <b>{s.code ?? s.name}</b> {s.name} · {s.n}× · {s.teacher ?? 'no teacher'}
            </span>
          ))}
        </div>
      )}
    </Card>
  )
}

function Cell(props: {
  l: Lesson | undefined; p: Period; day: number; picked: boolean; target: { ok: boolean; why?: string } | null; clash: boolean; editable: boolean
  onPick: () => void; onLock?: () => void
}) {
  const { l, picked, target, clash, editable } = props
  const targetCls = target ? (target.ok ? 'ring-2 ring-teal-400 ring-offset-1 cursor-pointer' : 'opacity-40 cursor-not-allowed') : ''
  if (!l) {
    return (
      <button type="button" disabled={!editable || !target} onClick={props.onPick} title={target?.why}
        className={`w-full h-[58px] rounded-lg border border-dashed text-[11px] ${target?.ok ? 'border-teal-400 bg-teal-50 text-teal-700' : 'border-slate-200 text-slate-300'} ${targetCls}`}>
        {target?.ok ? 'Move here' : 'Free'}
      </button>
    )
  }
  return (
    <div className={`relative rounded-lg border p-2 h-[58px] ${clash ? 'bg-red-50 border-red-400 text-red-900' : subjectTone(l.subjectId)} ${picked ? 'ring-2 ring-blue-600 ring-offset-1' : ''} ${targetCls} transition-shadow`}>
      <button type="button" className="absolute inset-0 w-full h-full text-left p-2 rounded-lg" disabled={!editable || (l.locked && !target)} onClick={props.onPick}
        title={target?.why ?? (l.locked ? 'Locked: stays here when you build again' : 'Click to move')}>
        <p className="text-xs font-bold leading-tight truncate pr-4">{l.code ?? l.subject}</p>
        <p className="text-[11px] leading-tight truncate opacity-90">{l.subject}</p>
        <p className="text-[11px] leading-tight truncate opacity-70">{l.teacher ?? 'No teacher'}</p>
      </button>
      {editable && props.onLock && (
        <button type="button" onClick={props.onLock} className="absolute top-1 right-1 p-0.5 rounded hover:bg-white/70" aria-label={l.locked ? `Unlock ${l.subject}` : `Lock ${l.subject}`}
          title={l.locked ? 'Unlock' : 'Lock: keep it here when building again'}>
          <Icon name={l.locked ? 'lock' : 'lock_open'} className={`text-[14px] ${l.locked ? '' : 'opacity-30'}`} />
        </button>
      )}
    </div>
  )
}

// ---------------------------------------------------------------- by teacher

function TeacherView({ o }: { o: TimetableOverview }) {
  const [staffId, setStaffId] = useState<string | null>(null)
  useEffect(() => {
    if (!staffId || !o.teachers.some((t) => t.staffId === staffId)) setStaffId(o.teachers[0]?.staffId ?? null)
  }, [o, staffId])
  const teacher = o.teachers.find((t) => t.staffId === staffId)
  const periodById = useMemo(() => periodsById(o.schoolDay), [o.schoolDay])
  const items: DayItem[] = useMemo(() => {
    const mine = o.lessons.filter((l) => l.staffId === staffId)
    return mine.flatMap((l) => {
      const p = periodById.get(l.periodId)
      if (!p) return []
      const clash = mine.some((x) => x.id !== l.id && x.day === l.day && periodById.get(x.periodId) && overlaps(periodById.get(x.periodId)!, p))
      return [{ key: l.id, day: l.day, start: p.start, end: p.end, periodLabel: p.label, title: o.arms.find((a) => a.armId === l.armId)?.name ?? 'Class', sub: l.subject, toneKey: l.subjectId, warn: clash }]
    })
  }, [o, staffId, periodById])

  if (!o.teachers.length) return <Card><EmptyState icon="person_search" title="No teachers assigned yet" body="Give subjects teachers in Teaching Assignments first." /></Card>
  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      <Card className="xl:col-span-3 overflow-hidden">
        <ul className="divide-y divide-slate-100 max-h-[640px] overflow-y-auto">
          {o.teachers.map((t) => (
            <li key={t.staffId}>
              <button type="button" onClick={() => setStaffId(t.staffId)} aria-current={t.staffId === staffId ? 'true' : undefined}
                className={`w-full text-left px-4 py-2.5 ${t.staffId === staffId ? 'bg-blue-50' : 'hover:bg-slate-50'}`}>
                <p className="text-sm font-semibold text-slate-900">{t.name}</p>
                <p className={`text-xs ${t.lessons < t.assigned ? 'text-amber-700' : 'text-slate-500'}`}>{t.lessons} of {t.assigned} periods placed</p>
              </button>
            </li>
          ))}
        </ul>
      </Card>
      <Card className="xl:col-span-9 p-5 flex flex-col gap-4">
        {teacher && (
          <div>
            <h2 className="text-lg font-bold text-slate-900">{teacher.name}</h2>
            <p className="text-xs text-slate-500">{teacher.lessons} lessons a week · {teacher.assigned} periods from teaching assignments</p>
          </div>
        )}
        <WeekByDay days={o.schoolDay.days} items={items} empty="No lessons on the timetable for this teacher." />
      </Card>
    </div>
  )
}

// ---------------------------------------------------------------- problems

function Problems({ o }: { o: TimetableOverview }) {
  const [kind, setKind] = useState<Problem['kind'] | ''>('')
  const rows = o.problems.filter((p) => !kind || p.kind === kind)
  const pager = usePagination(rows, { pageSize: 8, resetOn: [kind, o.term.id] })
  const kinds = [...new Set(o.problems.map((p) => p.kind))]
  return (
    <Card className="overflow-hidden">
      <div className="p-4 border-b border-slate-100 flex flex-wrap items-center gap-2">
        <Icon name="fact_check" className="text-[20px] text-blue-700" />
        <h2 className="text-sm font-bold text-slate-900 flex-1">What needs attention ({o.problems.length})</h2>
        <button type="button" onClick={() => setKind('')} className={`px-2.5 py-1 rounded-full text-xs font-semibold ${kind === '' ? 'bg-blue-700 text-white' : 'bg-slate-100 text-slate-700'}`}>All</button>
        {kinds.map((k) => (
          <button key={k} type="button" onClick={() => setKind(k)} className={`px-2.5 py-1 rounded-full text-xs font-semibold ${kind === k ? 'bg-blue-700 text-white' : 'bg-slate-100 text-slate-700'}`}>
            {PROBLEM_META[k].label} ({o.problems.filter((p) => p.kind === k).length})
          </button>
        ))}
      </div>
      <ul className="divide-y divide-slate-100">
        {pager.pageRows.map((p, i) => (
          <li key={i} className="px-4 py-2.5 flex items-start gap-3">
            <span className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold whitespace-nowrap flex items-center gap-1 ${PROBLEM_META[p.kind].cls}`}>
              <Icon name={PROBLEM_META[p.kind].icon} className="text-[13px]" /> {PROBLEM_META[p.kind].label}
            </span>
            <p className="text-sm text-slate-700 flex-1">{p.message}</p>
            {p.kind === 'NO_TEACHER' && <Link to="/teaching-assignments" className="text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap">Assign →</Link>}
          </li>
        ))}
      </ul>
      <TablePager pager={pager} noun="items" />
    </Card>
  )
}
