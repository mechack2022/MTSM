// ============================================================================
// PARENT & GUARDIAN - DASHBOARD
// ============================================================================
// One look at the whole family: what needs doing, each child at a glance,
// what is coming up, and the latest from school. Real data. Fees, homework and
// messages have no module yet: their places say so, never a figure.
// ============================================================================

import { Link } from 'react-router-dom'
import type { ReactNode } from 'react'
import { Card, CountUp, EmptyState, Icon, RateRing, Rise } from '@/components/attendance/ui'
import { Bar, ChildAvatar, FamilyShell, LIVE_TONES, TONE, daysFrom, fmt } from '@/components/family/ui'
import { useChosenChild, useFamilyGlance, useMyAccount } from '@/hooks/use-family'
import { useFamilyAnnouncements } from '@/hooks/use-announcements'
import { useMyRequests } from '@/hooks/use-requests'
import { REQUEST_STATUS } from '@/lib/requests/types'
import { useMyMeetings } from '@/hooks/use-meetings'
import { clock, hostName } from '@/lib/meetings/types'
import { KIND } from '@/lib/announcements/types'
import type { ChildAttendance, ChildResults, ChildTimetable, FamilyChild } from '@/lib/family/types'

const KIND_ICON: Record<string, { icon: string; cls: string }> = {
  HOLIDAY: { icon: 'beach_access', cls: 'bg-amber-50 text-amber-700' },
  EXAM: { icon: 'quiz', cls: 'bg-violet-50 text-violet-700' },
  EVENT: { icon: 'celebration', cls: 'bg-sky-50 text-sky-700' },
  MEETING: { icon: 'groups', cls: 'bg-teal-50 text-teal-700' },
  TERM: { icon: 'school', cls: 'bg-blue-50 text-blue-700' },
}

interface Glance {
  child: FamilyChild
  tone: (typeof LIVE_TONES)[number]
  /** undefined: still loading, or it didn't load */
  attendance?: ChildAttendance
  results?: ChildResults
  calendar?: ChildTimetable
  failed: boolean
}
type Todo = { icon: string; tone: string; title: string; body: string; to: string; action: string; child?: Glance }

const RECENT_DAYS = 14
const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const pct = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(1)}%`
const inDays = (d: number) => (d < 0 ? 'now' : d === 0 ? 'today' : d === 1 ? 'tomorrow' : `in ${d} days`)

/** What this family can act on, from what the school has recorded. */
function todoOf(g: Glance, today: string): Todo[] {
  const out: Todo[] = []
  const name = g.child.firstName
  const latest = g.results?.terms[0]
  if (latest?.publishedAt && daysFrom(latest.publishedAt.slice(0, 10), today) <= RECENT_DAYS) {
    out.push({ icon: 'workspace_premium', tone: 'bg-blue-50 text-blue-700', child: g, title: `${name}’s report card is out`, body: `${latest.term} ${latest.session} · published ${fmt.day(latest.publishedAt)}`, to: '/family/results', action: 'See it' })
  }
  const missed = (g.attendance?.marks ?? []).filter((m) => m.status === 'ABSENT' && daysFrom(m.date, today) <= RECENT_DAYS)
  if (missed.length) {
    const last = missed[missed.length - 1]
    out.push({ icon: 'event_busy', tone: 'bg-red-50 text-red-700', child: g, title: `${name} was marked absent${missed.length > 1 ? ` on ${missed.length} days` : ''}`, body: `${missed.length > 1 ? 'Last on ' : ''}${fmt.weekday(last.date)}${last.reason ? ` · ${last.reason}` : ''}`, to: '/family/attendance', action: 'See it' })
  }
  const c = g.attendance?.counts
  if (c && c.rate !== null && c.marked >= 5 && c.rate < 75) {
    out.push({ icon: 'trending_down', tone: 'bg-amber-50 text-amber-700', child: g, title: `${name}’s attendance is ${c.rate}%`, body: `${c.present + c.late} of ${c.marked} days in ${g.attendance?.term ?? 'this term'}`, to: '/family/attendance', action: 'Review' })
  }
  return out
}

/** The school's year today: on a break (with the day it resumes) or in term (with the day it ends). */
function termNow(kids: Glance[], today: string) {
  const known = kids.filter((g) => g.calendar?.termStart && g.calendar?.termEnd)
  const on = known.filter((g) => g.calendar!.termStart! <= today && g.calendar!.termEnd! >= today)
  if (on.length) {
    const g = [...on].sort((a, b) => a.calendar!.termEnd!.localeCompare(b.calendar!.termEnd!))[0]
    return { kind: 'TERM' as const, term: g.calendar!.term, date: g.calendar!.termEnd!, school: g.child.schoolName }
  }
  // From the calendar's dates, not termStart: the timetable may already be showing a later term
  const next = kids.flatMap((g) => (g.calendar?.events ?? []).filter((e) => e.kind === 'TERM' && e.title.endsWith(' begins') && e.date > today).map((e) => ({ g, date: e.date })))
    .sort((a, b) => a.date.localeCompare(b.date))[0]
  if (!next) return null
  const last = next.g.attendance
  return { kind: 'BREAK' as const, term: last?.termEnd && last.termEnd < today ? last.term : null, date: next.date, school: next.g.child.schoolName }
}

export default function FamilyDashboardPage() {
  const { children, list, choose } = useChosenChild()
  const { data: me } = useMyAccount()
  const glance = useFamilyGlance(list.map((c) => c.id))
  const news = useFamilyAnnouncements()
  const requests = useMyRequests()
  const meetings = useMyMeetings()
  const today = todayIso()
  const kids: Glance[] = list.map((child, i) => ({
    child, tone: LIVE_TONES[i % LIVE_TONES.length], attendance: glance.attendance[i]?.data, results: glance.results[i]?.data, calendar: glance.calendar[i]?.data,
    failed: !!(glance.attendance[i]?.isError || glance.results[i]?.isError || glance.calendar[i]?.isError),
  }))
  const loading = [...glance.attendance, ...glance.results, ...glance.calendar].some((q) => q.isLoading)
  const failed = kids.some((g) => g.failed)
  const noCalendar = glance.calendar.some((q) => q.isError)
  const retry = () => [...glance.attendance, ...glance.results, ...glance.calendar].filter((q) => q.isError).forEach((q) => q.refetch())
  const now = termNow(kids, today)
  const manySchools = new Set(list.map((c) => c.schoolId)).size > 1
  const at = manySchools && now?.school ? ` at ${now.school}` : ''
  const cardsOut = kids.some((g) => g.results?.terms.some((t) => t.term === g.attendance?.term && t.session === g.attendance?.session))
  const events = [...new Map(kids.flatMap((g) => g.calendar?.events ?? []).filter((e) => (e.end ?? e.date) >= today).map((e) => [e.date + e.title, e])).values()]
  const upcoming = events.sort((a, b) => a.date.localeCompare(b.date)).slice(0, 6)
  const hour = new Date().getHours()
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
  const todo = [
    ...(me && !me.emailVerified ? [{ icon: 'mark_email_unread', tone: 'bg-violet-50 text-violet-700', title: 'Your email isn’t verified', body: 'Open the link the school emailed you', to: '/family/account', action: 'Review' } as Todo] : []),
    ...(requests.data ?? []).filter((r) => r.unread).map((r) => ({ icon: 'inbox', tone: 'bg-blue-50 text-blue-700', title: `The school answered: ${r.title}`, body: `Request #${r.id} · ${REQUEST_STATUS[r.status].label}`, to: `/family/requests?open=${r.id}`, action: 'Read' }) as Todo),
    ...(meetings.data ?? []).flatMap((m): Todo[] => {
      const child = kids.find((g) => g.child.id === m.childId)
      const at = `${hostName(m.with)} · ${fmt.weekday(m.date)}, ${clock(m.time)}`
      const days = daysFrom(today, m.date)
      if (m.status === 'PROPOSED') return [{ icon: 'update', tone: 'bg-blue-50 text-blue-700', child, title: 'The school suggests another meeting time', body: at, to: '/family/meetings', action: 'Answer' }]
      if (m.status === 'CONFIRMED' && days <= 1) return [{ icon: 'event', tone: 'bg-teal-50 text-teal-700', child, title: `You have a meeting ${inDays(days)}`, body: at, to: '/family/meetings', action: 'See it' }]
      if (m.endedBySchool && days >= 0) return [{ icon: 'event_busy', tone: 'bg-red-50 text-red-700', child, title: 'The school can’t hold your meeting', body: at, to: '/family/meetings', action: 'See why' }]
      return []
    }),
    ...kids.flatMap((g) => todoOf(g, today)),
  ]

  if (children.isLoading || children.isError || list.length === 0) {
    return (
      <FamilyShell title="Dashboard" crumb="Dashboard">
        {children.isLoading ? (
          <Card className="p-10 flex items-center justify-center text-sm text-slate-500 gap-2"><Icon name="progress_activity" className="animate-spin text-[20px]" />Loading your family…</Card>
        ) : children.isError ? (
          <Card><EmptyState icon="error" title="We couldn’t load your dashboard" body="Check your connection and try again. If it keeps happening, contact the school." action={<button onClick={() => children.refetch()} className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold">Try again</button>} /></Card>
        ) : (
          <Card><EmptyState icon="family_restroom" title="No children linked to your account yet" body="The school links children to your account using the email and phone number on their records. Ask the school office." /></Card>
        )}
      </FamilyShell>
    )
  }

  return (
    <FamilyShell title="Dashboard" crumb="Dashboard">
      {/* Hero */}
      <Rise>
        <Card className="overflow-hidden">
          <div className="relative bg-gradient-to-br from-blue-700 via-blue-600 to-indigo-600 text-white px-7 py-7">
            <div className="absolute inset-0 opacity-[0.12]" style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '22px 22px' }} />
            <div className="absolute -right-16 -top-16 w-72 h-72 rounded-full bg-white/10" />
            <div className="absolute right-32 -bottom-24 w-56 h-56 rounded-full bg-white/5" />
            <div className="relative flex flex-wrap items-center gap-8">
              <div className="flex-1 min-w-[280px]">
                <p className="text-blue-100 text-sm font-medium">{fmt.long(today)}</p>
                <h2 className="text-3xl font-bold mt-1">{greet}{me?.firstName ? `, ${me.firstName}` : ''}</h2>
                <p className="text-blue-100 mt-2 max-w-xl">
                  {now?.kind === 'BREAK' ? <>{now.term ? `${now.term} has ended${cardsOut ? ' and report cards are out' : ''}. ` : ''}School resumes{at} on <b className="text-white">{fmt.long(now.date)}</b>.</>
                    : now ? <>{now.term} is on{at}. It ends on <b className="text-white">{fmt.long(now.date)}</b>.{cardsOut ? ' Report cards are out.' : ''}</>
                      : loading ? 'Loading the school calendar…' : noCalendar ? 'The school calendar didn’t load.' : 'The school hasn’t set its next term dates yet.'}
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
                  <p className="text-5xl font-bold tabular-nums leading-none"><CountUp value={now ? daysFrom(today, now.date) : null} /></p>
                  <p className="text-xs font-semibold uppercase tracking-wider text-blue-100 mt-2">{now?.kind === 'TERM' ? 'days to end of term' : 'days to resumption'}</p>
                </div>
                <div className="grid grid-cols-1 gap-2 text-sm">
                  <HeroStat icon="account_balance_wallet" label="Fees to pay" value="—" />
                  <HeroStat icon="assignment" label="Holiday work" value="—" />
                  <HeroStat icon="mark_email_unread" label="Unread" value={news.data ? String(news.data.filter((a) => !a.read).length) : '—'} />
                </div>
              </div>
            </div>
          </div>
        </Card>
      </Rise>

      {/* Children */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {kids.map((g, i) => {
          const c = g.child
          const t = TONE[g.tone]
          const [latest, before] = g.results?.terms ?? []
          const delta = latest?.average != null && before?.average != null ? +(latest.average - before.average).toFixed(1) : null
          return (
            <Rise key={c.id} i={i + 1}>
              <Card className="overflow-hidden h-full flex flex-col hover:shadow-md transition-shadow">
                <div className={`h-1.5 bg-gradient-to-r ${t.grad}`} />
                <div className="p-5 flex-1 flex flex-col gap-4">
                  <div className="flex items-center gap-3">
                    <ChildAvatar child={{ ...c, tone: g.tone }} size="lg" />
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-slate-900 text-lg leading-tight">{c.firstName}</p>
                      <p className="text-sm text-slate-500 truncate">{c.classArm ?? 'No class yet'}</p>
                      <p className="text-xs text-slate-400 truncate">{c.schoolName}</p>
                    </div>
                    <RateRing rate={g.attendance?.counts.rate ?? null} size={58} stroke={6} />
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <Mini label="Average" value={!latest ? '—' : latest.average === null ? 'Ratings' : pct(latest.average)}
                      hint={!latest ? (g.results ? 'no results yet' : g.failed ? 'didn’t load' : 'loading') : delta === null ? latest.term : <span className={delta >= 0 ? 'text-teal-700' : 'text-red-600'}>{delta >= 0 ? '▲' : '▼'} {Math.abs(delta)}</span>} />
                    <Mini label="Fees" value="—" hint="not set up" />
                    <Mini label="Homework" value="—" hint="not set up" />
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] font-semibold text-slate-500 mb-1">
                      <span>School fees</span>
                      <span>Not set up yet</span>
                    </div>
                    <Bar value={0} />
                  </div>
                  <div className="mt-auto flex gap-2">
                    <Link to="/family/profile" onClick={() => choose(c.id)} className="flex-1 text-center px-3 py-2 rounded-lg bg-slate-100 text-slate-700 text-sm font-semibold hover:bg-slate-200">Profile</Link>
                    <Link to="/family/performance" onClick={() => choose(c.id)} className={`flex-1 text-center px-3 py-2 rounded-lg ${t.soft} ${t.text} text-sm font-semibold hover:opacity-80`}>Progress</Link>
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
                <p className="text-xs text-slate-500">{loading ? 'Checking…' : failed ? 'Some of it didn’t load' : `${todo.length} ${todo.length === 1 ? 'thing' : 'things'} to look at${now?.kind === 'BREAK' ? ' before school resumes' : ''}`}</p>
              </div>
            </div>
            <ul className="divide-y divide-slate-100">
              {todo.map((x, i) => {
                const ch = x.child?.child
                return (
                  <li key={i} className="px-5 py-3.5 flex items-center gap-4 hover:bg-slate-50/70">
                    <span className={`w-10 h-10 rounded-xl ${x.tone} flex items-center justify-center shrink-0`}><Icon name={x.icon} className="text-[20px]" /></span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">{x.title}</p>
                      <p className="text-xs text-slate-500 truncate">{x.body}</p>
                    </div>
                    {ch && <span className="hidden sm:flex items-center gap-1.5 text-xs text-slate-500"><ChildAvatar child={{ ...ch, tone: x.child!.tone }} size="xs" />{ch.firstName}</span>}
                    <Link to={x.to} onClick={() => ch && choose(ch.id)} className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-700 shrink-0">{x.action}</Link>
                  </li>
                )
              })}
              {!loading && failed && <li className="px-5 py-3.5 flex items-center justify-between gap-4 text-sm text-slate-600">Some information didn’t load.<button onClick={retry} className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-700 shrink-0">Try again</button></li>}
              {!loading && !failed && todo.length === 0 && <li><EmptyState icon="task_alt" title="Nothing needs you right now" body="New report cards and absences show here." /></li>}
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
              {upcoming.length > 0 && <span className="absolute left-[39px] top-5 bottom-5 w-px bg-slate-200" />}
              {!loading && upcoming.length === 0 && <li className="py-8 text-center text-sm text-slate-500">{noCalendar ? 'The school calendar didn’t load.' : 'No dates in the school calendar yet.'}</li>}
              {upcoming.map((e) => {
                const k = KIND_ICON[e.kind]
                const d = daysFrom(today, e.date)
                return (
                  <li key={e.date + e.title} className="flex items-start gap-3 py-2 relative">
                    <span className={`w-9 h-9 rounded-full ${k.cls} ring-4 ring-white flex items-center justify-center shrink-0 z-10`}><Icon name={k.icon} className="text-[18px]" /></span>
                    <div className="min-w-0 pt-0.5">
                      <p className="text-sm font-semibold text-slate-900 leading-tight">{e.title}</p>
                      <p className="text-xs text-slate-500">{fmt.weekday(e.date)} · {inDays(d)}</p>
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
            {!news.data ? (
              <p className="px-5 py-10 text-center text-sm text-slate-500">{news.isError ? <>The announcements didn’t load. <button className="font-semibold text-blue-700" onClick={() => news.refetch()}>Try again</button></> : 'Loading…'}</p>
            ) : news.data.length === 0 ? <EmptyState icon="campaign" title="No announcements yet" body="News and notices from the school show here." /> : (
              <ul className="divide-y divide-slate-100">
                {[...news.data].sort((a, b) => Number(b.pinned) - Number(a.pinned)).slice(0, 4).map((a) => (
                  <li key={a.id}>
                    <Link to={`/family/announcements?open=${a.id}`} className="px-5 py-3.5 flex items-start gap-3 hover:bg-slate-50">
                      <span className={`w-9 h-9 rounded-lg ${KIND[a.kind].cls} flex items-center justify-center shrink-0`}><Icon name={a.pinned ? 'push_pin' : KIND[a.kind].icon} className="text-[18px]" /></span>
                      <span className="min-w-0 flex-1">
                        <span className={`block text-sm truncate text-slate-900 ${a.read ? 'font-semibold' : 'font-bold'}`}>{a.title}</span>
                        <span className="block text-xs text-slate-500 truncate">{[a.schoolName, fmt.day(a.publishedAt)].filter(Boolean).join(' · ')}</span>
                      </span>
                      {!a.read && <span className="w-2 h-2 rounded-full bg-blue-600 mt-2" role="img" aria-label="Unread" />}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </Rise>

        {/* Payments */}
        <Rise i={7}>
          <Card className="h-full">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2"><Icon name="receipt_long" className="text-[20px] text-blue-600" /> Recent payments</h2>
              <Link to="/family/payments" className="text-xs font-semibold text-blue-700 hover:underline">Payment history</Link>
            </div>
            <EmptyState icon="receipt_long" title="No payments yet" body="Fees and payments aren’t in the app yet. Ask the school office about fees." />
          </Card>
        </Rise>
      </div>

      {/* Quick actions */}
      <Rise i={8}>
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
          {[
            { icon: 'event_busy', label: 'Report an absence', to: '/family/requests?new=ABSENCE' },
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
