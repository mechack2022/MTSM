// ============================================================================
// SCHOOL OVERVIEW - HEAD TEACHER, PRINCIPAL
// ============================================================================
// The school's day at a glance: their own sign-in, learner attendance and the
// registers still to take, staff attendance and correction requests waiting,
// the learners missing most this term, and where the term is.
// Data: /attendance/students/overview, /attendance/staff/register, /teacher/me
// ============================================================================

import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/store'
import { useAttendanceOverview } from '@/hooks/use-attendance'
import { useMyAttendance, useStaffDay } from '@/hooks/use-staff-attendance'
import { useTeacherHome } from '@/hooks/use-teacher'
import { errorText } from '@/lib/admissions/meta'
import { isoDate, longDate, rateTone, type Counts } from '@/lib/attendance/meta'
import { formatPersonName } from '@/lib/format-name'
import { MyDay } from '@/pages/staff-attendance'
import { TermCard } from '@/pages/teacher-home'
import { AttendanceShell, Card, CardHeader, ClosedDay, CountUp, Icon, RateRing, Rise, StatusBar, StatusLegend, btn } from '@/components/attendance/ui'

const ROLE_LABEL: Record<string, string> = { HEAD_TEACHER: 'Head Teacher', PRINCIPAL: 'Principal' }

export default function SchoolOverviewPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const today = isoDate(new Date())
  const learners = useAttendanceOverview(today)
  const staff = useStaffDay(today, true)
  const me = useMyAttendance()
  const home = useTeacherHome()
  const o = learners.data
  const s = staff.data
  const h = home.data
  const toTake = (o?.arms ?? []).filter((a) => !a.taken && a.students > 0)
  const first = h?.profile?.firstName

  return (
    <AttendanceShell
      title={first ? `${greeting()}, ${formatPersonName(first)}` : 'School overview'}
      subtitle={`${ROLE_LABEL[(user?.roleName ?? '').toUpperCase()] ?? 'School leadership'} · ${longDate(today)}${h?.term ? ` · ${h.term.term}` : ''}`}
      crumbs={[{ label: 'School overview' }]}
    >
      {me.data?.staffId && <MyDay me={me.data} />}
      {o && !o.day.schoolDay && <ClosedDay day={o.day} />}

      {learners.isLoading && !o ? (
        <div className="h-72 rounded-xl bg-slate-200/60 animate-pulse" />
      ) : learners.error || !o ? (
        <Card className="p-6 text-sm text-red-700">{errorText(learners.error, 'The school overview could not be loaded.')}</Card>
      ) : (
        <>
          {o.day.schoolDay && (
            <div className="grid lg:grid-cols-2 gap-6">
              <Rise i={1}>
                <DayCard
                  icon="co_present"
                  title="Learners today"
                  counts={o.today}
                  people={o.students}
                  noun="learners"
                  note={`${o.armsTaken} of ${o.arms.length} register${o.arms.length === 1 ? '' : 's'} taken`}
                  warn={toTake.length > 0}
                  termRate={o.termToDate.rate}
                  onOpen={() => navigate('/student-attendance')}
                />
              </Rise>
              <Rise i={2}>
                {s ? (
                  <DayCard
                    icon="badge"
                    title="Staff today"
                    counts={s.counts}
                    people={s.staff}
                    noun="staff"
                    note={s.notMarked > 0 ? `${s.notMarked} not signed in yet` : 'Everyone is accounted for'}
                    warn={s.notMarked > 0}
                    termRate={s.termToDate.rate}
                    onOpen={() => navigate('/staff-attendance')}
                  />
                ) : (
                  <div className="h-full min-h-[220px] rounded-xl bg-slate-200/60 animate-pulse" />
                )}
              </Rise>
            </div>
          )}

          <div className="grid lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              <Rise i={3}>
                <Card>
                  <CardHeader icon="checklist" title="Waiting for you" subtitle="What still needs doing today" />
                  <ul className="divide-y divide-slate-100">
                    {(s?.pendingRequests ?? 0) > 0 && (
                      <Todo
                        icon="edit_calendar"
                        text={`${s!.pendingRequests} staff correction request${s!.pendingRequests === 1 ? '' : 's'} to answer`}
                        action="Answer"
                        onClick={() => navigate('/staff-attendance')}
                      />
                    )}
                    {o.day.schoolDay &&
                      toTake.map((a) => (
                        <Todo
                          key={a.armId}
                          icon="fact_check"
                          text={`${a.name}: register not taken${a.classTeacher ? ` (${formatPersonName(a.classTeacher)})` : ' · no class teacher set'}`}
                          action="Open"
                          onClick={() => navigate(`/student-attendance/register/${a.armId}`)}
                        />
                      ))}
                    {(s?.pendingRequests ?? 0) === 0 && (!o.day.schoolDay || toTake.length === 0) && (
                      <li className="px-5 py-8 flex flex-col items-center text-center">
                        <div className="att-pop w-12 h-12 rounded-full bg-teal-50 text-teal-700 flex items-center justify-center mb-2">
                          <Icon name="task_alt" className="text-[26px]" />
                        </div>
                        <p className="text-sm font-semibold text-slate-900">Nothing is waiting</p>
                        <p className="text-xs text-slate-500">Every register is taken and no request needs an answer.</p>
                      </li>
                    )}
                  </ul>
                </Card>
              </Rise>
              <Rise i={4}>
                <Card>
                  <CardHeader icon="person_alert" title={`Learners missing most${o.term ? ` in ${o.term}` : ''}`} subtitle="Absences first. Open the learner attendance page for the full list." />
                  {o.mostAbsent.length === 0 ? (
                    <p className="px-5 py-8 text-center text-sm text-slate-500">No absences this term.</p>
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {o.mostAbsent.slice(0, 6).map((f) => (
                        <li key={f.studentId} className="px-5 py-3 flex items-center gap-4 text-sm">
                          <span className="flex-1 min-w-0">
                            <span className="font-semibold text-slate-900">{formatPersonName(f.name)}</span>
                            <span className="text-slate-500"> · {f.arm ?? f.admissionNumber}</span>
                          </span>
                          <span className="text-slate-700 tabular-nums">{f.absent} absent</span>
                          <span className={`w-12 text-right font-semibold tabular-nums ${rateTone(f.rate).text}`}>{f.rate === null ? '–' : `${f.rate}%`}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
              </Rise>
            </div>
            <div className="space-y-6">
              {h?.term && (
                <Rise i={3}>
                  <TermCard t={h.term} />
                </Rise>
              )}
              {h && h.classes.length > 0 && (
                <Rise i={4}>
                  <Card>
                    <CardHeader icon="groups" title="My class" />
                    <ul className="divide-y divide-slate-100">
                      {h.classes.map((c) => (
                        <li key={c.armId} className="px-5 py-3 flex items-center gap-3 text-sm">
                          <span className="flex-1 font-semibold text-slate-900">{c.name}</span>
                          <button type="button" className={btn.ghost} onClick={() => navigate(`/teacher/classes/${c.armId}`)}>
                            Learners
                          </button>
                        </li>
                      ))}
                    </ul>
                  </Card>
                </Rise>
              )}
            </div>
          </div>
        </>
      )}
    </AttendanceShell>
  )
}

const greeting = () => {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 16 ? 'Good afternoon' : 'Good evening'
}

function DayCard(p: {
  icon: string
  title: string
  counts: Counts
  people: number
  noun: string
  note: string
  warn: boolean
  termRate: number | null
  onOpen: () => void
}) {
  const c = p.counts
  return (
    <Card className="h-full">
      <CardHeader
        icon={p.icon}
        title={p.title}
        right={
          <button type="button" className={btn.ghost} onClick={p.onOpen}>
            Open
            <Icon name="arrow_forward" className="text-[16px]" />
          </button>
        }
      />
      <div className="p-5 flex items-center gap-6">
        <RateRing rate={c.rate} size={96} stroke={8}>
          <span className={`text-xl font-bold tabular-nums ${rateTone(c.rate).text}`}>{c.rate === null ? '–' : <CountUp value={c.rate} suffix="%" />}</span>
        </RateRing>
        <div className="flex-1 min-w-0 space-y-2">
          <p className="text-sm text-slate-600">
            <b className="text-slate-900 text-lg tabular-nums">{c.present + c.late}</b> of {p.people} {p.noun} in
          </p>
          <StatusBar counts={c} />
          <p className="text-xs text-slate-500 tabular-nums">
            {c.present} on time · {c.late} late · {c.absent} absent · {c.excused} excused
          </p>
          <p className={`text-xs ${p.warn ? 'text-amber-700 font-semibold' : 'text-slate-500'}`}>{p.note}</p>
        </div>
      </div>
      <div className="px-5 pb-4 flex items-center justify-between text-xs text-slate-500">
        <StatusLegend />
        <span>
          Term so far: <b className={rateTone(p.termRate).text}>{p.termRate === null ? '–' : `${p.termRate}%`}</b>
        </span>
      </div>
    </Card>
  )
}

function Todo({ icon, text, action, onClick }: { icon: string; text: string; action: string; onClick: () => void }) {
  return (
    <li className="att-slide px-5 py-3 flex items-center gap-3">
      <span className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
        <Icon name={icon} className="text-[18px]" />
      </span>
      <span className="text-sm text-slate-800 flex-1">{text}</span>
      <button type="button" className={btn.ghost} onClick={onClick}>
        {action}
      </button>
    </li>
  )
}
