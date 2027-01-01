// The staff dossier's cards on live data: teaching load, responsibilities, quick stats, recent activity.
// A figure the system can't give is "—", never 0.

import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useClassArms } from '@/hooks/use-class-arms'
import { useTeacherNotes } from '@/hooks/use-lesson-notes'
import { useStaffActivity } from '@/hooks/use-staff'
import { useStaffRecord } from '@/hooks/use-staff-attendance'
import { useTeachingOverview } from '@/hooks/use-teaching'
import { useTimetable } from '@/hooks/use-timetable'
import { DAY_SHORT, hm, periodsById } from '@/lib/timetable/types'

const TITLE = 'text-sm font-bold text-[var(--md-sys-color-on-surface,#1a1c1e)] uppercase tracking-wide'
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`
const Note = ({ children }: { children: ReactNode }) => <p className="text-sm text-gray-500">{children}</p>

const Failed = ({ error, retry }: { error: unknown; retry: () => void }) => (
  <div className="text-sm text-gray-600">
    <p>{(error as { message?: string } | null)?.message || 'This could not be loaded.'}</p>
    <button onClick={retry} className="mt-1 font-semibold text-blue-600 hover:underline">Try again</button>
  </div>
)

export function TeachingWorkloadCard({ staffId }: { staffId: string }) {
  const navigate = useNavigate()
  const teaching = useTeachingOverview(null)
  const timetable = useTimetable(null)

  const term = teaching.data?.term
  const load = teaching.data?.teachers.find((t) => t.staffId === staffId)
  const table = timetable.data && term && timetable.data.term.id === term.id ? timetable.data : null
  const periods = table ? periodsById(table.schoolDay) : null

  /** "Mon 08:00–08:40 · Wed 10:20–11:00" */
  const when = (armId: string, subjectId: string) => {
    if (!table || !periods) return timetable.isLoading ? 'Checking the timetable…' : 'Lesson times not available'
    const at = table.lessons
      .filter((l) => l.staffId === staffId && l.armId === armId && l.subjectId === subjectId)
      .map((l) => ({ day: l.day, p: periods.get(l.periodId) }))
      .sort((a, b) => a.day - b.day || (a.p?.start ?? '').localeCompare(b.p?.start ?? ''))
    if (!at.length) return 'Not on the timetable yet'
    return at.map(({ day, p }) => `${DAY_SHORT[day]}${p ? ` ${hm(p.start)}–${hm(p.end)}` : ''}`).join(' · ')
  }

  const used = load?.periods ?? 0
  const limit = load?.limit ?? teaching.data?.maxTeacherPeriods ?? 0
  const pct = limit ? Math.round((used / limit) * 100) : 0
  const over = used > limit
  const draft = !!table && table.lessons.length > 0 && !table.publishedAt

  return (
    <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
      <div className="flex items-center justify-between mb-4">
        <h3 className={TITLE}>Teaching Schedule & Workload</h3>
        <span className="text-xs font-semibold text-gray-600">{term ? `${term.name}, ${term.session}` : 'Current Term'}</span>
      </div>

      {teaching.isLoading ? <Note>Loading their classes…</Note>
        : !teaching.data ? <Failed error={teaching.error} retry={() => teaching.refetch()} />
        : (
          <>
            {/* Workload Meter */}
            <div className={`mb-6 p-4 rounded-lg ${over ? 'bg-amber-50' : 'bg-blue-50'}`}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-semibold text-gray-700">Weekly Workload</span>
                <span className={`text-lg font-bold ${over ? 'text-amber-700' : 'text-blue-600'}`}>{used}/{limit} periods</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-3">
                <div className={`h-3 rounded-full ${over ? 'bg-amber-500' : 'bg-blue-600'}`} style={{ width: `${Math.min(100, pct)}%` }}></div>
              </div>
              <p className="text-xs text-gray-600 mt-2">
                {pct}% capacity · {over ? `${plural(used - limit, 'period')} over the limit` : `${plural(limit - used, 'period')} available`}
                {load?.ownLimit != null && ' · their own limit'}
              </p>
            </div>

            {/* Class Assignments */}
            <div className="space-y-3">
              <h4 className="text-xs font-semibold text-gray-600 uppercase">Class Assignments</h4>
              {draft && <p className="text-xs text-amber-700">The timetable isn't published yet, so these times may change.</p>}
              {!load?.lines.length && <Note>No subjects given to them this term.</Note>}
              {load?.lines.map((l) => (
                <div key={l.armId + l.subjectId} className="p-3 border border-gray-200 rounded-lg hover:border-blue-300 transition-all">
                  <div className="flex items-center justify-between gap-3 mb-1">
                    <span className="text-sm font-semibold text-gray-900">{l.armName} · {l.subjectName}</span>
                    <span className="text-xs font-bold text-blue-600 whitespace-nowrap">{plural(l.periodsPerWeek, 'period')}/week</span>
                  </div>
                  <p className="text-xs text-gray-600">{when(l.armId, l.subjectId)}</p>
                </div>
              ))}
            </div>
          </>
        )}

      <button
        onClick={() => navigate('/teaching-assignments')}
        className="mt-4 w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-gray-300 text-gray-700 text-sm font-medium hover:bg-gray-50 transition-all"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
        </svg>
        Modify Teaching Assignment
      </button>
    </div>
  )
}

/** Only what the system records: the class they lead. */
export function ResponsibilitiesCard({ staffId }: { staffId: string }) {
  const arms = useClassArms()
  const led = (arms.data ?? []).filter((a) => a.leadCaregiverId === staffId && a.isActive)
  return (
    <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
      <h3 className={`${TITLE} mb-4`}>Additional Responsibilities</h3>
      {arms.isLoading ? <Note>Loading…</Note>
        : !arms.data ? <Failed error={arms.error} retry={() => arms.refetch()} />
        : !led.length ? <Note>They are not the class teacher of any class.</Note>
        : (
          <div className="space-y-2">
            {led.map((a) => (
              <div key={a.id} className="flex items-center gap-2">
                <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                <span className="text-sm text-gray-700">Class teacher of {a.fullName}</span>
              </div>
            ))}
          </div>
        )}
    </div>
  )
}

function Meter({ label, value, pct, tone, note }: { label: string; value: string; pct: number; tone: [string, string]; note?: string }) {
  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <span className="text-xs text-gray-600">{label}</span>
        <span className={`text-sm font-bold ${tone[0]}`}>{value}</span>
      </div>
      <div className="w-full bg-gray-200 rounded-full h-2">
        <div className={`${tone[1]} h-2 rounded-full`} style={{ width: `${Math.min(100, pct)}%` }}></div>
      </div>
      {note && <p className="mt-1 text-[11px] text-gray-500">{note}</p>}
    </div>
  )
}

export function QuickStatsCard({ staffId }: { staffId: string }) {
  const record = useStaffRecord(staffId)
  const notes = useTeacherNotes(staffId)

  const c = record.data?.termToDate
  const rate = c?.rate ?? null
  const rateTone: [string, string] = rate == null ? ['text-gray-500', 'bg-gray-300']
    : rate >= 90 ? ['text-green-600', 'bg-green-600'] : rate >= 75 ? ['text-amber-600', 'bg-amber-500'] : ['text-red-600', 'bg-red-600']
  const n = notes.data
  const wait = (q: { isLoading: boolean; isError: boolean }) => (q.isLoading ? 'Loading…' : q.isError ? 'Could not be loaded' : undefined)

  return (
    <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100">
      <h3 className={`${TITLE} mb-4`}>Quick Stats</h3>
      <div className="space-y-3">
        <Meter
          label="Attendance Rate"
          value={rate == null ? '—' : `${rate}%`}
          pct={rate ?? 0}
          tone={rateTone}
          note={wait(record) ?? (c?.marked ? `${c.present + c.late} of ${plural(c.marked, 'marked day')} this term` : 'No days marked this term')}
        />
        <Meter
          label="Lesson Notes (Current Term)"
          value={n?.expected ? `${n.in}/${n.expected}` : '—'}
          pct={n?.expected ? (n.in / n.expected) * 100 : 0}
          tone={n?.expected ? ['text-blue-600', 'bg-blue-600'] : ['text-gray-500', 'bg-gray-300']}
          note={wait(notes) ?? (n?.expected ? `Submitted so far, ${n.term}` : 'None expected so far')}
        />
        <div className="pt-2 border-t border-gray-200">
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-600">Excused Days This Term</span>
            <span className="font-bold text-gray-900">{c ? plural(c.excused, 'day') : '—'}</span>
          </div>
        </div>
      </div>
    </div>
  )
}

const DOT: Record<string, string> = { LESSON_NOTES: 'bg-blue-600', ATTENDANCE: 'bg-green-600', RESULTS: 'bg-purple-600' }
const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

function ago(at: string) {
  const min = Math.floor((Date.now() - new Date(at).getTime()) / 60000)
  if (min < 1) return 'Just now'
  if (min < 60) return `${plural(min, 'minute')} ago`
  if (min < 24 * 60) return `${plural(Math.floor(min / 60), 'hour')} ago`
  return DAY.format(new Date(at))
}

export function RecentActivityCard({ staffId }: { staffId: string }) {
  const q = useStaffActivity(staffId)
  return (
    <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
      <h3 className={`${TITLE} mb-4`}>Recent Activity Log</h3>
      {q.isLoading ? <Note>Loading…</Note>
        : !q.data ? <Failed error={q.error} retry={() => q.refetch()} />
        : !q.data.length ? <Note>Nothing recorded yet. What they save or submit in the app will show here.</Note>
        : (
          <div className="space-y-3">
            {q.data.map((a, i) => (
              <div key={a.at + i} className="flex items-start gap-3 p-3 rounded-lg hover:bg-gray-50 transition-all">
                <div className={`w-2 h-2 rounded-full mt-1.5 ${DOT[a.area] ?? 'bg-gray-400'}`}></div>
                <div className="flex-1">
                  <p className="text-sm text-gray-900">
                    <span className="font-semibold">{a.action}</span>{a.target ? `: ${a.target}` : ''}
                  </p>
                  <p className="text-xs text-gray-500">{ago(a.at)}</p>
                </div>
              </div>
            ))}
          </div>
        )}
    </div>
  )
}
