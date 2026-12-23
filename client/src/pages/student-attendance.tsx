// ============================================================================
// STUDENT ATTENDANCE - HUB
// ============================================================================
// The day's picture for the school (School Admin, Head Teacher, Principal) or
// for a class teacher's own classes: today's rate, registers still to take,
// the last school days, students missing most this term, and one card per
// class arm that opens its register, and the registers nobody took this term.
// Data: GET /api/v1/attendance/students/overview?date=
// ============================================================================

import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useAuth } from '@/store'
import { useAttendanceOverview, useAttendanceSettings, useMissedRegisters, useSaveAttendanceSettings } from '@/hooks/use-attendance'
import { TablePager, usePagination } from '@/components/table/TablePager'
import { SECTION_LABEL, errorText } from '@/lib/admissions/meta'
import { STATUSES, STATUS_META, attendancePermissions, isoDate, longDate, rateTone, type ArmCard, type Overview } from '@/lib/attendance/meta'
import { formatPersonName } from '@/lib/format-name'
import {
  AttendanceShell,
  Card,
  CardHeader,
  ClosedDay,
  CountUp,
  DateNav,
  EmptyState,
  Icon,
  Initials,
  RateRing,
  Rise,
  StatusBar,
  StatusLegend,
  StudentRecordDialog,
  TrendBars,
  btn,
} from '@/components/attendance/ui'

type Filter = 'all' | 'todo' | 'done'

export default function StudentAttendancePage() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const date = params.get('date') ?? isoDate(new Date())
  const { user } = useAuth()
  const perms = attendancePermissions(user?.roleName)
  const { data: o, isLoading, error } = useAttendanceOverview(date)
  const [student, setStudent] = useState<string | null>(null)
  const setDate = (d: string) => setParams(d === isoDate(new Date()) ? {} : { date: d })
  const openRegister = (armId: string, d = date) => navigate(`/student-attendance/register/${armId}${d === isoDate(new Date()) ? '' : `?date=${d}`}`)

  return (
    <AttendanceShell
      title="Learner attendance"
      subtitle={
        o
          ? `${o.seesAllArms ? 'Daily class registers for the whole school' : 'Daily registers for your classes'}${o.term ? ` · ${o.term}${o.day.session ? `, ${o.day.session}` : ''}` : ''}`
          : 'Daily class registers'
      }
      crumbs={[{ label: 'Learner Management' }, { label: 'Attendance' }]}
      actions={<DateNav day={o?.day} onChange={setDate} />}
    >
      {isLoading && !o ? (
        <Skeleton />
      ) : error || !o ? (
        <Card className="p-6 text-sm text-red-700">{errorText(error, 'Attendance could not be loaded.')}</Card>
      ) : (
        <>
          {!o.day.schoolDay && <ClosedDay day={o.day} />}
          {o.arms.length === 0 ? (
            <Card>
              <EmptyState
                icon="co_present"
                title={o.seesAllArms ? 'No class has learners yet' : 'Your class has no learners yet'}
                body={
                  o.seesAllArms
                    ? 'Registers appear here for each class arm that has learners. Enrol learners into a class arm to start taking its register.'
                    : 'Registers appear here for the classes you are class teacher of, once they have learners. The School Admin sets class teachers on each class arm.'
                }
                action={
                  o.seesAllArms && (
                    <button type="button" className={btn.primary} onClick={() => navigate('/classes-management')}>
                      <Icon name="add" className="text-[18px]" />
                      Set up classes
                    </button>
                  )
                }
              />
            </Card>
          ) : (
            <>
              {o.day.schoolDay && <Headline o={o} />}
              <div className="grid lg:grid-cols-3 gap-6">
                <Rise i={5} className="lg:col-span-2">
                  <Card className="h-full">
                    <CardHeader
                      icon="insights"
                      title="Attendance rate by school day"
                      subtitle="The last 10 school days. Present and late count as attended. Pick a day to open it."
                    />
                    <div className="p-5">
                      <TrendBars points={o.trend} onPick={setDate} />
                      <p className="text-[11px] text-slate-500 mt-3 flex items-center gap-3 flex-wrap">
                        <span className="inline-flex items-center gap-1">
                          <span className="w-2.5 h-2.5 rounded-sm bg-blue-600" /> 90% or more
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span className="w-2.5 h-2.5 rounded-sm bg-amber-500" /> 75–89%
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span className="w-2.5 h-2.5 rounded-sm bg-red-600" /> under 75%
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span className="w-3 h-1 rounded-full border border-dashed border-slate-400" /> no register taken
                        </span>
                      </p>
                    </div>
                  </Card>
                </Rise>
                <Rise i={6}>
                  <MostAbsent o={o} onOpen={setStudent} />
                </Rise>
              </div>
              <Arms o={o} onOpen={openRegister} />
              <MissedRegistersCard onOpen={openRegister} />
              {perms.canChangeSettings && <SettingsCard />}
            </>
          )}
        </>
      )}
      {student && <StudentRecordDialog studentId={student} onClose={() => setStudent(null)} />}
    </AttendanceShell>
  )
}

/** Registers nobody took this term (up to yesterday): nothing is marked for them, so they are not in any rate. */
function MissedRegistersCard({ onOpen }: { onOpen: (armId: string, date: string) => void }) {
  const { data: m } = useMissedRegisters()
  const [armFilter, setArmFilter] = useState('all')
  const list = useMemo(() => (m?.missed ?? []).filter((x) => armFilter === 'all' || x.armId === armFilter), [m, armFilter])
  const pager = usePagination(list, { pageSize: 10, resetOn: [armFilter] })
  const armsWithGaps = useMemo(() => {
    const seen = new Map<string, { name: string; n: number }>()
    for (const x of m?.missed ?? []) seen.set(x.armId, { name: x.arm, n: (seen.get(x.armId)?.n ?? 0) + 1 })
    return [...seen.entries()].sort((a, b) => b[1].n - a[1].n)
  }, [m])
  if (!m || m.total === 0) {
    if (!m || !m.term) return null
    return (
      <Card className="p-5 flex items-center gap-3">
        <span className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center">
          <Icon name="fact_check" className="text-[22px]" />
        </span>
        <div>
          <p className="text-sm font-semibold text-slate-900">No missed registers</p>
          <p className="text-xs text-slate-500">Every class register was taken on every school day of {m.term} so far.</p>
        </div>
      </Card>
    )
  }
  return (
    <Card className="overflow-hidden">
      <CardHeader
        icon="event_busy"
        title="Missed registers"
        subtitle={`${m.total} register${m.total === 1 ? '' : 's'} in ${m.classes} class${m.classes === 1 ? '' : 'es'} not taken in ${m.term ?? 'this term'}. Those days are not in any rate, and nobody is marked absent for them.`}
        right={
          armsWithGaps.length > 1 ? (
            <select
              value={armFilter}
              onChange={(e) => setArmFilter(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/30"
            >
              <option value="all">All classes</option>
              {armsWithGaps.map(([id, a]) => (
                <option key={id} value={id}>
                  {a.name} ({a.n})
                </option>
              ))}
            </select>
          ) : undefined
        }
      />
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wide text-slate-500 bg-slate-50 border-y border-slate-100">
              <th className="px-5 py-2 font-semibold">Day</th>
              <th className="px-5 py-2 font-semibold">Class</th>
              <th className="px-5 py-2 font-semibold">Class teacher</th>
              <th className="px-5 py-2 font-semibold text-right">Learners</th>
              <th className="px-5 py-2" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {pager.pageRows.map((x, i) => (
              <tr key={`${x.armId}-${x.date}`} className="att-rise hover:bg-slate-50/70" style={{ '--d': `${i * 30}ms` } as React.CSSProperties}>
                <td className="px-5 py-2.5 text-slate-900 font-medium whitespace-nowrap">{longDate(x.date)}</td>
                <td className="px-5 py-2.5 text-slate-700">{x.arm}</td>
                <td className="px-5 py-2.5 text-slate-600">{x.classTeacher ? formatPersonName(x.classTeacher) : <span className="text-amber-700">No class teacher</span>}</td>
                <td className="px-5 py-2.5 text-right tabular-nums text-slate-700">{x.learners}</td>
                <td className="px-5 py-2.5 text-right">
                  {x.canFill ? (
                    <button type="button" className="text-blue-700 font-semibold hover:underline inline-flex items-center gap-1" onClick={() => onOpen(x.armId, x.date)}>
                      Take register <Icon name="arrow_forward" className="text-[16px]" />
                    </button>
                  ) : (
                    <span className="text-xs text-slate-400" title="Older than your back-fill window. Ask the School Admin.">Past your window</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <TablePager pager={pager} noun="registers" />
    </Card>
  )
}

/** Hero rate, registers taken, and the four status tiles. */
function Headline({ o }: { o: Overview }) {
  const tone = rateTone(o.today.rate)
  const pctTaken = o.arms.length ? Math.round((o.armsTaken / o.arms.length) * 100) : 0
  return (
    <div className="grid lg:grid-cols-3 gap-6">
      <Rise i={0}>
        <Card className="p-6 h-full flex items-center gap-6">
          <RateRing rate={o.today.rate} size={124} stroke={10}>
            <div className="text-center">
              <p className={`text-[34px] font-bold leading-none ${tone.text}`}>
                <CountUp value={o.today.rate} suffix={o.today.rate === null ? '' : '%'} />
              </p>
              <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider mt-1">attended</p>
            </div>
          </RateRing>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">{o.day.today ? 'Today' : longDate(o.day.date)}</p>
            <p className="text-sm text-slate-700 mt-1">
              <b className="text-slate-900">
                <CountUp value={o.today.marked} />
              </b>{' '}
              of {o.students} learners marked
            </p>
            <div className="mt-4">
              <div className="flex items-center justify-between gap-3 text-xs mb-1.5">
                <span className="font-semibold text-slate-700">Class registers taken</span>
                <span className="tabular-nums text-slate-600 shrink-0">
                  {o.armsTaken} of {o.arms.length}
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-blue-100 overflow-hidden">
                <div className="h-full rounded-full bg-blue-600 transition-[width] duration-700 ease-out" style={{ width: `${pctTaken}%` }} />
              </div>
              {o.termToDate.rate !== null && (
                <p className="text-xs text-slate-500 mt-3">
                  {o.term ?? 'This term'} so far: <b className={rateTone(o.termToDate.rate).text}>{o.termToDate.rate}%</b>
                </p>
              )}
            </div>
          </div>
        </Card>
      </Rise>
      <div className="lg:col-span-2 grid grid-cols-2 xl:grid-cols-4 gap-4">
        {STATUSES.map((s, i) => {
          const m = STATUS_META[s]
          const n = o.today[s.toLowerCase() as 'present']
          const share = o.today.marked ? Math.round((n / o.today.marked) * 100) : null
          return (
            <Rise key={s} i={i + 1}>
              <Card className="p-4 h-full flex flex-col justify-between group hover:shadow-md transition-shadow">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">{m.label}</span>
                  <span className={`w-8 h-8 rounded-lg flex items-center justify-center ${m.soft} ${m.text} group-hover:scale-110 transition-transform`}>
                    <Icon name={m.icon} className="text-[18px]" />
                  </span>
                </div>
                <p className="text-3xl font-bold text-slate-900 mt-3">
                  <CountUp value={n} />
                </p>
                <div className="mt-2">
                  <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full rounded-full transition-[width] duration-700 ease-out" style={{ width: `${share ?? 0}%`, background: m.hex }} />
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">{share === null ? 'Nothing marked yet' : `${share}% of marked`}</p>
                </div>
              </Card>
            </Rise>
          )
        })}
      </div>
    </div>
  )
}

function MostAbsent({ o, onOpen }: { o: Overview; onOpen: (id: string) => void }) {
  return (
    <Card className="h-full">
      <CardHeader icon="person_alert" title={`Most absent${o.term ? ` in ${o.term}` : ''}`} subtitle="Absences without an accepted reason" />
      {o.mostAbsent.length === 0 ? (
        <div className="px-5 py-10 text-center">
          <div className="w-12 h-12 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center mx-auto mb-2">
            <Icon name="celebration" className="text-[24px]" />
          </div>
          <p className="text-sm font-semibold text-slate-900">No absences recorded</p>
          <p className="text-xs text-slate-500 mt-0.5">Nobody has been marked absent this term.</p>
        </div>
      ) : (
        <ul className="divide-y divide-slate-100">
          {o.mostAbsent.map((s, i) => (
            <li key={s.studentId} className="att-rise" style={{ '--d': `${i * 50 + 200}ms` } as React.CSSProperties}>
              <button type="button" onClick={() => onOpen(s.studentId)} className="w-full px-5 py-3 flex items-center gap-3 text-left hover:bg-slate-50 transition-colors">
                <Initials name={s.name} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900 truncate">{formatPersonName(s.name)}</p>
                  <p className="text-xs text-slate-500 truncate">{s.arm ?? s.admissionNumber}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-sm font-bold text-red-700 tabular-nums">{s.absent} absent</p>
                  <p className={`text-[11px] ${rateTone(s.rate).text}`}>{s.rate === null ? '' : `${s.rate}% attended`}</p>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function Arms({ o, onOpen }: { o: Overview; onOpen: (armId: string) => void }) {
  const [filter, setFilter] = useState<Filter>('all')
  const [q, setQ] = useState('')
  const shown = useMemo(
    () =>
      o.arms.filter(
        (a) =>
          (filter === 'all' || (filter === 'todo' ? !a.taken : a.taken)) &&
          (!q.trim() || `${a.name} ${a.classTeacher ?? ''}`.toLowerCase().includes(q.trim().toLowerCase())),
      ),
    [o.arms, filter, q],
  )
  const todo = o.arms.filter((a) => !a.taken).length
  return (
    <Card>
      <CardHeader
        icon="co_present"
        title="Class registers"
        subtitle={o.day.schoolDay ? (todo ? `${todo} still to take for ${o.day.today ? 'today' : longDate(o.day.date)}` : 'Every register is taken') : 'The school is closed on this day'}
        right={<StatusLegend className="hidden md:flex" />}
      />
      <div className="px-5 pt-4 flex flex-wrap items-center gap-3">
        <div className="flex p-1 rounded-lg bg-slate-100 text-xs font-semibold">
          {(
            [
              ['all', `All ${o.arms.length}`],
              ['todo', `Not taken ${todo}`],
              ['done', `Taken ${o.armsTaken}`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className={`px-3 py-1.5 rounded-md transition-all ${filter === id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="relative">
          <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-slate-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Find a class or teacher"
            className="pl-9 pr-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-sm w-64 focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
          />
        </div>
      </div>
      {shown.length === 0 ? (
        <p className="px-5 py-10 text-sm text-slate-500 text-center">No class matches.</p>
      ) : (
        <div className="p-5 grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {shown.map((a, i) => (
            <Rise key={a.armId} i={i + 7}>
              <ArmTile a={a} schoolDay={o.day.schoolDay} onOpen={() => onOpen(a.armId)} />
            </Rise>
          ))}
        </div>
      )}
    </Card>
  )
}

function ArmTile({ a, schoolDay, onOpen }: { a: ArmCard; schoolDay: boolean; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="w-full text-left rounded-xl ring-1 ring-slate-200 bg-white p-4 flex flex-col gap-3 hover:ring-blue-300 hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 group"
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-slate-900 truncate">{a.name}</p>
          <p className="text-xs text-slate-500 truncate">
            {SECTION_LABEL[a.section]} · {a.classTeacher ? formatPersonName(a.classTeacher) : 'No class teacher'}
          </p>
        </div>
        {a.taken ? (
          <RateRing rate={a.day.rate} size={48} stroke={5} />
        ) : (
          <span className="flex items-center gap-1.5 text-[11px] font-bold text-amber-800 bg-amber-50 px-2 py-1 rounded-full">
            <span className={`w-1.5 h-1.5 rounded-full bg-amber-500 ${schoolDay ? 'att-breathe' : ''}`} />
            {schoolDay ? 'Not taken' : 'Closed'}
          </span>
        )}
      </div>
      <StatusBar counts={a.day} />
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-500">
          {a.students} learner{a.students === 1 ? '' : 's'}
          {a.termRate !== null && (
            <>
              {' · '}term <b className={rateTone(a.termRate).text}>{a.termRate}%</b>
            </>
          )}
        </span>
        <span className="font-semibold text-blue-700 flex items-center gap-0.5 group-hover:gap-1.5 transition-all">
          {a.taken ? 'View register' : schoolDay ? 'Take register' : 'Open'}
          <Icon name="arrow_forward" className="text-[16px]" />
        </span>
      </div>
      {a.taken && a.takenBy && <p className="text-[11px] text-slate-400 -mt-1">Taken by {formatPersonName(a.takenBy)}</p>}
    </button>
  )
}

function SettingsCard() {
  const { data: s } = useAttendanceSettings()
  const save = useSaveAttendanceSettings()
  const [notify, setNotify] = useState<boolean | null>(null)
  const [days, setDays] = useState<string | null>(null)
  if (!s) return null
  const n = notify ?? s.notifyGuardianOnAbsence
  const d = days ?? String(s.teacherEditDays)
  const dirty = n !== s.notifyGuardianOnAbsence || Number(d) !== s.teacherEditDays
  const valid = /^\d+$/.test(d) && Number(d) <= 60
  return (
    <Card>
      <CardHeader icon="tune" title="Attendance settings" subtitle={s.updatedBy ? `Last changed by ${formatPersonName(s.updatedBy)}` : 'School Admin only'} />
      <div className="p-5 grid md:grid-cols-2 gap-5">
        <label className="flex items-start gap-3 cursor-pointer">
          <button
            type="button"
            role="switch"
            aria-checked={n}
            onClick={() => setNotify(!n)}
            className={`mt-0.5 w-10 h-6 rounded-full relative transition-colors shrink-0 ${n ? 'bg-blue-600' : 'bg-slate-300'}`}
          >
            <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ${n ? 'left-[18px]' : 'left-0.5'}`} />
          </button>
          <span>
            <span className="block text-sm font-semibold text-slate-900">Email guardians when a child is absent</span>
            <span className="block text-xs text-slate-500">Sent once, when today's register marks the child absent (not excused). Days filled in later are not emailed.</span>
          </span>
        </label>
        <div>
          <label className="block text-sm font-semibold text-slate-900">How far back can class teachers take or correct a register?</label>
          <div className="flex items-center gap-2 mt-1.5">
            <input
              value={d}
              onChange={(e) => setDays(e.target.value.replace(/\D/g, '').slice(0, 2))}
              inputMode="numeric"
              className="w-20 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-sm text-right tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
            />
            <span className="text-sm text-slate-600">days (0 = today only, at most 60)</span>
          </div>
          <p className="text-xs text-slate-500 mt-1">The School Admin, Head Teacher and Principal can correct any past school day.</p>
        </div>
      </div>
      {dirty && (
        <div className="px-5 py-3 border-t border-slate-100 flex justify-end gap-2 att-slide">
          <button
            type="button"
            className={btn.ghost}
            onClick={() => {
              setNotify(null)
              setDays(null)
            }}
          >
            Undo
          </button>
          <button
            type="button"
            className={btn.primary}
            disabled={!valid || save.isPending}
            onClick={() =>
              save.mutate(
                { notifyGuardianOnAbsence: n, teacherEditDays: Number(d) },
                {
                  onSuccess: () => {
                    toast.success('Attendance settings saved')
                    setNotify(null)
                    setDays(null)
                  },
                  onError: (e) => toast.error(errorText(e)),
                },
              )
            }
          >
            <Icon name="save" className="text-[18px]" />
            Save settings
          </button>
        </div>
      )}
    </Card>
  )
}


function Skeleton() {
  return (
    <div className="flex flex-col gap-6 animate-pulse">
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="h-40 rounded-xl bg-slate-200/60" />
        <div className="lg:col-span-2 grid grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-40 rounded-xl bg-slate-200/60" />
          ))}
        </div>
      </div>
      <div className="h-56 rounded-xl bg-slate-200/60" />
      <div className="grid grid-cols-3 gap-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-32 rounded-xl bg-slate-200/60" />
        ))}
      </div>
    </div>
  )
}
