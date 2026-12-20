// ============================================================================
// PARENT & GUARDIAN - DASHBOARD
// ============================================================================
// One look at the whole family: what needs doing, each child at a glance,
// what is coming up, and the latest from school. Sample data for now.
// ============================================================================

import { Link } from 'react-router-dom'
import type { ReactNode } from 'react'
import { Card, CountUp, Icon, RateRing, Rise } from '@/components/attendance/ui'
import { Bar, ChildAvatar, FamilyShell, SampleNotice, TONE, Tag, daysFrom, fmt, setChild } from '@/components/family/ui'
import {
  ANNOUNCEMENTS, CHILDREN, EVENTS, GUARDIAN, HOMEWORK, PAYMENTS, SCHOOL_EVENTS, TERM, THREADS, TODAY,
  childById, feeTotals, naira, type ChildId,
} from '@/lib/family/dummy'

const KIND_ICON: Record<string, { icon: string; cls: string }> = {
  HOLIDAY: { icon: 'beach_access', cls: 'bg-amber-50 text-amber-700' },
  EXAM: { icon: 'quiz', cls: 'bg-violet-50 text-violet-700' },
  EVENT: { icon: 'celebration', cls: 'bg-sky-50 text-sky-700' },
  MEETING: { icon: 'groups', cls: 'bg-teal-50 text-teal-700' },
  TERM: { icon: 'school', cls: 'bg-blue-50 text-blue-700' },
}

export default function FamilyDashboardPage() {
  const resumeIn = daysFrom(TODAY, TERM.nextStarts)
  const owed = CHILDREN.reduce((a, c) => a + feeTotals(c.id).balance, 0)
  const unread = THREADS.reduce((a, t) => a + t.unread, 0)
  const dueWork = HOMEWORK.filter((h) => h.status === 'DUE' || h.status === 'OVERDUE')
  const consents = SCHOOL_EVENTS.filter((e) => e.needs === 'CONSENT' && !e.done)
  const upcoming = EVENTS.filter((e) => e.date >= TODAY).slice(0, 6)
  const hour = new Date().getHours()
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'

  const todo: { icon: string; tone: string; title: string; body: string; to: string; action: string; child?: ChildId }[] = [
    ...CHILDREN.filter((c) => feeTotals(c.id).balance > 0).map((c) => ({
      icon: 'account_balance_wallet', tone: 'bg-amber-50 text-amber-700', child: c.id,
      title: `${naira(feeTotals(c.id).balance)} due for ${c.firstName}`, body: `Second Term fees · due ${fmt.weekday('2027-01-08')}`, to: '/family/fees', action: 'Pay now',
    })),
    ...consents.map((e) => ({
      icon: 'draw', tone: 'bg-violet-50 text-violet-700', child: e.for[0],
      title: `Consent needed: ${e.title}`, body: `${fmt.weekday(e.date)}${e.fee ? ` · ${naira(e.fee)}` : ''}`, to: '/family/activities', action: 'Review',
    })),
    ...(unread ? [{ icon: 'forum', tone: 'bg-blue-50 text-blue-700', title: `${unread} unread messages`, body: THREADS.filter((t) => t.unread).map((t) => t.with).join(' · '), to: '/family/messages', action: 'Read' }] : []),
    ...HOMEWORK.filter((h) => h.status === 'OVERDUE').map((h) => ({
      icon: 'assignment_late', tone: 'bg-red-50 text-red-700', child: h.child,
      title: `Overdue: ${h.title}`, body: `${h.subject} · was due ${fmt.day(h.due)}`, to: '/family/homework', action: 'See it',
    })),
  ]

  return (
    <FamilyShell title="Dashboard" crumb="Dashboard" actions={<SampleNotice />}>
      {/* Hero */}
      <Rise>
        <Card className="overflow-hidden">
          <div className="relative bg-gradient-to-br from-blue-700 via-blue-600 to-indigo-600 text-white px-7 py-7">
            <div className="absolute inset-0 opacity-[0.12]" style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '22px 22px' }} />
            <div className="absolute -right-16 -top-16 w-72 h-72 rounded-full bg-white/10" />
            <div className="absolute right-32 -bottom-24 w-56 h-56 rounded-full bg-white/5" />
            <div className="relative flex flex-wrap items-center gap-8">
              <div className="flex-1 min-w-[280px]">
                <p className="text-blue-100 text-sm font-medium">{fmt.long(TODAY)}</p>
                <h2 className="text-3xl font-bold mt-1">{greet}, {GUARDIAN.title} {GUARDIAN.lastName}</h2>
                <p className="text-blue-100 mt-2 max-w-xl">
                  {TERM.name} has ended and report cards are out. School resumes on <b className="text-white">{fmt.long(TERM.nextStarts)}</b>.
                </p>
                <div className="flex flex-wrap gap-2 mt-5">
                  <Link to="/family/results" className="px-4 py-2 rounded-lg bg-white text-blue-700 text-sm font-semibold hover:bg-blue-50 flex items-center gap-2 shadow-sm">
                    <Icon name="workspace_premium" className="text-[18px]" /> See report cards
                  </Link>
                  <Link to="/family/fees" className="px-4 py-2 rounded-lg bg-white/15 text-white text-sm font-semibold hover:bg-white/25 flex items-center gap-2 ring-1 ring-white/30">
                    <Icon name="payments" className="text-[18px]" /> Pay school fees
                  </Link>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <div className="rounded-2xl bg-white/10 ring-1 ring-white/20 backdrop-blur px-6 py-4 text-center">
                  <p className="text-5xl font-bold tabular-nums leading-none"><CountUp value={resumeIn} /></p>
                  <p className="text-xs font-semibold uppercase tracking-wider text-blue-100 mt-2">days to resumption</p>
                </div>
                <div className="grid grid-cols-1 gap-2 text-sm">
                  <HeroStat icon="account_balance_wallet" label="Fees to pay" value={naira(owed)} />
                  <HeroStat icon="assignment" label="Holiday work" value={`${dueWork.length} tasks`} />
                  <HeroStat icon="mark_email_unread" label="Unread" value={`${unread} messages`} />
                </div>
              </div>
            </div>
          </div>
        </Card>
      </Rise>

      {/* Children */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {CHILDREN.map((c, i) => {
          const t = TONE[c.tone]
          const fee = feeTotals(c.id)
          const work = HOMEWORK.filter((h) => h.child === c.id && (h.status === 'DUE' || h.status === 'OVERDUE')).length
          const delta = c.average !== null && c.previousAverage !== null ? +(c.average - c.previousAverage).toFixed(1) : null
          return (
            <Rise key={c.id} i={i + 1}>
              <Card className="overflow-hidden h-full flex flex-col hover:shadow-md transition-shadow">
                <div className={`h-1.5 bg-gradient-to-r ${t.grad}`} />
                <div className="p-5 flex-1 flex flex-col gap-4">
                  <div className="flex items-center gap-3">
                    <ChildAvatar child={c} size="lg" />
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-slate-900 text-lg leading-tight">{c.firstName}</p>
                      <p className="text-sm text-slate-500 truncate">{c.arm}</p>
                      <p className="text-xs text-slate-400 truncate">{c.school}</p>
                    </div>
                    <RateRing rate={c.attendanceRate} size={58} stroke={6} />
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <Mini label="Average" value={c.average === null ? 'Ratings' : `${c.average}%`}
                      hint={delta === null ? 'Early Years' : <span className={delta >= 0 ? 'text-teal-700' : 'text-red-600'}>{delta >= 0 ? '▲' : '▼'} {Math.abs(delta)}</span>} />
                    <Mini label="Fees" value={fee.balance ? naira(fee.balance) : 'Paid'} hint={fee.balance ? 'to pay' : <span className="text-teal-700">✓ cleared</span>} />
                    <Mini label="Homework" value={String(work)} hint="to do" />
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] font-semibold text-slate-500 mb-1">
                      <span>Second Term fees</span>
                      <span className="tabular-nums">{Math.round((fee.paid / fee.total) * 100)}% paid</span>
                    </div>
                    <Bar value={(fee.paid / fee.total) * 100} tone={fee.balance ? 'bg-amber-500' : 'bg-teal-600'} />
                  </div>
                  <div className="mt-auto flex gap-2">
                    <Link to="/family/profile" onClick={() => setChild(c.id)} className="flex-1 text-center px-3 py-2 rounded-lg bg-slate-100 text-slate-700 text-sm font-semibold hover:bg-slate-200">Profile</Link>
                    <Link to="/family/performance" onClick={() => setChild(c.id)} className={`flex-1 text-center px-3 py-2 rounded-lg ${t.soft} ${t.text} text-sm font-semibold hover:opacity-80`}>Progress</Link>
                  </div>
                </div>
              </Card>
            </Rise>
          )
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Needs attention */}
        <Rise i={4} className="lg:col-span-2">
          <Card className="h-full">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-3">
              <span className="w-9 h-9 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center"><Icon name="notifications_active" className="text-[20px]" /></span>
              <div>
                <h2 className="text-sm font-bold text-slate-900">Needs your attention</h2>
                <p className="text-xs text-slate-500">{todo.length} things to do before school resumes</p>
              </div>
            </div>
            <ul className="divide-y divide-slate-100">
              {todo.map((x, i) => {
                const ch = x.child ? childById(x.child) : null
                return (
                  <li key={i} className="px-5 py-3.5 flex items-center gap-4 hover:bg-slate-50/70">
                    <span className={`w-10 h-10 rounded-xl ${x.tone} flex items-center justify-center shrink-0`}><Icon name={x.icon} className="text-[20px]" /></span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">{x.title}</p>
                      <p className="text-xs text-slate-500 truncate">{x.body}</p>
                    </div>
                    {ch && <span className="hidden sm:flex items-center gap-1.5 text-xs text-slate-500"><ChildAvatar child={ch} size="xs" />{ch.firstName}</span>}
                    <Link to={x.to} className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-700 shrink-0">{x.action}</Link>
                  </li>
                )
              })}
            </ul>
          </Card>
        </Rise>

        {/* Coming up */}
        <Rise i={5}>
          <Card className="h-full">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2"><Icon name="event_upcoming" className="text-[20px] text-blue-600" /> Coming up</h2>
              <Link to="/family/timetable" className="text-xs font-semibold text-blue-700 hover:underline">Calendar</Link>
            </div>
            <ol className="px-5 py-3 relative">
              <span className="absolute left-[39px] top-5 bottom-5 w-px bg-slate-200" />
              {upcoming.map((e) => {
                const k = KIND_ICON[e.kind]
                const d = daysFrom(TODAY, e.date)
                return (
                  <li key={e.date + e.title} className="flex items-start gap-3 py-2 relative">
                    <span className={`w-9 h-9 rounded-full ${k.cls} ring-4 ring-white flex items-center justify-center shrink-0 z-10`}><Icon name={k.icon} className="text-[18px]" /></span>
                    <div className="min-w-0 pt-0.5">
                      <p className="text-sm font-semibold text-slate-900 leading-tight">{e.title}</p>
                      <p className="text-xs text-slate-500">{fmt.weekday(e.date)} · {d === 0 ? 'today' : `in ${d} days`}</p>
                    </div>
                  </li>
                )
              })}
            </ol>
          </Card>
        </Rise>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Announcements */}
        <Rise i={6}>
          <Card className="h-full">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2"><Icon name="campaign" className="text-[20px] text-blue-600" /> From the school</h2>
              <Link to="/family/announcements" className="text-xs font-semibold text-blue-700 hover:underline">All announcements</Link>
            </div>
            <ul className="divide-y divide-slate-100">
              {ANNOUNCEMENTS.slice(0, 4).map((a) => (
                <li key={a.id} className="px-5 py-3.5 flex gap-3">
                  <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${a.read ? 'bg-transparent' : 'bg-blue-600'}`} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-slate-900 truncate">{a.title}</p>
                      {a.kind === 'URGENT' && <Tag cls="bg-red-100 text-red-700">Important</Tag>}
                    </div>
                    <p className="text-xs text-slate-500 line-clamp-1">{a.body}</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">{a.from} · {fmt.day(a.date)}</p>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </Rise>

        {/* Payments */}
        <Rise i={7}>
          <Card className="h-full">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2"><Icon name="receipt_long" className="text-[20px] text-blue-600" /> Recent payments</h2>
              <Link to="/family/payments" className="text-xs font-semibold text-blue-700 hover:underline">Payment history</Link>
            </div>
            <ul className="divide-y divide-slate-100">
              {PAYMENTS.slice(0, 5).map((p) => {
                const ch = childById(p.child)
                return (
                  <li key={p.id} className="px-5 py-3 flex items-center gap-3">
                    <ChildAvatar child={ch} size="sm" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">{p.description}</p>
                      <p className="text-xs text-slate-500">{ch.firstName} · {fmt.day(p.date)} · {p.method}</p>
                    </div>
                    <div className="text-right">
                      <p className={`text-sm font-bold tabular-nums ${p.status === 'FAILED' ? 'text-slate-400 line-through' : 'text-slate-900'}`}>{naira(p.amount)}</p>
                      {p.status === 'FAILED' ? <Tag cls="bg-red-100 text-red-700">Failed</Tag> : <Tag cls="bg-teal-50 text-teal-700">Paid</Tag>}
                    </div>
                  </li>
                )
              })}
            </ul>
          </Card>
        </Rise>
      </div>

      {/* Quick actions */}
      <Rise i={8}>
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
          {[
            { icon: 'event_busy', label: 'Report an absence', to: '/family/requests' },
            { icon: 'event', label: 'Book a meeting', to: '/family/meetings' },
            { icon: 'edit', label: 'Message a teacher', to: '/family/messages' },
            { icon: 'calendar_month', label: 'Timetable', to: '/family/timetable' },
            { icon: 'directions_bus', label: 'Bus route', to: '/family/transport' },
            { icon: 'restaurant', label: "This week's menu", to: '/family/meals' },
          ].map((q) => (
            <Link key={q.label} to={q.to} className="group bg-white rounded-xl ring-1 ring-slate-200/70 shadow-sm px-4 py-4 flex flex-col items-start gap-3 hover:ring-blue-300 hover:shadow-md transition-all">
              <span className="w-10 h-10 rounded-xl bg-slate-100 text-slate-600 group-hover:bg-blue-600 group-hover:text-white flex items-center justify-center transition-colors"><Icon name={q.icon} className="text-[20px]" /></span>
              <span className="text-sm font-semibold text-slate-800">{q.label}</span>
            </Link>
          ))}
        </div>
      </Rise>
    </FamilyShell>
  )
}

function HeroStat({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <div className="flex items-center gap-2.5 rounded-lg bg-white/10 ring-1 ring-white/15 px-3 py-1.5 min-w-[180px]">
      <Icon name={icon} className="text-[18px] text-blue-100" />
      <span className="text-blue-100 text-xs">{label}</span>
      <span className="ml-auto font-bold">{value}</span>
    </div>
  )
}

function Mini({ label, value, hint }: { label: string; value: string; hint: ReactNode }) {
  return (
    <div className="rounded-lg bg-slate-50 px-2 py-2">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="text-sm font-bold text-slate-900 tabular-nums truncate">{value}</p>
      <p className="text-[11px] text-slate-500">{hint}</p>
    </div>
  )
}
