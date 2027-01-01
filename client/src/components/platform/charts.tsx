// The Platform Dashboard's charts. One question per chart, one scale per chart, a tooltip on every mark,
// and the numbers in words for screen readers. Colours: blue / teal / amber, checked for colour blindness.
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Card, CardHeader, Icon, Rise } from '@/components/attendance/ui'
import { roleName } from '@/components/platform/ui'
import { usePlatformCharts } from '@/hooks/use-platform'
import { formatOrgName } from '@/lib/format-name'
import { OUTCOME } from '@/lib/platform/meta'
import type { Outcome, PlatformCharts } from '@/lib/platform/types'

const BLUE = '#2563eb', TEAL = '#0d9488', AMBER = '#d97706'
const W = 340, H = 150, LEFT = 36, RIGHT = 8, TOP = 8, BOTTOM = 20
const day = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
const hour = (h: number) => `${String(h % 24).padStart(2, '0')}:00`

/** A round top for the scale, split in four whole steps. */
function niceMax(n: number) {
  for (let p = 1; ; p *= 10) for (const s of [4, 8, 12, 16, 20, 40]) if (n <= s * p) return s * p
}

export function ChartGrid() {
  const { data: d, isError, refetch } = usePlatformCharts()
  if (!d) {
    return isError ? (
      <Card className="px-5 py-4 flex items-center gap-3 text-sm text-slate-700">
        <Icon name="cloud_off" className="text-[20px] text-amber-600" />The charts didn’t load. If the app was just updated, restart the server.
        <button onClick={() => refetch()} className="ml-auto font-semibold text-blue-700 hover:underline">Try again</button>
      </Card>
    ) : <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 animate-pulse" aria-label="Loading charts">{[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="h-60 rounded-xl bg-slate-200/70" />)}</div>
  }
  const span = `Last ${d.days} days`
  const charts: [string, string, string, ReactNode][] = [
    ['trending_up', 'Growth', 'People on the platform, last 12 weeks', <Growth points={d.growth} />],
    ['event_available', 'Learner attendance', d.attendance.length ? `All schools, last ${d.attendance.length} days with a register` : 'All schools', <Attendance days={d.attendance} />],
    ['schedule', 'Busiest times', `Actions by hour of the day. ${span}`, <Hours rows={d.hours} />],
    ['groups', 'Who is using the app', `Actions by role. ${span}`, <Roles rows={d.roles} />],
    ['donut_large', 'How actions ended', span, <Outcomes rows={d.outcomes} />],
    ['account_balance', 'School sizes', d.sizes.length === 8 ? 'The 8 largest schools' : 'Learners and staff in each school', <Sizes rows={d.sizes} />],
  ]
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
      {charts.map(([icon, title, sub, body], i) => (
        <Rise key={title} i={i + 1} className="h-full">
          <Card className="h-full flex flex-col"><CardHeader icon={icon} title={title} subtitle={sub} /><div className="px-5 py-4 flex-1 flex flex-col">{body}</div></Card>
        </Rise>
      ))}
    </div>
  )
}

const Nothing = ({ children }: { children: ReactNode }) => <p className="m-auto py-10 text-sm text-slate-500 text-center">{children}</p>

const Key = ({ color, label, value }: { color: string; label: string; value?: ReactNode }) => (
  <span className="inline-flex items-center gap-1.5 text-xs text-slate-600"><span className="w-2.5 h-2.5 rounded-sm" style={{ background: color }} />{label}{value !== undefined && <b className="text-slate-900 tabular-nums">{value}</b>}</span>
)

interface Series { label: string; color: string; values: number[] }

/** Lines over time with a crosshair; the figures above follow the pointer and rest on the latest point. */
function Lines({ labels, series, max, unit = '', name }: { labels: string[]; series: Series[]; max: number; unit?: string; name: string }) {
  const [on, setOn] = useState<number | null>(null)
  const last = labels.length - 1
  const at = on === null ? last : Math.min(on, last)
  const x = (i: number) => LEFT + (last ? (i / last) * (W - LEFT - RIGHT) : (W - LEFT - RIGHT) / 2)
  const y = (v: number) => TOP + (1 - v / max) * (H - TOP - BOTTOM)
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mb-2">
        {series.map((s) => <Key key={s.label} color={s.color} label={s.label} value={`${s.values[at].toLocaleString()}${unit}`} />)}
        <span className="ml-auto text-xs text-slate-500">{labels[at]}</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`${name}. ${series.map((s) => `${s.label}: from ${s.values[0]}${unit} to ${s.values[last]}${unit}`).join('. ')}`}
        onMouseLeave={() => setOn(null)}
        onMouseMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect()
          const px = ((e.clientX - box.left) / box.width) * W
          setOn(Math.max(0, Math.min(last, Math.round(((px - LEFT) / (W - LEFT - RIGHT)) * last))))
        }}>
        {[0, 0.25, 0.5, 0.75, 1].map((f) => (
          <g key={f}>
            <line x1={LEFT} x2={W - RIGHT} y1={y(max * f)} y2={y(max * f)} stroke={f ? '#f1f5f9' : '#cbd5e1'} />
            {f % 0.5 === 0 && <text x={LEFT - 6} y={y(max * f) + 3} textAnchor="end" fontSize="10" fill="#64748b">{max * f}{unit}</text>}
          </g>
        ))}
        {on !== null && <line x1={x(at)} x2={x(at)} y1={TOP} y2={H - BOTTOM} stroke="#94a3b8" />}
        {series.map((s) => (
          <g key={s.label}>
            <polyline points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ')} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
            <circle cx={x(at)} cy={y(s.values[at])} r="4" fill={s.color} stroke="#fff" strokeWidth="2" />
          </g>
        ))}
        <text x={LEFT} y={H - 4} fontSize="10" fill="#64748b">{labels[0]}</text>
        {last > 0 && <text x={W - RIGHT} y={H - 4} textAnchor="end" fontSize="10" fill="#64748b">{labels[last]}</text>}
      </svg>
    </>
  )
}

function Growth({ points }: { points: PlatformCharts['growth'] }) {
  const top = Math.max(0, ...points.map((p) => Math.max(p.learners, p.staff, p.guardians)))
  if (!top) return <Nothing>Nobody has been added yet.</Nothing>
  return (
    <Lines name="Growth" labels={points.map((p) => day(p.date))} max={niceMax(top)} series={[
      { label: 'Learners', color: BLUE, values: points.map((p) => p.learners) },
      { label: 'Staff', color: TEAL, values: points.map((p) => p.staff) },
      { label: 'Guardians', color: AMBER, values: points.map((p) => p.guardians) },
    ]} />
  )
}

function Attendance({ days }: { days: PlatformCharts['attendance'] }) {
  if (!days.length) return <Nothing>No register has been taken yet.</Nothing>
  const marked = days.reduce((n, d) => n + d.marked, 0)
  return (
    <>
      <Lines name="Learner attendance" unit="%" max={100} labels={days.map((d) => `${day(d.date)} (${d.marked} marked)`)}
        series={[{ label: 'Attended', color: TEAL, values: days.map((d) => Math.round((d.attended / d.marked) * 100)) }]} />
      {marked / days.length < 10 && <p className="mt-2 text-xs text-slate-500">Few learners were marked on most days, so the line jumps easily.</p>}
    </>
  )
}

function Hours({ rows }: { rows: PlatformCharts['hours'] }) {
  const [on, setOn] = useState<number | null>(null)
  const max = Math.max(...rows.map((r) => r.actions), 0)
  if (!max) return <Nothing>Nothing recorded in this time.</Nothing>
  const top = niceMax(max)
  const best = rows.findIndex((r) => r.actions === max)
  const s = rows[on ?? best]
  const slot = (W - LEFT - RIGHT) / 24
  const y = (v: number) => TOP + (1 - v / top) * (H - TOP - BOTTOM)
  return (
    <>
      <p className="text-xs text-slate-600 mb-2">{on === null ? 'Busiest: ' : ''}{hour(s.hour)} to {hour(s.hour + 1)} <b className="text-slate-900">{s.actions.toLocaleString()} actions</b></p>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Actions by hour. Busiest from ${hour(best)} with ${max}`} onMouseLeave={() => setOn(null)}>
        {[0, 0.5, 1].map((f) => <g key={f}><line x1={LEFT} x2={W - RIGHT} y1={y(top * f)} y2={y(top * f)} stroke={f ? '#f1f5f9' : '#cbd5e1'} /><text x={LEFT - 6} y={y(top * f) + 3} textAnchor="end" fontSize="10" fill="#64748b">{top * f}</text></g>)}
        {rows.map((r, i) => {
          const h = r.actions ? Math.max(2, y(0) - y(r.actions)) : 0
          return (
            <g key={r.hour} onMouseEnter={() => setOn(i)}>
              <rect x={LEFT + i * slot} y={TOP} width={slot} height={H - TOP - BOTTOM} fill="transparent" />
              {h > 0 && <path d={bar(LEFT + i * slot + 1, y(0) - h, slot - 2, h)} fill={(on ?? best) === i ? BLUE : '#93b4f5'} />}
            </g>
          )
        })}
        {[0, 6, 12, 18].map((h) => <text key={h} x={LEFT + (h + 0.5) * slot} y={H - 4} textAnchor="middle" fontSize="10" fill="#64748b">{hour(h)}</text>)}
      </svg>
    </>
  )
}

/** A column with a rounded top and a square foot. */
function bar(x: number, y: number, w: number, h: number) {
  const r = Math.min(3, h, w / 2)
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`
}

function Roles({ rows }: { rows: PlatformCharts['roles'] }) {
  const max = Math.max(...rows.map((r) => r.actions), 0)
  const total = rows.reduce((n, r) => n + r.actions, 0)
  if (!max) return <Nothing>Nothing recorded in this time.</Nothing>
  const shown = rows.length > 6 ? rows.slice(0, 5) : rows
  const rest = rows.slice(shown.length).reduce((n, r) => n + r.actions, 0)
  const all = [...shown.map((r) => ({ label: roleName(r.key), n: r.actions })), ...(rest ? [{ label: 'Everyone else', n: rest }] : [])]
  return (
    <ul className="space-y-2.5">
      {all.map((r) => (
        <li key={r.label} title={`${r.label}: ${r.n.toLocaleString()} of ${total.toLocaleString()} actions`}>
          <div className="flex justify-between text-xs"><span className="text-slate-700">{r.label}</span><span className="text-slate-500 tabular-nums"><b className="text-slate-900">{r.n.toLocaleString()}</b> · {percent(r.n, total)}</span></div>
          <div className="mt-1 h-2 rounded bg-slate-100"><div className="h-full rounded bg-blue-600" style={{ width: `${Math.max(1, (r.n / max) * 100)}%` }} /></div>
        </li>
      ))}
    </ul>
  )
}

const percent = (n: number, total: number) => { const p = (n * 100) / total; return p > 0 && p < 1 ? 'under 1%' : p < 100 && p > 99 ? 'over 99%' : `${Math.round(p)}%` }

const ENDS: { key: Outcome; color: string; show: string | null }[] = [
  { key: 'DONE', color: '#0d9488', show: null },
  { key: 'REJECTED', color: '#f59e0b', show: null },
  { key: 'REFUSED', color: '#dc2626', show: 'refused' },
  { key: 'ERROR', color: '#7f1d1d', show: 'errors' },
]

function Outcomes({ rows }: { rows: PlatformCharts['outcomes'] }) {
  const [on, setOn] = useState<Outcome | null>(null)
  const of = (k: Outcome) => rows.find((r) => r.key === k)?.actions ?? 0
  const total = ENDS.reduce((n, e) => n + of(e.key), 0)
  if (!total) return <Nothing>Nothing recorded in this time.</Nothing>
  const r = 46, c = 2 * Math.PI * r
  const parts = ENDS.filter((e) => of(e.key))
  let from = 0
  const middle = on ?? 'DONE'
  return (
    <div className="flex items-center gap-5 my-auto">
      <svg viewBox="0 0 120 120" className="w-32 shrink-0" role="img" aria-label={ENDS.map((e) => `${OUTCOME[e.key].label}: ${of(e.key)}`).join(', ')} onMouseLeave={() => setOn(null)}>
        {parts.map((e) => {
          const len = (of(e.key) / total) * c, gap = parts.length > 1 ? 2 : 0, start = from
          from += len
          return <circle key={e.key} cx="60" cy="60" r={r} fill="none" stroke={e.color} strokeWidth={on === e.key ? 17 : 14} strokeDasharray={`${Math.max(1, len - gap)} ${c}`} strokeDashoffset={-start} transform="rotate(-90 60 60)" onMouseEnter={() => setOn(e.key)} />
        })}
        <text x="60" y="61" textAnchor="middle" fontSize={percent(of(middle), total).length > 4 ? 11 : 20} fontWeight="700" fill="#0f172a">{percent(of(middle), total)}</text>
        <text x="60" y="75" textAnchor="middle" fontSize="9" fill="#64748b">{OUTCOME[middle].label}</text>
      </svg>
      <ul className="flex-1 space-y-2">
        {ENDS.map((e) => {
          const line = <span className="flex items-center justify-between gap-2"><Key color={e.color} label={OUTCOME[e.key].label} /><b className="text-sm text-slate-900 tabular-nums">{of(e.key).toLocaleString()}</b></span>
          return <li key={e.key} title={OUTCOME[e.key].meaning} onMouseEnter={() => of(e.key) && setOn(e.key)} onMouseLeave={() => setOn(null)}>{e.show && of(e.key) ? <Link to={`/platform/activity?show=${e.show}`} className="block hover:underline">{line}</Link> : line}</li>
        })}
      </ul>
    </div>
  )
}

function Sizes({ rows }: { rows: PlatformCharts['sizes'] }) {
  const max = Math.max(...rows.map((s) => Math.max(s.learners, s.staff)), 0)
  if (!max) return <Nothing>No school has learners or staff yet.</Nothing>
  return (
    <>
      <div className="flex gap-4 mb-2"><Key color={BLUE} label="Learners" /><Key color={TEAL} label="Staff" /></div>
      <ul className="space-y-2.5">
        {rows.map((s) => (
          <li key={s.id}>
            <p className="text-xs text-slate-700 truncate" title={formatOrgName(s.name)}>{formatOrgName(s.name)}</p>
            {([[s.learners, BLUE, 'learners'], [s.staff, TEAL, 'staff']] as const).map(([n, color, what]) => (
              <div key={what} className="flex items-center gap-2 mt-0.5" title={`${n.toLocaleString()} ${what}`}>
                <div className="flex-1 h-2 rounded-r bg-slate-100"><div className="h-full rounded-r" style={{ width: `${(n / max) * 100}%`, minWidth: n ? 2 : 0, background: color }} /></div>
                <span className="w-9 text-right text-xs font-semibold text-slate-900 tabular-nums">{n.toLocaleString()}</span>
              </div>
            ))}
          </li>
        ))}
      </ul>
    </>
  )
}
