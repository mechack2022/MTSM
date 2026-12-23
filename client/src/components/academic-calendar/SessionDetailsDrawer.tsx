// Side panel for one academic session: terms, holidays (add / remove / generate
// Nigerian public holidays) and a CSV download. Backed by /api/v1/academic-calendar.

import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import api from '@/lib/api-client'
import {
  useAddHoliday,
  useDeleteHoliday,
  useGenerateStatutoryHolidays,
  useSessionHolidays,
} from '@/hooks/use-academic-calendar'
import {
  HOLIDAY_TYPE_LABELS,
  type AcademicSession,
  type CalendarHoliday,
  type HolidayType,
} from '@/types'

const pill = 'text-[11px] font-bold tracking-wide'

function Icon({ name, className = '' }: { name: string; className?: string }) {
  return (
    <span className={`material-symbols-outlined leading-none ${className}`} aria-hidden="true">
      {name}
    </span>
  )
}

export const fmtDay = (iso: string) =>
  new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

const span = (a: string, b: string) => (a === b ? fmtDay(a) : `${fmtDay(a)} – ${fmtDay(b)}`)

const TERM_STATUS_STYLE = {
  ACTIVE: 'bg-teal-100 text-teal-800',
  COMPLETED: 'bg-slate-200 text-slate-700',
  UPCOMING: 'bg-blue-50 text-blue-800',
} as const

const SESSION_STATUS_STYLE = {
  CURRENT: 'bg-teal-100 text-teal-800',
  UPCOMING: 'bg-blue-50 text-blue-800',
  ARCHIVED: 'bg-slate-100 text-slate-600',
} as const

// ----------------------------------------------------------------------------
// CSV export (session, terms, holidays)
// ----------------------------------------------------------------------------

const csvCell = (v: string | number | null | undefined) => {
  const s = v == null ? '' : String(v)
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** Downloads the session's terms and holidays as CSV. Fetches holidays fresh. */
export async function downloadSessionCsv(session: AcademicSession) {
  const holidays = (await api.get<CalendarHoliday[]>(`/academic-calendar/sessions/${session.id}/holidays`)).data
  const rows: (string | number | null)[][] = [
    ['Section', 'Name', 'Start', 'End', 'Weeks / Days', 'Mid-term start', 'Mid-term end', 'Type / Status'],
    ['Session', session.label, session.startDate, session.endDate, session.totalWeeks, '', '', session.status],
    ...session.terms.map((t) => [
      'Term',
      t.name,
      t.startDate,
      t.endDate,
      t.weeks,
      t.midTermStart,
      t.midTermEnd,
      t.status,
    ]),
    ...holidays.map((h) => [
      'Holiday',
      h.name,
      h.startDate,
      h.endDate,
      h.days,
      '',
      '',
      HOLIDAY_TYPE_LABELS[h.type],
    ]),
  ]
  const csv = '﻿' + rows.map((r) => r.map(csvCell).join(',')).join('\n')
  const href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = href
  a.download = `academic-calendar-${session.name.replace('/', '-')}.csv`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(href), 1000)
}

// ----------------------------------------------------------------------------
// Drawer
// ----------------------------------------------------------------------------

export function SessionDetailsDrawer(props: {
  session: AcademicSession
  initialTab?: 'terms' | 'holidays'
  onClose: () => void
  onEdit: () => void
  /** Why the viewer can't change this session (e.g. a school viewing the tenant calendar) */
  lockedReason?: string
}) {
  const { session: s, onClose } = props
  const [tab, setTab] = useState<'terms' | 'holidays'>(props.initialTab ?? 'terms')
  // A past (historical) session stays editable so migration mistakes can be fixed
  const archived = s.status === 'ARCHIVED' && !s.historical
  const readOnly = archived || !!props.lockedReason

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/30 backdrop-blur-[2px]" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside role="dialog" aria-modal="true" aria-label={`${s.name} details`} className="w-full max-w-2xl h-full bg-white shadow-2xl flex flex-col">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl font-semibold text-slate-900">{s.label}</h2>
              <span className={`px-2.5 py-0.5 rounded-full uppercase ${pill} ${SESSION_STATUS_STYLE[s.status]}`}>{s.status}</span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              {span(s.startDate, s.endDate)} · {s.totalWeeks} weeks
              {s.status === 'CURRENT' && s.progressPercent != null && ` · ${s.progressPercent}% complete (week ${s.currentWeek})`}
              {s.status === 'CURRENT' && s.onBreak && ' · on break'}
            </p>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => downloadSessionCsv(s).catch(() => toast.error('Download failed'))}
              className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100"
              title="Download as CSV"
              aria-label="Download as CSV"
            >
              <Icon name="download" className="text-[20px]" />
            </button>
            {!readOnly && (
              <button onClick={props.onEdit} className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100" title="Edit session" aria-label="Edit session">
                <Icon name="edit_calendar" className="text-[20px]" />
              </button>
            )}
            <button onClick={onClose} aria-label="Close" className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100">
              <Icon name="close" className="text-[22px]" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="px-6 pt-4">
          <div className="inline-flex p-1 rounded-lg bg-slate-100">
            {(
              [
                ['terms', `Terms (${s.terms.length})`],
                ['holidays', `Holidays (${s.holidayCount})`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold ${tab === id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {readOnly && (
            <p className="mb-4 p-3 rounded-lg bg-slate-100 text-xs text-slate-700 flex items-center gap-2">
              <Icon name="lock" className="text-[18px]" /> {archived ? 'Archived sessions are read-only.' : props.lockedReason}
            </p>
          )}
          {tab === 'terms' ? <TermsTab session={s} /> : <HolidaysTab session={s} readOnly={readOnly} />}
        </div>
      </aside>
    </div>
  )
}

function TermsTab({ session: s }: { session: AcademicSession }) {
  if (s.terms.length === 0) return <p className="text-sm text-slate-500">No terms defined.</p>
  return (
    <div className="flex flex-col gap-3">
      {s.terms.map((t) => (
        <div key={t.id} className={`p-4 rounded-xl ${t.id === s.currentTermId ? 'bg-teal-50 ring-1 ring-teal-200' : 'bg-slate-50'}`}>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="font-semibold text-slate-900">{t.name}</span>
            <span className={`px-2 py-0.5 rounded-full uppercase ${pill} ${TERM_STATUS_STYLE[t.status]}`}>
              {t.status}
              {t.currentWeek ? ` · week ${t.currentWeek}/${t.weeks}` : ''}
            </span>
          </div>
          <dl className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
            <div>
              <dt className="text-slate-500">Dates</dt>
              <dd className="text-slate-900">{span(t.startDate, t.endDate)}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Length</dt>
              <dd className="text-slate-900">{t.weeks} weeks</dd>
            </div>
            <div>
              <dt className="text-slate-500">Mid-term break</dt>
              <dd className="text-slate-900">{t.midTermStart && t.midTermEnd ? span(t.midTermStart, t.midTermEnd) : 'Not set'}</dd>
            </div>
          </dl>
        </div>
      ))}
    </div>
  )
}

function HolidaysTab({ session: s, readOnly }: { session: AcademicSession; readOnly: boolean }) {
  const { data: holidays, isLoading } = useSessionHolidays(s.id)
  const add = useAddHoliday()
  const del = useDeleteHoliday()
  const generate = useGenerateStatutoryHolidays()
  const [name, setName] = useState('')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [type, setType] = useState<HolidayType>('PUBLIC_HOLIDAY')
  const [confirmId, setConfirmId] = useState<string | null>(null)

  const field = 'px-3 py-2 rounded-lg bg-white ring-1 ring-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30'

  const submit = () => {
    if (!name.trim() || !start) return toast.error('Enter a name and a start date')
    add.mutate(
      { sessionId: s.id, input: { name: name.trim(), startDate: start, endDate: end || undefined, type } },
      {
        onSuccess: () => {
          toast.success(`${name.trim()} added`)
          setName('')
          setStart('')
          setEnd('')
        },
      }
    )
  }

  return (
    <div className="flex flex-col gap-4">
      {!readOnly && (
        <>
          <div className="p-4 rounded-xl bg-slate-50 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className={`${pill} uppercase text-slate-500`}>Add holiday, break or event</span>
              <button
                onClick={() =>
                  generate.mutate(s.id, {
                    onSuccess: (list) => toast.success(`Public holidays up to date (${list.filter((h) => h.statutory).length} in this session)`),
                  })
                }
                disabled={generate.isPending}
                className="text-xs font-semibold text-blue-700 hover:underline flex items-center gap-1 disabled:opacity-50"
                title="Adds any missing Nigerian Federal public holidays within the session dates"
              >
                <Icon name="auto_awesome" className="text-[16px]" /> Add Nigerian public holidays
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Eid-el-Fitr, Inter-house sports" className={field} />
              <select value={type} onChange={(e) => setType(e.target.value as HolidayType)} className={field}>
                {Object.entries(HOLIDAY_TYPE_LABELS).map(([id, label]) => (
                  <option key={id} value={id}>{label}</option>
                ))}
              </select>
              <label className="flex flex-col gap-1 text-xs text-slate-600">
                Start
                <input type="date" value={start} min={s.startDate} max={s.endDate} onChange={(e) => setStart(e.target.value)} className={field} />
              </label>
              <label className="flex flex-col gap-1 text-xs text-slate-600">
                End <span className="text-slate-400">(optional, defaults to start)</span>
                <input type="date" value={end} min={start || s.startDate} max={s.endDate} onChange={(e) => setEnd(e.target.value)} className={field} />
              </label>
            </div>
            <div className="flex justify-end">
              <button onClick={submit} disabled={add.isPending} className="px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-600 disabled:opacity-50">
                Add
              </button>
            </div>
            <p className="text-[11px] text-slate-500">
              Eid-el-Fitr, Eid-el-Kabir and Eid-el-Maulud follow the lunar calendar — add them once the Federal Government announces the dates.
            </p>
          </div>
        </>
      )}

      {isLoading ? (
        <p className="text-sm text-slate-500">Loading holidays…</p>
      ) : !holidays?.length ? (
        <p className="text-sm text-slate-500">No holidays yet.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-slate-100 rounded-xl ring-1 ring-slate-200">
          {holidays.map((h) => (
            <li key={h.id} className="px-4 py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-900 flex items-center gap-2 flex-wrap">
                  {h.name}
                  {h.statutory && <span className={`${pill} uppercase text-teal-700`}>Federal</span>}
                </p>
                <p className="text-xs text-slate-500">
                  {span(h.startDate, h.endDate)} · {h.days} day{h.days === 1 ? '' : 's'} · {HOLIDAY_TYPE_LABELS[h.type]}
                </p>
              </div>
              {!readOnly &&
                (confirmId === h.id ? (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() =>
                        del.mutate(
                          { sessionId: s.id, holidayId: h.id },
                          { onSuccess: () => { setConfirmId(null); toast.success(`${h.name} removed`) } }
                        )
                      }
                      className="px-2.5 py-1 rounded-md bg-red-600 text-white text-xs font-semibold"
                    >
                      Remove
                    </button>
                    <button onClick={() => setConfirmId(null)} className="px-2.5 py-1 rounded-md bg-slate-100 text-xs font-semibold">
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setConfirmId(h.id)}
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-red-50 hover:text-red-600 shrink-0"
                    aria-label={`Remove ${h.name}`}
                  >
                    <Icon name="delete" className="text-[18px]" />
                  </button>
                ))}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
