// Platform admin home: every tenant's figures and what people are doing today.
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Card, CardHeader, CountUp, EmptyState, Icon, Rise } from '@/components/attendance/ui'
import { actionText, ActivityDialog, ActivityRow, Hero, LiveBadge, LoadFailed, PlatformShell } from '@/components/platform/ui'
import { ChartGrid } from '@/components/platform/charts'
import { TablePager, usePagination } from '@/components/table/TablePager'
import { usePlatformOverview } from '@/hooks/use-platform'
import { useDeskSummary } from '@/hooks/use-support'
import { formatOrgName } from '@/lib/format-name'
import { ago, areaMeta, fullTime } from '@/lib/platform/meta'
import { howLong } from '@/lib/support/meta'
import type { Activity, PlatformOverview, SchoolPulse } from '@/lib/platform/types'

const ACTIVITY = '/platform/activity'

export default function PlatformDashboardPage() {
  const { data: d, isError, refetch, dataUpdatedAt } = usePlatformOverview()
  const [open, setOpen] = useState<Activity | null>(null)
  return (
    <PlatformShell>
      <Top d={d} failed={isError} updatedAt={dataUpdatedAt} />
      {!d ? (isError ? <LoadFailed what="The platform figures" onRetry={refetch} /> : <Skeleton />) : (
        <>
          <Totals d={d} />
          <ChartGrid />
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 items-start">
            <div className="xl:col-span-2 flex flex-col gap-5 min-w-0">
              <Rise i={2}>
                <Card className="overflow-hidden">
                  <CardHeader icon="history" title="Latest activity" subtitle="The last 10 actions in any school" right={<SeeAll to={ACTIVITY} />} />
                  {d.latest.length ? <div className="divide-y divide-slate-100">{d.latest.map((a) => <ActivityRow key={a.id} a={a} onOpen={setOpen} relative />)}</div>
                    : <EmptyState icon="history" title="Nothing recorded yet" body="Actions appear here as people use the app." />}
                </Card>
              </Rise>
              <Rise i={4}><Schools rows={d.schools} /></Rise>
            </div>
            <div className="flex flex-col gap-5 min-w-0">
              <Rise i={2}><HelpDesk /></Rise>
              <Rise i={3}><Attention rows={d.attention} onOpen={setOpen} /></Rise>
              <Rise i={5}><Areas d={d} /></Rise>
            </div>
          </div>
        </>
      )}
      {open && <ActivityDialog a={open} onClose={() => setOpen(null)} />}
    </PlatformShell>
  )
}

const SeeAll = ({ to, label = 'See all' }: { to: string; label?: string }) => (
  <Link to={to} className="text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap flex items-center gap-1">{label}<Icon name="arrow_forward" className="text-[14px]" /></Link>
)

function Top({ d, failed, updatedAt }: { d?: PlatformOverview; failed: boolean; updatedAt: number }) {
  const t = d?.today
  const diff = t ? t.actions - t.yesterday : 0
  return (
    <Hero>
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Platform Dashboard</h1>
          <p className="text-sm text-white/70 mt-0.5">Every tenant and school, and what people are doing in the app.</p>
        </div>
        <LiveBadge updatedAt={updatedAt} failed={failed} />
      </div>
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-[auto_1fr] gap-8 items-end">
        <div>
          <p className="text-sm text-white/70">Actions today</p>
          <p className="text-5xl font-bold leading-none mt-1"><CountUp value={t?.actions ?? null} /></p>
          <p className="text-xs text-white/70 mt-2 h-4">{t && (diff === 0 ? 'Same as all of yesterday' : `${Math.abs(diff).toLocaleString()} ${diff > 0 ? 'more' : 'fewer'} than all of yesterday`)}</p>
          <dl className="mt-4 flex gap-6">
            {([['People', t?.people], ['Schools', t?.schools], ['Refused', t?.refused], ['App errors', t?.errors]] as const).map(([label, v]) => (
              <div key={label}><dd className="text-xl font-bold"><CountUp value={v ?? null} /></dd><dt className="text-xs text-white/70">{label}</dt></div>
            ))}
          </dl>
        </div>
        <Trend points={d?.trend ?? []} />
      </div>
    </Hero>
  )
}

/** Actions a day for the last 14 days. One series, so no legend; each day has a tooltip and opens that day. */
function Trend({ points }: { points: PlatformOverview['trend'] }) {
  const navigate = useNavigate()
  const [on, setOn] = useState<number | null>(null)
  const max = Math.max(1, ...points.map((p) => p.actions))
  const label = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
  const shown = on === null ? null : points[on]
  return (
    <div className="min-w-0">
      <p className="text-xs text-white/70 mb-2 text-right h-4">{shown ? <><b className="text-white">{shown.actions.toLocaleString()}</b> on {label(shown.date)}</> : 'Actions a day, last 14 days'}</p>
      <div className="flex items-end h-28 border-b border-white/20" onMouseLeave={() => setOn(null)}>
        {points.map((p, i) => (
          <button key={p.date} onMouseEnter={() => setOn(i)} onFocus={() => setOn(i)} onBlur={() => setOn(null)} onClick={() => navigate(`${ACTIVITY}?from=${p.date}&to=${p.date}`)}
            aria-label={`${label(p.date)}: ${p.actions} actions. Open that day.`} className="group flex-1 h-full flex items-end justify-center focus:outline-none">
            <span className={`w-full max-w-[24px] mx-px rounded-t transition-all duration-500 group-focus-visible:ring-2 ring-white ${on === i || (on === null && i === points.length - 1) ? 'bg-teal-300' : 'bg-white/35'}`}
              style={{ height: p.actions ? `${Math.max(4, (p.actions / max) * 100)}%` : 2 }} />
          </button>
        ))}
      </div>
      {points.length > 0 && <div className="flex justify-between text-[11px] text-white/60 mt-1.5"><span>{label(points[0].date)}</span><span>Today</span></div>}
    </div>
  )
}

function Totals({ d }: { d: PlatformOverview }) {
  const items = [
    ['domain', 'Tenants', d.totals.tenants, '/tenants', 'bg-indigo-50 text-indigo-700'],
    ['account_balance', 'Schools', d.totals.schools, null, 'bg-blue-50 text-blue-700'],
    ['school', 'Learners', d.totals.learners, null, 'bg-teal-50 text-teal-700'],
    ['badge', 'Staff', d.totals.staff, null, 'bg-amber-50 text-amber-700'],
    ['family_restroom', 'Guardians', d.totals.guardians, null, 'bg-rose-50 text-rose-700'],
  ] as const
  return (
    <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
      {items.map(([icon, label, value, to, box], i) => {
        const body = (
          <Card className={`px-4 py-3 flex items-center gap-3 h-full ${to ? 'hover:shadow-md transition-shadow' : ''}`}>
            <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${box}`}><Icon name={icon} className="text-[21px]" /></span>
            <span><span className="block text-2xl font-bold text-slate-900 leading-tight"><CountUp value={value} /></span><span className="block text-xs text-slate-600">{label}</span></span>
          </Card>
        )
        return <Rise key={label} i={i}>{to ? <Link to={to}>{body}</Link> : body}</Rise>
      })}
    </div>
  )
}

function HelpDesk() {
  const { data: s, isError } = useDeskSummary()
  return (
    <Card className="overflow-hidden">
      <CardHeader icon="support_agent" title="Help Desk" subtitle={s ? (s.ourTurn ? 'Schools are waiting for your answer' : 'Nobody is waiting for you') : isError ? 'Didn’t load' : 'Loading'} right={<SeeAll to="/platform/help-desk" label="Open" />} />
      <dl className="px-5 py-3 grid grid-cols-3 gap-2">
        {([['To answer', s?.ourTurn], ['Urgent', s?.urgent], ['Open', s?.open]] as const).map(([label, v]) => <div key={label}><dd className="text-xl font-bold text-slate-900">{v ?? '—'}</dd><dt className="text-xs text-slate-500">{label}</dt></div>)}
      </dl>
      {s && s.firstReplyMinutes !== null && <p className="px-5 pb-3 text-xs text-slate-600">You answer in <b className="text-slate-900">{howLong(s.firstReplyMinutes)}</b> on average</p>}
    </Card>
  )
}

function Attention({ rows, onOpen }: { rows: Activity[]; onOpen: (a: Activity) => void }) {
  return (
    <Card className="overflow-hidden">
      <CardHeader icon="flag" title="Worth a look" subtitle="Refused, failed or important, last 7 days" right={rows.length ? <SeeAll to={`${ACTIVITY}?show=attention`} /> : undefined} />
      {rows.length === 0 ? (
        <p className="px-5 py-6 text-sm text-slate-600 flex items-center gap-2"><Icon name="task_alt" className="text-[20px] text-emerald-700" />Nothing in the last 7 days.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {rows.map((a) => {
            const bad = a.outcome === 'REFUSED' || a.outcome === 'ERROR'
            return (
              <li key={a.id}>
                <button onClick={() => onOpen(a)} className="w-full text-left px-5 py-2.5 flex gap-3 hover:bg-slate-50">
                  <Icon name={a.outcome === 'ERROR' ? 'error' : bad ? 'block' : 'flag'} className={`text-[18px] mt-0.5 ${bad ? 'text-red-700' : 'text-amber-700'}`} />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-slate-900">{actionText(a)}</span>
                    <span className="block text-xs text-slate-500 truncate">{[a.target, a.userName, ago(a.at)].filter(Boolean).join(' · ')}</span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}

function Areas({ d }: { d: PlatformOverview }) {
  const [all, setAll] = useState(false)
  const max = Math.max(1, ...d.areas.map((a) => a.actions))
  const rows = all ? d.areas : d.areas.slice(0, 7)
  return (
    <Card className="overflow-hidden">
      <CardHeader icon="bar_chart" title="What people are using" subtitle="Actions by part of the app, last 7 days" />
      {d.areas.length === 0 ? <p className="px-5 py-6 text-sm text-slate-600">Nothing in the last 7 days.</p> : (
        <div className="px-5 py-3">
          {rows.map((a) => (
            <Link key={a.area} to={`${ACTIVITY}?area=${a.area}`} title={`${a.label}: ${a.actions.toLocaleString()} actions`} className="block py-1.5 group">
              <span className="flex items-center justify-between text-sm"><span className="flex items-center gap-2 text-slate-700 group-hover:text-blue-700"><Icon name={areaMeta(a.area).icon} className="text-[16px] text-slate-500" />{a.label}</span><b className="text-slate-900 tabular-nums">{a.actions.toLocaleString()}</b></span>
              <span className="block mt-1 h-1.5 rounded-full bg-slate-100"><span className="block h-full rounded-full bg-blue-600 transition-all duration-700" style={{ width: `${(a.actions / max) * 100}%` }} /></span>
            </Link>
          ))}
          {d.areas.length > 7 && <button onClick={() => setAll((v) => !v)} className="mt-2 text-xs font-semibold text-blue-700 hover:underline">{all ? 'Show fewer' : `Show all ${d.areas.length}`}</button>}
        </div>
      )}
    </Card>
  )
}

function Schools({ rows }: { rows: SchoolPulse[] }) {
  const navigate = useNavigate()
  const pager = usePagination(rows, { pageSize: 10 })
  const quiet = rows.filter((s) => !s.actions).length
  return (
    <Card className="overflow-hidden">
      <CardHeader icon="account_balance" title="Schools" subtitle={!rows.length ? 'No school yet' : quiet ? `${quiet} of ${rows.length} had no activity in the last 7 days` : 'Every school was active in the last 7 days'} />
      {!rows.length ? <EmptyState icon="account_balance" title="No school yet" body="Schools appear here when a tenant adds them." /> : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead><tr className="bg-slate-50 text-xs text-slate-600">
                <th className="px-5 py-2.5 font-semibold">School</th><th className="px-3 py-2.5 font-semibold text-right">Learners</th><th className="px-3 py-2.5 font-semibold text-right">Staff</th>
                <th className="px-3 py-2.5 font-semibold text-right">Actions, 7 days</th><th className="px-5 py-2.5 font-semibold">Last activity</th>
              </tr></thead>
              <tbody className="divide-y divide-slate-100">
                {pager.pageRows.map((s) => (
                  <tr key={s.id} onClick={() => navigate(`${ACTIVITY}?schoolId=${s.id}`)} className="hover:bg-slate-50 cursor-pointer">
                    <td className="px-5 py-2.5"><Link to={`${ACTIVITY}?schoolId=${s.id}`} onClick={(e) => e.stopPropagation()} className="font-semibold text-slate-900 hover:text-blue-700">{formatOrgName(s.name)}</Link><p className="text-xs text-slate-500">{s.tenant ? formatOrgName(s.tenant) : ''}</p></td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{s.learners.toLocaleString()}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{s.staff.toLocaleString()}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums font-semibold">{s.actions.toLocaleString()}</td>
                    <td className="px-5 py-2.5 whitespace-nowrap" title={s.lastAt ? fullTime(s.lastAt) : undefined}>
                      <span className="inline-flex items-center gap-2 text-slate-700"><span className={`w-2 h-2 rounded-full ${s.actions ? 'bg-emerald-600' : 'bg-slate-300'}`} />{ago(s.lastAt)}{!s.actions && <span className="text-xs text-slate-500">(quiet)</span>}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <TablePager pager={pager} noun="schools" />
        </>
      )}
    </Card>
  )
}

function Skeleton() {
  return (
    <div className="animate-pulse motion-reduce:animate-none flex flex-col gap-5" aria-label="Loading">
      <div className="grid grid-cols-5 gap-4">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="h-16 rounded-xl bg-slate-200/70" />)}</div>
      <div className="grid grid-cols-3 gap-5"><div className="col-span-2 h-96 rounded-xl bg-slate-200/70" /><div className="h-96 rounded-xl bg-slate-200/70" /></div>
    </div>
  )
}
