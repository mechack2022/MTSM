import { Icon } from '@/components/attendance/ui'
import { fmt } from '@/components/family/ui'
import { clock, type FreeDay, type Slot } from '@/lib/meetings/types'

/** The days and half-hours someone is free; used by the parent to ask and by the school to suggest. */
export function TimePicker({ q, slot, onPick }: { q: { data?: FreeDay[]; isLoading: boolean; isError: boolean; refetch: () => unknown }; slot: Slot | null; onPick: (s: Slot) => void }) {
  if (q.isLoading) return <p className="py-6 flex items-center justify-center gap-2 text-sm text-slate-500"><Icon name="progress_activity" className="animate-spin text-[20px]" />Finding free times…</p>
  if (q.isError) return <p className="py-6 text-center text-sm text-slate-500">The free times didn’t load. <button type="button" className="font-semibold text-blue-700" onClick={() => q.refetch()}>Try again</button></p>
  if (!q.data?.length) return <p className="py-6 text-center text-sm text-slate-500">No free times in the school calendar yet.</p>
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      {q.data.map((d) => (
        <div key={d.date} className="rounded-lg ring-1 ring-slate-200 p-2.5">
          <p className="text-xs font-bold text-slate-700 mb-2">{fmt.weekday(d.date)}</p>
          <div className="flex flex-col gap-1.5 max-h-[150px] overflow-y-auto">
            {d.times.map((t) => {
              const on = slot?.date === d.date && slot.time === t
              return <button key={t} type="button" aria-pressed={on} aria-label={`${fmt.weekday(d.date)}, ${clock(t)}`} onClick={() => onPick({ date: d.date, time: t })} className={`py-1.5 rounded-md text-xs font-semibold shrink-0 ${on ? 'bg-blue-600 text-white' : 'bg-slate-50 text-slate-700 hover:bg-blue-50'}`}>{clock(t)}</button>
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
