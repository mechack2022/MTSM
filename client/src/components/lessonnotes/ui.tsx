// ============================================================================
// LESSON NOTES - SHARED UI PIECES
// ============================================================================
// Progress ring, subject tile, due badge, status pill and the term's week strip,
// used by the teacher, review, scheme-of-work and template pages.
// ============================================================================

import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { Icon, Pill } from '@/components/admissions/ui'
import { NOTE_STATUS, dayDate, shortDate, type ReviewStatus, type Week } from '@/lib/lessonnote/types'

const reduce = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** How much of something is done: teal when complete, blue on the way, slate when nothing yet. */
export function ProgressRing({ done, total, size = 72, stroke = 7, label, children }: {
  done: number; total: number; size?: number; stroke?: number; label: string; children?: ReactNode
}) {
  const pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0
  const [drawn, setDrawn] = useState(reduce() ? pct : 0)
  useEffect(() => {
    if (reduce()) { setDrawn(pct); return }
    const id = requestAnimationFrame(() => setDrawn(pct))
    return () => cancelAnimationFrame(id)
  }, [pct])
  const tone = total === 0 ? { s: '#cbd5e1', t: '#f1f5f9', x: 'text-slate-400' } : pct >= 100 ? { s: '#0d9488', t: '#ccfbf1', x: 'text-teal-700' } : { s: '#2563eb', t: '#dbeafe', x: 'text-blue-700' }
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`${label}: ${done} of ${total}`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={tone.t} strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={tone.s} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - drawn / 100)}
          style={reduce() ? undefined : { transition: 'stroke-dashoffset 0.9s cubic-bezier(0.22,1,0.36,1), stroke 0.3s' }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        {children ?? <span className={`text-sm font-bold tabular-nums ${tone.x}`}>{total === 0 ? '—' : `${pct}%`}</span>}
      </div>
    </div>
  )
}

const TILE_TONES = ['bg-blue-50 text-blue-700', 'bg-teal-50 text-teal-700', 'bg-violet-50 text-violet-700', 'bg-amber-50 text-amber-700', 'bg-sky-50 text-sky-700', 'bg-rose-50 text-rose-700']
const toneOf = (key: string) => TILE_TONES[[...key].reduce((a, ch) => a + ch.charCodeAt(0), 0) % TILE_TONES.length]

/** A subject's icon in a tinted square; the tint follows the subject, so it is the same on every page. */
export function SubjectTile({ icon, name, size = 'md' }: { icon: string | null; name: string; size?: 'sm' | 'md' | 'lg' }) {
  const box = size === 'lg' ? 'w-12 h-12 rounded-xl' : size === 'sm' ? 'w-8 h-8 rounded-lg' : 'w-10 h-10 rounded-lg'
  const ic = size === 'lg' ? 'text-[26px]' : size === 'sm' ? 'text-[18px]' : 'text-[22px]'
  return (
    <span className={`${box} ${toneOf(name)} flex items-center justify-center shrink-0`} aria-hidden="true">
      <Icon name={icon || 'menu_book'} className={ic} />
    </span>
  )
}

export function NoteStatusPill({ status, late, label }: { status: ReviewStatus | null; late?: boolean; label?: string }) {
  if (!status) return <Pill cls="bg-slate-100 text-slate-600"><Icon name="radio_button_unchecked" className="text-[13px]" /> {label ?? 'Not started'}</Pill>
  const m = NOTE_STATUS[status]
  return (
    <span className="inline-flex items-center gap-1">
      <Pill cls={m.cls}><Icon name={m.icon} className="text-[13px]" /> {label ?? m.label}</Pill>
      {late && <Pill cls="bg-amber-100 text-amber-800">Late</Pill>}
    </span>
  )
}

const DAY_MS = 86_400_000
export function daysUntil(iso: string) {
  const d = new Date(iso + 'T00:00:00').getTime()
  const t = new Date(); t.setHours(0, 0, 0, 0)
  return Math.round((d - t.getTime()) / DAY_MS)
}

/** "Due Fri 8 Jan · in 3 days", "Due today", "3 days past due". done = already sent. */
export function DueBadge({ due, done }: { due: string | null; done?: boolean }) {
  if (!due) return <span className="text-xs text-slate-500">No due date</span>
  const n = daysUntil(due)
  const when = n === 0 ? 'today' : n === 1 ? 'tomorrow' : n > 1 ? `in ${n} days` : `${-n} day${n === -1 ? '' : 's'} ago`
  const cls = done ? 'bg-slate-100 text-slate-600' : n < 0 ? 'bg-amber-100 text-amber-800' : n <= 2 ? 'bg-blue-100 text-blue-800' : 'bg-slate-100 text-slate-700'
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold whitespace-nowrap ${cls}`}>
      <Icon name={!done && n < 0 ? 'schedule' : 'event'} className="text-[13px]" />
      Due {dayDate(due)} · {when}
    </span>
  )
}

/**
 * The term as a strip of weeks. fill (0–1) shows how much of each week is done; the current week is ringed;
 * weeks with no school are hatched. onPick makes the weeks buttons.
 */
export function WeekStrip({ weeks, selected, fill, onPick, label }: {
  weeks: Week[]; selected?: number; fill?: (w: Week) => number | null; onPick?: (n: number) => void; label?: (w: Week) => string
}) {
  return (
    <div className="flex gap-1.5 overflow-x-auto pb-1" role={onPick ? 'tablist' : undefined} aria-label="Weeks of the term">
      {weeks.map((w, i) => {
        const f = fill?.(w) ?? null
        const sel = selected === w.number
        const text = label?.(w) ?? `Week ${w.number}, ${shortDate(w.start)}${w.schoolDays === 0 ? `, ${w.closedReason ?? 'no school'}` : ''}`
        const body = (
          <>
            <span className={`text-[11px] font-bold ${sel ? 'text-white' : w.current ? 'text-blue-700' : 'text-slate-600'}`}>W{w.number}</span>
            <span className={`block h-1.5 w-full rounded-full overflow-hidden ${sel ? 'bg-white/30' : 'bg-slate-100'}`}
              style={w.schoolDays === 0 ? { backgroundImage: 'repeating-linear-gradient(45deg, #e2e8f0 0 3px, transparent 3px 6px)' } : undefined}>
              {f !== null && w.schoolDays > 0 && (
                <span className={`att-grow block h-full rounded-full ${sel ? 'bg-white' : f >= 1 ? 'bg-teal-600' : 'bg-blue-600'}`}
                  style={{ width: `${Math.round(f * 100)}%`, '--d': `${i * 35}ms` } as CSSProperties} />
              )}
            </span>
          </>
        )
        const cls = `relative min-w-[48px] flex-1 flex flex-col items-center gap-1 rounded-lg px-1.5 py-1.5 transition-colors ${
          sel ? 'bg-blue-600 shadow-sm' : w.current ? 'ring-2 ring-blue-300 bg-blue-50/60' : 'bg-white border border-slate-200'} ${onPick && !sel ? 'hover:border-blue-300 hover:bg-blue-50/40' : ''}`
        return onPick ? (
          <button key={w.number} type="button" role="tab" aria-selected={sel} title={text} aria-label={text} className={cls} onClick={() => onPick(w.number)}>{body}</button>
        ) : (
          <div key={w.number} title={text} className={cls}>{body}</div>
        )
      })}
    </div>
  )
}

/** A small labelled figure with an icon, as on the teacher pages. */
export function Figure({ icon, label, value, hint, tone = 'blue' }: { icon: string; label: string; value: ReactNode; hint?: string; tone?: 'blue' | 'teal' | 'amber' | 'red' | 'slate' }) {
  const t = { blue: 'bg-blue-50 text-blue-700', teal: 'bg-teal-50 text-teal-700', amber: 'bg-amber-50 text-amber-700', red: 'bg-red-50 text-red-700', slate: 'bg-slate-100 text-slate-600' }[tone]
  return (
    <div className="flex items-start gap-3">
      <span className={`w-9 h-9 rounded-lg ${t} flex items-center justify-center shrink-0`}><Icon name={icon} className="text-[20px]" /></span>
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
        <p className="text-xl font-bold text-slate-900 tabular-nums leading-tight">{value}</p>
        {hint && <p className="text-xs text-slate-500 truncate">{hint}</p>}
      </div>
    </div>
  )
}
