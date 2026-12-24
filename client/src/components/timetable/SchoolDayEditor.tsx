// The school day of each section (bell schedule): lesson periods and breaks, the same every
// school day, plus which days of the week are school days.
import { useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { Card, Icon, btn, inputCls } from '@/components/admissions/ui'
import { useSaveSchoolDays, useSaveSectionDay } from '@/hooks/use-timetable'
import { DAY_SHORT, hm, minutes, type PeriodKind, type SchoolDay, type SectionDay } from '@/lib/timetable/types'

interface Row {
  label: string
  start: string
  end: string
  kind: PeriodKind
}

const toRows = (s: SectionDay): Row[] => s.periods.map((p) => ({ label: p.label, start: hm(p.start), end: hm(p.end), kind: p.kind }))

const addMinutes = (t: string, m: number) => {
  const total = Math.min(23 * 60 + 59, minutes(t) + m)
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

/** A typical day to start from: 8 lessons of 40 minutes, a short break after the 3rd and a long one after the 6th. */
function starter(lesson = 40): Row[] {
  const rows: Row[] = []
  let t = '08:00'
  for (let i = 1; i <= 8; i++) {
    rows.push({ label: `Period ${i}`, start: t, end: addMinutes(t, lesson), kind: 'LESSON' })
    t = addMinutes(t, lesson)
    if (i === 3 || i === 6) {
      const len = i === 3 ? 20 : 30
      rows.push({ label: i === 3 ? 'Short break' : 'Long break', start: t, end: addMinutes(t, len), kind: 'BREAK' })
      t = addMinutes(t, len)
    }
  }
  return rows
}

function problemOf(rows: Row[]): string | null {
  if (!rows.some((r) => r.kind === 'LESSON')) return 'Add at least one lesson period.'
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i]
    if (!r.start || !r.end) return `Row ${i + 1}: give its start and end times.`
    if (minutes(r.end) <= minutes(r.start)) return `Row ${i + 1}: it must end after it starts.`
    const len = minutes(r.end) - minutes(r.start)
    if (r.kind === 'LESSON' && (len < 20 || len > 120)) return `Row ${i + 1}: a lesson period is 20 to 120 minutes long.`
    if (i > 0 && minutes(r.start) < minutes(rows[i - 1].end)) return `Row ${i + 1}: it starts before the row above ends.`
  }
  return null
}

export function SchoolDayEditor({ schoolDay, editable }: { schoolDay: SchoolDay; editable: boolean }) {
  const saveDays = useSaveSchoolDays()
  const [days, setDays] = useState<number[]>(schoolDay.days)
  useEffect(() => setDays(schoolDay.days), [schoolDay.days])
  const daysDirty = days.join(',') !== schoolDay.days.join(',')

  return (
    <div className="flex flex-col gap-6">
      <Card className="p-5 flex flex-wrap items-center gap-4">
        <span className="w-10 h-10 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center"><Icon name="date_range" className="text-[22px]" /></span>
        <div className="flex-1 min-w-[220px]">
          <p className="text-sm font-semibold text-slate-900">School days</p>
          <p className="text-xs text-slate-600">The timetable fills these days. Taking a day away removes its lessons.</p>
        </div>
        <div className="flex gap-1.5" role="group" aria-label="School days">
          {[1, 2, 3, 4, 5, 6].map((d) => {
            const on = days.includes(d)
            return (
              <button key={d} type="button" disabled={!editable} aria-pressed={on}
                onClick={() => setDays((prev) => (on ? prev.filter((x) => x !== d) : [...prev, d].sort()))}
                className={`w-12 py-2 rounded-lg text-sm font-semibold border ${on ? 'bg-blue-700 border-blue-700 text-white' : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'}`}>
                {DAY_SHORT[d]}
              </button>
            )
          })}
        </div>
        {daysDirty && (
          <button type="button" className={btn.primary} disabled={saveDays.isPending || days.length === 0}
            onClick={() => saveDays.mutate(days, { onSuccess: () => toast.success('School days saved') })}>
            {saveDays.isPending ? 'Saving…' : 'Save days'}
          </button>
        )}
      </Card>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {schoolDay.sections.map((s) => <SectionCard key={s.section} section={s} days={schoolDay.days.length} editable={editable} />)}
      </div>
    </div>
  )
}

function SectionCard({ section, days, editable }: { section: SectionDay; days: number; editable: boolean }) {
  const save = useSaveSectionDay()
  const savedKey = JSON.stringify(section.periods)
  const [rows, setRows] = useState<Row[]>(() => toRows(section))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setRows(toRows(section)), [savedKey])
  const dirty = JSON.stringify(rows) !== JSON.stringify(toRows(section))
  const problem = useMemo(() => (rows.length ? problemOf(rows) : null), [rows])
  const lessons = rows.filter((r) => r.kind === 'LESSON').length
  const last = rows[rows.length - 1]

  const set = (i: number, patch: Partial<Row>) => setRows((prev) => prev.map((r, j) => (j === i ? { ...r, ...patch } : r)))
  const add = (kind: PeriodKind) => {
    const start = last ? last.end : '08:00'
    const lessonLen = rows.find((r) => r.kind === 'LESSON') ? minutes(rows.find((r) => r.kind === 'LESSON')!.end) - minutes(rows.find((r) => r.kind === 'LESSON')!.start) : 40
    const label = kind === 'BREAK' ? 'Break' : `Period ${lessons + 1}`
    setRows((prev) => [...prev, { label, start, end: addMinutes(start, kind === 'BREAK' ? 20 : lessonLen), kind }])
  }
  const onSave = () => {
    if (problem) return toast.error(problem)
    save.mutate(
      { section: section.section, periods: rows.map((r) => ({ ...r, start: `${r.start}:00`, end: `${r.end}:00` })) },
      { onSuccess: () => toast.success(`${section.label} school day saved`) },
    )
  }

  return (
    <Card className="overflow-hidden">
      <div className="p-5 border-b border-slate-100 flex items-start gap-3">
        <span className="w-10 h-10 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center shrink-0"><Icon name="schedule" className="text-[22px]" /></span>
        <div className="flex-1 min-w-0">
          <h2 className="text-base font-bold text-slate-900">{section.label}</h2>
          <p className="text-xs text-slate-600">
            {rows.length ? `${hm(rows[0].start)} to ${hm(last.end)} · ${lessons} lesson period${lessons === 1 ? '' : 's'} a day · ${lessons * days} a week` : 'No school day set yet'}
          </p>
        </div>
      </div>
      {rows.length === 0 ? (
        <div className="p-6 text-center flex flex-col items-center gap-3">
          <p className="text-sm text-slate-600">Set when lessons and breaks happen. Every class in {section.label} follows this day.</p>
          {editable && (
            <div className="flex gap-2">
              <button type="button" className={btn.primary} onClick={() => setRows(starter(section.section === 'EARLY_YEARS' || section.section === 'PRIMARY' ? 35 : 40))}>
                Start from a typical day
              </button>
              <button type="button" className={btn.secondary} onClick={() => add('LESSON')}>Start empty</button>
            </div>
          )}
        </div>
      ) : (
        <div className="p-4 flex flex-col gap-1.5">
          {rows.map((r, i) => (
            <div key={i} className={`flex items-center gap-2 rounded-lg px-2 py-1.5 ${r.kind === 'BREAK' ? 'bg-amber-50/70' : 'bg-slate-50'}`}>
              <Icon name={r.kind === 'BREAK' ? 'coffee' : 'menu_book'} className={`text-[18px] ${r.kind === 'BREAK' ? 'text-amber-700' : 'text-blue-700'}`} />
              <label className="sr-only" htmlFor={`${section.section}-l-${i}`}>Name</label>
              <input id={`${section.section}-l-${i}`} className={`${inputCls} py-1.5 flex-1 min-w-0`} value={r.label} disabled={!editable} maxLength={40}
                onChange={(e) => set(i, { label: e.target.value })} />
              <label className="sr-only" htmlFor={`${section.section}-s-${i}`}>Starts</label>
              <input id={`${section.section}-s-${i}`} type="time" className={`${inputCls} py-1.5 w-[110px]`} value={r.start} disabled={!editable}
                onChange={(e) => set(i, { start: e.target.value })} />
              <span className="text-slate-400">–</span>
              <label className="sr-only" htmlFor={`${section.section}-e-${i}`}>Ends</label>
              <input id={`${section.section}-e-${i}`} type="time" className={`${inputCls} py-1.5 w-[110px]`} value={r.end} disabled={!editable}
                onChange={(e) => set(i, { end: e.target.value })} />
              {editable && (
                <>
                  <button type="button" title={r.kind === 'BREAK' ? 'Make it a lesson' : 'Make it a break'} className="p-1 rounded text-slate-500 hover:bg-white"
                    onClick={() => set(i, { kind: r.kind === 'BREAK' ? 'LESSON' : 'BREAK' })}>
                    <Icon name="swap_horiz" className="text-[18px]" />
                  </button>
                  <button type="button" title="Remove" className="p-1 rounded text-slate-500 hover:bg-white hover:text-red-700"
                    onClick={() => setRows((prev) => prev.filter((_, j) => j !== i))}>
                    <Icon name="close" className="text-[18px]" />
                  </button>
                </>
              )}
            </div>
          ))}
          {problem && <p className="text-xs text-red-700 flex items-center gap-1 mt-1"><Icon name="error" className="text-[14px]" /> {problem}</p>}
          {editable && (
            <div className="flex flex-wrap items-center gap-2 mt-2">
              <button type="button" className={btn.secondary + ' text-sm'} onClick={() => add('LESSON')}><Icon name="add" className="text-[16px]" /> Lesson period</button>
              <button type="button" className={btn.secondary + ' text-sm'} onClick={() => add('BREAK')}><Icon name="coffee" className="text-[16px]" /> Break</button>
              <span className="flex-1" />
              {dirty && <button type="button" className={btn.secondary} onClick={() => setRows(toRows(section))} disabled={save.isPending}>Discard</button>}
              <button type="button" className={btn.primary} onClick={onSave} disabled={!dirty || save.isPending || !!problem}>
                {save.isPending ? 'Saving…' : 'Save'}
              </button>
            </div>
          )}
          {editable && section.periods.length > 0 && dirty && (
            <p className="text-[11px] text-slate-500 mt-1">Lessons stay in their period (period 3 stays period 3). Lessons in a period you remove or turn into a break are taken off the timetable.</p>
          )}
        </div>
      )}
    </Card>
  )
}
