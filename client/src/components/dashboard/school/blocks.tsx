// Blocks the School Admin dashboard's views share: task queue, bell schedule, class table, cards.
import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { TablePager, usePagination } from '@/components/table/TablePager'
import { formatPersonName } from '@/lib/format-name'
import { parseIso, shortDay } from '@/lib/attendance/meta'
import { hm, minutes, type Period } from '@/lib/timetable/types'
import type { SchoolSection } from '@/types/class-arm'
import type { ClassFacts, DashboardTask, Priority, SchoolDashboard } from '@/hooks/use-school-dashboard'

export const Sym = ({ name, className = '' }: { name: string; className?: string }) => (
  <span className={`material-symbols-outlined ${className}`} aria-hidden="true">{name}</span>
)

export const pct = (n: number | null | undefined) => (n === null || n === undefined ? '—' : `${n}%`)
export const num = (n: number | null | undefined) => (n === null || n === undefined ? '—' : n.toLocaleString())
export const people = (n: number, one = 'learner') => `${n.toLocaleString()} ${one}${n === 1 ? '' : 's'}`
export const ratio = (learners: number, teachers: number | null) => (teachers ? `1:${Math.max(1, Math.round(learners / teachers))}` : '—')

/** "Today", or the last school day's date when the school is closed. */
export const dayLabel = (d: SchoolDashboard) => (d.closed && d.shownDate !== d.today ? shortDay(d.shownDate) : 'Today')

export function Bar({ value, tone, className = '' }: { value: number; tone: string; className?: string }) {
  return (
    <div className={`w-full bg-gray-200 h-1.5 rounded-full overflow-hidden ${className}`}>
      <div className={`${tone} h-full rounded-full transition-all duration-700`} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  )
}

/** Card with the tinted header the section views use. */
export function Panel({ icon, title, sub, head, iconBox, aside, className = '', children }: { icon: string; title: string; sub?: string; head: string; iconBox: string; aside?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <div className={`bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden ${className}`}>
      <div className={`px-5 py-3 border-b border-gray-200 ${head}`}>
        <div className="flex items-center gap-3">
          <div className={`p-2 rounded-lg flex ${iconBox}`}><Sym name={icon} className="text-lg" /></div>
          <div className="flex-1 min-w-0">
            <h3 className="text-base font-semibold text-gray-900">{title}</h3>
            {sub && <p className="text-xs text-gray-500">{sub}</p>}
          </div>
          {aside}
        </div>
      </div>
      {children}
    </div>
  )
}

export function MetricCard({ icon, iconBox, tag, tagCls, value, label, note, noteCls = 'text-gray-600', bar, barTone = '', to }: {
  icon: string; iconBox: string; tag: string; tagCls: string; value: ReactNode; label: string; note: string; noteCls?: string; bar?: number | null; barTone?: string; to: string
}) {
  const navigate = useNavigate()
  return (
    <button onClick={() => navigate(to)} className="flex flex-col items-stretch justify-start text-left bg-white rounded-xl px-4 py-3 shadow-sm border border-gray-200 hover:shadow-md hover:-translate-y-0.5 transition-all">
      <div className="flex items-start gap-3">
        <div className={`p-2 rounded-lg flex ${iconBox}`}><Sym name={icon} className="text-xl" /></div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-2xl font-bold text-gray-900 leading-tight">{value}</span>
            <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full whitespace-nowrap ${tagCls}`}>{tag}</span>
          </div>
          <div className="text-sm text-gray-600">{label}</div>
          <div className={`text-xs font-semibold ${noteCls}`}>{note}</div>
        </div>
      </div>
      {bar !== undefined && bar !== null && <Bar value={bar} tone={barTone} className="mt-2" />}
    </button>
  )
}

// ---------------------------------------------------------------- tasks

export const PRIORITY: Record<Priority, { label: string; row: string; dot: string; pill: string }> = {
  HIGH: { label: 'HIGH', row: 'bg-red-50 border-red-100', dot: 'bg-red-600', pill: 'bg-red-600 text-white' },
  MEDIUM: { label: 'MEDIUM', row: 'bg-orange-50 border-orange-100', dot: 'bg-orange-600', pill: 'bg-orange-600 text-white' },
  LOW: { label: 'LOW', row: 'bg-blue-50 border-blue-100', dot: 'bg-blue-600', pill: 'bg-blue-600 text-white' },
}

const SHORT: Record<SchoolSection, string> = { EARLY_YEARS: 'Nursery', PRIMARY: 'Primary', JUNIOR_SECONDARY: 'JSS', SENIOR_SECONDARY: 'SSS' }

export function TaskList({ tasks, ready, failed, max = 4, showSection = false }: { showSection?: boolean; tasks: DashboardTask[]; ready: boolean; failed: boolean; max?: number }) {
  const navigate = useNavigate()
  const [all, setAll] = useState(false)
  if (!tasks.length) {
    if (!ready) return <div className="space-y-3">{[0, 1].map((i) => <div key={i} className="h-14 rounded-lg bg-gray-100 animate-pulse" />)}</div>
    return (
      <div className={`flex items-center gap-3 p-4 rounded-lg border ${failed ? 'bg-amber-50 border-amber-200' : 'bg-green-50 border-green-200'}`}>
        <Sym name={failed ? 'cloud_off' : 'task_alt'} className={failed ? 'text-amber-700' : 'text-green-700'} />
        <p className="text-sm font-semibold text-gray-900">{failed ? "Some information didn't load, so this list may not be complete." : 'Nothing is waiting for you here.'}</p>
      </div>
    )
  }
  const shown = all ? tasks : tasks.slice(0, max)
  return (
    <>
      <div className="space-y-2">
        {shown.map((t) => {
          const p = PRIORITY[t.priority]
          return (
            <div key={t.key} className={`flex items-center gap-3 px-3 py-2.5 rounded-lg border ${p.row}`}>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${p.dot}`}><Sym name={t.icon} className="text-white text-base" /></div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  {showSection && t.sections && <span className="px-1.5 py-0.5 rounded bg-white border border-gray-200 text-[11px] font-semibold text-gray-700">{t.sections.map((s) => SHORT[s]).join(', ')}</span>}
                  <h4 className="text-sm font-bold text-gray-900">{t.title}</h4>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${p.pill}`}>{p.label}</span>
                </div>
                <p className="text-xs text-gray-600 truncate" title={t.body}>{t.body}</p>
              </div>
              <button onClick={() => navigate(t.to)} className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold transition-all whitespace-nowrap flex-shrink-0">{t.action}</button>
            </div>
          )
        })}
      </div>
      {tasks.length > max && (
        <button onClick={() => setAll((v) => !v)} className="mt-3 px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-xs font-semibold transition-all">
          {all ? 'Show fewer' : `View all ${tasks.length}`}
        </button>
      )}
    </>
  )
}

// ---------------------------------------------------------------- bell schedule

type Moment = 'done' | 'now' | 'next'
export interface Bell { period: Period; state: Moment; note: string }

/** The section's periods for today, or for the next school day when the school is closed. */
export function useBells(d: SchoolDashboard, section: SchoolSection | null) {
  const [clock, setClock] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setClock(new Date()), 30_000)
    return () => clearInterval(id)
  }, [])
  const tt = d.timetable
  const s = tt?.schoolDay.sections.find((x) => x.section === section)
  const date = d.closed ? d.day?.nextSchoolDay ?? null : d.today
  const iso = date ? parseIso(date).getDay() || 7 : null
  const periods = !s || iso === null || !tt?.schoolDay.days.includes(iso) ? [] : [...(s.ownDays?.find((o) => o.day === iso)?.periods ?? s.periods)].sort((a, b) => minutes(a.start) - minutes(b.start))
  const at = clock.getHours() * 60 + clock.getMinutes()
  const bells: Bell[] = periods.map((p) => {
    const state: Moment = d.closed || at < minutes(p.start) ? 'next' : at >= minutes(p.end) ? 'done' : 'now'
    const lessons = tt!.lessons.filter((l) => l.day === iso && l.periodId === p.id).length
    const what = p.kind === 'BREAK' ? `Break · ${minutes(p.end) - minutes(p.start)} minutes` : lessons ? `${lessons} ${lessons === 1 ? 'class has' : 'classes have'} a lesson` : 'No lessons placed'
    return { period: p, state, note: state === 'now' ? `${what} · ${minutes(p.end) - at} min left` : what }
  })
  const heading = d.closed ? (date ? `Next school day: ${shortDay(date)}` : 'No school day ahead this term') : "Today's schedule"
  return { bells, heading, loading: !tt && !d.failed }
}

export const bellTime = (p: Period) => `${hm(p.start)} – ${hm(p.end)}`

export function NoBells({ loading }: { loading: boolean }) {
  const navigate = useNavigate()
  if (loading) return <div className="h-40 rounded-lg bg-gray-100 animate-pulse" />
  return (
    <div className="py-8 text-center">
      <Sym name="schedule" className="text-3xl text-gray-300" />
      <p className="text-sm text-gray-600 mt-1">No school day is set up here yet.</p>
      <button onClick={() => navigate('/timetable')} className="mt-3 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold">Set up the school day</button>
    </div>
  )
}

export function BellTimeline({ d, section }: { d: SchoolDashboard; section: SchoolSection | null }) {
  const { bells, loading } = useBells(d, section)
  if (!bells.length) return <NoBells loading={loading} />
  return (
    <div className="max-h-[620px] overflow-y-auto pr-1">
      {bells.map((b, i) => (
        <div key={b.period.id} className={`flex items-stretch gap-3 ${b.state === 'done' ? 'opacity-50' : ''}`}>
          <div className="flex flex-col items-center flex-shrink-0">
            {b.state === 'now' ? (
              <div className="w-6 h-6 rounded-full bg-blue-600 flex items-center justify-center ring-2 ring-blue-100"><div className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" /></div>
            ) : (
              <div className={`w-6 h-6 rounded-full flex items-center justify-center ${b.state === 'done' ? 'bg-green-100 text-green-600' : 'bg-gray-200 text-gray-600'}`}>
                <Sym name={b.state === 'done' ? 'check' : b.period.kind === 'BREAK' ? 'restaurant' : 'schedule'} className="!text-sm" />
              </div>
            )}
            {i < bells.length - 1 && <div className="w-0.5 flex-1 min-h-[6px] bg-gray-200" />}
          </div>
          <div className="flex-1 min-w-0 pb-2">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-semibold text-gray-900">{b.period.label}{b.state === 'now' ? ' (Now)' : ''}</h4>
              <span className={`text-xs whitespace-nowrap tabular-nums ${b.state === 'now' ? 'text-blue-600 font-bold' : 'text-gray-600'}`}>{bellTime(b.period)}</span>
            </div>
            <p className="text-xs text-gray-500">{b.note}</p>
          </div>
        </div>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------- class table

export const leadName = (c: ClassFacts) => (c.arm.leadCaregiverName ? formatPersonName(c.arm.leadCaregiverName) : null)

export function ScoresPill({ c }: { c: ClassFacts }) {
  if (!c.sheets) return <span className="text-xs text-gray-400">No sheets</span>
  const done = c.submitted === c.sheets
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-medium whitespace-nowrap ${done ? 'bg-green-100 text-green-700' : c.submitted ? 'bg-amber-100 text-amber-800' : 'bg-gray-100 text-gray-600'}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${done ? 'bg-green-600' : c.submitted ? 'bg-amber-500' : 'bg-gray-400'}`} />
      {c.submitted}/{c.sheets} submitted
    </span>
  )
}

export function ClassTable({ classes, accent }: { classes: ClassFacts[]; accent: { box: string; bar: string; link: string } }) {
  const navigate = useNavigate()
  const pager = usePagination(classes, { pageSize: 10, resetOn: [classes[0]?.arm.schoolSection] })
  if (!classes.length) {
    return (
      <div className="p-8 text-center">
        <p className="text-sm text-gray-600">No classes in this section yet.</p>
        <button onClick={() => navigate('/classes-management')} className="mt-3 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold">Add a class</button>
      </div>
    )
  }
  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="bg-gray-100 text-gray-600 text-xs uppercase tracking-wider">
              {['Class', 'Class Teacher', 'Learners', 'Capacity', 'Attendance', 'Scores'].map((h) => <th key={h} className="px-5 py-2.5 font-semibold">{h}</th>)}
              <th className="px-5 py-2.5 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {pager.pageRows.map((c) => {
              const load = c.arm.capacity ? Math.round((c.learners * 100) / c.arm.capacity) : 0
              return (
                <tr key={c.arm.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-5 py-2">
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-lg flex ${accent.box}`}><Sym name="school" className="text-lg" /></div>
                      <div>
                        <div className="font-semibold text-gray-900">{c.arm.fullName}</div>
                        <div className="text-xs text-gray-500">{c.arm.room || 'No room set'}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-2 text-gray-700">
                    {leadName(c) ?? <span className="text-red-600 font-medium">Not assigned</span>}
                    {c.arm.leadCaregiverOnLeave && <div className="text-xs text-amber-700">On leave</div>}
                  </td>
                  <td className="px-5 py-2 font-semibold text-gray-900">{c.learners}</td>
                  <td className="px-5 py-2">
                    <div className="w-28">
                      <Bar value={load} tone={load > 100 ? 'bg-red-600' : accent.bar} />
                      <div className="text-xs text-gray-500 mt-1">{load}% of {c.arm.capacity}</div>
                    </div>
                  </td>
                  <td className="px-5 py-2 text-gray-700">{c.day?.rate != null ? `${c.day.rate}%` : <span className="text-xs text-gray-400">{c.learners ? 'Not taken' : '—'}</span>}</td>
                  <td className="px-5 py-2"><ScoresPill c={c} /></td>
                  <td className="px-5 py-2 text-right">
                    <button onClick={() => navigate(`/results/${c.arm.id}`)} className={`font-medium text-xs whitespace-nowrap ${accent.link}`}>View results →</button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <TablePager pager={pager} noun="classes" />
    </>
  )
}
