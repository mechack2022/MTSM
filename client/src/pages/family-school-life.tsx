// ============================================================================
// PARENT & GUARDIAN - SCHOOL LIFE
// ============================================================================
// Attendance, Health & Wellbeing, Meals & Nutrition, Transport, Activities &
// Events. Attendance is real (/family/children/{id}/attendance); the others are sample data for now.
// ============================================================================

import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Card, CountUp, EmptyState, Icon, RateRing, Rise } from '@/components/attendance/ui'
import { TablePager, usePagination } from '@/components/table/TablePager'
import { Bar, ChildAvatar, ChildBanner, FamilyShell, LIVE_TONES, LiveChildSwitcher, TONE, Tag, daysFrom, fmt, termLabel, useChild } from '@/components/family/ui'
import { useChildAttendance, useChosenChild } from '@/hooks/use-family'
import type { MarkStatus } from '@/lib/family/types'
import { STATUS_META } from '@/lib/attendance/meta'
import {
  CHILDREN, CLINIC_VISITS, CLUBS, GROWTH, IMMUNISATIONS, MEAL_LOG, MENU, PICKUP_PEOPLE, ROUTE, SCHOOL_EVENTS, TERM, TODAY, WELLBEING,
  childById, naira,
} from '@/lib/family/dummy'

// ================================================================ Attendance (real data)

type Status = MarkStatus
const STATUSES: Status[] = ['PRESENT', 'LATE', 'ABSENT', 'EXCUSED']
const hatch = { backgroundImage: 'repeating-linear-gradient(45deg,#e2e8f0 0 2px,transparent 2px 5px)' }

export function FamilyAttendancePage() {
  const { children, list, child, choose } = useChosenChild()
  const q = useChildAttendance(child?.id)
  const a = q.data
  const [hover, setHover] = useState<string | null>(null)

  const view = useMemo(() => {
    if (!a || !a.termStart || !a.termEnd) return null
    const mark = new Map(a.marks.map((m) => [m.date, m]))
    const closed = new Map(a.closed.map((c) => [c.date, c.reason]))
    const notRecorded = new Set(a.notRecorded)
    const iso = (d: Date) => d.toISOString().slice(0, 10)
    const monday = (x: string) => { const d = new Date(x + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d }
    type Cell = { date: string; kind: 'mark' | 'closed' | 'not-recorded' | 'before' | 'later' | 'unmarked'; status?: Status; note?: string | null }
    const weeks: Cell[][] = []
    const weekKeys: string[] = []
    for (let w = monday(a.termStart); iso(w) <= a.termEnd; w.setUTCDate(w.getUTCDate() + 7)) {
      weekKeys.push(iso(w))
      const week: Cell[] = []
      for (let i = 0; i < 5; i++) {
        const d = new Date(w); d.setUTCDate(d.getUTCDate() + i)
        const date = iso(d)
        const m = mark.get(date)
        if (date < a.termStart || date > a.termEnd) week.push({ date, kind: 'closed', note: 'Not in the term' })
        else if (m) week.push({ date, kind: 'mark', status: m.status, note: m.reason })
        else if (closed.has(date)) week.push({ date, kind: 'closed', note: closed.get(date) })
        else if (a.since && date < a.since) week.push({ date, kind: 'before', note: `Before ${child?.firstName ?? 'your child'} joined the class` })
        else if (notRecorded.has(date)) week.push({ date, kind: 'not-recorded', note: 'Register not taken' })
        else if (a.upTo && date > a.upTo) week.push({ date, kind: 'later', note: 'Still to come' })
        else week.push({ date, kind: 'unmarked', note: 'Not marked yet' })
      }
      weeks.push(week)
    }
    // "Mid-term break: 26–30 Oct. Independence Day: 1 Oct." from the term's closed days
    const runs: { reason: string; from: string; to: string }[] = []
    for (const c of a.closed) {
      const reason = (c.reason ?? 'No school').replace(/: no school\.?$/, '').replace(/\.$/, '')
      const last = runs[runs.length - 1]
      if (last && last.reason === reason) last.to = c.date
      else runs.push({ reason, from: c.date, to: c.date })
    }
    const note = runs.map((r) => `${r.reason}: ${r.from === r.to ? fmt.day(r.from) : `${fmt.day(r.from)}–${fmt.day(r.to)}`}`).join('. ')
    return { weeks, weekKeys, cells: new Map(weeks.flat().map((c) => [c.date, c])), note }
  }, [a, child?.firstName])

  const missed = useMemo(() => (a?.marks ?? []).filter((d) => d.status !== 'PRESENT').slice().reverse(), [a])
  const pager = usePagination(missed, { pageSize: 10, resetOn: [child?.id] })

  const counts = { PRESENT: a?.counts.present ?? 0, LATE: a?.counts.late ?? 0, ABSENT: a?.counts.absent ?? 0, EXCUSED: a?.counts.excused ?? 0 } as Record<Status, number>
  const marked = a?.counts.marked ?? 0
  const rate = a?.counts.rate ?? null
  const termName = a?.term ? `${a.term} ${a.session ?? ''}`.trim() : 'this term'
  const switcher = child ? <LiveChildSwitcher list={list} value={child.id} onChange={choose} /> : null

  return (
    <FamilyShell title="Attendance" switcher={switcher} subtitle={`Every school day of ${termName}, as marked by the class teacher.`}
      actions={<Link to="/family/requests" className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-700 flex items-center gap-1.5"><Icon name="event_busy" className="text-[18px]" />Report an absence</Link>}>
      {children.isLoading || (child && q.isLoading) ? (
        <Card className="p-10 flex items-center justify-center text-sm text-slate-500 gap-2"><Icon name="progress_activity" className="animate-spin text-[20px]" />Loading attendance…</Card>
      ) : children.isError || q.isError ? (
        <Card><EmptyState icon="error" title="We couldn’t load the attendance" body="Check your connection and try again. If it keeps happening, contact the school." action={<button onClick={() => { children.refetch(); q.refetch() }} className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold">Try again</button>} /></Card>
      ) : !child || !a ? (
        <Card><EmptyState icon="family_restroom" title="No children linked to your account yet" body="The school links children to your account using the email and phone number on their records. Ask the school office." /></Card>
      ) : !view ? (
        <Card><EmptyState icon="event_busy" title="No term yet" body={`${child.schoolName ?? 'The school'} hasn’t started a term in its calendar, so there is no attendance to show.`} /></Card>
      ) : (
        <>
          <Rise>
            <Card className="p-6 flex flex-wrap items-center gap-8">
              <RateRing rate={rate} size={120} stroke={10}>
                <div className="text-center"><p className="text-3xl font-bold text-slate-900 tabular-nums">{rate == null ? '–' : <CountUp value={rate} suffix="%" />}</p><p className="text-[10px] font-semibold uppercase text-slate-500">attended</p></div>
              </RateRing>
              <div className="flex-1 min-w-[260px]">
                <p className="text-lg font-bold text-slate-900">
                  {marked ? `${child.firstName} was in school ${counts.PRESENT + counts.LATE} of ${marked} days` : `No days marked for ${child.firstName} yet this term`}
                </p>
                <p className="text-sm text-slate-500">
                  {rate == null ? 'Days appear here once the class teacher takes the register.' : rate >= 95 ? 'Excellent attendance. Well done!' : rate >= 90 ? 'Good attendance. A few days missed.' : 'Below the school’s 90% target. Every day counts.'}
                  {a.notRecorded.length > 0 ? ` ${a.notRecorded.length} school day${a.notRecorded.length === 1 ? '' : 's'} had no register taken, so they aren't counted.` : ''}
                </p>
                <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {STATUSES.map((st) => (
                    <div key={st} className={`rounded-xl ${STATUS_META[st].soft} px-3 py-2.5 flex items-center gap-2.5`}>
                      <Icon name={STATUS_META[st].icon} className={`text-[22px] ${STATUS_META[st].text}`} />
                      <div><p className={`text-xl font-bold tabular-nums leading-none ${STATUS_META[st].text}`}>{counts[st]}</p><p className="text-[11px] text-slate-600 mt-0.5">{STATUS_META[st].label}</p></div>
                    </div>
                  ))}
                </div>
              </div>
              {a.family.length > 1 && (
                <div className="hidden lg:flex flex-col gap-2 border-l border-slate-100 pl-8">
                  {a.family.map((c, i) => (
                    <div key={c.childId} className={`flex items-center gap-2.5 text-sm ${c.childId === child.id ? 'font-bold' : 'text-slate-500'}`}>
                      <ChildAvatar child={{ firstName: c.firstName, lastName: c.lastName, tone: LIVE_TONES[i % LIVE_TONES.length] }} size="xs" />
                      <span className="w-20 truncate">{c.firstName}</span>
                      <span className="w-24"><Bar value={c.rate ?? 0} tone={TONE[LIVE_TONES[i % LIVE_TONES.length]].bg} className="h-1.5" /></span>
                      <span className="tabular-nums w-9 text-right">{c.rate == null ? '–' : `${c.rate}%`}</span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </Rise>

          <div className="grid grid-cols-1 xl:grid-cols-[1fr_380px] gap-5">
            <Rise i={1}>
              <Card className="p-5">
                <div className="flex items-center justify-between mb-4">
                  <div><h3 className="text-sm font-bold text-slate-900">The term, day by day</h3><p className="text-xs text-slate-500">Each square is a school day. Hover to see the date.</p></div>
                  <div className="flex flex-wrap gap-3 text-xs text-slate-600">
                    {STATUSES.map((st) => <span key={st} className="flex items-center gap-1.5"><span className={`w-3 h-3 rounded ${STATUS_META[st].solid}`} />{STATUS_META[st].label}</span>)}
                    <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-white ring-1 ring-slate-300" />Not recorded</span>
                    <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-slate-100 ring-1 ring-slate-200" style={hatch} />No school</span>
                  </div>
                </div>
                <div className="flex gap-2">
                  <div className="flex flex-col gap-1.5 pt-6 text-[10px] font-semibold text-slate-400">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].map((d) => <span key={d} className="h-6 leading-6">{d}</span>)}</div>
                  <div className="flex gap-1.5 overflow-x-auto pb-1">
                    {view.weeks.map((w, wi) => (
                      <div key={wi} className="flex flex-col gap-1.5">
                        <span className="h-4 text-[10px] text-slate-400 text-center whitespace-nowrap">{wi % 2 === 0 ? fmt.day(view.weekKeys[wi]) : ''}</span>
                        {w.map((d) => d.kind === 'mark' && d.status ? (
                          <span key={d.date} onMouseEnter={() => setHover(d.date)} onMouseLeave={() => setHover(null)}
                            className={`w-6 h-6 rounded-[5px] ${STATUS_META[d.status].solid} ${d.status === 'PRESENT' ? 'opacity-80' : ''} att-pop cursor-default relative`}
                            title={`${fmt.weekday(d.date)}: ${STATUS_META[d.status].label}${d.note && d.status !== 'PRESENT' ? ` · ${d.note}` : ''}`}>
                            {hover === d.date && d.status !== 'PRESENT' && <Icon name={STATUS_META[d.status].icon} className="text-white text-[14px] absolute inset-0 m-auto w-fit h-fit" />}
                          </span>
                        ) : d.kind === 'closed' || d.kind === 'before' ? (
                          <span key={d.date} onMouseEnter={() => setHover(d.date)} onMouseLeave={() => setHover(null)} title={`${fmt.weekday(d.date)}: ${d.note ?? 'No school'}`}
                            className="w-6 h-6 rounded-[5px] bg-slate-50 ring-1 ring-slate-100" style={hatch} />
                        ) : (
                          <span key={d.date} onMouseEnter={() => setHover(d.date)} onMouseLeave={() => setHover(null)} title={`${fmt.weekday(d.date)}: ${d.note}`}
                            className={`w-6 h-6 rounded-[5px] bg-white ring-1 ${d.kind === 'not-recorded' ? 'ring-slate-300' : 'ring-slate-100'}`} />
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
                <p className="text-xs text-slate-500 mt-3 h-4">
                  {hover && view.cells.get(hover)
                    ? `${fmt.long(hover)}: ${(() => { const c = view.cells.get(hover)!; return c.kind === 'mark' && c.status ? STATUS_META[c.status].label + (c.note && c.status !== 'PRESENT' ? ` · ${c.note}` : '') : c.note ?? 'No school' })()}`
                    : view.note || `${a.term}: ${fmt.day(a.termStart!)} to ${fmt.day(a.termEnd!)}.`}
                </p>
              </Card>
            </Rise>

            <Rise i={2}>
              <Card className="h-full flex flex-col">
                <div className="px-5 py-4 border-b border-slate-100"><h3 className="text-sm font-bold text-slate-900">Days not marked present</h3><p className="text-xs text-slate-500">{missed.length} days this term</p></div>
                <ul className="divide-y divide-slate-100 flex-1">
                  {pager.pageRows.map((d) => {
                    const m = STATUS_META[d.status]
                    return (
                      <li key={d.date} className="px-5 py-3 flex items-center gap-3">
                        <span className={`w-9 h-9 rounded-lg ${m.soft} ${m.text} flex items-center justify-center`}><Icon name={m.icon} className="text-[20px]" /></span>
                        <div className="flex-1 min-w-0"><p className="text-sm font-semibold text-slate-900">{fmt.weekday(d.date)}</p><p className="text-xs text-slate-500 truncate">{d.reason ?? (d.status === 'LATE' ? 'Arrived late' : d.status === 'ABSENT' ? 'No reason given' : '—')}</p></div>
                        <Tag cls={`${m.soft} ${m.text}`}>{m.label}</Tag>
                        {d.status === 'ABSENT' && !d.reason && <Link to="/family/requests" className="text-xs font-semibold text-blue-700 hover:underline">Explain</Link>}
                      </li>
                    )
                  })}
                  {missed.length === 0 && <li className="px-5 py-8 text-center text-sm text-slate-500">{marked ? `${child.firstName} has been present every day marked.` : 'Nothing yet.'}</li>}
                </ul>
                <TablePager pager={pager} noun="days" />
              </Card>
            </Rise>
          </div>
        </>
      )}
    </FamilyShell>
  )
}

// ================================================================ Health & Wellbeing

const MOOD = ['', 'sentiment_very_dissatisfied', 'sentiment_dissatisfied', 'sentiment_neutral', 'sentiment_satisfied', 'sentiment_very_satisfied']

export function FamilyHealthPage() {
  const [child] = useChild()
  const visits = CLINIC_VISITS.filter((v) => v.child === child.id)
  const growth = GROWTH[child.id]
  const imm = IMMUNISATIONS
  const pager = usePagination(imm, { pageSize: 10, resetOn: [child.id] })
  const g = growth[growth.length - 1]!
  const bmi = +(g.weight / Math.pow(g.height / 100, 2)).toFixed(1)
  return (
    <FamilyShell title="Health & Wellbeing" perChild subtitle="Medical details, clinic visits and how your child is doing in school.">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { icon: 'bloodtype', label: 'Blood group', value: child.bloodGroup, tone: 'bg-rose-50 text-rose-600' },
          { icon: 'genetics', label: 'Genotype', value: child.genotype, tone: 'bg-violet-50 text-violet-600' },
          { icon: 'height', label: 'Height', value: `${g.height} cm`, tone: 'bg-sky-50 text-sky-600' },
          { icon: 'monitor_weight', label: 'Weight', value: `${g.weight} kg`, tone: 'bg-teal-50 text-teal-600', hint: `BMI ${bmi}` },
        ].map((x, i) => (
          <Rise key={x.label} i={i} className="h-full">
            <Card className="p-5 h-full flex items-center gap-4">
              <span className={`w-12 h-12 rounded-2xl ${x.tone} flex items-center justify-center`}><Icon name={x.icon} className="text-[24px]" /></span>
              <div><p className="text-[11px] font-semibold uppercase text-slate-500">{x.label}</p><p className="text-2xl font-bold text-slate-900">{x.value}</p>{x.hint && <p className="text-xs text-slate-500">{x.hint}</p>}</div>
            </Card>
          </Rise>
        ))}
      </div>

      {(child.allergies.length > 0 || child.conditions.length > 0) && (
        <Rise i={4}>
          <div className="rounded-xl bg-gradient-to-r from-red-50 to-amber-50 ring-1 ring-red-100 p-4 flex flex-wrap items-center gap-4">
            <span className="w-11 h-11 rounded-xl bg-white text-red-600 flex items-center justify-center shadow-sm"><Icon name="medical_information" className="text-[24px]" /></span>
            <div className="flex-1 min-w-[240px]">
              <p className="font-semibold text-slate-900">The school knows about</p>
              <p className="text-sm text-slate-700">{[...child.allergies.map((a) => `${a} allergy`), ...child.conditions].join(' · ')}</p>
            </div>
            <span className="text-xs text-slate-600">Shared with the nurse, class teacher{child.meals ? ' and kitchen' : ''}</span>
            <Link to="/family/requests" className="px-3 py-2 rounded-lg bg-white ring-1 ring-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50">Update</Link>
          </div>
        </Rise>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <Rise i={5} className="xl:col-span-2">
          <Card className="h-full">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between"><div><h3 className="text-sm font-bold text-slate-900">Clinic visits</h3><p className="text-xs text-slate-500">{termLabel}</p></div><Tag>{visits.length} visits</Tag></div>
            {visits.length === 0 ? <p className="px-5 py-12 text-center text-sm text-slate-500">No clinic visits this term.</p> : (
              <ol className="p-5 flex flex-col gap-4 relative">
                <span className="absolute left-[39px] top-8 bottom-8 w-px bg-slate-200" />
                {visits.map((v) => (
                  <li key={v.date} className="flex gap-4 relative">
                    <span className="w-9 h-9 rounded-full bg-rose-50 text-rose-600 ring-4 ring-white flex items-center justify-center z-10 shrink-0"><Icon name="healing" className="text-[18px]" /></span>
                    <div className="flex-1 rounded-xl ring-1 ring-slate-200 p-4">
                      <div className="flex flex-wrap items-center gap-2"><p className="font-semibold text-slate-900">{v.reason}</p>{v.sentHome && <Tag cls="bg-amber-50 text-amber-800">Sent home</Tag>}<span className="ml-auto text-xs text-slate-500">{fmt.weekday(v.date)}</span></div>
                      <p className="text-sm text-slate-600 mt-1">{v.action}</p>
                      <p className="text-xs text-slate-400 mt-1">{v.by}</p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </Rise>
        <Rise i={6}>
          <Card className="p-5 h-full">
            <p className="text-xs font-bold uppercase text-slate-500 mb-3">Wellbeing check-ins</p>
            <ul className="flex flex-col gap-3">
              {WELLBEING[child.id].map((w) => (
                <li key={w.date} className="flex gap-3">
                  <Icon name={MOOD[w.mood]} className={`text-[30px] ${w.mood >= 4 ? 'text-teal-600' : 'text-amber-500'}`} />
                  <div><p className="text-sm text-slate-700">{w.note}</p><p className="text-xs text-slate-400 mt-0.5">School counsellor · {fmt.day(w.date)}</p></div>
                </li>
              ))}
            </ul>
            <p className="text-xs font-bold uppercase text-slate-500 mt-6 mb-3">Growth (start of each session)</p>
            <div className="flex items-end gap-4 h-28">
              {growth.map((gr) => (
                <div key={gr.term} className="flex-1 flex flex-col items-center gap-1" title={`${gr.term}: ${gr.height} cm, ${gr.weight} kg`}>
                  <span className="text-[11px] font-bold text-slate-700 tabular-nums">{gr.height}</span>
                  <span className="w-full rounded-t-[4px] att-grow" style={{ height: `${(gr.height / 160) * 80}px`, background: TONE[child.tone].hex }} />
                  <span className="text-[10px] text-slate-500">{gr.term.slice(4)}</span>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-slate-400 mt-1 text-center">Height in cm</p>
          </Card>
        </Rise>
      </div>

      <Rise i={7}>
        <Card>
          <div className="px-5 py-4 border-b border-slate-100"><h3 className="text-sm font-bold text-slate-900">Immunisations</h3><p className="text-xs text-slate-500">From the immunisation card you gave the school</p></div>
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500"><tr><th className="text-left px-5 py-2.5">Vaccine</th><th className="text-left px-5 py-2.5">Date given</th><th className="text-left px-5 py-2.5">Status</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {pager.pageRows.map((i) => {
                const d = i[child.id]
                return (
                  <tr key={i.name}><td className="px-5 py-2.5 font-medium text-slate-800 flex items-center gap-2"><Icon name="vaccines" className="text-[18px] text-slate-400" />{i.name}</td><td className="px-5 py-2.5 text-slate-600">{d ? fmt.dayYear(d) : '—'}</td>
                    <td className="px-5 py-2.5">{d ? <Tag cls="bg-teal-50 text-teal-700"><Icon name="check" className="text-[13px]" />Done</Tag> : <Tag cls="bg-slate-100 text-slate-600">Not yet due</Tag>}</td></tr>
                )
              })}
            </tbody>
          </table>
          <TablePager pager={pager} noun="vaccines" />
        </Card>
      </Rise>
    </FamilyShell>
  )
}

// ================================================================ Meals & Nutrition

export function FamilyMealsPage() {
  const [child] = useChild()
  const todayIdx = 0 // Monday on resumption
  const log = MEAL_LOG[child.id]
  const lunches = log.filter((l) => l.lunch !== null)
  const ate = lunches.filter((l) => l.lunch).length
  return (
    <FamilyShell title="Meals & Nutrition" perChild subtitle="What’s on the menu, your child’s meal plan and what they ate last week.">
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_340px] gap-5">
        <Rise>
          <Card className="overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div><h3 className="text-sm font-bold text-slate-900">Menu for the first week of Second Term</h3><p className="text-xs text-slate-500">From {fmt.long(TERM.nextStarts)} · new menu</p></div>
              <Tag cls="bg-teal-50 text-teal-700"><Icon name="eco" className="text-[13px]" />Groundnut-free kitchen</Tag>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-5 divide-y md:divide-y-0 md:divide-x divide-slate-100">
              {MENU.map((d, i) => (
                <div key={d.day} className={`p-4 flex flex-col gap-3 ${i === todayIdx ? 'bg-blue-50/50' : ''}`}>
                  <p className={`text-xs font-bold uppercase tracking-wide ${i === todayIdx ? 'text-blue-700' : 'text-slate-500'}`}>{d.day}{i === todayIdx && ' · first day'}</p>
                  {([['breakfast', 'free_breakfast', d.breakfast], ['lunch', 'lunch_dining', d.lunch], ['snack', 'nutrition', d.snack]] as const).map(([k, ic, v]) => (
                    <div key={k}>
                      <p className="text-[10px] font-semibold uppercase text-slate-400 flex items-center gap-1"><Icon name={ic} className="text-[14px]" />{k}</p>
                      <p className="text-sm text-slate-800 font-medium leading-snug">{v}</p>
                      {child.allergies.includes('Lactose') && /custard|pancakes/i.test(v) && <p className="text-[10px] text-amber-700 mt-0.5">Dairy-free version for {child.firstName}</p>}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </Card>
        </Rise>
        <div className="flex flex-col gap-5">
          <Rise i={1}>
            <Card className="p-5">
              <div className="flex items-center gap-3"><span className="w-11 h-11 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center"><Icon name="restaurant" className="text-[22px]" /></span><div><p className="text-[11px] font-semibold uppercase text-slate-500">Meal plan</p><p className="font-bold text-slate-900">{child.meals ?? 'Packed lunch'}</p></div></div>
              <div className="mt-4 flex flex-col gap-2 text-sm">
                <div className="flex justify-between"><span className="text-slate-500">Dietary needs</span><b className="text-slate-800">{child.allergies.length ? child.allergies.map((a) => `No ${a.toLowerCase()}`).join(', ') : 'None'}</b></div>
                <div className="flex justify-between"><span className="text-slate-500">Second Term plan</span><b className="text-slate-800">{child.id === 'ife' ? 'Paid' : 'In your fees'}</b></div>
              </div>
              <Link to="/family/requests" className="mt-4 block text-center px-3 py-2 rounded-lg ring-1 ring-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50">Change the plan</Link>
            </Card>
          </Rise>
          <Rise i={2}>
            <Card className="p-5">
              <div className="flex items-center justify-between mb-3"><p className="text-xs font-bold uppercase text-slate-500">Last week’s lunches</p><b className="text-sm">{ate} of {lunches.length} eaten</b></div>
              <ul className="flex flex-col gap-2">
                {log.map((l) => (
                  <li key={l.date} className="flex items-center gap-3 text-sm">
                    <span className="w-16 text-slate-500">{fmt.weekday(l.date).split(' ')[0]}</span>
                    {l.lunch === null ? <Tag cls="bg-slate-100 text-slate-500">—</Tag> : l.lunch ? <Tag cls="bg-teal-50 text-teal-700"><Icon name="check" className="text-[13px]" />Ate well</Tag> : <Tag cls="bg-amber-50 text-amber-800"><Icon name="remove" className="text-[13px]" />Ate some</Tag>}
                    <span className="text-xs text-slate-400 truncate">{l.note}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </Rise>
        </div>
      </div>
    </FamilyShell>
  )
}

// ================================================================ Transport

export function FamilyTransportPage() {
  const [child] = useChild()
  const riders = CHILDREN.filter((c) => c.transport)
  if (!child.transport) {
    return (
      <FamilyShell title="Transport" perChild>
        <Rise><Card className="p-10 text-center flex flex-col items-center gap-3">
          <span className="w-16 h-16 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center"><Icon name="directions_bus" className="text-[32px]" /></span>
          <p className="text-lg font-bold text-slate-900">{child.firstName} isn’t on a school bus</p>
          <p className="text-sm text-slate-500 max-w-md">You drop off and collect {child.firstName} yourself. {riders.map((r) => r.firstName).join(' and ')} ride{riders.length === 1 ? 's' : ''} {ROUTE.name}; you can ask to add {child.firstName}.</p>
          <Link to="/family/requests" className="mt-2 px-4 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700">Ask to join a route</Link>
        </Card></Rise>
        <PickupCard name={child.firstName} />
      </FamilyShell>
    )
  }
  return (
    <FamilyShell title="Transport" perChild subtitle="Bus route, times and who to call.">
      <Rise>
        <Card className="overflow-hidden">
          <div className="bg-gradient-to-r from-sky-600 to-cyan-500 text-white px-6 py-5 flex flex-wrap items-center gap-5 relative">
            <div className="absolute inset-0 opacity-15" style={{ backgroundImage: 'repeating-linear-gradient(90deg, white 0 18px, transparent 18px 36px)', backgroundSize: '36px 3px', backgroundRepeat: 'repeat-x', backgroundPosition: 'bottom' }} />
            <span className="w-14 h-14 rounded-2xl bg-white/15 ring-1 ring-white/25 flex items-center justify-center"><Icon name="directions_bus" className="text-[32px]" /></span>
            <div className="flex-1 min-w-[200px]"><p className="text-xs uppercase font-semibold text-sky-100 tracking-wider">{ROUTE.term}</p><p className="text-xl font-bold">{ROUTE.name}</p><p className="text-sm text-sky-100">{ROUTE.bus} · {ROUTE.plate}</p></div>
            <div className="rounded-xl bg-white/15 ring-1 ring-white/25 px-4 py-2.5 text-sm"><p className="text-sky-100 text-xs">Status</p><p className="font-bold flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-amber-300" />Holiday · next run {fmt.weekday(TERM.nextStarts)}</p></div>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px]">
            <div className="p-6">
              <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="rounded-xl bg-slate-50 p-4"><p className="text-[11px] font-semibold uppercase text-slate-500 flex items-center gap-1"><Icon name="wb_twilight" className="text-[15px]" />Morning pick-up</p><p className="text-2xl font-bold text-slate-900">{ROUTE.pickup}</p><p className="text-xs text-slate-500">{ROUTE.stop}</p></div>
                <div className="rounded-xl bg-slate-50 p-4"><p className="text-[11px] font-semibold uppercase text-slate-500 flex items-center gap-1"><Icon name="wb_sunny" className="text-[15px]" />Afternoon drop-off</p><p className="text-2xl font-bold text-slate-900">{ROUTE.dropoff}</p><p className="text-xs text-slate-500">{ROUTE.stop}</p></div>
              </div>
              <p className="text-xs font-bold uppercase text-slate-500 mb-3">Stops</p>
              <ol className="relative">
                <span className="absolute left-[15px] top-3 bottom-3 w-1 rounded bg-sky-100" />
                {ROUTE.stops.map((s, i) => (
                  <li key={s.name} className="flex items-center gap-4 py-2.5 relative">
                    <span className={`w-8 h-8 rounded-full flex items-center justify-center z-10 ring-4 ring-white ${s.mine ? 'bg-sky-600 text-white' : i === ROUTE.stops.length - 1 ? 'bg-slate-900 text-white' : 'bg-white ring-sky-200 text-sky-600 border-2 border-sky-300'}`}>
                      <Icon name={s.mine ? 'home_pin' : i === ROUTE.stops.length - 1 ? 'school' : 'radio_button_unchecked'} className="text-[16px]" />
                    </span>
                    <div className="flex-1"><p className={`text-sm ${s.mine ? 'font-bold text-sky-800' : 'font-medium text-slate-800'}`}>{s.name}{s.mine && ' · your stop'}</p></div>
                    <span className="text-xs text-slate-500 tabular-nums w-36 text-right whitespace-nowrap">AM {s.am} · PM {s.pm}</span>
                  </li>
                ))}
              </ol>
            </div>
            <div className="p-6 border-t lg:border-t-0 lg:border-l border-slate-100 flex flex-col gap-4">
              <Contact icon="person" label="Driver" name={ROUTE.driver} phone={ROUTE.driverPhone} />
              <Contact icon="support_agent" label="Bus minder" name={ROUTE.minder} phone={ROUTE.minderPhone} />
              <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-[11px] font-semibold uppercase text-slate-500 mb-2">Riding this bus</p>
                <div className="flex flex-col gap-2">{riders.map((r) => <span key={r.id} className="flex items-center gap-2 text-sm font-medium text-slate-800"><ChildAvatar child={r} size="xs" />{r.firstName} · {r.arm}</span>)}</div>
              </div>
              <div className="flex justify-between text-sm"><span className="text-slate-500">Term fee per child</span><b>{naira(ROUTE.fee)}</b></div>
            </div>
          </div>
        </Card>
      </Rise>
      <PickupCard name={child.firstName} />
    </FamilyShell>
  )
}

function Contact({ icon, label, name, phone }: { icon: string; label: string; name: string; phone: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="w-10 h-10 rounded-full bg-sky-50 text-sky-700 flex items-center justify-center"><Icon name={icon} className="text-[20px]" /></span>
      <div className="flex-1 min-w-0"><p className="text-[11px] font-semibold uppercase text-slate-400">{label}</p><p className="text-sm font-semibold text-slate-900 truncate">{name}</p></div>
      <a href={`tel:${phone.replace(/\s/g, '')}`} className="w-9 h-9 rounded-lg bg-teal-50 text-teal-700 hover:bg-teal-100 flex items-center justify-center" aria-label={`Call ${name}`}><Icon name="call" className="text-[18px]" /></a>
    </div>
  )
}

function PickupCard({ name }: { name: string }) {
  return (
    <Rise i={1}>
      <Card>
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between"><div><h3 className="text-sm font-bold text-slate-900">Who may collect {name}</h3><p className="text-xs text-slate-500">From the gate or the bus stop. Anyone else needs a note from you on the day.</p></div><Link to="/family/requests" className="text-xs font-semibold text-blue-700 hover:underline">Add a person</Link></div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-5">
          {PICKUP_PEOPLE.map((p) => (
            <div key={p.name} className="rounded-xl ring-1 ring-slate-200 p-4 flex items-center gap-3">
              <span className="w-12 h-12 rounded-full bg-slate-100 text-slate-600 font-bold flex items-center justify-center">{p.name.split(' ').slice(1).map((w) => w[0]).join('')}</span>
              <div className="flex-1 min-w-0"><p className="text-sm font-semibold text-slate-900 truncate">{p.name}</p><p className="text-xs text-slate-500">{p.relationship} · {p.phone}</p></div>
              {p.photo ? <Icon name="verified_user" className="text-teal-600" /> : <Icon name="no_photography" className="text-amber-500" />}
            </div>
          ))}
        </div>
      </Card>
    </Rise>
  )
}

// ================================================================ Activities & Events

export function FamilyActivitiesPage() {
  const [child] = useChild()
  const [answered, setAnswered] = useState<Record<string, 'YES' | 'NO'>>({ e5: 'YES' })
  const clubs = CLUBS.filter((c) => c.child === child.id)
  const events = SCHOOL_EVENTS.filter((e) => e.for.includes(child.id))
  return (
    <FamilyShell title="Activities & Events" perChild subtitle="Clubs, trips and school events. Give consent or let the school know you’re coming.">
      <Rise>
        <ChildBanner child={child} right={<Tag cls={`${TONE[child.tone].soft} ${TONE[child.tone].text}`}>{clubs.length} club{clubs.length === 1 ? '' : 's'} · {events.length} events</Tag>} />
      </Rise>
      <div>
        <p className="text-xs font-bold uppercase tracking-wide text-slate-500 mb-3">Clubs and teams</p>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {clubs.map((c, i) => (
            <Rise key={c.name} i={i + 1}>
              <Card className="p-5 h-full flex gap-4">
                <span className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${TONE[child.tone].grad} text-white flex items-center justify-center shrink-0 shadow-sm`}><Icon name={c.icon} className="text-[24px]" /></span>
                <div className="min-w-0">
                  <p className="font-bold text-slate-900">{c.name}</p>
                  <p className="text-xs text-slate-500">{c.day} · {c.lead}</p>
                  <p className="text-sm text-slate-700 mt-2 flex items-start gap-1.5"><Icon name="auto_awesome" className="text-[16px] text-amber-500 mt-0.5" />{c.note}</p>
                </div>
              </Card>
            </Rise>
          ))}
        </div>
      </div>
      <div>
        <p className="text-xs font-bold uppercase tracking-wide text-slate-500 mb-3">Coming events</p>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {events.map((e, i) => {
            const d = daysFrom(TODAY, e.date)
            const a = answered[e.id]
            return (
              <Rise key={e.id} i={i + 2}>
                <Card className="overflow-hidden flex h-full">
                  <div className="w-28 shrink-0 bg-gradient-to-b from-slate-800 to-slate-900 text-white flex flex-col items-center justify-center gap-1 relative">
                    <Icon name={e.image} className="text-[34px] text-white/90" />
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-300">{new Date(e.date + 'T00:00').toLocaleDateString('en-GB', { month: 'short' })}</p>
                    <p className="text-3xl font-bold leading-none">{new Date(e.date + 'T00:00').getDate()}</p>
                  </div>
                  <div className="p-5 flex-1 flex flex-col gap-2 min-w-0">
                    <div className="flex items-start gap-2"><p className="font-bold text-slate-900 flex-1">{e.title}</p><span className="text-xs text-slate-500 whitespace-nowrap">in {d} days</span></div>
                    <p className="text-xs text-slate-500 flex items-center gap-1"><Icon name="location_on" className="text-[15px]" />{e.place}{e.fee ? ` · ${naira(e.fee)}` : ''}</p>
                    <p className="text-sm text-slate-600">{e.detail}</p>
                    <div className="flex -space-x-1.5 mt-1">{e.for.map((id) => <ChildAvatar key={id} child={childById(id)} size="xs" ring />)}</div>
                    {e.needs && (
                      <div className="mt-auto pt-2 flex items-center gap-2">
                        {a ? (
                          <>
                            <Tag cls={a === 'YES' ? 'bg-teal-50 text-teal-700' : 'bg-slate-100 text-slate-600'}><Icon name={a === 'YES' ? 'check_circle' : 'block'} className="text-[13px]" />{e.needs === 'CONSENT' ? (a === 'YES' ? 'Consent given' : 'Consent refused') : a === 'YES' ? 'You’re coming' : 'Not coming'}</Tag>
                            <button onClick={() => setAnswered((s) => { const n = { ...s }; delete n[e.id]; return n })} className="text-xs font-semibold text-slate-500 hover:text-slate-800">Change</button>
                          </>
                        ) : (
                          <>
                            <button onClick={() => setAnswered((s) => ({ ...s, [e.id]: 'YES' }))} className="px-3.5 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 flex items-center gap-1.5"><Icon name={e.needs === 'CONSENT' ? 'draw' : 'event_available'} className="text-[17px]" />{e.needs === 'CONSENT' ? `Give consent${e.fee ? ` & pay ${naira(e.fee)}` : ''}` : 'I’ll be there'}</button>
                            <button onClick={() => setAnswered((s) => ({ ...s, [e.id]: 'NO' }))} className="px-3.5 py-2 rounded-lg ring-1 ring-slate-200 text-sm font-semibold text-slate-600 hover:bg-slate-50">{e.needs === 'CONSENT' ? 'Decline' : 'Can’t come'}</button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </Card>
              </Rise>
            )
          })}
        </div>
      </div>
      <Rise i={8}>
        <Card className="p-5">
          <div className="flex items-center justify-between mb-4"><p className="text-xs font-bold uppercase tracking-wide text-slate-500">Photos from this term</p><span className="text-xs text-slate-400">Shared by the class teacher</span></div>
          <div className="grid grid-cols-3 md:grid-cols-6 gap-3">
            {['Christmas concert', 'Science fair', 'Sports day practice', 'Cultural week', 'Class party', 'Field trip'].map((p, i) => (
              <div key={p} className={`aspect-square rounded-xl bg-gradient-to-br ${['from-rose-200 to-amber-100', 'from-sky-200 to-teal-100', 'from-amber-200 to-lime-100', 'from-violet-200 to-pink-100', 'from-teal-200 to-cyan-100', 'from-indigo-200 to-sky-100'][i]} flex items-end p-2 relative overflow-hidden group`}>
                <Icon name={['celebration', 'science', 'sprint', 'theater_comedy', 'cake', 'park'][i]} className="absolute inset-0 m-auto w-fit h-fit text-[40px] text-white/80 group-hover:scale-110 transition-transform" />
                <span className="relative text-[11px] font-semibold text-slate-800 bg-white/80 rounded px-1.5 py-0.5">{p}</span>
              </div>
            ))}
          </div>
        </Card>
      </Rise>
    </FamilyShell>
  )
}

