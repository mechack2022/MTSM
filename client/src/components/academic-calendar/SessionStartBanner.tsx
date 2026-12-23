// "2026/2027 began on 20 Nov but isn't the current session yet." Shown on the calendar pages,
// the dashboards and the enrolment form. A session normally starts by itself on its start date
// (nightly job); this appears when it couldn't, because another session is still current, or
// before the night run. Teaching, score sheets and registers wait for a current session.

import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useActivateSession, useCalendarSummary } from '@/hooks/use-academic-calendar'
import { useAuth } from '@/store'
import { accessScopeOf } from '@/config/route-access'

const day = (s: string) => new Date(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

export function SessionStartBanner({ className = '' }: { className?: string }) {
  const { data } = useCalendarSummary()
  const { user } = useAuth()
  const activate = useActivateSession()
  const due = data?.startDue
  if (!due) return null

  const tenantAdmin = accessScopeOf(user) === 'TENANT'
  const schoolAdmin = user?.roleName?.toUpperCase() === 'SCHOOL_ADMIN'
  const canAct = due.groupCalendar ? tenantAdmin : schoolAdmin
  const calendarPage = tenantAdmin ? '/tenant-config/academic-calendar' : '/school-settings/academic-calendar'
  const who = due.groupCalendar
    ? 'The Tenant Admin sets it in Tenant Settings › Academic Calendar (this school runs on the group calendar).'
    : 'A School Admin sets it in School Settings › Academic Calendar.'

  const setCurrent = () => {
    const extra = due.currentName ? ` ${due.currentName} will be archived.` : ''
    if (!window.confirm(`Make ${due.name} the current session?${extra}`)) return
    activate.mutate(due.sessionId, { onSuccess: () => toast.success(`${due.name} is now the current session`) })
  }

  return (
    <div role="alert" className={`rounded-xl bg-amber-50 ring-1 ring-amber-200 px-4 py-3 text-sm text-amber-900 flex flex-wrap items-start gap-3 ${className}`}>
      <span className="material-symbols-outlined text-[22px] text-amber-700">event_upcoming</span>
      <div className="flex-1 min-w-[260px]">
        <p className="font-semibold">
          {due.name} began on {day(due.startDate)} but isn’t the current session yet
        </p>
        <p className="mt-0.5">
          {due.currentName
            ? `${due.currentName} is still marked current${due.currentEnds ? ` (it ended ${day(due.currentEnds)})` : ''}, so ${due.name} wasn't started automatically.`
            : `It starts automatically tonight.`}{' '}
          Until then, teaching assignments, score sheets and registers use {due.currentName ?? 'no session'}. {canAct ? '' : who}
        </p>
      </div>
      {canAct && (
        <div className="flex items-center gap-2">
          <button
            onClick={setCurrent}
            disabled={activate.isPending}
            className="px-3.5 py-2 rounded-lg bg-amber-600 text-white font-semibold hover:bg-amber-700 disabled:opacity-60"
          >
            Set as current now
          </button>
          <Link to={calendarPage} className="px-3.5 py-2 rounded-lg bg-white ring-1 ring-amber-300 font-semibold hover:bg-amber-100">
            Open calendar
          </Link>
        </div>
      )}
    </div>
  )
}
