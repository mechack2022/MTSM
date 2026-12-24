// A week as day columns of time-ordered lessons: for a teacher, whose lessons may come from
// sections with different school days (so there is no single row of periods).
import { Icon } from '@/components/admissions/ui'
import { DAY_NAMES, hm, minutes, subjectTone } from '@/lib/timetable/types'

export interface DayItem {
  key: string
  day: number
  start: string
  end: string
  title: string
  sub: string
  periodLabel: string
  toneKey: string
  warn?: boolean
}

export function WeekByDay({ days, items, empty }: { days: number[]; items: DayItem[]; empty: string }) {
  if (!items.length) {
    return (
      <div className="p-10 text-center text-sm text-slate-500">
        <Icon name="event_available" className="text-[32px] text-slate-300" />
        <p className="mt-2">{empty}</p>
      </div>
    )
  }
  return (
    <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(150px, 1fr))` }}>
      {days.map((d) => {
        const list = items.filter((i) => i.day === d).sort((a, b) => minutes(a.start) - minutes(b.start))
        return (
          <div key={d} className="flex flex-col gap-2 min-w-0">
            <div className="flex items-baseline justify-between px-1">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600">{DAY_NAMES[d]}</h3>
              <span className="text-[11px] text-slate-400">{list.length} lesson{list.length === 1 ? '' : 's'}</span>
            </div>
            {list.length === 0 && <div className="rounded-lg border border-dashed border-slate-200 p-3 text-xs text-slate-400 text-center">Free day</div>}
            {list.map((i) => (
              <div key={i.key} className={`rounded-lg border p-2.5 ${i.warn ? 'bg-red-50 border-red-300 text-red-900' : subjectTone(i.toneKey)}`}>
                <p className="text-[11px] font-semibold opacity-70 tabular-nums">{hm(i.start)}–{hm(i.end)} · {i.periodLabel}</p>
                <p className="text-sm font-bold leading-tight mt-0.5 truncate" title={i.title}>{i.title}</p>
                <p className="text-xs opacity-80 truncate" title={i.sub}>{i.sub}</p>
                {i.warn && <p className="text-[11px] font-semibold mt-1 flex items-center gap-1"><Icon name="error" className="text-[13px]" /> Clashes with another lesson</p>}
              </div>
            ))}
          </div>
        )
      })}
    </div>
  )
}
