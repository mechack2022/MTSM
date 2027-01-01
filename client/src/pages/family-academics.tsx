// ============================================================================
// PARENT & GUARDIAN - ACADEMICS
// ============================================================================
// Academic Performance, Assignments & Homework, Timetable & Calendar,
// Results & Report Cards. Performance, Timetable and Results are real
// (/family/children/{id}/results and /timetable); Homework is sample data for now. No positions, ever: a child is
// compared with the class average, never ranked.
// ============================================================================

import { useMemo, useState, type ReactNode } from 'react'
import { Card, CountUp, EmptyState, Icon, Rise } from '@/components/attendance/ui'
import { useChildResults, useChildTimetable, useChosenChild, useReportCardDownload } from '@/hooks/use-family'
import type { ChildTermResult, ChildTimetable, FamilyChild } from '@/lib/family/types'
import { dayGroups } from '@/lib/timetable/types'
import { TablePager, usePagination } from '@/components/table/TablePager'
import { Bar, ChildAvatar, ChildBanner, Dots, FamilyShell, LIVE_TONES, LiveChildSwitcher, SampleNotice, TONE, Tag, daysFrom, fmt } from '@/components/family/ui'
import {
  CHILDREN, HOMEWORK, TODAY,
  childById, type ChildId, type EventKind, type HomeworkStatus, type Tone,
} from '@/lib/family/dummy'

// ================================================================ Academic Performance

const one = (n: number) => Math.round(n * 10) / 10
/** "First Term", "2026/2027" → "1st 26/27" */
const shortTerm = (r: ChildTermResult) => `${({ First: '1st', Second: '2nd', Third: '3rd' } as Record<string, string>)[r.term.split(' ')[0]] ?? r.term} ${r.session.replace(/\b20(\d\d)/g, '$1')}`

export function FamilyPerformancePage() {
  const { children, list, child, choose } = useChosenChild()
  const q = useChildResults(child?.id)
  const latest = q.data?.terms[0]
  const tone = child ? LIVE_TONES[list.indexOf(child) % LIVE_TONES.length] : 'blue'
  return (
    <FamilyShell title="Academic Performance" switcher={child ? <LiveChildSwitcher list={list} value={child.id} onChange={choose} /> : null}
      subtitle={child ? `How ${child.firstName} is doing, subject by subject${latest?.mode === 'RATINGS' ? '' : ', compared with the class average'}.` : undefined}>
      {children.isLoading || (child && q.isLoading) ? (
        <Card className="p-10 flex items-center justify-center text-sm text-slate-500 gap-2"><Icon name="progress_activity" className="animate-spin text-[20px]" />Loading the results…</Card>
      ) : children.isError || q.isError ? (
        <Card><EmptyState icon="error" title="We couldn’t load the results" body="Check your connection and try again. If it keeps happening, contact the school." action={<button onClick={() => { children.refetch(); q.refetch() }} className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold">Try again</button>} /></Card>
      ) : !child ? (
        <Card><EmptyState icon="family_restroom" title="No children linked to your account yet" body="The school links children to your account using the email and phone number on their records. Ask the school office." /></Card>
      ) : !latest ? (
        <Card><EmptyState icon="trending_up" title={`No results for ${child.firstName} yet`} body={`${child.firstName}’s progress shows here once ${child.schoolName ?? 'the school'} publishes a term’s results.`} /></Card>
      ) : latest.mode === 'SCORES' ? <Performance key={child.id} child={child} tone={tone} terms={q.data!.terms} /> : <EarlyYears child={child} tone={tone} r={latest} />}
    </FamilyShell>
  )
}

function Performance({ child, tone, terms }: { child: FamilyChild; tone: Tone; terms: ChildTermResult[] }) {
  const r = terms[0]
  const scores = r.subjects.flatMap((s) => (s.exempt || s.total === null ? [] : [{ ...s, total: s.total }]))
  // Terms scored out of 100, oldest first; the last six keep the chart readable
  const scored = terms.filter((x) => x.mode === 'SCORES' && x.average !== null)
  const trend = scored.slice(0, 6).reverse().map((x) => ({ term: shortTerm(x), average: x.average!, classAverage: x.classAverage ?? x.average! }))
  const t = TONE[tone]
  const before = r.average === null ? undefined : scored[1]
  const delta = before ? one(r.average! - before.average!) : null
  const sorted = [...scores].sort((a, b) => b.total - a.total)
  const best = sorted.slice(0, 3)
  const work = sorted.slice(3).reverse().slice(0, 3) // never a subject already under "Doing best in"
  const above = scores.filter((s) => s.classAverage !== null && s.total > s.classAverage).length
  const [hover, setHover] = useState<string | null>(null)

  return (
    <>
      <Rise>
        <Card className="overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr]">
            <div className={`bg-gradient-to-br ${t.grad} text-white p-6 flex flex-col gap-4`}>
              <div className="flex items-center gap-3">
                <ChildAvatar child={{ ...child, tone }} size="lg" ring />
                <div><p className="font-bold text-lg">{child.firstName}</p><p className="text-white/80 text-sm">{r.arm}</p></div>
              </div>
              <div>
                <p className="text-white/80 text-xs font-semibold uppercase tracking-wider">{r.term} {r.session} average</p>
                <p className="text-6xl font-bold tabular-nums leading-none mt-1"><CountUp value={r.average === null ? null : Math.round(r.average)} />{r.average !== null && '%'}</p>
                <p className="mt-2 text-sm font-semibold">
                  {delta === null ? <span className="text-white/80 font-normal">The first term with results</span> : <>
                    <span className="px-2 py-0.5 rounded-full bg-white/20">{delta >= 0 ? '▲' : '▼'} {Math.abs(delta)} points</span>
                    <span className="text-white/80 font-normal"> on {before!.term}</span>
                  </>}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2 text-sm mt-auto">
                <div className="rounded-lg bg-white/15 px-3 py-2"><p className="text-white/70 text-[11px] uppercase font-semibold">Class average</p><p className="font-bold">{r.classAverage === null ? '–' : `${num(r.classAverage)}%`}</p></div>
                <div className="rounded-lg bg-white/15 px-3 py-2"><p className="text-white/70 text-[11px] uppercase font-semibold">Above class</p><p className="font-bold">{above} of {scores.length}</p></div>
              </div>
            </div>
            <div className="p-6">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-bold text-slate-900">Term average over time</h3>
                <div className="flex items-center gap-4 text-xs text-slate-600">
                  <span className="flex items-center gap-1.5"><span className="w-4 h-0.5 rounded" style={{ background: t.hex }} />{child.firstName}</span>
                  <span className="flex items-center gap-1.5"><span className="w-4 h-0.5 rounded bg-slate-400" style={{ backgroundImage: 'repeating-linear-gradient(90deg,#94a3b8 0 4px,transparent 4px 7px)' }} />Class average</span>
                </div>
              </div>
              {trend.length > 0 && <TrendLine points={trend} hex={t.hex} />}
            </div>
          </div>
        </Card>
      </Rise>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <Rise i={1} className="xl:col-span-2">
          <Card>
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Subject by subject</h3>
                <p className="text-xs text-slate-500">The bar is {child.firstName}’s total out of 100; the tick is the class average.</p>
              </div>
              <Tag>{scores.length} subjects</Tag>
            </div>
            <ul className="px-5 py-3 flex flex-col">
              {sorted.map((s) => {
                const diff = s.classAverage === null ? null : one(s.total - s.classAverage)
                return (
                  <li key={s.name} onMouseEnter={() => setHover(s.name)} onMouseLeave={() => setHover(null)}
                    className="grid grid-cols-[28px_minmax(140px,190px)_1fr_92px] items-center gap-3 py-2 rounded-lg hover:bg-slate-50 px-1">
                    <Icon name={s.icon || 'menu_book'} className="text-[20px] text-slate-400" />
                    <div className="min-w-0"><p className="text-sm font-semibold text-slate-800 truncate">{s.name}</p><p className="text-[11px] text-slate-400 truncate">{s.teacher ?? ''}</p></div>
                    <div className="relative h-6 flex items-center">
                      <span className="absolute inset-x-0 h-2.5 rounded-full bg-slate-100" />
                      <span className="absolute left-0 h-2.5 rounded-full transition-[width] duration-700" style={{ width: `${s.total}%`, background: t.hex }} />
                      {s.classAverage !== null && <span className="absolute w-0.5 h-5 bg-slate-700 rounded" style={{ left: `${s.classAverage}%` }} title={`Class average ${num(s.classAverage)}`} />}
                      {hover === s.name && (
                        <span className="absolute -top-8 z-10 px-2 py-1 rounded-md bg-slate-900 text-white text-[11px] whitespace-nowrap shadow" style={{ left: `max(0px, calc(${s.total}% - 60px))` }}>
                          {r.parts.map((p) => `${p.name} ${s.absent.includes(p.code) ? 'absent' : `${num(s.scores[p.code])}/${p.max}`}`).join(' · ')} · class {num(s.classAverage)}
                        </span>
                      )}
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-slate-900 tabular-nums">{num(s.total)}<span className="text-slate-400 font-normal text-xs"> {s.grade}</span></p>
                      {diff !== null && <p className={`text-[11px] font-semibold tabular-nums ${diff >= 0 ? 'text-teal-700' : 'text-red-600'}`}>{diff >= 0 ? '+' : ''}{diff} vs class</p>}
                    </div>
                  </li>
                )
              })}
            </ul>
          </Card>
        </Rise>

        <div className="flex flex-col gap-5">
          <Rise i={2}>
            <Card className="p-5">
              <p className="text-xs font-bold uppercase text-slate-500 mb-3 flex items-center gap-1.5"><Icon name="emoji_events" className="text-[18px] text-amber-500" />Doing best in</p>
              <ul className="flex flex-col gap-2.5">
                {best.map((s, i) => (
                  <li key={s.name} className="flex items-center gap-3">
                    <span className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold ${i === 0 ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-600'}`}><Icon name={s.icon || 'menu_book'} className="text-[18px]" /></span>
                    <span className="flex-1 text-sm font-medium text-slate-800">{s.name}</span>
                    <b className="text-sm tabular-nums">{num(s.total)}</b>
                  </li>
                ))}
              </ul>
            </Card>
          </Rise>
          {work.length > 0 && <Rise i={3}>
            <Card className="p-5">
              <p className="text-xs font-bold uppercase text-slate-500 mb-3 flex items-center gap-1.5"><Icon name="trending_up" className="text-[18px] text-blue-600" />Room to grow</p>
              <ul className="flex flex-col gap-3">
                {work.map((s) => (
                  <li key={s.name}>
                    <div className="flex justify-between text-sm"><span className="font-medium text-slate-800">{s.name}</span><b className="tabular-nums">{num(s.total)}</b></div>
                    <Bar value={s.total} tone="bg-amber-500" className="h-1.5 mt-1" />
                    <p className="text-[11px] text-slate-500 mt-1">{[s.classAverage === null ? null : s.total < s.classAverage ? `${one(s.classAverage - s.total)} below the class average` : s.total - s.classAverage <= 3 ? 'Close to the class average' : 'Above the class average', s.teacher].filter(Boolean).join(' · ')}</p>
                  </li>
                ))}
              </ul>
            </Card>
          </Rise>}
          {r.classTeacherRemark && <Rise i={4}>
            <Card className="p-5 bg-gradient-to-br from-slate-50 to-white">
              <Icon name="format_quote" className="text-[28px] text-slate-300" />
              <p className="text-sm text-slate-700 italic -mt-1">{r.classTeacherRemark}</p>
              <p className="text-xs text-slate-500 mt-2 font-semibold">{r.classTeacher ? `${r.classTeacher}, class teacher` : 'Class teacher'}</p>
            </Card>
          </Rise>}
        </div>
      </div>
    </>
  )
}

/** Two thin lines on one axis (child and class average), direct-labelled at the end, hover for values. */
function TrendLine({ points, hex }: { points: { term: string; average: number; classAverage: number }[]; hex: string }) {
  const [hi, setHi] = useState<number | null>(null)
  const W = 640, H = 200, L = 34, R = 70, T = 14, B = 28
  // From 50 while every average is above it, else the whole scale
  const lo = points.some((p) => Math.min(p.average, p.classAverage) < 50) ? 0 : 50, top = 100
  const grid = lo ? [50, 60, 70, 80, 90, 100] : [0, 20, 40, 60, 80, 100]
  const last = points[points.length - 1]!
  const x = (i: number) => L + (i * (W - L - R)) / Math.max(1, points.length - 1)
  const y = (v: number) => T + ((top - v) / (top - lo)) * (H - T - B)
  // The two end labels, kept apart when the averages are close
  const gap = Math.abs(y(last.average) - y(last.classAverage))
  const push = gap < 14 ? (14 - gap) / 2 : 0
  const up = last.average >= last.classAverage ? -push : push
  const path = (k: 'average' | 'classAverage') => points.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p[k])}`).join(' ')
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label={`Term averages: ${points.map((p) => `${p.term} ${p.average}%`).join(', ')}`}>
        {grid.map((g) => (
          <g key={g}>
            <line x1={L} x2={W - R} y1={y(g)} y2={y(g)} stroke="#e2e8f0" strokeWidth={1} />
            <text x={L - 8} y={y(g) + 4} textAnchor="end" className="fill-slate-400 text-[10px]">{g}</text>
          </g>
        ))}
        {points.map((p, i) => <text key={p.term} x={x(i)} y={H - 8} textAnchor="middle" className="fill-slate-500 text-[11px]">{p.term}</text>)}
        <path d={path('classAverage')} fill="none" stroke="#94a3b8" strokeWidth={2} strokeDasharray="5 4" strokeLinecap="round" />
        <path d={`${path('average')} L${x(points.length - 1)},${y(lo)} L${x(0)},${y(lo)} Z`} fill={hex} opacity={0.08} />
        <path d={path('average')} fill="none" stroke={hex} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
        {points.map((p, i) => <circle key={i} cx={x(i)} cy={y(p.average)} r={hi === i ? 6 : 4.5} fill={hex} stroke="white" strokeWidth={2} />)}
        <text x={x(points.length - 1) + 10} y={y(last.average) + 4 + up} className="fill-slate-800 text-[12px] font-bold">{num(last.average)}%</text>
        <text x={x(points.length - 1) + 10} y={y(last.classAverage) + 4 - up} className="fill-slate-500 text-[11px]">class {num(last.classAverage)}</text>
        {hi !== null && <line x1={x(hi)} x2={x(hi)} y1={T} y2={H - B} stroke="#cbd5e1" strokeWidth={1} />}
        {points.map((_, i) => (
          <rect key={i} x={x(i) - (W - L - R) / (2 * Math.max(1, points.length - 1))} y={0} width={(W - L - R) / Math.max(1, points.length - 1)} height={H} fill="transparent"
            onMouseEnter={() => setHi(i)} onMouseLeave={() => setHi(null)} />
        ))}
      </svg>
      {hi !== null && (
        <div className="absolute pointer-events-none px-2.5 py-1.5 rounded-lg bg-slate-900 text-white text-xs shadow-lg" style={{ left: `${(x(hi) / W) * 100}%`, top: 0, transform: 'translateX(-50%)' }}>
          <p className="font-semibold">{points[hi].term}</p>
          <p>Average {num(points[hi].average)}% · class {num(points[hi].classAverage)}%</p>
        </div>
      )}
    </div>
  )
}

/** How a rating looks, by its place on the school's scale (lowest first). */
function ratingLook(rating: string | null, levels: string[]) {
  const n = rating ? levels.indexOf(rating) + 1 : 0
  if (n > 0 && n === levels.length) return { n, cls: 'bg-teal-50 text-teal-700 ring-teal-200', icon: 'star' }
  if (n === 1) return { n, cls: 'bg-amber-50 text-amber-800 ring-amber-200', icon: 'spa' }
  return { n, cls: 'bg-blue-50 text-blue-700 ring-blue-200', icon: 'check_circle' }
}

function EarlyYears({ child, tone, r: result }: { child: FamilyChild; tone: Tone; r: ChildTermResult }) {
  const areas = result.subjects.filter((s) => !s.exempt)
  const levels = result.ratingLevels ?? []
  const counts = [...levels].reverse().map((l) => ({ l, n: areas.filter((a) => a.rating === l).length })).filter((c) => c.n > 0)
  return (
    <>
      <Rise><ChildBanner child={{ ...child, tone, arm: result.arm, school: child.schoolName ?? '' }} right={<Tag cls="bg-rose-50 text-rose-700">Early Years · rated, not scored</Tag>}>
        <div className="flex gap-4 mt-2 text-sm">
          {counts.map((c) => <span key={c.l} className="flex items-center gap-1.5"><Icon name={ratingLook(c.l, levels).icon} className="text-[18px] text-slate-400" /><b>{c.n}</b> {c.l.toLowerCase()}</span>)}
        </div>
      </ChildBanner></Rise>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {areas.map((e, i) => {
          const r = ratingLook(e.rating, levels)
          return (
            <Rise key={e.name} i={i + 1}>
              <Card className="p-5 h-full flex flex-col gap-3">
                <div className="flex items-center gap-3">
                  <span className="w-11 h-11 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center"><Icon name={e.icon || 'child_care'} className="text-[22px]" /></span>
                  <p className="font-semibold text-slate-900 flex-1">{e.name}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`px-2.5 py-1 rounded-full text-xs font-bold ring-1 flex items-center gap-1 ${r.cls}`}><Icon name={r.icon} className="text-[14px]" />{e.rating ?? 'Not rated'}</span>
                  <span className="flex gap-1 ml-auto">{levels.map((_, i) => i + 1).map((n) => <span key={n} className={`w-6 h-1.5 rounded-full ${n <= r.n ? 'bg-rose-500' : 'bg-slate-200'}`} />)}</span>
                </div>
                {e.comment && <p className="text-sm text-slate-600">{e.comment}</p>}
              </Card>
            </Rise>
          )
        })}
      </div>
    </>
  )
}

// ================================================================ Assignments & Homework

const HW: Record<HomeworkStatus, { label: string; cls: string; icon: string }> = {
  DUE: { label: 'To do', cls: 'bg-blue-50 text-blue-700', icon: 'pending_actions' },
  OVERDUE: { label: 'Overdue', cls: 'bg-red-50 text-red-700', icon: 'assignment_late' },
  SUBMITTED: { label: 'Handed in', cls: 'bg-violet-50 text-violet-700', icon: 'outbox' },
  GRADED: { label: 'Marked', cls: 'bg-teal-50 text-teal-700', icon: 'grading' },
}

export function FamilyHomeworkPage() {
  const [who, setWho] = useState<ChildId | 'ALL'>('ALL')
  const [status, setStatus] = useState<HomeworkStatus | 'ALL'>('ALL')
  const [open, setOpen] = useState<string | null>(null)
  const rows = HOMEWORK.filter((h) => (who === 'ALL' || h.child === who) && (status === 'ALL' || h.status === status)).sort((a, b) => a.due.localeCompare(b.due))
  const pager = usePagination(rows, { pageSize: 10, resetOn: [who, status] })
  const count = (s: HomeworkStatus) => HOMEWORK.filter((h) => (who === 'ALL' || h.child === who) && h.status === s).length

  return (
    <FamilyShell title="Assignments & Homework" subtitle="Holiday work and assignments set by your children’s teachers." actions={<SampleNotice />}>
      <Rise>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {(Object.keys(HW) as HomeworkStatus[]).map((s) => (
            <button key={s} onClick={() => setStatus(status === s ? 'ALL' : s)}
              className={`text-left bg-white rounded-xl ring-1 shadow-sm p-4 flex items-center gap-3 transition-all ${status === s ? 'ring-2 ring-blue-600' : 'ring-slate-200/70 hover:ring-slate-300'}`}>
              <span className={`w-11 h-11 rounded-xl ${HW[s].cls} flex items-center justify-center`}><Icon name={HW[s].icon} className="text-[22px]" /></span>
              <div><p className="text-2xl font-bold text-slate-900 tabular-nums leading-none"><CountUp value={count(s)} /></p><p className="text-xs text-slate-500 mt-1">{HW[s].label}</p></div>
            </button>
          ))}
        </div>
      </Rise>

      <Rise i={1}>
        <div className="flex flex-wrap items-center gap-2">
          <ChipBtn on={who === 'ALL'} onClick={() => setWho('ALL')}>All children</ChipBtn>
          {CHILDREN.map((c) => <ChipBtn key={c.id} on={who === c.id} onClick={() => setWho(c.id)}><ChildAvatar child={c} size="xs" />{c.firstName}</ChipBtn>)}
          {status !== 'ALL' && <button onClick={() => setStatus('ALL')} className="ml-auto text-xs font-semibold text-blue-700 hover:underline">Clear filter: {HW[status].label}</button>}
        </div>
      </Rise>

      <Rise i={2}>
        <Card>
          <ul className="divide-y divide-slate-100">
            {pager.pageRows.map((h) => {
              const c = childById(h.child)
              const d = daysFrom(TODAY, h.due)
              const m = HW[h.status]
              const isOpen = open === h.id
              return (
                <li key={h.id}>
                  <button onClick={() => setOpen(isOpen ? null : h.id)} className="w-full text-left px-5 py-4 flex items-center gap-4 hover:bg-slate-50/70">
                    <span className={`w-11 h-11 rounded-xl ${TONE[c.tone].soft} ${TONE[c.tone].text} flex items-center justify-center shrink-0`}><Icon name={h.icon} className="text-[22px]" /></span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">{h.title}</p>
                      <p className="text-xs text-slate-500 truncate">{h.subject} · {h.teacher}</p>
                    </div>
                    <span className="hidden md:flex items-center gap-1.5 text-xs text-slate-600 w-24"><ChildAvatar child={c} size="xs" />{c.firstName}</span>
                    <div className="text-right w-32 hidden sm:block">
                      <p className="text-xs font-semibold text-slate-700">Due {fmt.weekday(h.due)}</p>
                      <p className={`text-[11px] ${h.status === 'OVERDUE' ? 'text-red-600 font-semibold' : 'text-slate-400'}`}>{h.status === 'DUE' ? `in ${d} days` : h.status === 'OVERDUE' ? `${-d} days late` : h.score ? `Score ${h.score}` : '—'}</p>
                    </div>
                    <span className="w-28 flex justify-end"><Tag cls={m.cls}><Icon name={m.icon} className="text-[13px]" />{m.label}</Tag></span>
                    <Icon name={isOpen ? 'expand_less' : 'expand_more'} className="text-slate-400" />
                  </button>
                  {isOpen && (
                    <div className="att-slide px-5 pb-5 pl-[84px] flex flex-col gap-3">
                      <p className="text-sm text-slate-700">{h.details}</p>
                      <div className="flex flex-wrap gap-2 text-xs text-slate-500">
                        <span className="flex items-center gap-1"><Icon name="event" className="text-[15px]" />Set {fmt.dayYear(h.set)}</span>
                        <span className="flex items-center gap-1"><Icon name="flag" className="text-[15px]" />Due {fmt.dayYear(h.due)}</span>
                      </div>
                      {h.attachments && <div className="flex gap-2">{h.attachments.map((a) => <span key={a} className="px-3 py-1.5 rounded-lg ring-1 ring-slate-200 text-xs font-semibold text-slate-700 flex items-center gap-1.5"><Icon name="attach_file" className="text-[15px]" />{a}</span>)}</div>}
                      {h.feedback && <div className="rounded-lg bg-teal-50 px-3 py-2 text-sm text-teal-800 flex items-start gap-2"><Icon name="rate_review" className="text-[18px]" /><span><b>{h.teacher}:</b> {h.feedback}</span></div>}
                    </div>
                  )}
                </li>
              )
            })}
            {rows.length === 0 && <li className="px-5 py-12 text-center text-sm text-slate-500">Nothing here.</li>}
          </ul>
          <TablePager pager={pager} noun="tasks" />
        </Card>
      </Rise>
    </FamilyShell>
  )
}

function ChipBtn({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button onClick={onClick} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-semibold transition-colors ${on ? 'bg-slate-900 text-white' : 'bg-white ring-1 ring-slate-200 text-slate-600 hover:bg-slate-50'}`}>{children}</button>
  )
}

// ================================================================ Timetable & Calendar

const SUBJECT_HUE = ['bg-blue-50 text-blue-800', 'bg-teal-50 text-teal-800', 'bg-violet-50 text-violet-800', 'bg-amber-50 text-amber-900', 'bg-rose-50 text-rose-800', 'bg-sky-50 text-sky-800', 'bg-emerald-50 text-emerald-800', 'bg-indigo-50 text-indigo-800']
const hueOf = (s: string) => SUBJECT_HUE[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % SUBJECT_HUE.length]
const EVENT_KIND: Record<EventKind, { label: string; cls: string; dot: string; icon: string }> = {
  TERM: { label: 'Term dates', cls: 'bg-blue-50 text-blue-800', dot: 'bg-blue-600', icon: 'school' },
  HOLIDAY: { label: 'Holiday', cls: 'bg-amber-50 text-amber-900', dot: 'bg-amber-500', icon: 'beach_access' },
  EXAM: { label: 'Tests & exams', cls: 'bg-violet-50 text-violet-800', dot: 'bg-violet-600', icon: 'quiz' },
  EVENT: { label: 'Event', cls: 'bg-sky-50 text-sky-800', dot: 'bg-sky-500', icon: 'celebration' },
  MEETING: { label: 'Meeting', cls: 'bg-teal-50 text-teal-800', dot: 'bg-teal-600', icon: 'groups' },
}

export function FamilyTimetablePage() {
  const { children, list, child, choose } = useChosenChild()
  const q = useChildTimetable(child?.id)
  const [view, setView] = useState<'week' | 'calendar'>('week')
  const switcher = child ? <LiveChildSwitcher list={list} value={child.id} onChange={choose} /> : null
  return (
    <FamilyShell title="Timetable & Calendar" switcher={switcher} subtitle="The school week and the term’s key dates."
      actions={
        <div className="flex gap-1 bg-white rounded-full ring-1 ring-slate-200 p-1 shadow-sm">
          {(['week', 'calendar'] as const).map((v) => <button key={v} onClick={() => setView(v)} className={`px-3.5 py-1.5 rounded-full text-sm font-semibold ${view === v ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>{v === 'week' ? 'Weekly timetable' : 'Calendar'}</button>)}
        </div>
      }>
      {children.isLoading || (child && q.isLoading) ? (
        <Card className="p-10 flex items-center justify-center text-sm text-slate-500 gap-2"><Icon name="progress_activity" className="animate-spin text-[20px]" />Loading the timetable…</Card>
      ) : children.isError || q.isError ? (
        <Card><EmptyState icon="error" title="We couldn’t load the timetable" body="Check your connection and try again. If it keeps happening, contact the school." action={<button onClick={() => { children.refetch(); q.refetch() }} className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold">Try again</button>} /></Card>
      ) : !child || !q.data ? (
        <Card><EmptyState icon="family_restroom" title="No children linked to your account yet" body="The school links children to your account using the email and phone number on their records. Ask the school office." /></Card>
      ) : view === 'week' ? <WeekGrid child={child} t={q.data} /> : <MonthCalendar child={child} t={q.data} />}
    </FamilyShell>
  )
}

const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const hhmm = (t: string) => { const [h, m] = t.split(':').map(Number); return `${h > 12 ? h - 12 : h}:${String(m).padStart(2, '0')}` }
const mins = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m }

function WeekGrid({ child, t }: { child: FamilyChild; t: ChildTimetable }) {
  if (!t.published || t.lessons.length === 0) {
    return (
      <Rise><Card>
        <EmptyState icon="event_upcoming" title={t.term ? `The ${t.term} timetable isn’t out yet` : 'No timetable yet'}
          body={`${child.schoolName ?? 'The school'} hasn’t published ${child.firstName}’s class timetable${t.term ? ` for ${t.term}` : ''}. It will appear here once it has. The term’s dates are under Calendar.`} />
      </Card></Rise>
    )
  }
  const now = new Date()
  const today = todayIso()
  const inTerm = !!t.termStart && !!t.termEnd && today >= t.termStart && today <= t.termEnd
  const dow = ((now.getDay() + 6) % 7) + 1
  const minute = now.getHours() * 60 + now.getMinutes()
  const at = (day: number, periodId: string) => t.lessons.find((l) => l.day === day && l.periodId === periodId)
  const upcoming = !!t.termStart && today < t.termStart
  const groups = dayGroups(t.days, t.periods, t.ownDays)
  return (
    <Rise>
      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div><h3 className="text-sm font-bold text-slate-900">{t.arm ?? child.classArm} · weekly timetable</h3><p className="text-xs text-slate-500">{upcoming && t.termStart ? `From ${t.term}, starting ${fmt.long(t.termStart)}` : `${t.term ?? ''} ${t.session ?? ''}`.trim()}</p></div>
          <button onClick={() => window.print()} className="px-3 py-1.5 rounded-lg ring-1 ring-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5"><Icon name="download" className="text-[18px]" />Download</button>
        </div>
        <div className="overflow-x-auto">
          {groups.map(({ days, periods }) => (
          <table key={days.join()} className="w-full text-xs border-separate border-spacing-1.5 p-3 min-w-[980px]">
            <thead>
              <tr>
                <th className="w-24" />
                {periods.map((p) => <th key={p.id} className={`text-[11px] font-semibold text-slate-500 pb-1 ${p.kind === 'BREAK' ? 'w-10' : ''}`}>{p.kind === 'BREAK' ? p.label : hhmm(p.start)}</th>)}
              </tr>
            </thead>
            <tbody>
              {days.map((d, di) => (
                <tr key={d}>
                  <td className="text-sm font-bold text-slate-700 pr-2">{DAY_NAMES[d].slice(0, 3)}</td>
                  {periods.map((p) => {
                    if (p.kind === 'BREAK') return di === 0 ? <td key={p.id} rowSpan={days.length} className="bg-slate-50 rounded-lg text-center">{days.length > 1 && <span className="[writing-mode:vertical-rl] rotate-180 text-[11px] font-semibold text-slate-400 tracking-widest uppercase">{p.label}</span>}</td> : null
                    const l = at(d, p.id)
                    const live = inTerm && d === dow && minute >= mins(p.start) && minute < mins(p.end)
                    if (!l) return <td key={p.id} className={`rounded-lg px-2 py-2.5 bg-slate-50 text-slate-400 italic ${live ? 'ring-2 ring-blue-600' : ''}`}>Free</td>
                    return (
                      <td key={p.id} title={l.teacher ? `${l.subject} · ${l.teacher}` : l.subject}
                        className={`rounded-lg px-2 py-2.5 font-semibold leading-tight ${hueOf(l.subject)} ${live ? 'ring-2 ring-blue-600' : ''}`}>{l.subject}</td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          ))}
        </div>
      </Card>
    </Rise>
  )
}

const DAY_NAMES: Record<number, string> = { 1: 'Monday', 2: 'Tuesday', 3: 'Wednesday', 4: 'Thursday', 5: 'Friday', 6: 'Saturday', 7: 'Sunday' }

function MonthCalendar({ child, t }: { child: FamilyChild; t: ChildTimetable }) {
  const today = todayIso()
  const months = useMemo(() => {
    const first = today.slice(0, 7)
    const last = t.events.reduce((m, e) => { const x = (e.end ?? e.date).slice(0, 7); return x > m ? x : m }, first)
    const out: string[] = []
    const [y0, m0] = (t.events.length && t.events[0].date.slice(0, 7) < first ? t.events[0].date.slice(0, 7) : first).split('-').map(Number)
    for (let i = 0, y = y0, m = m0; i < 13; i++) {
      const key = `${y}-${String(m).padStart(2, '0')}`
      out.push(key)
      if (key >= last) break
      m++; if (m > 12) { m = 1; y++ }
    }
    return out
  }, [t.events, today])
  const [mi, setMi] = useState(() => Math.max(0, months.indexOf(today.slice(0, 7))))
  const [y, m] = months[Math.min(mi, months.length - 1)].split('-').map(Number)
  const first = new Date(y, m - 1, 1)
  const start = (first.getDay() + 6) % 7
  const days = new Date(y, m, 0).getDate()
  const cells = Array.from({ length: Math.ceil((start + days) / 7) * 7 }, (_, i) => i - start + 1)
  const mine = t.events
  const on = (iso: string) => mine.filter((e) => iso >= e.date && iso <= (e.end ?? e.date))
  const iso = (d: number) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  const key = months[Math.min(mi, months.length - 1)]
  const list = mine.filter((e) => e.date.startsWith(key) || (e.end ?? '').startsWith(key) || (e.date < key && (e.end ?? '') > key))
  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
      <Rise className="xl:col-span-2">
        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <button disabled={mi === 0} onClick={() => setMi(mi - 1)} className="w-9 h-9 rounded-lg ring-1 ring-slate-200 flex items-center justify-center disabled:opacity-30 hover:bg-slate-50"><Icon name="chevron_left" /></button>
            <h3 className="text-lg font-bold text-slate-900">{first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</h3>
            <button disabled={mi >= months.length - 1} onClick={() => setMi(mi + 1)} className="w-9 h-9 rounded-lg ring-1 ring-slate-200 flex items-center justify-center disabled:opacity-30 hover:bg-slate-50"><Icon name="chevron_right" /></button>
          </div>
          <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold text-slate-500 uppercase mb-1.5">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <span key={d}>{d}</span>)}</div>
          <div className="grid grid-cols-7 gap-1.5">
            {cells.map((d, i) => {
              if (d < 1 || d > days) return <span key={i} />
              const ev = on(iso(d))
              const weekend = i % 7 >= 5
              const isToday = iso(d) === today
              return (
                <div key={i} className={`min-h-[84px] rounded-lg p-1.5 text-left flex flex-col gap-1 ${weekend ? 'bg-slate-50' : 'bg-white ring-1 ring-slate-100'} ${isToday ? 'ring-2 ring-blue-600' : ''}`}>
                  <span className={`text-xs font-bold ${isToday ? 'text-blue-700' : weekend ? 'text-slate-400' : 'text-slate-700'}`}>{d}</span>
                  {ev.slice(0, 2).map((e) => <span key={e.title + e.date} className={`rounded px-1 py-0.5 text-[10px] font-semibold leading-tight truncate ${EVENT_KIND[e.kind].cls}`} title={e.title}>{e.title}</span>)}
                </div>
              )
            })}
          </div>
          <div className="flex flex-wrap gap-3 mt-4 text-xs text-slate-600">
            {(['TERM', 'HOLIDAY', 'EXAM', 'EVENT'] as EventKind[]).map((k) => <span key={k} className="flex items-center gap-1.5"><span className={`w-2.5 h-2.5 rounded-sm ${EVENT_KIND[k].dot}`} />{EVENT_KIND[k].label}</span>)}
          </div>
        </Card>
      </Rise>
      <Rise i={1}>
        <Card className="h-full">
          <div className="px-5 py-4 border-b border-slate-100"><h3 className="text-sm font-bold text-slate-900">This month</h3><p className="text-xs text-slate-500">{list.length} dates for {child.firstName}</p></div>
          <ul className="divide-y divide-slate-100">
            {list.map((e) => (
              <li key={e.title + e.date} className="px-5 py-3 flex gap-3">
                <div className="w-11 text-center shrink-0"><p className="text-[10px] font-bold uppercase text-slate-400">{fmt.weekday(e.date).split(' ')[0]}</p><p className="text-xl font-bold text-slate-900 leading-none">{new Date(e.date + 'T00:00').getDate()}</p></div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 flex items-center gap-1.5"><Icon name={EVENT_KIND[e.kind].icon} className="text-[16px] text-slate-400" />{e.title}</p>
                  {e.end && <p className="text-xs text-slate-500">Until {fmt.weekday(e.end)}</p>}
                  {e.detail && <p className="text-xs text-slate-500">{e.detail}</p>}
                </div>
              </li>
            ))}
            {list.length === 0 && <li className="px-5 py-10 text-center text-sm text-slate-500">No dates this month.</li>}
          </ul>
        </Card>
      </Rise>
    </div>
  )
}

// ================================================================ Results & Report Cards

type TermResult = ChildTermResult
const num = (n: number | null | undefined) => (n == null ? '–' : Number.isInteger(n) ? String(n) : n.toFixed(1))
const gradeCls = (s: TermResult['subjects'][number]) => s.passed === false ? 'bg-red-50 text-red-700' : (s.total ?? 0) >= 75 ? 'bg-teal-50 text-teal-700' : (s.total ?? 0) >= 60 ? 'bg-blue-50 text-blue-700' : 'bg-amber-50 text-amber-800'

export function FamilyResultsPage() {
  const { children, list, child, choose } = useChosenChild()
  const q = useChildResults(child?.id)
  const switcher = child ? <LiveChildSwitcher list={list} value={child.id} onChange={choose} /> : null
  return (
    <FamilyShell title="Results & Report Cards" switcher={switcher} subtitle="Report cards appear here once the school publishes them.">
      {children.isLoading || (child && q.isLoading) ? (
        <Card className="p-10 flex items-center justify-center text-sm text-slate-500 gap-2"><Icon name="progress_activity" className="animate-spin text-[20px]" />Loading the results…</Card>
      ) : children.isError || q.isError ? (
        <Card><EmptyState icon="error" title="We couldn’t load the results" body="Check your connection and try again. If it keeps happening, contact the school." action={<button onClick={() => { children.refetch(); q.refetch() }} className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold">Try again</button>} /></Card>
      ) : !child || !q.data ? (
        <Card><EmptyState icon="family_restroom" title="No children linked to your account yet" body="The school links children to your account using the email and phone number on their records. Ask the school office." /></Card>
      ) : q.data.terms.length === 0 ? (
        <Card><EmptyState icon="workspace_premium" title={`No results for ${child.firstName} yet`} body={`${child.schoolName ?? 'The school'} hasn’t published any results for ${child.firstName}. They show here as soon as it does.`} /></Card>
      ) : <Results key={child.id} child={child} tone={LIVE_TONES[list.indexOf(child) % LIVE_TONES.length]} terms={q.data.terms} />}
    </FamilyShell>
  )
}

function Results({ child, tone, terms }: { child: FamilyChild; tone: Tone; terms: TermResult[] }) {
  const [termId, setTermId] = useState(terms[0].termId)
  const r = terms.find((t) => t.termId === termId) ?? terms[0]
  const download = useReportCardDownload()
  const save = (t: TermResult) => download.mutate({ childId: child.id, termId: t.termId, fileName: `${child.firstName}-${child.lastName}-${t.term}-${t.session}`.replace(/[^A-Za-z0-9]+/g, '-') + '-report-card.pdf' })
  const making = (t: TermResult) => download.isPending && download.variables?.termId === t.termId
  const pager = usePagination(r.subjects, { pageSize: 20, resetOn: [r.termId] })
  const scored = terms.filter((t) => t.average !== null)
  const a = r.attendance
  const columns = r.parts.length + 5

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_320px] gap-5">
      <div className="flex flex-col gap-5 min-w-0">
        <Rise>
          <Card className="overflow-hidden">
            <div className="px-6 py-5 bg-gradient-to-r from-slate-900 to-slate-700 text-white flex flex-wrap items-center gap-5">
              <span className="w-12 h-12 rounded-xl bg-white/10 ring-1 ring-white/20 flex items-center justify-center"><Icon name="workspace_premium" className="text-[26px] text-amber-300" /></span>
              <div className="flex-1 min-w-[200px]">
                <p className="text-xs uppercase tracking-wider text-slate-300 font-semibold">Report card · {r.term} {r.session}</p>
                <p className="text-lg font-bold">{child.firstName} {child.lastName} · {r.arm}</p>
                <p className="text-xs text-slate-300">{[r.publishedAt && `Published ${fmt.dayYear(r.publishedAt)}`, a.marked > 0 && `attendance ${a.present + a.late} of ${a.marked} days`].filter(Boolean).join(' · ')}</p>
              </div>
              {r.average !== null && <div className="text-right"><p className="text-xs text-slate-300 uppercase font-semibold">Average</p><p className="text-3xl font-bold tabular-nums">{num(r.average)}%</p>{r.classAverage !== null && <p className="text-xs text-slate-300">Class average {num(r.classAverage)}%</p>}</div>}
              <button onClick={() => save(r)} disabled={download.isPending} className="px-4 py-2.5 rounded-lg bg-white text-slate-900 text-sm font-semibold hover:bg-slate-100 flex items-center gap-2 disabled:opacity-70"><Icon name={making(r) ? 'progress_activity' : 'download'} className={`text-[18px] ${making(r) ? 'animate-spin' : ''}`} />{making(r) ? 'Preparing…' : 'Download PDF'}</button>
            </div>
            {r.mode === 'SCORES' ? (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
                      <tr><th className="text-left px-5 py-2.5">Subject</th>{r.parts.map((p) => <th key={p.code} className="px-3 py-2.5 text-right min-w-[72px]">{p.name}<span className="block font-normal">/{p.max}</span></th>)}<th className="px-3 py-2.5 text-right">Total</th><th className="px-3 py-2.5">Grade</th><th className="px-3 py-2.5 text-right whitespace-nowrap">Class avg.</th><th className="text-left px-5 py-2.5">Remark</th></tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {pager.pageRows.map((s) => (
                        <tr key={s.name} className="hover:bg-slate-50/60">
                          <td className="px-5 py-2.5 min-w-[220px]"><span className="flex items-center gap-2.5 font-medium text-slate-800"><Icon name={s.icon || 'menu_book'} className="text-[18px] text-slate-400" />{s.name}</span></td>
                          {s.exempt ? <td colSpan={columns - 1} className="px-3 py-2.5 text-slate-500">Doesn’t take this subject</td> : <>
                            {r.parts.map((p) => <td key={p.code} className="px-3 py-2.5 text-right tabular-nums text-slate-600">{s.absent.includes(p.code) ? <span className="text-xs font-semibold text-red-700">Absent</span> : num(s.scores[p.code])}</td>)}
                            <td className="px-3 py-2.5 text-right tabular-nums font-bold text-slate-900">{num(s.total)}</td>
                            <td className="px-3 py-2.5 text-center">{s.grade ? <span className={`inline-block w-9 py-0.5 rounded-md text-xs font-bold ${gradeCls(s)}`}>{s.grade}</span> : '–'}</td>
                            <td className="px-3 py-2.5 text-right tabular-nums text-slate-500">{num(s.classAverage)}</td>
                            <td className="px-5 py-2.5 text-slate-600">{s.remark}</td>
                          </>}
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-slate-50 font-semibold text-slate-700">
                      <tr><td className="px-5 py-2.5" colSpan={r.parts.length + 1}>Total</td><td className="px-3 py-2.5 text-right tabular-nums">{num(r.total)}</td><td colSpan={3} className="px-5 py-2.5 text-slate-500 font-normal">out of {r.taken * 100} · passed {r.passed} of {r.taken} subjects (pass mark {r.passMark})</td></tr>
                    </tfoot>
                  </table>
                </div>
                <TablePager pager={pager} noun="subjects" />
              </>
            ) : (
              <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-3">
                {r.subjects.filter((s) => !s.exempt).map((s) => (
                  <div key={s.name} className="flex items-start gap-3 rounded-lg bg-slate-50 px-3 py-2.5"><Icon name={s.icon || 'child_care'} className="text-rose-500 text-[20px]" />
                    <span className="flex-1 min-w-0"><span className="block text-sm font-medium text-slate-800">{s.name}</span>{s.comment && <span className="block text-xs text-slate-600 mt-0.5">{s.comment}</span>}</span>
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold ring-1 bg-blue-50 text-blue-700 ring-blue-200 whitespace-nowrap">{s.rating ?? 'Not rated'}</span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </Rise>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {r.traits.length > 0 && (
            <Rise i={1}>
              <Card className="p-5 h-full">
                <p className="text-xs font-bold uppercase text-slate-500 mb-3">Character and skills</p>
                <ul className="flex flex-col gap-2.5">
                  {r.traits.map((tr) => (
                    <li key={tr.name} className="flex items-center justify-between text-sm"><span className="text-slate-700">{tr.name}</span><Dots value={tr.value} tone={TONE[tone].bg} /></li>
                  ))}
                </ul>
                <p className="text-xs text-slate-500 mt-4">5 dots is excellent, 1 is poor.</p>
              </Card>
            </Rise>
          )}
          <Rise i={2} className={r.traits.length === 0 ? 'md:col-span-2' : ''}>
            <Card className="p-5 h-full flex flex-col gap-4">
              <p className="text-xs font-bold uppercase text-slate-500">Remarks</p>
              {r.classTeacherRemark && <div className="rounded-lg bg-blue-50/60 p-4"><p className="text-sm text-slate-800 italic">“{r.classTeacherRemark}”</p><p className="text-xs text-slate-500 mt-2 font-semibold">{r.classTeacher ? `${r.classTeacher}, class teacher` : 'Class teacher'}</p></div>}
              {r.headRemark && <div className="rounded-lg bg-amber-50/60 p-4"><p className="text-sm text-slate-800 italic">“{r.headRemark}”</p><p className="text-xs text-slate-500 mt-2 font-semibold">{r.headTitle}</p></div>}
              {r.nextTermStarts && <p className="text-xs text-slate-500 flex items-center gap-1.5"><Icon name="event" className="text-[16px]" />Next term {r.nextTermStarts <= todayIso() ? 'began' : 'begins'} {fmt.long(r.nextTermStarts)}</p>}
            </Card>
          </Rise>
        </div>
      </div>

      <Rise i={1}>
        <Card className="sticky top-20">
          <div className="px-5 py-4 border-b border-slate-100"><h3 className="text-sm font-bold text-slate-900">All report cards</h3><p className="text-xs text-slate-500">{terms.length} {terms.length === 1 ? 'term' : 'terms'} for {child.firstName}</p></div>
          <ol className="p-3 flex flex-col gap-1">
            {terms.map((t) => {
              const on = t.termId === r.termId
              return (
                <li key={t.termId} className={`flex items-center gap-1 rounded-lg pr-3 ${on ? 'bg-blue-50 ring-1 ring-blue-200' : 'hover:bg-slate-50'}`}>
                  <button onClick={() => setTermId(t.termId)} aria-current={on ? 'true' : undefined} className="flex-1 min-w-0 flex items-center gap-3 px-3 py-2.5 text-left">
                    <span className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${on ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-500'}`}><Icon name="description" className="text-[18px]" /></span>
                    <span className="min-w-0"><span className="block text-sm font-semibold text-slate-900">{t.term}</span><span className="block text-[11px] text-slate-500">{t.session} · {t.average === null ? 'ratings' : `${num(t.average)}%`}</span></span>
                  </button>
                  <button onClick={() => save(t)} disabled={download.isPending} className="w-8 h-8 rounded-lg hover:bg-white text-slate-500 hover:text-blue-700 flex items-center justify-center disabled:opacity-60" aria-label={`Download ${t.term} ${t.session}`}><Icon name={making(t) ? 'progress_activity' : 'download'} className={`text-[18px] ${making(t) ? 'animate-spin' : ''}`} /></button>
                </li>
              )
            })}
          </ol>
          {scored.length > 1 && (
            <div className="px-5 pb-5">
              <p className="text-[11px] font-semibold uppercase text-slate-500 mb-2">Average by term</p>
              <div className="flex items-end gap-2 h-24">
                {[...scored].reverse().slice(-6).map((t) => (
                  <div key={t.termId} className="flex-1 flex flex-col items-center gap-1" title={`${t.term} ${t.session}: ${num(t.average)}%`}>
                    <span className="text-[10px] font-bold text-slate-600 tabular-nums">{Math.round(t.average!)}</span>
                    <span className="w-full max-w-12 rounded-t-[4px] att-grow" style={{ height: `${(t.average! / 100) * 72}px`, background: TONE[tone].hex }} />
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      </Rise>
    </div>
  )
}
