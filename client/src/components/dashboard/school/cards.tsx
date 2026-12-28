// Follow-up cards on the School Admin dashboard: uncovered lessons, results progress, learners to support, what's coming.
import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { formatPersonName } from '@/lib/format-name'
import { parseIso, shortDay } from '@/lib/attendance/meta'
import { hm, minutes, periodsById } from '@/lib/timetable/types'
import { useSessionHolidays } from '@/hooks/use-academic-calendar'
import type { SchoolSection } from '@/types/class-arm'
import { FAILS_TO_SUPPORT, RATE_TO_SUPPORT, useLearnersToSupport, type SchoolDashboard } from '@/hooks/use-school-dashboard'
import { Panel, Sym } from './blocks'

export interface CardLook { head: string; box: string; tag: string }
interface Props { d: SchoolDashboard; section: SchoolSection | null; look: CardLook; className?: string }

const Waiting = () => <div className="h-14 rounded-lg bg-gray-100 animate-pulse" />
const Note = ({ icon, tone = 'text-gray-500', children }: { icon: string; tone?: string; children: ReactNode }) => (
  <p className="flex items-center gap-2 text-sm text-gray-700"><Sym name={icon} className={`text-xl ${tone}`} />{children}</p>
)
const Count = ({ look, children }: { look: CardLook; children: ReactNode }) => <span className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap ${look.tag}`}>{children}</span>
const NotLoaded = () => <Note icon="cloud_off" tone="text-amber-600">This didn't load. Use Try again at the top of the page.</Note>

function More({ total, max, open, onToggle }: { total: number; max: number; open: boolean; onToggle: () => void }) {
  if (total <= max) return null
  return <button onClick={onToggle} aria-expanded={open} className="mt-3 px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-xs font-semibold transition-all">{open ? 'Show fewer' : `View all ${total}`}</button>
}

/**
 * Lessons on the timetable with no teacher, or whose teacher is on leave, absent or excused.
 * On a closed day it looks at the next school day, when only leave and missing teachers are known.
 */
export function LessonsUncovered({ d, section, look, className }: Props) {
  const navigate = useNavigate()
  const [all, setAll] = useState(false)
  const date = d.closed ? d.day?.nextSchoolDay ?? null : d.day ? d.today : null
  const tt = d.timetable
  const known = !!tt && !!d.staff && !!d.day && d.learnersLoaded && (d.closed || !!d.staffDay)
  const iso = date ? parseIso(date).getDay() || 7 : null
  const classes = new Map(d.factsFor(section).classes.filter((c) => c.learners > 0).map((c) => [c.arm.id, c.arm.fullName]))
  const onLeave = new Set(d.staff?.filter((s) => s.employmentStatus === 'ON_LEAVE').map((s) => s.id))
  const marks = new Map(d.closed ? [] : d.staffDay?.rows.map((r) => [r.staffId, r]))
  const why = (id: string | null) => {
    if (!id) return 'No teacher'
    const r = marks.get(id)
    if (r?.status === 'PRESENT' || r?.status === 'LATE') return null
    if (onLeave.has(id) || r?.onLeave) return 'On leave'
    return r?.status === 'ABSENT' ? 'Absent' : r?.status === 'EXCUSED' ? 'Excused' : null
  }
  const periods = tt ? periodsById(tt.schoolDay) : new Map()
  const rows = !known || !date ? [] : tt.lessons
    .filter((l) => l.day === iso && classes.has(l.armId) && periods.has(l.periodId))
    .flatMap((l) => { const reason = why(l.staffId); return reason ? [{ l, reason, p: periods.get(l.periodId)!, arm: classes.get(l.armId)! }] : [] })
    .sort((a, b) => minutes(a.p.start) - minutes(b.p.start) || a.arm.localeCompare(b.arm, undefined, { numeric: true }))
  const max = 4
  return (
    <Panel className={className} icon="person_off" title="Lessons Without a Teacher" sub={!date ? 'From the timetable and staff attendance' : d.closed ? `Next school day: ${shortDay(date)}` : 'Today'} head={look.head} iconBox={look.box}
      aside={rows.length ? <Count look={look}>{rows.length} to cover</Count> : undefined}>
      <div className="p-4">
        {!known ? (d.failed ? <NotLoaded /> : <Waiting />)
          : !date ? <Note icon="event_busy">No school day ahead this term.</Note>
          : !tt.lessons.length ? <Note icon="calendar_month">No timetable has been built yet.</Note>
          : !rows.length ? <Note icon="task_alt" tone="text-green-600">{d.closed ? 'No teacher with a lesson that day is on leave.' : 'No teacher with a lesson today is marked away.'}</Note> : (
            <>
              <ul className="space-y-2">
                {(all ? rows : rows.slice(0, max)).map(({ l, reason, p, arm }) => (
                  <li key={l.id} className="flex items-center gap-3 px-3 py-2 rounded-lg bg-gray-50 border border-gray-200">
                    <span className="text-xs font-semibold text-gray-700 tabular-nums whitespace-nowrap">{hm(p.start)} – {hm(p.end)}</span>
                    <span className="flex-1 min-w-0"><span className="block text-sm font-semibold text-gray-900 truncate">{arm} · {l.subject}</span><span className="block text-xs text-gray-600 truncate">{l.teacher ? formatPersonName(l.teacher) : 'Nobody is assigned'}</span></span>
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap ${reason === 'On leave' || reason === 'Excused' ? 'bg-violet-50 text-violet-700' : 'bg-red-50 text-red-700'}`}>{reason}</span>
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap items-center gap-2">
                <More total={rows.length} max={max} open={all} onToggle={() => setAll((v) => !v)} />
                <button onClick={() => navigate('/timetable')} className="mt-3 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold">Open timetable</button>
              </div>
            </>
          )}
        {known && !!date && !d.closed && !!d.staffDay?.notMarked && <p className="mt-3 text-xs text-gray-600">{d.staffDay.notMarked} staff {d.staffDay.notMarked === 1 ? 'is' : 'are'} not signed in or marked yet, so this list can still grow.</p>}
      </div>
    </Panel>
  )
}

const STEPS = ['Scores', 'Class teacher', 'Head', 'Published'] as const

/** Each class's way to published results: score sheets, both remarks, published. */
export function ResultsProgress({ d, section, look, className }: Props) {
  const navigate = useNavigate()
  const [all, setAll] = useState(false)
  const rows = d.factsFor(section).classes.flatMap((c) => (c.result && c.result.learners > 0 ? [{ c, r: c.result }] : []))
  const done = rows.filter((x) => x.r.published).length
  const max = 6
  return (
    <Panel className={className} icon="checklist" title="Results Progress" sub="Scores in, remarks written, results published" head={look.head} iconBox={look.box}
      aside={rows.length ? <Count look={look}>{done} of {rows.length} published</Count> : undefined}>
      <div className="p-4">
        {!d.resultsLoaded ? (d.failed ? <NotLoaded /> : <Waiting />) : !rows.length ? <Note icon="info">No class has learners yet.</Note> : (
          <>
            <ul className="grid grid-cols-1 lg:grid-cols-2 gap-2">
              {(all ? rows : rows.slice(0, max)).map(({ c, r }) => {
                const step: [number, number][] = [[r.submitted, r.subjects], [r.classTeacherRemarks, r.learners], [r.headRemarks, r.learners], [r.published ? 1 : 0, 1]]
                return (
                  <li key={c.arm.id}>
                    <button onClick={() => navigate(`/results/${c.arm.id}`)} className="w-full text-left px-3 py-2 rounded-lg bg-gray-50 border border-gray-200 hover:bg-gray-100 transition-colors">
                      <span className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-gray-900 truncate">{c.arm.fullName}</span>
                        <span className={`text-xs font-semibold whitespace-nowrap ${r.published ? 'text-green-700' : r.ready ? 'text-blue-700' : 'text-gray-600'}`}>{r.published ? 'Published' : r.ready ? 'Ready to publish' : 'In progress'}</span>
                      </span>
                      <span className="mt-1.5 grid grid-cols-4 gap-1.5">
                        {STEPS.map((name, i) => {
                          const [n, of] = step[i]
                          return (
                            <span key={name} className="min-w-0">
                              <span className="block h-1.5 rounded-full bg-gray-200 overflow-hidden"><span className={`block h-full rounded-full ${of && n >= of ? 'bg-green-600' : 'bg-amber-500'}`} style={{ width: `${of ? Math.min(100, (n * 100) / of) : 0}%` }} /></span>
                              <span className="block mt-0.5 text-[11px] text-gray-600 truncate">{name}{i < 3 ? ` ${n}/${of}` : ''}</span>
                            </span>
                          )
                        })}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
            <More total={rows.length} max={max} open={all} onToggle={() => setAll((v) => !v)} />
          </>
        )}
      </div>
    </Panel>
  )
}

/** Learners to follow up, in name order: never ranked. */
export function LearnersToSupport({ d, section, look, className }: Props) {
  const navigate = useNavigate()
  const [all, setAll] = useState(false)
  const { rows, loading, failed } = useLearnersToSupport(d, section)
  const max = 5
  return (
    <Panel className={className} icon="volunteer_activism" title="Learners Who Need Support" sub={`Failing ${FAILS_TO_SUPPORT} or more subjects, or often absent this term`} head={look.head} iconBox={look.box}
      aside={rows.length ? <Count look={look}>{rows.length}</Count> : undefined}>
      <div className="p-4">
        {!rows.length ? (loading ? <Waiting /> : failed ? <Note icon="cloud_off" tone="text-amber-600">Some classes didn't load, so this list isn't complete.</Note> : <Note icon="task_alt" tone="text-green-600">No learner stands out so far this term.</Note>) : (
          <>
            <ul className="space-y-2">
              {(all ? rows : rows.slice(0, max)).map((s) => (
                <li key={s.id}>
                  <button onClick={() => navigate(`/students/${s.id}`)} className="w-full flex items-center gap-3 px-3 py-2 rounded-lg bg-gray-50 border border-gray-200 hover:bg-gray-100 text-left transition-colors">
                    <span className="flex-1 min-w-0"><span className="block text-sm font-semibold text-gray-900 truncate">{formatPersonName(s.name)}</span><span className="block text-xs text-gray-600 truncate" title={s.subjects.join(', ')}>{[s.arm, s.subjects.join(', ')].filter(Boolean).join(' · ')}</span></span>
                    <span className="flex flex-col items-end gap-0.5 text-[11px] font-semibold whitespace-nowrap">
                      {s.subjects.length > 0 && <span className="text-red-700">Failing {s.subjects.length}</span>}
                      {s.absent > 0 && <span className="text-amber-800">{s.absent} {s.absent === 1 ? 'day' : 'days'} absent</span>}
                      {s.lowRate !== null && <span className="text-amber-800">{s.lowRate}% attended</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <More total={rows.length} max={max} open={all} onToggle={() => setAll((v) => !v)} />
            {failed && <p className="mt-3 text-xs text-amber-800">Some classes didn't load, so this list isn't complete.</p>}
          </>
        )}
        <p className="sr-only">Often absent means under {RATE_TO_SUPPORT}% attendance, or among the most absent learners.</p>
      </div>
    </Panel>
  )
}

const KIND: Record<string, { icon: string; cls: string }> = {
  SCHOOL_EVENT: { icon: 'celebration', cls: 'bg-purple-100 text-purple-600' },
  EXAM_PERIOD: { icon: 'edit_note', cls: 'bg-amber-100 text-amber-700' },
  TERM: { icon: 'flag', cls: 'bg-blue-100 text-blue-600' },
}

/** The next dates from the calendar the school runs on: holidays, events, mid-term, term start and end. */
export function ComingUp({ d, look, className }: Omit<Props, 'section'>) {
  const session = d.calendar?.currentSession ?? null
  const holidays = useSessionHolidays(session?.id ?? null)
  const rows = [
    ...(holidays.data ?? []).map((h) => ({ key: h.id, name: h.name, from: h.startDate, to: h.endDate, kind: h.type as string })),
    ...(session?.terms ?? []).flatMap((t) => [
      { key: `${t.id}-start`, name: `${t.name} starts`, from: t.startDate, to: t.startDate, kind: 'TERM' },
      ...(t.midTermStart && t.midTermEnd ? [{ key: `${t.id}-mid`, name: `${t.name} mid-term break`, from: t.midTermStart, to: t.midTermEnd, kind: 'BREAK' }] : []),
      { key: `${t.id}-end`, name: `${t.name} ends`, from: t.endDate, to: t.endDate, kind: 'TERM' },
    ]),
  ].filter((x) => x.to >= d.today).sort((a, b) => a.from.localeCompare(b.from)).slice(0, 5)
  const away = (from: string) => Math.round((parseIso(from).getTime() - parseIso(d.today).getTime()) / 86_400_000)
  return (
    <Panel className={className} icon="event_upcoming" title="Coming Up" sub="From the academic calendar" head={look.head} iconBox={look.box}>
      <div className="p-4 space-y-2.5">
        {!d.calendar || holidays.isLoading ? (d.failed && !d.calendar ? <NotLoaded /> : <Waiting />) : !rows.length ? <Note icon="event">{session ? 'Nothing else is on the calendar.' : 'No current session.'}</Note> : rows.map((x) => {
          const k = KIND[x.kind] ?? { icon: 'beach_access', cls: 'bg-teal-100 text-teal-700' }
          const n = away(x.from)
          return (
            <div key={x.key} className="flex items-center gap-3">
              <span className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${k.cls}`}><Sym name={k.icon} className="text-lg" /></span>
              <span className="flex-1 min-w-0"><span className="block text-sm font-semibold text-gray-900 truncate">{x.name}</span><span className="block text-xs text-gray-600">{shortDay(x.from)}{x.to !== x.from ? ` to ${shortDay(x.to)}` : ''}</span></span>
              <span className="text-xs font-semibold text-gray-600 whitespace-nowrap">{n < 0 || (n === 0 && x.to > x.from) ? 'Now' : n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `${n} days`}</span>
            </div>
          )
        })}
        {holidays.isError && <p className="text-xs text-amber-800">Holidays didn't load; term dates only.</p>}
      </div>
    </Panel>
  )
}
