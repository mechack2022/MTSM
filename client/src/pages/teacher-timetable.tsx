// ============================================================================
// MY TIMETABLE (teachers)
// ============================================================================
// The signed-in teacher's week, once the school has published the term's
// timetable: each day's lessons in time order, with today picked out.
// ============================================================================

import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { AttendanceShell, Card, EmptyState, Icon } from '@/components/attendance/ui'
import { WeekByDay, type DayItem } from '@/components/timetable/WeekByDay'
import { useMyTimetable } from '@/hooks/use-timetable'
import { errorText } from '@/lib/admissions/meta'
import { TERM_STATUS_LABEL } from '@/lib/teaching/types'
import { DAY_NAMES, hm, minutes, subjectTone } from '@/lib/timetable/types'

export default function TeacherTimetablePage() {
  const q = useMyTimetable()
  const m = q.data
  const items: DayItem[] = useMemo(
    () => (m?.lessons ?? []).map((l, i) => ({
      key: `${i}`, day: l.day, start: l.start, end: l.end, periodLabel: l.periodLabel, title: l.arm, sub: l.subject, toneKey: l.subject,
    })),
    [m],
  )
  const today = ((new Date().getDay() + 6) % 7) + 1
  const now = new Date().getHours() * 60 + new Date().getMinutes()
  const todays = (m?.lessons ?? []).filter((l) => l.day === today).sort((a, b) => minutes(a.start) - minutes(b.start))
  const next = todays.find((l) => minutes(l.end) > now)
  const classes = new Set((m?.lessons ?? []).map((l) => l.armId)).size

  return (
    <AttendanceShell
      title="My timetable"
      subtitle={m?.term ? `${m.term.name}, ${m.term.session} · ${TERM_STATUS_LABEL[m.term.status]}` : 'Your lessons this week'}
      crumbs={[{ label: 'My Teaching', to: '/teacher/teaching' }, { label: 'My timetable' }]}
    >
      {q.isLoading ? (
        <div className="h-72 rounded-xl bg-slate-200/60 animate-pulse" />
      ) : q.isError || !m ? (
        <Card className="p-6 text-sm text-red-700">{errorText(q.error, 'Your timetable could not be loaded.')}</Card>
      ) : !m.linked ? (
        <Card><EmptyState icon="badge" title="Your login is not linked to a staff record" body="Ask the School Admin to add you in the Staff Directory with this email address." /></Card>
      ) : !m.published ? (
        <Card><EmptyState icon="event_upcoming" title="The timetable isn't out yet" body={`Your school hasn't published the ${m.term.name} timetable. It will appear here once it has. Your subjects and classes are under My Teaching.`} /></Card>
      ) : m.lessons.length === 0 ? (
        <Card><EmptyState icon="event_available" title="No lessons for you on this timetable" body="If you expected some, ask the Head Teacher or Principal to check your teaching assignments." /></Card>
      ) : (
        <div className="flex flex-col gap-6">
          <div className="rounded-2xl bg-gradient-to-br from-blue-800 to-indigo-900 text-white p-6 flex flex-wrap items-center gap-6 shadow-sm">
            <span className="w-14 h-14 rounded-xl bg-white/15 flex items-center justify-center"><Icon name="calendar_view_week" className="text-[30px]" /></span>
            <div className="flex-1 min-w-[220px]">
              <p className="text-sm text-blue-100">{DAY_NAMES[today] ?? 'Today'}</p>
              {next ? (
                <h2 className="text-xl font-bold mt-0.5">{minutes(next.start) <= now ? 'Now' : 'Next'}: {next.subject}, {next.arm} <span className="font-normal text-blue-100">at {hm(next.start)}</span></h2>
              ) : (
                <h2 className="text-xl font-bold mt-0.5">{todays.length ? 'No more lessons today' : 'No lessons today'}</h2>
              )}
              <p className="text-xs text-blue-200 mt-1">{todays.length} today · {m.lessons.length} a week · {classes} class{classes === 1 ? '' : 'es'}</p>
            </div>
            <Link to="/teacher/teaching" className="px-4 py-2 rounded-lg bg-white/15 hover:bg-white/25 text-sm font-semibold">My teaching</Link>
          </div>
          {todays.length > 0 && (
            <Card className="p-5">
              <h2 className="text-sm font-bold text-slate-900 mb-3">Today</h2>
              <div className="flex flex-wrap gap-2">
                {todays.map((l, i) => {
                  const past = minutes(l.end) <= now
                  return (
                    <div key={i} className={`rounded-lg border px-3 py-2 ${subjectTone(l.subject)} ${past ? 'opacity-50' : ''} ${next === l ? 'ring-2 ring-blue-600 ring-offset-1' : ''}`}>
                      <p className="text-[11px] font-semibold opacity-70 tabular-nums">{hm(l.start)}–{hm(l.end)}</p>
                      <p className="text-sm font-bold">{l.arm}</p>
                      <p className="text-xs">{l.subject}</p>
                    </div>
                  )
                })}
              </div>
            </Card>
          )}
          <Card className="p-5 overflow-x-auto">
            <WeekByDay days={m.schoolDay.days} items={items} empty="No lessons." />
          </Card>
        </div>
      )}
    </AttendanceShell>
  )
}
