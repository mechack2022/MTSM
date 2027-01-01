// ============================================================================
// TEACHER - TODAY
// ============================================================================
// The teacher's home: sign in, the classes they lead (today's register and the
// term's rate), what is left to do today, and where the term is.
// Data: /api/v1/teacher/me, /attendance/staff/me, /attendance/students/overview
// ============================================================================

import { useNavigate } from 'react-router-dom'
import { useTeacherHome } from '@/hooks/use-teacher'
import { useMyAttendance } from '@/hooks/use-staff-attendance'
import { useAttendanceOverview } from '@/hooks/use-attendance'
import { useMeetings } from '@/hooks/use-meetings'
import { clock } from '@/lib/meetings/types'
import { SECTION_LABEL, errorText } from '@/lib/admissions/meta'
import { isoDate, longDate, rateTone, shortDay, type ArmCard } from '@/lib/attendance/meta'
import type { TermInfo } from '@/lib/teacher/types'
import { formatPersonName } from '@/lib/format-name'
import { MyDay } from '@/pages/staff-attendance'
import { AttendanceShell, Card, CardHeader, ClosedDay, CountUp, EmptyState, Icon, RateRing, Rise, StatusBar, btn } from '@/components/attendance/ui'

const greeting = () => {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 16 ? 'Good afternoon' : 'Good evening'
}

export default function TeacherHomePage() {
  const navigate = useNavigate()
  const today = isoDate(new Date())
  const home = useTeacherHome()
  const me = useMyAttendance()
  const h = home.data
  const leads = (h?.classes.length ?? 0) > 0
  const overview = useAttendanceOverview(today)
  const meetings = (useMeetings().data ?? []).filter((m) => m.mine)
  const arms = leads ? overview.data?.arms ?? [] : []

  const todo: { icon: string; text: string; action?: () => void; label?: string }[] = []
  if (me.data?.canSignIn) todo.push({ icon: 'login', text: 'Sign in for today', action: () => window.scrollTo({ top: 0, behavior: 'smooth' }), label: 'Sign in' })
  if (h?.today.schoolDay)
    for (const a of arms)
      if (!a.taken && a.students > 0)
        todo.push({ icon: 'fact_check', text: `Take today's register for ${a.name}`, action: () => navigate(`/student-attendance/register/${a.armId}`), label: 'Take register' })
  const waiting = me.data?.requests.filter((r) => r.status === 'PENDING').length ?? 0
  if (waiting > 0) todo.push({ icon: 'hourglass_top', text: `${waiting} correction request${waiting === 1 ? '' : 's'} waiting for an answer`, action: () => navigate('/staff-attendance'), label: 'View' })
  const asked = meetings.filter((m) => m.status === 'REQUESTED').length
  if (asked > 0) todo.push({ icon: 'event', text: `${asked} parent${asked === 1 ? ' asks' : 's ask'} to meet you`, action: () => navigate('/meetings'), label: 'Answer' })
  for (const m of meetings)
    if (m.status === 'CONFIRMED' && m.date === today)
      todo.push({ icon: 'groups', text: `Meet ${formatPersonName(m.parent)} at ${clock(m.time)}`, action: () => navigate(`/meetings?open=${m.id}`), label: 'View' })

  return (
    <AttendanceShell
      title={h?.profile ? `${greeting()}, ${formatPersonName(h.profile.firstName)}` : greeting()}
      subtitle={`${longDate(today)}${h?.term ? ` · ${h.term.term}${h.term.session ? `, ${h.term.session}` : ''}` : ''}`}
      crumbs={[{ label: 'Today' }]}
    >
      {home.isLoading ? (
        <div className="h-96 rounded-xl bg-slate-200/60 animate-pulse" />
      ) : home.error || !h ? (
        <Card className="p-6 text-sm text-red-700">{errorText(home.error, 'Your page could not be loaded.')}</Card>
      ) : !h.profile ? (
        <Card>
          <EmptyState
            icon="badge"
            title="Your login is not linked to a staff record"
            body="Ask the School Admin to add you in the Staff Directory with this email address, then sign in again."
          />
        </Card>
      ) : (
        <>
          {me.data && <MyDay me={me.data} />}
          {!h.today.schoolDay && <ClosedDay day={h.today} />}

          <div className="grid lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              <Rise i={1}>
                <Card>
                  <CardHeader
                    icon="groups"
                    title={leads ? (h.classes.length === 1 ? 'My class' : 'My classes') : 'My class'}
                    subtitle={leads ? "Today's register and this term's attendance" : undefined}
                  />
                  {!leads ? (
                    <EmptyState
                      icon="co_present"
                      title="You are not class teacher of a class yet"
                      body="When the School Admin makes you class teacher of a class arm, it shows here with its register and learners."
                    />
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {h.classes.map((c, i) => (
                        <ClassRow
                          key={c.armId}
                          i={i}
                          name={c.name}
                          section={SECTION_LABEL[c.section]}
                          learners={c.learners}
                          card={arms.find((a) => a.armId === c.armId)}
                          schoolDay={h.today.schoolDay}
                          onRegister={() => navigate(`/student-attendance/register/${c.armId}`)}
                          onLearners={() => navigate(`/teacher/classes/${c.armId}`)}
                        />
                      ))}
                    </ul>
                  )}
                </Card>
              </Rise>
              <Rise i={2}>
                <ComingNext />
              </Rise>
            </div>

            <div className="space-y-6">
              <Rise i={2}>
                <Card>
                  <CardHeader icon="checklist" title="To do today" />
                  {todo.length === 0 ? (
                    <div className="px-5 py-8 flex flex-col items-center text-center">
                      <div className="att-pop w-12 h-12 rounded-full bg-teal-50 text-teal-700 flex items-center justify-center mb-2">
                        <Icon name="task_alt" className="text-[26px]" />
                      </div>
                      <p className="text-sm font-semibold text-slate-900">All done for now</p>
                      <p className="text-xs text-slate-500">Nothing is waiting for you.</p>
                    </div>
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {todo.map((t, i) => (
                        <li key={i} className="att-slide px-5 py-3 flex items-center gap-3" style={{ animationDelay: `${i * 60}ms` }}>
                          <span className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                            <Icon name={t.icon} className="text-[18px]" />
                          </span>
                          <span className="text-sm text-slate-800 flex-1">{t.text}</span>
                          {t.action && (
                            <button type="button" className={btn.ghost} onClick={t.action}>
                              {t.label}
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
              </Rise>
              {h.term && (
                <Rise i={3}>
                  <TermCard t={h.term} />
                </Rise>
              )}
            </div>
          </div>
        </>
      )}
    </AttendanceShell>
  )
}

function ClassRow(p: {
  i: number
  name: string
  section: string
  learners: number
  card: ArmCard | undefined
  schoolDay: boolean
  onRegister: () => void
  onLearners: () => void
}) {
  const c = p.card
  return (
    <li className="px-5 py-4 flex flex-wrap items-center gap-x-5 gap-y-3">
      <RateRing rate={c?.termRate ?? null} size={60} stroke={6}>
        <span className={`text-sm font-bold tabular-nums ${rateTone(c?.termRate ?? null).text}`}>{c?.termRate == null ? '–' : `${c.termRate}%`}</span>
      </RateRing>
      <div className="min-w-[160px] flex-1">
        <p className="text-base font-semibold text-slate-900">{p.name}</p>
        <p className="text-xs text-slate-500">
          {p.section} · {p.learners} learner{p.learners === 1 ? '' : 's'} · term attendance
        </p>
        {p.schoolDay && c && (
          <div className="mt-2 max-w-xs">
            {c.taken ? (
              <>
                <StatusBar counts={c.day} />
                <p className="text-xs text-slate-500 mt-1">
                  Register taken{c.takenBy ? ` by ${formatPersonName(c.takenBy)}` : ''}: {c.day.present + c.day.late} in, {c.day.absent} absent
                  {c.day.excused ? `, ${c.day.excused} excused` : ''}
                </p>
              </>
            ) : (
              <p className="text-xs font-semibold text-amber-700 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 att-breathe" />
                Today's register is not taken yet
              </p>
            )}
          </div>
        )}
      </div>
      <div className="flex gap-2">
        <button type="button" className={btn.ghost} onClick={p.onLearners}>
          <Icon name="group" className="text-[18px]" />
          Learners
        </button>
        {p.schoolDay && (
          <button type="button" className={c?.taken ? btn.secondary : btn.primary} onClick={p.onRegister}>
            {!c?.taken && <Icon name="fact_check" className="text-[18px]" />}
            {c?.taken ? 'Open register' : 'Take register'}
          </button>
        )}
      </div>
    </li>
  )
}

export function TermCard({ t }: { t: TermInfo }) {
  const start = new Date(t.start).getTime()
  const end = new Date(t.end).getTime()
  const pct = Math.min(100, Math.max(0, Math.round(((Date.now() - start) / (end - start)) * 100)))
  return (
    <Card>
      <CardHeader icon="event" title={t.term} subtitle={t.session ?? undefined} />
      <div className="p-5 space-y-4">
        <div>
          <div className="flex justify-between text-xs text-slate-500 mb-1.5">
            <span>{shortDay(t.start)}</span>
            <span>{shortDay(t.end)}</span>
          </div>
          <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
            <div className="att-grow h-full rounded-full bg-blue-600" style={{ width: `${pct}%` }} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <p className="text-2xl font-bold text-slate-900 tabular-nums">
              <CountUp value={t.schoolDaysLeft} />
            </p>
            <p className="text-xs text-slate-500">school days left</p>
          </div>
          {t.nextBreak && (
            <div>
              <p className="text-sm font-semibold text-slate-900">{shortDay(t.nextBreak)}</p>
              <p className="text-xs text-slate-500">{t.nextBreakReason ?? 'No school'}</p>
            </div>
          )}
        </div>
      </div>
    </Card>
  )
}

/** Honest about what is not built yet. */
function ComingNext() {
  const items = [
    { icon: 'grading', title: 'Score entry & results', body: 'Continuous assessment and exam scores per subject.' },
    { icon: 'edit_note', title: 'Lesson notes', body: "Weekly notes from the school's template and scheme of work." },
  ]
  return (
    <Card>
      <CardHeader icon="upcoming" title="Coming to your page" subtitle="These open as the school sets them up" />
      <ul className="grid sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-slate-100">
        {items.map((x) => (
          <li key={x.title} className="p-5">
            <Icon name={x.icon} className="text-[22px] text-slate-400" />
            <p className="text-sm font-semibold text-slate-700 mt-2">{x.title}</p>
            <p className="text-xs text-slate-500 mt-0.5">{x.body}</p>
          </li>
        ))}
      </ul>
    </Card>
  )
}
