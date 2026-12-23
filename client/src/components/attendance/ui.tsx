// ============================================================================
// ATTENDANCE - SHARED UI
// ============================================================================
// Charts follow the dataviz rules: status colours never carry meaning alone
// (icon + label beside them), one series per chart, thin rounded marks with a
// 2px surface gap, a hover tooltip on every mark, and a text equivalent.
// Motion is small (rise, grow, ring draw) and off for "reduce motion".
// The page shell, cards and dialog come from the admissions kit so every
// school screen looks the same.
// ============================================================================

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { AdmissionsShell, Card, CardHeader, Dialog, EmptyState, Icon, Pill, btn, inputCls, labelCls } from '@/components/admissions/ui'
import { useAttendanceMonth, useStudentAttendance } from '@/hooks/use-attendance'
import { formatPersonName } from '@/lib/format-name'
import {
  STATUSES,
  STATUS_META,
  isoDate,
  longDate,
  parseIso,
  rateTone,
  shortDay,
  type AttendanceStatus,
  type Counts,
  type DayInfo,
  type TrendPoint,
} from '@/lib/attendance/meta'

export { AdmissionsShell as AttendanceShell, Card, CardHeader, Dialog, EmptyState, Icon, Pill, btn, inputCls, labelCls }

/** Staggered fade-up. */
export function Rise({ i = 0, className = '', children }: { i?: number; className?: string; children: ReactNode }) {
  return (
    <div className={`att-rise ${className}`} style={{ '--d': `${Math.min(i, 12) * 45}ms` } as CSSProperties}>
      {children}
    </div>
  )
}

/** Counts up to the value once, then follows changes. */
export function CountUp({ value, suffix = '' }: { value: number | null; suffix?: string }) {
  const [shown, setShown] = useState(0)
  const from = useRef(0)
  useEffect(() => {
    if (value === null) return
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduce) {
      setShown(value)
      from.current = value
      return
    }
    const start = performance.now()
    const begin = from.current
    let raf = 0
    const step = (t: number) => {
      const p = Math.min(1, (t - start) / 650)
      const eased = 1 - Math.pow(1 - p, 3)
      setShown(Math.round(begin + (value - begin) * eased))
      if (p < 1) raf = requestAnimationFrame(step)
      else from.current = value
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [value])
  if (value === null) return <>—</>
  return (
    <>
      {shown}
      {suffix}
    </>
  )
}

/** A rate meter: the arc draws in on mount; colour by level, with the level named for screen readers. */
export function RateRing({ rate, size = 64, stroke = 6, children }: { rate: number | null; size?: number; stroke?: number; children?: ReactNode }) {
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const [drawn, setDrawn] = useState(reduce ? rate ?? 0 : 0)
  useEffect(() => {
    if (reduce) {
      setDrawn(rate ?? 0)
      return
    }
    const id = requestAnimationFrame(() => setDrawn(rate ?? 0))
    return () => cancelAnimationFrame(id)
  }, [rate, reduce])
  const tone = rateTone(rate)
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={rate === null ? 'No marks yet' : `${rate}% attended, ${tone.label}`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={tone.track} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={tone.stroke}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - drawn / 100)}
          style={reduce ? undefined : { transition: 'stroke-dashoffset 0.9s cubic-bezier(0.22,1,0.36,1), stroke 0.3s' }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">{children ?? <span className={`text-sm font-bold ${tone.text}`}>{rate === null ? '—' : `${rate}%`}</span>}</div>
    </div>
  )
}

/** One whole split into status parts (2px surface gap between parts). */
export function StatusBar({ counts, className = 'h-2' }: { counts: Counts; className?: string }) {
  if (counts.marked === 0) return <div className={`${className} rounded-full bg-slate-100`} />
  return (
    <div className={`${className} flex gap-[2px] rounded-full overflow-hidden`}>
      {STATUSES.map((s) => {
        const n = counts[s.toLowerCase() as 'present' | 'late' | 'absent' | 'excused']
        if (!n) return null
        return (
          <div
            key={s}
            title={`${STATUS_META[s].label}: ${n}`}
            className="h-full first:rounded-l-full last:rounded-r-full transition-[flex-grow] duration-500"
            style={{ flexGrow: n, background: STATUS_META[s].hex }}
          />
        )
      })}
    </div>
  )
}

export function StatusLegend({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-center gap-3 flex-wrap text-[11px] text-slate-600 ${className}`}>
      {STATUSES.map((s) => (
        <span key={s} className="inline-flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-sm" style={{ background: STATUS_META[s].hex }} />
          {STATUS_META[s].label}
        </span>
      ))}
    </div>
  )
}

/** Attendance rate by school day: one series, bars from a 0 baseline, hover tooltip, last bar labelled. */
export function TrendBars({ points, onPick }: { points: TrendPoint[]; onPick?: (date: string) => void }) {
  const [hover, setHover] = useState<number | null>(null)
  if (points.length === 0) return <p className="text-sm text-slate-500 py-8 text-center">No school days yet this term.</p>
  const lastMarked = [...points].reverse().find((p) => p.rate !== null)
  return (
    <div className="relative">
      <div className="relative h-40 pl-8">
        {/* recessive grid: 50% and 100% */}
        {[100, 50, 0].map((g) => (
          <div key={g} className="absolute left-8 right-0 flex items-center" style={{ bottom: `${g}%` }}>
            <span className="absolute -left-8 w-7 text-right text-[10px] text-slate-400 tabular-nums -translate-y-1/2 top-0">{g}%</span>
            <div className={`w-full ${g === 0 ? 'h-px bg-slate-300' : 'h-px bg-slate-100'}`} />
          </div>
        ))}
        <div className="absolute inset-0 left-8 flex items-end gap-1.5">
          {points.map((p, i) => {
            const tone = rateTone(p.rate)
            const active = hover === i
            return (
              <button
                key={p.date}
                type="button"
                className="relative flex-1 h-full flex items-end justify-center group focus:outline-none"
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                onClick={() => onPick?.(p.date)}
                aria-label={`${longDate(p.date)}: ${p.rate === null ? 'no register taken' : `${p.rate}% attended, ${p.marked} marked`}`}
              >
                {p.rate === null ? (
                  <span className="w-full max-w-[28px] h-1 rounded-full border border-dashed border-slate-300" />
                ) : (
                  <span
                    className="att-grow w-full max-w-[28px] rounded-t-[4px] transition-opacity"
                    style={{ height: `${Math.max(p.rate, 2)}%`, background: tone.stroke, opacity: hover === null || active ? 1 : 0.45, '--d': `${i * 40}ms` } as CSSProperties}
                  />
                )}
                {p === lastMarked && hover === null && (
                  <span className="absolute text-[11px] font-bold text-slate-700 tabular-nums" style={{ bottom: `calc(${p.rate}% + 4px)` }}>
                    {p.rate}%
                  </span>
                )}
                {active && (
                  <span className="absolute z-10 bottom-full mb-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-slate-900 text-white text-[11px] px-2.5 py-1.5 shadow-lg pointer-events-none">
                    <b>{shortDay(p.date)}</b>
                    <br />
                    {p.rate === null ? 'No register taken' : `${p.rate}% attended · ${p.marked} marked`}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </div>
      <div className="pl-8 mt-1.5 flex gap-1.5" aria-hidden="true">
        {points.map((p) => (
          <span key={p.date} className="flex-1 text-center text-[10px] text-slate-500 truncate">
            {parseIso(p.date).toLocaleDateString('en-GB', { weekday: 'short' })} {parseIso(p.date).getDate()}
          </span>
        ))}
      </div>
    </div>
  )
}

/** Previous / next school day, and a month calendar that opens from the date. */
export function DateNav({ day, onChange, source = 'learners' }: { day: DayInfo | undefined; onChange: (iso: string) => void; source?: 'learners' | 'staff' }) {
  const today = isoDate(new Date())
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)

  // Close on a click outside or Escape
  useEffect(() => {
    if (!open) return
    const click = (e: MouseEvent) => box.current && !box.current.contains(e.target as Node) && setOpen(false)
    const key = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', click)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('mousedown', click)
      document.removeEventListener('keydown', key)
    }
  }, [open])

  const pick = (iso: string) => {
    setOpen(false)
    onChange(iso)
  }

  return (
    <div ref={box} className="relative flex items-center gap-1.5 bg-white rounded-xl ring-1 ring-slate-200 p-1 shadow-sm">
      <button
        type="button"
        className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-100 disabled:opacity-30"
        disabled={!day?.previousSchoolDay}
        onClick={() => day?.previousSchoolDay && onChange(day.previousSchoolDay)}
        title="Previous school day"
      >
        <Icon name="chevron_left" className="text-[20px]" />
      </button>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={`flex items-center gap-2 px-2.5 h-9 rounded-lg transition-colors ${open ? 'bg-blue-50' : 'hover:bg-slate-100'}`}
      >
        <Icon name="calendar_month" className="text-[18px] text-blue-600" />
        <span className="text-sm font-semibold text-slate-900 whitespace-nowrap">{day ? longDate(day.date) : '…'}</span>
        <Icon name="expand_more" className={`text-[18px] text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      <button
        type="button"
        className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-100 disabled:opacity-30"
        disabled={!day?.nextSchoolDay}
        onClick={() => day?.nextSchoolDay && onChange(day.nextSchoolDay)}
        title="Next school day"
      >
        <Icon name="chevron_right" className="text-[20px]" />
      </button>
      {day && !day.today && (
        <button type="button" className="px-3 h-9 rounded-lg text-xs font-bold text-blue-700 hover:bg-blue-50" onClick={() => onChange(today)}>
          Today
        </button>
      )}
      {open && <MonthCalendar selected={day?.date ?? today} onPick={pick} source={source} />}
    </div>
  )
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** A month grid: school days can be picked; closed and future days are greyed, with the reason on hover. */
function MonthCalendar({ selected, onPick, source }: { selected: string; onPick: (iso: string) => void; source: 'learners' | 'staff' }) {
  const today = isoDate(new Date())
  const thisMonth = today.slice(0, 7)
  const [month, setMonth] = useState(selected.slice(0, 7))
  const [hover, setHover] = useState<string | null>(null)
  const { data, isLoading } = useAttendanceMonth(month, true, source)
  const byDate = new Map((data ?? []).map((d) => [d.date, d]))

  const first = parseIso(`${month}-01`)
  const lead = (first.getDay() + 6) % 7 // Monday first
  const length = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()
  const shift = (n: number) => {
    const d = new Date(first.getFullYear(), first.getMonth() + n, 1)
    setMonth(isoDate(d).slice(0, 7))
  }
  const hovered = hover ? byDate.get(hover) : undefined
  const note = hover
    ? hover > today
      ? 'This day has not come yet.'
      : hovered && !hovered.schoolDay
        ? hovered.closedReason
        : hovered?.taken
          ? `${shortDay(hover)}: ${source === 'staff' ? 'staff were marked' : 'a register was taken'}.`
          : `${shortDay(hover)}: ${source === 'staff' ? 'no staff marked yet' : 'no register taken yet'}.`
    : null

  return (
    <div role="dialog" aria-label="Pick a date" className="att-rise absolute right-0 top-full mt-2 z-40 w-[320px] rounded-2xl bg-white shadow-xl ring-1 ring-slate-200 p-4">
      <div className="flex items-center justify-between mb-3">
        <button type="button" onClick={() => shift(-1)} className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-100" title="Previous month">
          <Icon name="chevron_left" className="text-[20px]" />
        </button>
        <p className="text-sm font-bold text-slate-900">{first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</p>
        <button
          type="button"
          onClick={() => shift(1)}
          disabled={month >= thisMonth}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent"
          title="Next month"
        >
          <Icon name="chevron_right" className="text-[20px]" />
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEKDAYS.map((w) => (
          <span key={w} className="text-[10px] font-semibold text-slate-400 uppercase py-1">
            {w}
          </span>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <span key={`b${i}`} />
        ))}
        {Array.from({ length }, (_, i) => {
          const iso = `${month}-${String(i + 1).padStart(2, '0')}`
          const d = byDate.get(iso)
          const future = iso > today
          const closed = !!d && !d.schoolDay
          const usable = !!d && d.schoolDay && !future
          const isSel = iso === selected
          const isToday = iso === today
          return (
            <button
              key={iso}
              type="button"
              disabled={!usable}
              onClick={() => onPick(iso)}
              onMouseEnter={() => setHover(iso)}
              onMouseLeave={() => setHover(null)}
              title={closed ? d?.closedReason ?? '' : future ? 'This day has not come yet.' : undefined}
              aria-label={`${longDate(iso)}${closed ? `, closed: ${d?.closedReason}` : ''}${d?.taken ? ', register taken' : ''}`}
              aria-current={isSel ? 'date' : undefined}
              className={`relative h-9 rounded-lg text-sm tabular-nums transition-all duration-150 ${
                isSel
                  ? 'bg-blue-600 text-white font-bold shadow-sm'
                  : usable
                    ? 'text-slate-800 font-medium hover:bg-blue-50 hover:text-blue-700'
                    : closed
                      ? 'text-slate-300 bg-slate-50 cursor-not-allowed'
                      : 'text-slate-300 cursor-not-allowed'
              } ${isToday && !isSel ? 'ring-1 ring-blue-600 text-blue-700 font-bold' : ''} ${isLoading ? 'animate-pulse' : ''}`}
            >
              {i + 1}
              {d?.taken && <span className={`absolute bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full ${isSel ? 'bg-white' : 'bg-teal-600'}`} />}
            </button>
          )
        })}
      </div>
      <p className="text-[11px] text-slate-500 mt-3 min-h-[16px]">{note ?? (isLoading ? 'Loading the school calendar…' : ' ')}</p>
      <div className="mt-2 pt-3 border-t border-slate-100 flex items-center justify-between">
        <div className="flex items-center gap-3 text-[11px] text-slate-500">
          <span className="inline-flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-teal-600" /> {source === 'staff' ? 'staff marked' : 'register taken'}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-3 h-3 rounded bg-slate-50 ring-1 ring-slate-200" /> no school
          </span>
        </div>
        <button type="button" onClick={() => onPick(today)} className="text-xs font-bold text-blue-700 hover:bg-blue-50 px-2.5 py-1.5 rounded-lg">
          Today
        </button>
      </div>
    </div>
  )
}

/** The school is closed that day: weekend, holiday, mid-term or between terms. */
export function ClosedDay({ day }: { day: DayInfo }) {
  return (
    <Card className="p-8 flex flex-col items-center text-center att-rise">
      <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mb-3">
        <Icon name={day.closedReason?.startsWith('Weekend') ? 'weekend' : 'beach_access'} className="text-[28px]" />
      </div>
      <p className="font-semibold text-slate-900">No register on {longDate(day.date)}</p>
      <p className="text-sm text-slate-500 mt-1">{day.closedReason}</p>
      {day.previousSchoolDay && <p className="text-xs text-slate-400 mt-3">The last school day was {longDate(day.previousSchoolDay)}.</p>}
    </Card>
  )
}

/** A student's term: rate ring, counts, one dot per marked day, and the days they missed. */
export function StudentRecordDialog({ studentId, onClose }: { studentId: string; onClose: () => void }) {
  const { data: r, isLoading, error } = useStudentAttendance(studentId)
  const days = r ? [...r.marks].reverse() : []
  const missed = r?.marks.filter((m) => m.status !== 'PRESENT') ?? []
  return (
    <Dialog
      title={r ? formatPersonName(r.name) : 'Attendance'}
      icon="person_check"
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
        <p className="text-red-700">This record could not be loaded.</p>
      ) : (
        <>
          <div className="flex items-center gap-4">
            <RateRing rate={r.termToDate.rate} size={76} stroke={7} />
            <div className="min-w-0">
              <p className="text-xs text-slate-500">
                {r.admissionNumber}
                {r.arm ? ` · ${r.arm}` : ''}
              </p>
              <p className="font-semibold text-slate-900">
                {r.termToDate.rate === null ? 'No marks yet' : `${r.termToDate.rate}% attended`} {r.term ? `in ${r.term}` : ''}
              </p>
              <div className="flex gap-2 mt-1.5 flex-wrap">
                {STATUSES.map((s) => (
                  <span key={s} className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full ${STATUS_META[s].soft} ${STATUS_META[s].text}`}>
                    <Icon name={STATUS_META[s].icon} className="text-[13px]" />
                    {r.termToDate[s.toLowerCase() as 'present']} {STATUS_META[s].label.toLowerCase()}
                  </span>
                ))}
                {r.notRecordedDays > 0 && (
                  <span
                    className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600"
                    title="School days the class register wasn't taken. They are not in the rate."
                  >
                    <Icon name="help" className="text-[13px]" />
                    {r.notRecordedDays} not recorded
                  </span>
                )}
              </div>
            </div>
          </div>
          {days.length > 0 && (
            <div>
              <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide mb-2">Each school day marked, oldest first</p>
              <div className="flex flex-wrap gap-[3px]">
                {days.map((m, i) => (
                  <span
                    key={m.date}
                    className="att-rise w-3.5 h-3.5 rounded-[4px] cursor-default"
                    style={{ background: STATUS_META[m.status].hex, '--d': `${Math.min(i, 40) * 12}ms` } as CSSProperties}
                    title={`${shortDay(m.date)}: ${STATUS_META[m.status].label}${m.reason ? ` (${m.reason})` : ''}`}
                  />
                ))}
              </div>
              <StatusLegend className="mt-2" />
            </div>
          )}
          <div>
            <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide mb-2">Days not present</p>
            {missed.length === 0 ? (
              <p className="text-sm text-slate-500">None this term.</p>
            ) : (
              <ul className="rounded-lg ring-1 ring-slate-200 divide-y divide-slate-100 max-h-56 overflow-y-auto">
                {missed.map((m) => (
                  <li key={m.date} className="px-3 py-2 flex items-center gap-3 text-sm">
                    <span className="w-24 shrink-0">
                      <StatusChip status={m.status} />
                    </span>
                    <span className="text-slate-800 w-36 shrink-0">{shortDay(m.date)}</span>
                    <span className="text-slate-500 truncate">{m.reason ?? ''}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </Dialog>
  )
}

export function StatusChip({ status }: { status: AttendanceStatus }) {
  const m = STATUS_META[status]
  return (
    <span className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full ${m.soft} ${m.text}`}>
      <Icon name={m.icon} className="text-[13px]" />
      {m.label}
    </span>
  )
}

/** Four big choices; the chosen one fills with its colour and pops. */
export function StatusToggle({ value, disabled, onChange }: { value: AttendanceStatus | null; disabled: boolean; onChange: (s: AttendanceStatus) => void }) {
  return (
    <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100" role="radiogroup" aria-label="Attendance">
      {STATUSES.map((s) => {
        const m = STATUS_META[s]
        const on = value === s
        return (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={disabled}
            onClick={() => onChange(s)}
            title={`${m.label} (${m.short})`}
            className={`h-9 px-2.5 sm:px-3 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all duration-150 disabled:cursor-not-allowed ${
              on ? `${m.solid} ${s === 'LATE' ? 'text-slate-900' : 'text-white'} shadow-sm att-pop` : 'text-slate-500 hover:bg-white hover:text-slate-800 disabled:hover:bg-transparent'
            } ${disabled && !on ? 'opacity-40' : ''}`}
          >
            <Icon name={m.icon} className="text-[16px]" />
            <span className="hidden md:inline">{m.label}</span>
          </button>
        )
      })}
    </div>
  )
}

export function Initials({ name, className = 'w-9 h-9 text-xs' }: { name: string; className?: string }) {
  const parts = name.trim().split(/\s+/)
  const text = ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase()
  return <span className={`rounded-full bg-slate-100 text-slate-700 font-bold flex items-center justify-center shrink-0 ${className}`}>{text}</span>
}
