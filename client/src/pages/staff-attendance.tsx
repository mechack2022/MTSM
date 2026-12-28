// ============================================================================
// STAFF ATTENDANCE
// ============================================================================
// Every staff member: sign in on arrival and sign out when leaving (late after
// the start time plus the grace minutes), and see their own term.
// School Admin, Head Teacher, Principal: the daily staff register - who has
// signed in, mark the rest, correct any past school day, close the day (those
// not signed in become absent, staff on leave excused) - with the rate, the
// last 10 school days and the staff most absent or late this term.
// Data: /api/v1/attendance/staff
// ============================================================================

import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useAuth } from '@/store'
import {
  useAnswerRequest,
  useCloseStaffDay,
  useMyAttendance,
  usePendingRequests,
  useRequestCorrection,
  useSaveStaffRegister,
  useSaveStaffSettings,
  useSignIn,
  useSignOut,
  useStaffDay,
  useStaffRecord,
  useStaffSettings,
  useWithdrawRequest,
} from '@/hooks/use-staff-attendance'
import { errorText, fmtDateTime } from '@/lib/admissions/meta'
import { STATUSES, STATUS_META, attendancePermissions, isoDate, longDate, rateTone, shortDay, type AttendanceStatus, type Counts } from '@/lib/attendance/meta'
import { clockTime, ENTRY_LABEL, type CorrectionRequest, type EntrySource, type MyAttendance, type RequestStatus, type StaffDay, type StaffDayMark, type StaffRow } from '@/lib/attendance/staff'
import { formatPersonName } from '@/lib/format-name'
import { TablePager, usePagination } from '@/components/table/TablePager'
import {
  AttendanceShell,
  Card,
  CardHeader,
  ClosedDay,
  CountUp,
  DateNav,
  Dialog,
  Icon,
  Pill,
  Initials,
  RateRing,
  Rise,
  StatusBar,
  StatusChip,
  StatusLegend,
  StatusToggle,
  TrendBars,
  btn,
  inputCls,
  labelCls,
} from '@/components/attendance/ui'

export default function StaffAttendancePage() {
  const [params, setParams] = useSearchParams()
  const date = params.get('date') ?? isoDate(new Date())
  const { user } = useAuth()
  const perms = attendancePermissions(user?.roleName)
  const me = useMyAttendance()
  const day = useStaffDay(date, perms.isSupervisor)
  const [member, setMember] = useState<string | null>(null)
  const setDate = (d: string) => setParams(d === isoDate(new Date()) ? {} : { date: d })
  const d = day.data

  return (
    <AttendanceShell
      title={perms.isSupervisor ? 'Staff attendance' : 'My attendance'}
      subtitle={
        perms.isSupervisor
          ? `Sign-in and the daily staff register${d?.term ? ` · ${d.term}${d.day.session ? `, ${d.day.session}` : ''}` : ''}`
          : 'Sign in when you arrive and sign out when you leave'
      }
      crumbs={perms.isSupervisor ? [{ label: 'Staff Management' }, { label: 'Staff attendance' }] : [{ label: 'My Attendance' }]}
      actions={perms.isSupervisor ? <DateNav day={d?.day} onChange={setDate} source="staff" /> : undefined}
    >
      {me.data && (me.data.staffId || !perms.isSupervisor) && <MyDay me={me.data} />}
      {me.data?.staffId && me.data.requests.length > 0 && <MyRequests me={me.data} />}
      {!perms.isSupervisor && me.data?.staffId && <MyTerm me={me.data} />}

      {perms.isSupervisor &&
        (day.isLoading && !d ? (
          <div className="h-96 rounded-xl bg-slate-200/60 animate-pulse" />
        ) : day.error || !d ? (
          <Card className="p-6 text-sm text-red-700">{errorText(day.error, 'The staff register could not be loaded.')}</Card>
        ) : (
          <>
            {!d.day.schoolDay ? (
              <ClosedDay day={d.day} />
            ) : (
              <>
                <Headline d={d} />
                <div className="grid lg:grid-cols-3 gap-6">
                  <Rise i={5} className="lg:col-span-2">
                    <Card className="h-full">
                      <CardHeader
                        icon="insights"
                        title="Staff attendance rate by school day"
                        subtitle="The last 10 school days, out of staff marked. Present and late count as attended. Pick a day to open it."
                      />
                      <div className="p-5">
                        <TrendBars points={d.trend} onPick={setDate} />
                      </div>
                    </Card>
                  </Rise>
                  <Rise i={6}>
                    <MostAbsent d={d} onOpen={setMember} />
                  </Rise>
                </div>
              </>
            )}
            {d.pendingRequests > 0 && <RequestsCard onOpen={setMember} />}
            {d.day.schoolDay && <Register d={d} date={date} onOpen={setMember} />}
            {perms.canChangeSettings && <SettingsCard />}
          </>
        ))}
      {member && <StaffRecordDialog staffId={member} onClose={() => setMember(null)} />}
    </AttendanceShell>
  )
}

// ---- My day: sign in / sign out ---------------------------------------------------------

function useClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])
  return now
}

export function MyDay({ me }: { me: MyAttendance }) {
  const now = useClock()
  const signIn = useSignIn()
  const signOut = useSignOut()
  const [popped, setPopped] = useState(false)
  const [asking, setAsking] = useState(false)
  const t = me.today
  const pop = () => {
    setPopped(true)
    setTimeout(() => setPopped(false), 900)
  }
  const h = now.getHours()
  const greeting = h < 12 ? 'Good morning' : h < 16 ? 'Good afternoon' : 'Good evening'

  if (!me.staffId) {
    return (
      <Card className="p-5 flex items-center gap-3 text-sm text-slate-600">
        <Icon name="info" className="text-[20px] text-slate-400" />
        {me.cannotReason}
      </Card>
    )
  }

  return (
    <Rise>
      <Card className="p-6 flex flex-col md:flex-row md:items-center gap-6">
        <div className="flex items-center gap-5 min-w-0 flex-1">
          <div className="w-[92px] h-[92px] rounded-2xl bg-slate-900 text-white flex flex-col items-center justify-center shrink-0 shadow-sm">
            <p className="text-[26px] font-bold leading-none tabular-nums">
              {String(h % 12 === 0 ? 12 : h % 12)}
              <span className="att-breathe inline-block">:</span>
              {String(now.getMinutes()).padStart(2, '0')}
            </p>
            <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400 mt-1">{h < 12 ? 'am' : 'pm'}</p>
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">{longDate(me.day.date)}</p>
            <p className="text-lg font-bold text-slate-900 mt-0.5">
              {greeting}, {formatPersonName(me.name.split(' ')[0])}
            </p>
            {t ? (
              <div className={`flex flex-wrap items-center gap-2 mt-1.5 ${popped ? 'att-pop' : ''}`}>
                <StatusChip status={t.status} />
                {t.signInAt && <span className="text-sm text-slate-700">Signed in at <b>{clockTime(t.signInAt)}</b></span>}
                {t.signOutAt && <span className="text-sm text-slate-700">· signed out at <b>{clockTime(t.signOutAt)}</b></span>}
                {me.markedBy && <span className="text-xs text-slate-500">· marked by {formatPersonName(me.markedBy)}</span>}
                {t.reason && <span className="text-xs text-slate-500">· “{t.reason}”</span>}
              </div>
            ) : (
              <p className="text-sm text-slate-600 mt-1">You have not signed in today.</p>
            )}
            <p className="text-xs text-slate-500 mt-2 flex items-center gap-1">
              <Icon name="schedule" className="text-[15px]" />
              Staff are due at {clockTime(me.rules.startTime)}. Signing in after {clockTime(me.rules.lateAfter)} is late.
            </p>
          </div>
        </div>
        <div className="flex flex-col items-stretch md:items-end gap-2 shrink-0">
          {me.canSignIn ? (
            <button
              type="button"
              disabled={signIn.isPending}
              onClick={() =>
                signIn.mutate(undefined, {
                  onSuccess: (r) => {
                    pop()
                    toast.success(r.today?.status === 'LATE' ? `Signed in at ${clockTime(r.today.signInAt)} (late)` : `Signed in at ${clockTime(r.today?.signInAt)}`)
                  },
                  onError: (e) => toast.error(errorText(e)),
                })
              }
              className="px-7 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold flex items-center justify-center gap-2 shadow-sm transition-all hover:shadow-md active:scale-[0.98] disabled:opacity-60"
            >
              {signIn.isPending ? <span className="w-4 h-4 rounded-full border-2 border-white/40 border-t-white animate-spin" /> : <Icon name="login" className="text-[20px]" />}
              Sign in
            </button>
          ) : me.canSignOut ? (
            <button
              type="button"
              disabled={signOut.isPending}
              onClick={() =>
                signOut.mutate(undefined, {
                  onSuccess: (r) => {
                    pop()
                    toast.success(`Signed out at ${clockTime(r.today?.signOutAt)}. See you tomorrow.`)
                  },
                  onError: (e) => toast.error(errorText(e)),
                })
              }
              className="px-7 py-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold flex items-center justify-center gap-2 shadow-sm transition-all active:scale-[0.98] disabled:opacity-60"
            >
              {signOut.isPending ? <span className="w-4 h-4 rounded-full border-2 border-white/40 border-t-white animate-spin" /> : <Icon name="logout" className="text-[20px]" />}
              Sign out
            </button>
          ) : t?.signOutAt ? (
            <span className="px-4 py-3 rounded-xl bg-teal-50 text-teal-800 text-sm font-semibold flex items-center gap-2">
              <Icon name="task_alt" className="text-[20px]" />
              Done for today
            </span>
          ) : null}
          {!me.canSignIn && !me.canSignOut && !t?.signOutAt && me.cannotReason && !t && (
            <p className="text-xs text-slate-500 max-w-xs md:text-right">{me.cannotReason}</p>
          )}
          {!me.canSignIn && t && !t.signInAt && me.cannotReason && <p className="text-xs text-slate-500 max-w-xs md:text-right">{me.cannotReason}</p>}
          <button type="button" onClick={() => setAsking(true)} className="text-xs font-semibold text-blue-700 hover:underline md:text-right">
            Forgot to sign in, or the time is wrong? Ask for a correction
          </button>
        </div>
      </Card>
      {asking && <CorrectionDialog me={me} onClose={() => setAsking(false)} />}
    </Rise>
  )
}

function MyTerm({ me }: { me: MyAttendance }) {
  return (
    <Rise i={1}>
      <Card>
        <CardHeader icon="event_available" title={`My attendance${me.term ? ` in ${me.term}` : ''}`} subtitle="Every school day you were marked, and the days you were late or away" />
        <TermBody counts={me.termToDate} marks={me.marks} />
      </Card>
    </Rise>
  )
}

/** Rate ring, counts, one square per day and the list of days not present. Used for my term and for one staff member. */
function TermBody({ counts, marks }: { counts: Counts; marks: StaffDayMark[] }) {
  const days = [...marks].reverse()
  const missed = marks.filter((m) => m.status !== 'PRESENT')
  return (
    <div className="p-5 grid md:grid-cols-[auto_1fr] gap-6">
      <div className="flex items-center gap-4 self-start">
        <RateRing rate={counts.rate} size={84} stroke={8} />
        <div className="flex flex-col gap-1">
          {STATUSES.map((s) => (
            <span key={s} className={`inline-flex items-center gap-1.5 text-xs font-semibold ${STATUS_META[s].text}`}>
              <Icon name={STATUS_META[s].icon} className="text-[14px]" />
              <span className="tabular-nums">{counts[s.toLowerCase() as 'present']}</span> {STATUS_META[s].label.toLowerCase()}
            </span>
          ))}
        </div>
      </div>
      <div className="min-w-0 flex flex-col gap-4">
        {days.length === 0 ? (
          <p className="text-sm text-slate-500">Nothing marked yet this term.</p>
        ) : (
          <div>
            <div className="flex flex-wrap gap-[3px]">
              {days.map((m, i) => (
                <span
                  key={m.date}
                  className="att-rise w-3.5 h-3.5 rounded-[4px]"
                  style={{ background: STATUS_META[m.status].hex, '--d': `${Math.min(i, 40) * 12}ms` } as CSSProperties}
                  title={`${shortDay(m.date)}: ${STATUS_META[m.status].label}${m.signInAt ? `, in ${clockTime(m.signInAt)}` : ''}${m.reason ? ` (${m.reason})` : ''}`}
                />
              ))}
            </div>
            <StatusLegend className="mt-2" />
          </div>
        )}
        {missed.length > 0 && (
          <ul className="rounded-lg ring-1 ring-slate-200 divide-y divide-slate-100 max-h-56 overflow-y-auto">
            {missed.map((m) => (
              <li key={m.date} className="px-3 py-2 flex items-center gap-3 text-sm">
                <span className="w-24 shrink-0">
                  <StatusChip status={m.status} />
                </span>
                <span className="text-slate-800 w-32 shrink-0">{shortDay(m.date)}</span>
                <span className="text-slate-500 w-20 shrink-0 tabular-nums">{m.signInAt ? clockTime(m.signInAt) : ''}</span>
                <span className="text-slate-500 truncate">{m.reason ?? ''}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

function StaffRecordDialog({ staffId, onClose }: { staffId: string; onClose: () => void }) {
  const { data: r, isLoading, error } = useStaffRecord(staffId)
  return (
    <Dialog
      title={r ? formatPersonName(r.name) : 'Staff attendance'}
      icon="badge"
      wide
      onClose={onClose}
      footer={
        <button type="button" className={btn.secondary} onClick={onClose}>
          Close
        </button>
      }
    >
      {isLoading ? (
        <p className="text-slate-500">Loading…</p>
      ) : error || !r ? (
        <p className="text-red-700">{errorText(error, 'This record could not be loaded.')}</p>
      ) : (
        <>
          <p className="text-sm text-slate-600 -mb-2">
            {r.role ?? 'Staff'}
            {r.term ? ` · ${r.term}` : ''}
          </p>
          {r.notMarkedDays > 0 && (
            <p className="rounded-xl bg-amber-50 ring-1 ring-amber-200 px-3 py-2 text-sm text-amber-900 flex items-center gap-2">
              <Icon name="help" className="text-[18px]" />
              {r.notMarkedDays} school day{r.notMarkedDays === 1 ? '' : 's'} this term with no mark at all. They are not in the rate until someone marks or closes them.
            </p>
          )}
          <div className="-mx-5 -mb-5">
            <TermBody counts={r.termToDate} marks={r.marks} />
          </div>
        </>
      )}
    </Dialog>
  )
}

// ---- Supervisors -------------------------------------------------------------------------

function Headline({ d }: { d: StaffDay }) {
  const tone = rateTone(d.counts.rate)
  const inCount = d.counts.present + d.counts.late
  return (
    <div className="grid lg:grid-cols-3 gap-6">
      <Rise i={1}>
        <Card className="p-6 h-full flex items-center gap-6">
          <RateRing rate={d.counts.rate} size={124} stroke={10}>
            <div className="text-center">
              <p className={`text-[34px] font-bold leading-none ${tone.text}`}>
                <CountUp value={d.counts.rate} suffix={d.counts.rate === null ? '' : '%'} />
              </p>
              <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider mt-1">attended</p>
            </div>
          </RateRing>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">{d.day.today ? 'Today' : longDate(d.day.date)}</p>
            <p className="text-sm text-slate-700 mt-1">
              <b className="text-slate-900">
                <CountUp value={inCount} />
              </b>{' '}
              of {d.staff} staff in
            </p>
            {d.notMarked > 0 ? (
              <p className="text-sm text-amber-800 mt-1 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 att-breathe" />
                {d.notMarked} not signed in{d.day.today ? ' yet' : ''}
              </p>
            ) : (
              <p className="text-sm text-teal-700 mt-1 flex items-center gap-1">
                <Icon name="task_alt" className="text-[16px]" /> Everyone is marked
              </p>
            )}
            {d.noSignOut > 0 && (
              <p className="text-sm text-violet-800 mt-1 flex items-center gap-1.5">
                <Icon name="logout" className="text-[16px]" />
                {d.noSignOut} never signed out
              </p>
            )}
            <p className="text-xs text-slate-500 mt-3">
              Due {clockTime(d.rules.startTime)} · late after {clockTime(d.rules.lateAfter)}
              {d.rules.autoClose ? ` · day closes ${clockTime(d.rules.closeTime)}` : ''}
            </p>
            {d.termToDate.rate !== null && (
              <p className="text-xs text-slate-500 mt-1">
                {d.term ?? 'This term'} so far: <b className={rateTone(d.termToDate.rate).text}>{d.termToDate.rate}%</b>
              </p>
            )}
          </div>
        </Card>
      </Rise>
      <div className="lg:col-span-2 grid grid-cols-2 xl:grid-cols-4 gap-4">
        {STATUSES.map((s, i) => {
          const m = STATUS_META[s]
          const n = d.counts[s.toLowerCase() as 'present']
          const share = d.staff ? Math.round((n / d.staff) * 100) : null
          return (
            <Rise key={s} i={i + 2}>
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
                  <p className="text-[11px] text-slate-500 mt-1">{share === null ? 'No staff yet' : `${share}% of staff`}</p>
                </div>
              </Card>
            </Rise>
          )
        })}
      </div>
    </div>
  )
}

function MostAbsent({ d, onOpen }: { d: StaffDay; onOpen: (id: string) => void }) {
  return (
    <Card className="h-full">
      <CardHeader icon="person_alert" title={`Most absent or late${d.term ? ` in ${d.term}` : ''}`} subtitle="Absences first, then late arrivals" />
      {d.mostAbsent.length === 0 ? (
        <div className="px-5 py-10 text-center">
          <div className="w-12 h-12 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center mx-auto mb-2">
            <Icon name="celebration" className="text-[24px]" />
          </div>
          <p className="text-sm font-semibold text-slate-900">No absences or late arrivals</p>
          <p className="text-xs text-slate-500 mt-0.5">Nobody has been absent or late this term.</p>
        </div>
      ) : (
        <ul className="divide-y divide-slate-100">
          {d.mostAbsent.map((s, i) => (
            <li key={s.staffId} className="att-rise" style={{ '--d': `${i * 50 + 200}ms` } as CSSProperties}>
              <button type="button" onClick={() => onOpen(s.staffId)} className="w-full px-5 py-3 flex items-center gap-3 text-left hover:bg-slate-50 transition-colors">
                <Initials name={s.name} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900 truncate">{formatPersonName(s.name)}</p>
                  <p className="text-xs text-slate-500 truncate">{s.role ?? 'Staff'}</p>
                </div>
                <div className="text-right shrink-0 text-xs">
                  {s.absent > 0 && <p className="font-bold text-red-700 tabular-nums">{s.absent} absent</p>}
                  {s.late > 0 && <p className="font-semibold text-amber-800 tabular-nums">{s.late} late</p>}
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

type Work = { status: AttendanceStatus | null; in: string; out: string; reason: string; note: string }
type Filter = 'all' | 'none' | 'late' | 'away'

const start = (r: StaffRow): Work => ({ status: r.status, in: r.signInAt ?? '', out: r.signOutAt ?? '', reason: r.reason ?? '', note: '' })
const same = (a: Work, b: Work) => a.status === b.status && a.in === b.in && a.out === b.out && a.reason.trim() === b.reason.trim()

function Register({ d, date, onOpen }: { d: StaffDay; date: string; onOpen: (id: string) => void }) {
  const save = useSaveStaffRegister(date)
  const saved = useMemo(() => Object.fromEntries(d.rows.map((r) => [r.staffId, start(r)])), [d])
  const [work, setWork] = useState<Record<string, Work>>(saved)
  const [filter, setFilter] = useState<Filter>('all')
  const [q, setQ] = useState('')
  const [tried, setTried] = useState(false)
  const [justSaved, setJustSaved] = useState(false)
  const [closing, setClosing] = useState(false)
  useEffect(() => {
    setWork(saved)
    setTried(false)
  }, [saved])

  const editable = d.canEdit
  const nowHm = new Date().toTimeString().slice(0, 5)
  // The server's rule: entries for a past day, typed times, and changes to a staff member's own sign-in say why
  const needsNote = (r: StaffRow) => {
    const w = work[r.staffId]
    const s = saved[r.staffId]
    if (!w || !s || same(w, s)) return false
    const typed = w.status !== null && ['PRESENT', 'LATE'].includes(w.status) && (w.in !== s.in || w.out !== s.out)
    return !d.day.today || typed || (r.status !== null && r.entry !== 'OFFICE')
  }
  const changedIds = d.rows.filter((r) => work[r.staffId] && !same(work[r.staffId], saved[r.staffId]) && work[r.staffId].status !== null).map((r) => r.staffId)
  const unmarked = d.rows.filter((r) => !work[r.staffId]?.status)
  const counts = {
    none: d.rows.filter((r) => !work[r.staffId]?.status).length,
    late: d.rows.filter((r) => work[r.staffId]?.status === 'LATE').length,
    away: d.rows.filter((r) => ['ABSENT', 'EXCUSED'].includes(work[r.staffId]?.status ?? '')).length,
  }
  const rows = d.rows.filter((r) => {
    const s = work[r.staffId]?.status ?? null
    const f = filter === 'all' || (filter === 'none' ? !s : filter === 'late' ? s === 'LATE' : s === 'ABSENT' || s === 'EXCUSED')
    return f && (!q.trim() || `${r.name} ${r.role ?? ''} ${r.staffNumber ?? ''}`.toLowerCase().includes(q.trim().toLowerCase()))
  })
  const pager = usePagination(rows, { pageSize: 20, resetOn: [filter, q] })

  const set = (id: string, patch: Partial<Work>) =>
    setWork((w) => {
      const next = { ...w[id], ...patch }
      // A sign-in time decides present or late, by the school's rule
      if (patch.in !== undefined && patch.in && (next.status === null || next.status === 'PRESENT' || next.status === 'LATE')) {
        next.status = patch.in > d.rules.lateAfter ? 'LATE' : 'PRESENT'
      }
      if (patch.status && !['PRESENT', 'LATE'].includes(patch.status)) {
        next.in = ''
        next.out = ''
      }
      if (patch.status === 'PRESENT') next.reason = ''
      return { ...w, [id]: next }
    })

  const submit = () => {
    setTried(true)
    const bad = changedIds.find((id) => work[id].status === 'EXCUSED' && !work[id].reason.trim())
    if (bad) {
      toast.error(`Give the reason ${formatPersonName(d.rows.find((r) => r.staffId === bad)?.name ?? '')} is excused`)
      return
    }
    const noNote = d.rows.find((r) => changedIds.includes(r.staffId) && needsNote(r) && !work[r.staffId].note.trim())
    if (noNote) {
      toast.error(`Say why ${formatPersonName(noNote.name)}'s attendance is entered by hand`)
      return
    }
    save.mutate(
      changedIds.map((id) => ({
        staffId: id,
        status: work[id].status as AttendanceStatus,
        signInAt: work[id].in || null,
        signOutAt: work[id].out || null,
        reason: work[id].reason.trim() || null,
        note: work[id].note.trim() || null,
      })),
      {
        onSuccess: () => {
          setJustSaved(true)
          setTimeout(() => setJustSaved(false), 1600)
          toast.success(`Staff register saved · ${changedIds.length} change${changedIds.length === 1 ? '' : 's'}`)
        },
        onError: (e) => toast.error(errorText(e, 'The staff register could not be saved')),
      },
    )
  }

  const tabs: [Filter, string][] = [
    ['all', `All ${d.rows.length}`],
    ['none', `Not signed in ${counts.none}`],
    ['late', `Late ${counts.late}`],
    ['away', `Absent or excused ${counts.away}`],
  ]

  return (
    <>
      <Card className="overflow-hidden">
        <CardHeader
          icon="badge"
          title="Staff register"
          subtitle={`${d.day.today ? 'Today' : longDate(d.day.date)} · staff who sign themselves in appear here. Mark the rest.`}
          right={<StatusLegend className="hidden md:flex" />}
        />
        <ClosureStrip d={d} />
        {!editable && d.readOnlyReason && (
          <div className="mx-5 mt-4 rounded-xl bg-amber-50 ring-1 ring-amber-200 px-4 py-3 text-sm text-amber-900 flex items-center gap-2">
            <Icon name="lock" className="text-[18px]" />
            {d.readOnlyReason}
          </div>
        )}
        <div className="px-5 pt-4 flex flex-wrap items-center gap-3">
          <div className="flex p-1 rounded-lg bg-slate-100 text-xs font-semibold">
            {tabs.map(([id, label]) => (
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
              placeholder="Find a staff member"
              className="pl-9 pr-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-sm w-60 focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
            />
          </div>
          {d.canClose && unmarked.length > 0 && (
            <button
              type="button"
              className={`${btn.ghost} ml-auto`}
              disabled={changedIds.length > 0}
              onClick={() => setClosing(true)}
              title={changedIds.length > 0 ? 'Save or undo your changes first' : 'Everyone not signed in or marked becomes absent; staff on leave are excused.'}
            >
              <Icon name="event_busy" className="text-[18px]" />
              Close the day ({unmarked.length} not marked)
            </button>
          )}
        </div>
        <div className="px-5 pt-3">
          <StatusBar counts={countWork(work)} className="h-2" />
        </div>
        {d.rows.length === 0 ? (
          <p className="px-5 py-12 text-center text-sm text-slate-500">No staff at this school yet. Add staff under Staff Management.</p>
        ) : rows.length === 0 ? (
          <p className="px-5 py-12 text-center text-sm text-slate-500">No staff member matches.</p>
        ) : (
          <div className="mt-3 divide-y divide-slate-100 border-t border-slate-100">
            {pager.pageRows.map((r, i) => {
              const w = work[r.staffId] ?? start(r)
              const attended = w.status === null || w.status === 'PRESENT' || w.status === 'LATE'
              const needReason = tried && w.status === 'EXCUSED' && !w.reason.trim()
              const changed = !same(w, saved[r.staffId])
              return (
                <div key={r.staffId} className="att-rise px-5 py-3" style={{ '--d': `${Math.min(i, 15) * 25}ms` } as CSSProperties}>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <span className="relative">
                      <Initials name={r.name} className="w-10 h-10 text-sm" />
                      <span
                        className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full ring-2 ring-white flex items-center justify-center transition-colors"
                        style={{ background: w.status ? STATUS_META[w.status].hex : '#cbd5e1' }}
                        aria-hidden="true"
                      >
                        <Icon name={w.status ? STATUS_META[w.status].icon : 'more_horiz'} className="text-[11px] text-white" />
                      </span>
                    </span>
                    <button type="button" onClick={() => onOpen(r.staffId)} className="min-w-[180px] flex-1 text-left group">
                      <p className="text-sm font-semibold text-slate-900 flex items-center gap-x-2 flex-wrap group-hover:text-blue-700">
                        <span className="truncate">{formatPersonName(r.name)}</span>
                        {r.entry && <SourceTag entry={r.entry} />}
                        {r.enteredLater && (
                          <span
                            className="inline-flex items-center gap-0.5 px-1.5 rounded bg-amber-50 text-amber-800 text-[11px] font-semibold"
                            title={`Entered on ${fmtDateTime(r.updatedAt ?? r.markedAt)}`}
                          >
                            <Icon name="history" className="text-[13px]" />
                            entered later
                          </span>
                        )}
                        {r.onLeave && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 rounded bg-violet-50 text-violet-800 text-[11px] font-semibold" title="Employment status is On leave: excused when the day closes">
                            <Icon name="beach_access" className="text-[13px]" />
                            on leave
                          </span>
                        )}
                        {r.closedBySystem && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 rounded bg-slate-100 text-slate-600 text-[11px] font-semibold" title="Not signed in or marked when the day closed">
                            <Icon name="event_busy" className="text-[13px]" />
                            day closed
                          </span>
                        )}
                        {r.noSignOut && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 rounded bg-amber-50 text-amber-800 text-[11px] font-semibold" title="Signed in but never signed out. Add the time they left if it is known.">
                            <Icon name="logout" className="text-[13px]" />
                            no sign-out
                          </span>
                        )}
                        {changed && <span className="text-[10px] font-bold text-blue-700 uppercase">changed</span>}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        {r.role ?? 'Staff'}
                        {r.staffNumber ? ` · ${r.staffNumber}` : ''}
                        {r.termRate !== null && (
                          <>
                            {' · '}term <span className={rateTone(r.termRate).text}>{r.termRate}%</span>
                          </>
                        )}
                        {r.notMarkedDays > 0 && <span className="text-amber-700">{` · ${r.notMarkedDays} day${r.notMarkedDays === 1 ? '' : 's'} not marked`}</span>}

                      </p>
                    </button>
                    <div className={`flex items-center gap-2 transition-opacity ${attended ? '' : 'opacity-30 pointer-events-none'}`}>
                      <TimeBox label="In" value={w.in} max={d.day.today ? nowHm : undefined} disabled={!editable || !attended} onChange={(v) => set(r.staffId, { in: v })} late={!!w.in && w.in > d.rules.lateAfter} />
                      <TimeBox label="Out" value={w.out} max={d.day.today ? nowHm : undefined} disabled={!editable || !attended || !w.in} onChange={(v) => set(r.staffId, { out: v })} />
                    </div>
                    <StatusToggle value={w.status} disabled={!editable} onChange={(s) => set(r.staffId, { status: s })} />
                  </div>
                  {w.status && w.status !== 'PRESENT' && (editable || w.reason) && (
                    <div className="att-slide pl-14 pt-2">
                      {editable ? (
                        <input
                          value={w.reason}
                          maxLength={300}
                          onChange={(e) => set(r.staffId, { reason: e.target.value })}
                          placeholder={w.status === 'EXCUSED' ? 'Reason (required), e.g. sick leave approved' : w.status === 'LATE' ? 'Reason for lateness (optional)' : 'Reason if known (optional)'}
                          className={`w-full max-w-xl px-3 py-1.5 rounded-lg text-sm border focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 ${
                            needReason ? 'border-red-400 bg-red-50' : 'border-slate-200 bg-slate-50'
                          }`}
                        />
                      ) : (
                        <p className="text-xs text-slate-600">“{w.reason}”</p>
                      )}
                    </div>
                  )}
                  {editable && needsNote(r) && (
                    <div className="att-slide pl-14 pt-2">
                      <input
                        value={w.note}
                        maxLength={300}
                        onChange={(e) => set(r.staffId, { note: e.target.value })}
                        placeholder="Why is this entered by hand? (required) e.g. forgot to sign in, seen at assembly 7:45"
                        className={`w-full max-w-xl px-3 py-1.5 rounded-lg text-sm border focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 ${
                          tried && !w.note.trim() ? 'border-red-400 bg-red-50' : 'border-blue-200 bg-blue-50/40'
                        }`}
                      />
                    </div>
                  )}
                  {(r.markedBy || r.updatedBy) && r.entry !== 'SELF' && (
                    <p className="pl-14 pt-1 text-[11px] text-slate-400">
                      {r.entry === 'REQUEST' ? 'Approved by' : 'Marked by'} {formatPersonName(r.updatedBy ?? r.markedBy ?? '')}
                      {r.updatedBy && r.markedBy && r.updatedBy !== r.markedBy && r.entry !== 'REQUEST' ? ` · first marked by ${formatPersonName(r.markedBy)}` : ''}
                      {r.entryNote ? ` · “${r.entryNote}”` : ''}
                    </p>
                  )}
                  {r.entry === 'SELF' && r.updatedBy && (
                    <p className="pl-14 pt-1 text-[11px] text-slate-400">
                      Corrected by {formatPersonName(r.updatedBy)}
                      {r.entryNote ? ` · “${r.entryNote}”` : ''}
                    </p>
                  )}
                </div>
              )
            })}
          </div>
        )}
        <TablePager pager={pager} noun="staff" />
      </Card>
      {closing && <CloseDayDialog d={d} date={date} unmarked={unmarked} onClose={() => setClosing(false)} />}

      {editable && (changedIds.length > 0 || justSaved) && <div className="h-36" />}
      {editable && (
        <div className={`fixed bottom-0 left-72 right-0 z-30 transition-transform duration-300 ease-out ${changedIds.length || justSaved ? 'translate-y-0' : 'translate-y-full'}`}>
          <div className="mx-8 mb-24 rounded-2xl bg-slate-900 text-white shadow-2xl px-5 py-3 flex items-center gap-4">
            <Icon name="edit_note" className="text-[22px] text-blue-300" />
            <p className="text-sm flex-1">
              {justSaved ? (
                <span className="font-semibold">Saved</span>
              ) : (
                <>
                  <b>
                    {changedIds.length} change{changedIds.length === 1 ? '' : 's'}
                  </b>{' '}
                  not saved yet
                </>
              )}
            </p>
            {changedIds.length > 0 && !justSaved && (
              <button type="button" className="px-3 py-2 rounded-lg text-sm font-semibold text-slate-300 hover:text-white hover:bg-white/10" onClick={() => setWork(saved)}>
                Undo
              </button>
            )}
            <button
              type="button"
              disabled={save.isPending || justSaved}
              onClick={submit}
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-sm font-bold flex items-center gap-2 transition-colors disabled:opacity-70"
            >
              {justSaved ? (
                <Icon name="check_circle" className="text-[20px] att-pop" />
              ) : save.isPending ? (
                <span className="w-4 h-4 rounded-full border-2 border-white/40 border-t-white animate-spin" />
              ) : (
                <Icon name="save" className="text-[18px]" />
              )}
              {justSaved ? 'Saved' : 'Save register'}
            </button>
          </div>
        </div>
      )}
    </>
  )
}

/** Whether the day is closed, or when it will close. */
function ClosureStrip({ d }: { d: StaffDay }) {
  const c = d.closure
  if (c) {
    return (
      <div className="mx-5 mt-4 rounded-xl bg-slate-50 ring-1 ring-slate-200 px-4 py-3 text-sm text-slate-700 flex items-center gap-2 att-slide">
        <Icon name="event_busy" className="text-[18px] text-slate-500" />
        <span>
          <b className="text-slate-900">Day closed</b> {c.automatic ? `by itself at ${clockTime(d.rules.closeTime)}` : `by ${formatPersonName(c.closedBy ?? '')}`}
          {' · '}
          {c.absent} not signed in marked absent{c.excused ? `, ${c.excused} on leave excused` : ''}. Marks can still be corrected, saying why.
        </span>
      </div>
    )
  }
  if (!d.day.today || !d.rules.autoClose || d.notMarked === 0) return null
  return (
    <div className="mx-5 mt-4 rounded-xl bg-blue-50/60 ring-1 ring-blue-100 px-4 py-3 text-sm text-blue-900 flex items-center gap-2">
      <Icon name="schedule" className="text-[18px]" />
      At {clockTime(d.rules.closeTime)} the day closes by itself: {d.notMarked - d.onLeave > 0 ? `${d.notMarked - d.onLeave} not signed in will be marked absent` : 'nobody will be marked absent'}
      {d.onLeave > 0 ? `, ${d.onLeave} on leave excused` : ''}.
    </div>
  )
}

function CloseDayDialog({ d, date, unmarked, onClose }: { d: StaffDay; date: string; unmarked: StaffRow[]; onClose: () => void }) {
  const close = useCloseStaffDay(date)
  const leave = unmarked.filter((r) => r.onLeave)
  const absent = unmarked.length - leave.length
  return (
    <Dialog
      title={`Close ${d.day.today ? 'today' : longDate(d.day.date)}`}
      icon="event_busy"
      tone="amber"
      onClose={onClose}
      footer={
        <>
          <button type="button" className={btn.secondary} onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className={btn.primary}
            disabled={close.isPending}
            onClick={() =>
              close.mutate(undefined, {
                onSuccess: (r) => {
                  toast.success(`Day closed · ${r.absent} absent${r.excused ? `, ${r.excused} excused (on leave)` : ''}`)
                  onClose()
                },
                onError: (e) => toast.error(errorText(e, 'The day could not be closed')),
              })
            }
          >
            <Icon name="event_busy" className="text-[18px]" />
            Close the day
          </button>
        </>
      }
    >
      <p className="text-sm text-slate-700">
        Everyone not signed in or marked is marked for the day. This goes in the audit log, and any mark can still be corrected afterwards.
      </p>
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-red-50 ring-1 ring-red-100 p-3">
          <p className="text-2xl font-bold text-red-700">{absent}</p>
          <p className="text-xs text-red-800">marked absent</p>
        </div>
        <div className="rounded-xl bg-violet-50 ring-1 ring-violet-100 p-3">
          <p className="text-2xl font-bold text-violet-700">{leave.length}</p>
          <p className="text-xs text-violet-800">on leave, marked excused</p>
        </div>
      </div>
      {unmarked.length > 0 && (
        <p className="text-xs text-slate-500">
          {unmarked
            .slice(0, 8)
            .map((r) => formatPersonName(r.name))
            .join(', ')}
          {unmarked.length > 8 ? ` and ${unmarked.length - 8} more` : ''}
        </p>
      )}
    </Dialog>
  )
}

function countWork(work: Record<string, Work>): Counts {
  const c = { present: 0, late: 0, absent: 0, excused: 0 }
  Object.values(work).forEach((w) => w.status && (c[w.status.toLowerCase() as keyof typeof c] += 1))
  const marked = c.present + c.late + c.absent + c.excused
  return { ...c, marked, rate: marked ? Math.round(((c.present + c.late) * 100) / marked) : null }
}

function TimeBox({ label, value, disabled, onChange, late, max }: { label: string; value: string; disabled: boolean; onChange: (v: string) => void; late?: boolean; max?: string }) {
  return (
    <label className="flex items-center gap-1.5">
      <span className="text-[10px] font-bold text-slate-400 uppercase w-6 text-right">{label}</span>
      <input
        type="time"
        value={value}
        max={max}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className={`w-[104px] px-2 py-1.5 rounded-lg text-sm tabular-nums border focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 disabled:bg-slate-50 disabled:text-slate-400 ${
          late ? 'border-amber-300 bg-amber-50 text-amber-900' : 'border-slate-200 bg-white'
        }`}
      />
    </label>
  )
}

function SettingsCard() {
  const { data: s } = useStaffSettings(true)
  const save = useSaveStaffSettings()
  const [startTime, setStart] = useState<string | null>(null)
  const [grace, setGrace] = useState<string | null>(null)
  const [self, setSelf] = useState<boolean | null>(null)
  const [days, setDays] = useState<string | null>(null)
  const [closeAt, setCloseAt] = useState<string | null>(null)
  const [auto, setAuto] = useState<boolean | null>(null)
  if (!s) return null
  const ct = closeAt ?? s.closeTime
  const ac = auto ?? s.autoClose
  const st = startTime ?? s.startTime
  const g = grace ?? String(s.graceMinutes)
  const sf = self ?? s.selfSignIn
  const ed = days ?? String(s.editDays)
  const dirty = st !== s.startTime || Number(g) !== s.graceMinutes || sf !== s.selfSignIn || Number(ed) !== s.editDays || ct !== s.closeTime || ac !== s.autoClose
  const valid = /^\d{2}:\d{2}$/.test(st) && /^\d+$/.test(g) && Number(g) <= 120 && /^\d+$/.test(ed) && Number(ed) <= 60
  const lateAfter = valid ? (() => {
    const [h, m] = st.split(':').map(Number)
    const t = h * 60 + m + Number(g)
    return `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`
  })() : null
  const closeOk = /^\d{2}:\d{2}$/.test(ct) && !!lateAfter && ct > lateAfter
  const formOk = valid && closeOk
  const reset = () => {
    setStart(null)
    setGrace(null)
    setSelf(null)
    setDays(null)
    setCloseAt(null)
    setAuto(null)
  }
  return (
    <Card>
      <CardHeader icon="tune" title="Staff attendance settings" subtitle={s.updatedBy ? `Last changed by ${formatPersonName(s.updatedBy)}` : 'School Admin only'} />
      <div className="p-5 grid md:grid-cols-2 xl:grid-cols-3 gap-5">
        <div>
          <label className="block text-sm font-semibold text-slate-900">Staff are due at</label>
          <input
            type="time"
            value={st}
            onChange={(e) => setStart(e.target.value)}
            className="mt-1.5 w-32 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
          />
        </div>
        <div>
          <label className="block text-sm font-semibold text-slate-900">Grace minutes</label>
          <div className="flex items-center gap-2 mt-1.5">
            <input
              value={g}
              onChange={(e) => setGrace(e.target.value.replace(/\D/g, '').slice(0, 3))}
              inputMode="numeric"
              className="w-20 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-sm text-right tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
            />
            <span className="text-sm text-slate-600">{lateAfter ? `late after ${clockTime(lateAfter)}` : 'at most 120'}</span>
          </div>
        </div>
        <div>
          <label className="block text-sm font-semibold text-slate-900">Back-fill window</label>
          <div className="flex items-center gap-2 mt-1.5">
            <input
              value={ed}
              onChange={(e) => setDays(e.target.value.replace(/\D/g, '').slice(0, 2))}
              inputMode="numeric"
              className="w-20 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-sm text-right tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
            />
            <span className="text-sm text-slate-600">days</span>
          </div>
          <p className="text-xs text-slate-500 mt-1">How far back Head Teachers and Principals can mark staff, and staff can ask for a correction. The School Admin can go back any day.</p>
        </div>
        <label className="flex items-start gap-3 cursor-pointer">
          <button
            type="button"
            role="switch"
            aria-checked={sf}
            onClick={() => setSelf(!sf)}
            className={`mt-0.5 w-10 h-6 rounded-full relative transition-colors shrink-0 ${sf ? 'bg-blue-600' : 'bg-slate-300'}`}
          >
            <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ${sf ? 'left-[18px]' : 'left-0.5'}`} />
          </button>
          <span>
            <span className="block text-sm font-semibold text-slate-900">Staff sign themselves in</span>
            <span className="block text-xs text-slate-500">When off, only the School Admin, Head Teacher or Principal mark the staff register.</span>
          </span>
        </label>
        <div>
          <label className="block text-sm font-semibold text-slate-900">The day closes at</label>
          <input
            type="time"
            value={ct}
            onChange={(e) => setCloseAt(e.target.value)}
            className={`mt-1.5 w-32 px-3 py-2 rounded-lg border text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 ${
              closeOk ? 'bg-slate-50 border-slate-200' : 'bg-red-50 border-red-400'
            }`}
          />
          <p className={`text-xs mt-1 ${closeOk ? 'text-slate-500' : 'text-red-700'}`}>
            {closeOk ? 'Staff not signed in or marked by then are absent; staff on leave are excused.' : `Must be after staff are late${lateAfter ? ` (${clockTime(lateAfter)})` : ''}.`}
          </p>
        </div>
        <label className="flex items-start gap-3 cursor-pointer">
          <button
            type="button"
            role="switch"
            aria-checked={ac}
            onClick={() => setAuto(!ac)}
            className={`mt-0.5 w-10 h-6 rounded-full relative transition-colors shrink-0 ${ac ? 'bg-blue-600' : 'bg-slate-300'}`}
          >
            <span className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ${ac ? 'left-[18px]' : 'left-0.5'}`} />
          </button>
          <span>
            <span className="block text-sm font-semibold text-slate-900">Close the day by itself</span>
            <span className="block text-xs text-slate-500">
              When off, a supervisor closes each day with "Close the day" on the register. Days left open are not counted, so absences don't show.
            </span>
          </span>
        </label>
      </div>
      {dirty && (
        <div className="px-5 py-3 border-t border-slate-100 flex justify-end gap-2 att-slide">
          <button type="button" className={btn.ghost} onClick={reset}>
            Undo
          </button>
          <button
            type="button"
            className={btn.primary}
            disabled={!formOk || save.isPending}
            onClick={() =>
              save.mutate(
                { startTime: st, graceMinutes: Number(g), selfSignIn: sf, editDays: Number(ed), closeTime: ct, autoClose: ac },
                {
                  onSuccess: () => {
                    toast.success('Staff attendance settings saved')
                    reset()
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

// ---- How a record was made, correction requests -------------------------------------------

const SOURCE_ICON: Record<EntrySource, string> = { SELF: 'touch_app', OFFICE: 'edit_note', REQUEST: 'assignment_turned_in' }

function SourceTag({ entry }: { entry: EntrySource }) {
  return (
    <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-slate-400" title={ENTRY_LABEL[entry]}>
      <Icon name={SOURCE_ICON[entry]} className="text-[13px]" />
      {entry === 'SELF' ? 'self' : entry === 'OFFICE' ? 'by hand' : 'on request'}
    </span>
  )
}

const REQUEST_META: Record<RequestStatus, { label: string; cls: string }> = {
  PENDING: { label: 'Waiting', cls: 'bg-amber-50 text-amber-800' },
  APPROVED: { label: 'Approved', cls: 'bg-teal-50 text-teal-800' },
  REJECTED: { label: 'Rejected', cls: 'bg-red-50 text-red-700' },
  WITHDRAWN: { label: 'Withdrawn', cls: 'bg-slate-100 text-slate-600' },
}

/** Staff: ask for a day to be corrected, within the back-fill window. */
function CorrectionDialog({ me, onClose }: { me: MyAttendance; onClose: () => void }) {
  const ask = useRequestCorrection()
  const today = isoDate(new Date())
  const earliest = (() => {
    const x = new Date()
    x.setDate(x.getDate() - me.rules.editDays)
    return isoDate(x)
  })()
  const [date, setDate] = useState(today)
  const [inAt, setIn] = useState('')
  const [outAt, setOut] = useState('')
  const [reason, setReason] = useState('')
  const [tried, setTried] = useState(false)
  const current = date === today ? me.today : me.marks.find((m) => m.date === date) ?? null
  const valid = !!date && !!inAt && reason.trim().length > 0 && (!outAt || outAt > inAt)
  const submit = () => {
    setTried(true)
    if (!valid) return
    ask.mutate(
      { date, signInAt: inAt, signOutAt: outAt || null, reason: reason.trim() },
      {
        onSuccess: () => {
          toast.success('Request sent. A supervisor will answer it.')
          onClose()
        },
        onError: (e) => toast.error(errorText(e)),
      },
    )
  }
  return (
    <Dialog
      title="Ask for a correction"
      icon="edit_calendar"
      onClose={onClose}
      footer={
        <>
          <button type="button" className={btn.secondary} onClick={onClose}>
            Cancel
          </button>
          <button type="button" className={btn.primary} disabled={ask.isPending} onClick={submit}>
            <Icon name="send" className="text-[18px]" />
            Send request
          </button>
        </>
      }
    >
      <p className="text-sm text-slate-600">
        The School Admin, Head Teacher or Principal checks it. When approved, your record for the day is set from it, marked “corrected on request”. You can ask for
        up to {me.rules.editDays} day{me.rules.editDays === 1 ? '' : 's'} back.
      </p>
      <div className="grid sm:grid-cols-3 gap-4">
        <div>
          <label className={labelCls}>Day</label>
          <input type="date" value={date} min={earliest} max={today} onChange={(e) => setDate(e.target.value)} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>Time you arrived</label>
          <input type="time" value={inAt} onChange={(e) => setIn(e.target.value)} className={`${inputCls} ${tried && !inAt ? 'border-red-400 bg-red-50' : ''}`} />
        </div>
        <div>
          <label className={labelCls}>Time you left (optional)</label>
          <input type="time" value={outAt} onChange={(e) => setOut(e.target.value)} className={`${inputCls} ${tried && outAt && outAt <= inAt ? 'border-red-400 bg-red-50' : ''}`} />
        </div>
      </div>
      <p className="text-xs text-slate-500 -mt-2">
        On record for that day: {current ? `${STATUS_META[current.status].label}${current.signInAt ? `, in ${clockTime(current.signInAt)}` : ''}` : 'nothing yet'}.
        {inAt && ` Arriving at ${clockTime(inAt)} counts as ${inAt > me.rules.lateAfter ? 'late' : 'on time'}.`}
      </p>
      <div>
        <label className={labelCls}>What happened</label>
        <textarea
          value={reason}
          maxLength={300}
          rows={3}
          onChange={(e) => setReason(e.target.value)}
          placeholder="e.g. My phone was off and I forgot to sign in. I was at the staff briefing at 7:30."
          className={`${inputCls} ${tried && !reason.trim() ? 'border-red-400 bg-red-50' : ''}`}
        />
      </div>
    </Dialog>
  )
}

/** Staff: my recent requests and their answers. */
function MyRequests({ me }: { me: MyAttendance }) {
  const withdraw = useWithdrawRequest()
  return (
    <Rise i={1}>
      <Card>
        <CardHeader icon="edit_calendar" title="My correction requests" subtitle="The latest 20, newest first" />
        <ul className="divide-y divide-slate-100">
          {me.requests.map((r) => (
            <li key={r.id} className="px-5 py-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
              <span className="w-24 shrink-0">
                <Pill cls={REQUEST_META[r.status].cls}>{REQUEST_META[r.status].label}</Pill>
              </span>
              <span className="w-32 shrink-0 text-slate-800">{shortDay(r.date)}</span>
              <span className="text-slate-600 tabular-nums">
                in {clockTime(r.signInAt)}
                {r.signOutAt ? `, out ${clockTime(r.signOutAt)}` : ''}
              </span>
              <span className="text-slate-500 truncate flex-1 min-w-[160px]">“{r.reason}”</span>
              {r.decisionNote && (
                <span className="text-xs text-slate-500 w-full pl-28">
                  {formatPersonName(r.decidedBy ?? '')}: “{r.decisionNote}”
                </span>
              )}
              {r.status === 'PENDING' && (
                <button
                  type="button"
                  className={btn.ghost}
                  disabled={withdraw.isPending}
                  onClick={() => withdraw.mutate(r.id, { onSuccess: () => toast.success('Request withdrawn'), onError: (e) => toast.error(errorText(e)) })}
                >
                  Withdraw
                </button>
              )}
            </li>
          ))}
        </ul>
      </Card>
    </Rise>
  )
}

/** Supervisors: requests waiting for an answer. Approving sets the day from the request. */
function RequestsCard({ onOpen }: { onOpen: (id: string) => void }) {
  const { data } = usePendingRequests(true)
  const answer = useAnswerRequest()
  const [rejecting, setRejecting] = useState<string | null>(null)
  const [note, setNote] = useState('')
  if (!data || data.length === 0) return null
  const go = (r: CorrectionRequest, approve: boolean) =>
    answer.mutate(
      { id: r.id, approve, note: approve ? null : note.trim() || null },
      {
        onSuccess: () => {
          toast.success(approve ? `${formatPersonName(r.staffName)}'s day is corrected` : 'Request rejected')
          setRejecting(null)
          setNote('')
        },
        onError: (e) => toast.error(errorText(e)),
      },
    )
  return (
    <Rise>
      <Card className="ring-amber-200">
        <CardHeader icon="edit_calendar" title={`Correction requests · ${data.length} waiting`} subtitle="Staff who forgot to sign in or have a wrong time. Approving sets their day from the request." />
        <ul className="divide-y divide-slate-100">
          {data.map((r) => (
            <li key={r.id} className="px-5 py-4 flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <Initials name={r.staffName} />
                <button type="button" onClick={() => onOpen(r.staffId)} className="text-left min-w-[160px] flex-1 group">
                  <p className="text-sm font-semibold text-slate-900 group-hover:text-blue-700">{formatPersonName(r.staffName)}</p>
                  <p className="text-xs text-slate-500">
                    {r.role ?? 'Staff'} · asked {fmtDateTime(r.requestedAt)}
                  </p>
                </button>
                <div className="text-sm">
                  <p className="font-semibold text-slate-900">{shortDay(r.date)}</p>
                  <p className="text-xs text-slate-500">
                    Now: {r.current ? `${STATUS_META[r.current.status].label}${r.current.signInAt ? ` in ${clockTime(r.current.signInAt)}` : ''}` : 'nothing on record'}
                  </p>
                </div>
                <Icon name="arrow_forward" className="text-[18px] text-slate-400" />
                <div className="text-sm">
                  <p className="font-semibold text-slate-900 tabular-nums">
                    in {clockTime(r.signInAt)}
                    {r.signOutAt ? `, out ${clockTime(r.signOutAt)}` : ''}
                  </p>
                  <p className="text-xs text-slate-500">asked for</p>
                </div>
                <div className="flex gap-2 ml-auto">
                  <button type="button" className={btn.ghost} onClick={() => setRejecting(rejecting === r.id ? null : r.id)}>
                    Reject
                  </button>
                  <button type="button" className={btn.primary} disabled={answer.isPending} onClick={() => go(r, true)}>
                    <Icon name="check" className="text-[18px]" />
                    Approve
                  </button>
                </div>
              </div>
              <p className="text-sm text-slate-600 pl-12">“{r.reason}”</p>
              {rejecting === r.id && (
                <div className="pl-12 flex gap-2 att-slide">
                  <input
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    maxLength={300}
                    placeholder="Why is it rejected? The staff member will see this. (required)"
                    className="flex-1 max-w-xl px-3 py-1.5 rounded-lg text-sm border border-slate-200 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
                  />
                  <button type="button" className={btn.warn} disabled={!note.trim() || answer.isPending} onClick={() => go(r, false)}>
                    Reject request
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </Card>
    </Rise>
  )
}
