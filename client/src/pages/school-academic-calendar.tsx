// ============================================================================
// SCHOOL SETTINGS → ACADEMIC CALENDAR (School Admin)
// ============================================================================
// The sessions this school runs on. By default that is the tenant calendar the
// tenant admin keeps. A school that runs a different year can add its own
// sessions: for those dates they replace the tenant's, everywhere in the app
// (attendance days, terms, results). It can go back to the tenant calendar at
// any time. The tenant calendar itself is never changed from here.
// ============================================================================

import { SessionStartBanner } from '@/components/academic-calendar/SessionStartBanner'
import { useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { UnifiedSidebar } from '@/components/layout/UnifiedSidebar'
import { PageHeader } from '@/components/layout/PageHeader'
import { PageFooter } from '@/components/layout/PageFooter'
import { Dialog, Icon, btn } from '@/components/admissions/ui'
import { SessionDetailsDrawer } from '@/components/academic-calendar/SessionDetailsDrawer'
import { SessionFormModal } from '@/components/academic-calendar/SessionFormModal'
import {
  useActivateSession,
  useCreateSchoolSession,
  useDeleteSession,
  useReturnToTenantCalendar,
  useSchoolCalendar,
  useUpdateSession,
} from '@/hooks/use-academic-calendar'
import { errorText } from '@/lib/admissions/meta'
import { fmtDay } from '@/lib/academic-calendar/validation'
import { formatOrgName } from '@/lib/format-name'
import { useAuth } from '@/store'
import { useCurrentSchool } from '@/hooks/use-schools'
import type { AcademicSession, SessionInput } from '@/types'

const pill = 'text-[11px] font-bold tracking-wide'

const STATUS: Record<AcademicSession['status'], { label: string; cls: string }> = {
  CURRENT: { label: 'Current', cls: 'bg-emerald-100 text-emerald-800' },
  UPCOMING: { label: 'Upcoming', cls: 'bg-blue-100 text-blue-800' },
  ARCHIVED: { label: 'Archived', cls: 'bg-slate-100 text-slate-600' },
}

const range = (a: string, b: string) => `${fmtDay(a)} – ${fmtDay(b)}`
const isOwn = (s: AcademicSession) => s.schoolId != null

function SourceChip({ own }: { own: boolean }) {
  return own ? (
    <span className={`${pill} px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 inline-flex items-center gap-1`}>
      <Icon name="school" className="text-[13px]" /> Your school's own
    </span>
  ) : (
    <span className={`${pill} px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 inline-flex items-center gap-1`}>
      <Icon name="account_tree" className="text-[13px]" /> Tenant calendar
    </span>
  )
}

function ProgressRing({ percent }: { percent: number }) {
  const r = 15.9
  const c = 2 * Math.PI * r
  return (
    <div className="relative w-16 h-16 shrink-0">
      <svg className="w-16 h-16 -rotate-90" viewBox="0 0 36 36">
        <circle cx="18" cy="18" r={r} fill="none" stroke="currentColor" strokeWidth="3" className="text-white/20" />
        <circle
          cx="18"
          cy="18"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={`${(percent / 100) * c} ${c}`}
          className="text-white transition-all duration-700"
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-sm font-bold text-white">{percent}%</span>
    </div>
  )
}

export default function SchoolAcademicCalendarPage() {
  const { tenant } = useAuth()
  const { data: school } = useCurrentSchool()
  const schoolName = school?.name ? formatOrgName(school.name) : 'Your school'
  const tenantName = tenant?.name ? formatOrgName(tenant.name) : 'your group'

  const cal = useSchoolCalendar()
  const create = useCreateSchoolSession()
  const update = useUpdateSession()
  const activate = useActivateSession()
  const remove = useDeleteSession()
  const goBack = useReturnToTenantCalendar()

  const [form, setForm] = useState<AcademicSession | 'new' | null>(null)
  const [details, setDetails] = useState<AcademicSession | null>(null)
  const [confirmBack, setConfirmBack] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState<AcademicSession | null>(null)

  const data = cal.data
  const sessions = data?.sessions ?? []
  const current = sessions.find((s) => s.status === 'CURRENT' && isOwn(s)) ?? sessions.find((s) => s.status === 'CURRENT')
  const ownCount = sessions.filter(isOwn).length
  const usesOwn = data?.usesOwnCalendar ?? false
  const currentTerm = current?.terms.find((t) => t.id === current.currentTermId)

  /** The school's own calendar, for the form's name and overlap checks (returned sessions don't count). */
  const ownCalendar = useMemo(() => sessions.filter(isOwn), [sessions])

  const onCreate = async (input: SessionInput) => {
    const created = await create.mutateAsync(input)
    setForm(null)
    toast.success(
      `${created.name} added to ${schoolName}'s calendar` + (created.status === 'CURRENT' ? ' and set as current' : '') + '.'
    )
  }

  const onSave = async (input: SessionInput) => {
    if (!form || form === 'new') return
    const saved = await update.mutateAsync({ id: form.id, input })
    setForm(null)
    toast.success(`${saved.name} saved`)
  }

  const makeCurrent = (s: AcademicSession) =>
    activate.mutate(s.id, {
      onSuccess: () => toast.success(`${schoolName} now runs on its own ${s.name} session`),
    })

  const doDelete = (s: AcademicSession) =>
    remove.mutate(s.id, {
      onSuccess: () => {
        toast.success(`${s.name} deleted`)
        setConfirmDelete(null)
      },
    })

  const doGoBack = () =>
    goBack.mutate(undefined, {
      onSuccess: () => {
        toast.success(`${schoolName} is back on the ${tenantName} calendar`)
        setConfirmBack(false)
      },
    })

  return (
    <div className="min-h-screen bg-slate-50">
      <UnifiedSidebar />
      <div className="pl-72 pt-16">
        <PageHeader />
        <main className="relative px-8 py-8 overflow-hidden">
          <div className="absolute -top-32 -right-20 w-96 h-96 bg-blue-600/10 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute top-64 -left-24 w-80 h-80 bg-teal-600/10 rounded-full blur-3xl pointer-events-none" />

          <div className="relative max-w-7xl mx-auto flex flex-col gap-6">
            <SessionStartBanner />
            {/* Title */}
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div>
                <span className={`${pill} uppercase tracking-widest text-blue-700`}>School Settings</span>
                <h1 className="text-3xl font-bold tracking-tight text-slate-900 mt-1">Academic Calendar</h1>
                <p className="text-sm text-slate-600 mt-1 flex items-center gap-2 flex-wrap">
                  {schoolName}
                  <span className="text-slate-300">•</span>
                  {cal.isLoading ? 'Loading…' : usesOwn ? (
                    <span className="text-amber-800 font-semibold">Runs its own calendar</span>
                  ) : (
                    <span className="text-teal-800 font-semibold">Follows the {tenantName} calendar</span>
                  )}
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {usesOwn && (
                  <button type="button" className={btn.secondary} onClick={() => setConfirmBack(true)}>
                    <span className="flex items-center gap-2">
                      <Icon name="settings_backup_restore" className="text-[18px]" /> Use the tenant calendar
                    </span>
                  </button>
                )}
                <button type="button" className={btn.primary} onClick={() => setForm('new')} disabled={!data}>
                  <Icon name="calendar_add_on" className="text-[18px]" />
                  {usesOwn ? 'Add a session' : 'Create our own calendar'}
                </button>
              </div>
            </div>

            {cal.isError && (
              <p className="p-4 rounded-xl bg-red-50 text-sm text-red-700 flex items-center gap-2">
                <Icon name="error" className="text-[18px]" /> {errorText(cal.error, 'Could not load the calendar.')}
              </p>
            )}

            {/* Current session hero */}
            {cal.isLoading ? (
              <div className="h-44 rounded-2xl bg-white animate-pulse" />
            ) : current ? (
              <section
                className={`rounded-2xl p-6 text-white shadow-lg relative overflow-hidden ${
                  isOwn(current) ? 'bg-gradient-to-br from-amber-600 to-orange-700' : 'bg-gradient-to-br from-blue-700 to-teal-700'
                }`}
              >
                <div className="absolute -right-16 -top-16 w-56 h-56 rounded-full bg-white/10 blur-2xl pointer-events-none" />
                <div className="relative flex flex-col md:flex-row md:items-center gap-6">
                  <ProgressRing percent={current.progressPercent ?? 0} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`${pill} uppercase tracking-widest text-white/80`}>Current session</span>
                      <span className={`${pill} px-2 py-0.5 rounded-full bg-white/20`}>
                        {isOwn(current) ? "Your school's own" : `From ${tenantName}`}
                      </span>
                    </div>
                    <h2 className="text-2xl font-bold mt-1">{current.label}</h2>
                    <p className="text-sm text-white/85 mt-0.5">
                      {range(current.startDate, current.endDate)} · Week {current.currentWeek ?? 0} of {current.totalWeeks}
                      {currentTerm && (
                        <>
                          {' '}
                          · {current.onBreak ? `On break, ${currentTerm.name} next` : `${currentTerm.name} in progress`}
                        </>
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDetails(current)}
                    className="px-4 py-2.5 rounded-lg bg-white/15 hover:bg-white/25 text-sm font-semibold flex items-center gap-2 transition-colors"
                  >
                    <Icon name="visibility" className="text-[18px]" /> View terms & holidays
                  </button>
                </div>
                <div className="relative grid grid-cols-1 sm:grid-cols-3 gap-3 mt-5">
                  {current.terms.map((t) => (
                    <div
                      key={t.id}
                      className={`p-3 rounded-xl ${t.status === 'ACTIVE' ? 'bg-white/25 ring-1 ring-white/50' : 'bg-white/10'}`}
                    >
                      <p className="text-sm font-semibold">{t.name}</p>
                      <p className="text-xs text-white/80">
                        {range(t.startDate, t.endDate)} · {t.weeks} wks
                      </p>
                      {t.midTermStart && t.midTermEnd && (
                        <p className="text-[11px] text-white/70 mt-0.5">Mid-term: {range(t.midTermStart, t.midTermEnd)}</p>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            ) : (
              <section className="rounded-2xl p-6 bg-white ring-1 ring-slate-200 flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center">
                  <Icon name="event_busy" className="text-[24px]" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-slate-900">No current session</h2>
                  <p className="text-sm text-slate-600">
                    {ownCount
                      ? 'Set one of your sessions as current below.'
                      : `${tenantName} has no current session yet. You can wait for it, or create your own.`}
                  </p>
                </div>
              </section>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
              {/* Sessions the school runs on */}
              <section className="lg:col-span-2 bg-white rounded-2xl ring-1 ring-slate-200 shadow-sm">
                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                      <Icon name="date_range" className="text-[20px] text-blue-700" /> Sessions {schoolName} runs on
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Your own sessions replace the tenant's for the same dates. Everything else comes from {tenantName}.
                    </p>
                  </div>
                </div>
                {sessions.length === 0 && !cal.isLoading ? (
                  <div className="p-10 text-center text-sm text-slate-500">No sessions yet.</div>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {sessions.map((s) => {
                      const own = isOwn(s)
                      return (
                        <li key={s.id} className="px-5 py-4 flex flex-col md:flex-row md:items-center gap-3 hover:bg-slate-50/60 transition-colors">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-semibold text-slate-900">{s.name}</span>
                              <span className={`${pill} px-2 py-0.5 rounded-full ${STATUS[s.status].cls}`}>{STATUS[s.status].label}</span>
                              <SourceChip own={own} />
                              {s.historical && (
                                <span className={`${pill} px-2 py-0.5 rounded-full bg-violet-100 text-violet-800 inline-flex items-center gap-1`}>
                                  <Icon name="history_edu" className="text-[13px]" /> Past · before the system
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-600 mt-1">
                              {range(s.startDate, s.endDate)} · {s.terms.length} term{s.terms.length === 1 ? '' : 's'} · {s.totalWeeks} weeks
                            </p>
                            <div className="flex gap-1.5 flex-wrap mt-2">
                              {s.terms.map((t) => (
                                <span key={t.id} className={`${pill} px-2 py-0.5 rounded bg-slate-100 text-slate-600`}>
                                  {t.name}: {fmtDay(t.startDate)} – {fmtDay(t.endDate)}
                                </span>
                              ))}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0 flex-wrap">
                            <button type="button" className={btn.ghost} onClick={() => setDetails(s)}>
                              <Icon name="visibility" className="text-[16px]" /> View
                            </button>
                            {own && (s.status !== 'ARCHIVED' || s.historical) && (
                              <button type="button" className={btn.ghost} onClick={() => setForm(s)}>
                                <Icon name="edit" className="text-[16px]" /> Edit
                              </button>
                            )}
                            {own && s.status === 'UPCOMING' && (
                              <button type="button" className={btn.ghost} onClick={() => makeCurrent(s)} disabled={activate.isPending}>
                                <Icon name="play_circle" className="text-[16px]" /> Set as current
                              </button>
                            )}
                            {own && !s.activatedAt && (
                              <button
                                type="button"
                                className={btn.ghost}
                                onClick={() => setConfirmDelete(s)}
                                aria-label={`Delete ${s.name}`}
                              >
                                <Icon name="delete" className="text-[16px]" />
                              </button>
                            )}
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </section>

              {/* Side panels */}
              <aside className="flex flex-col gap-6">
                <section className="bg-white rounded-2xl ring-1 ring-slate-200 p-5 flex flex-col gap-3">
                  <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                    <Icon name="help" className="text-[20px] text-slate-500" /> How it works
                  </h2>
                  <ul className="flex flex-col gap-2.5 text-xs text-slate-600">
                    <li className="flex gap-2">
                      <Icon name="account_tree" className="text-[16px] text-teal-700 shrink-0" />
                      <span>
                        By default {schoolName} follows the calendar {tenantName} sets. Changes there reach you automatically.
                      </span>
                    </li>
                    <li className="flex gap-2">
                      <Icon name="school" className="text-[16px] text-amber-700 shrink-0" />
                      <span>
                        If your year runs differently, create your own session. Once you set it as current, attendance,
                        terms and results use it instead of the tenant's.
                      </span>
                    </li>
                    <li className="flex gap-2">
                      <Icon name="settings_backup_restore" className="text-[16px] text-blue-700 shrink-0" />
                      <span>You can go back to the tenant calendar at any time. Records made under your own session are kept.</span>
                    </li>
                  </ul>
                </section>

                <section className="bg-white rounded-2xl ring-1 ring-slate-200 p-5 flex flex-col gap-3">
                  <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                    <Icon name="account_tree" className="text-[20px] text-teal-700" /> {tenantName} calendar
                  </h2>
                  {(data?.tenantSessions ?? []).length === 0 ? (
                    <p className="text-xs text-slate-500">The tenant admin hasn't added any sessions yet.</p>
                  ) : (
                    <ul className="flex flex-col gap-2">
                      {data!.tenantSessions.map((s) => (
                        <li key={s.id}>
                          <button
                            type="button"
                            onClick={() => setDetails(s)}
                            className="w-full text-left p-3 rounded-lg bg-slate-50 hover:bg-slate-100 transition-colors flex items-center justify-between gap-2"
                          >
                            <span>
                              <span className="text-sm font-medium text-slate-900">{s.name}</span>
                              <span className="block text-xs text-slate-500">{range(s.startDate, s.endDate)}</span>
                            </span>
                            <span className={`${pill} px-2 py-0.5 rounded-full ${STATUS[s.status].cls}`}>{STATUS[s.status].label}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="text-[11px] text-slate-500">Only the tenant admin can change these.</p>
                </section>

                {(data?.ownArchived ?? []).length > 0 && (
                  <section className="bg-white rounded-2xl ring-1 ring-slate-200 p-5 flex flex-col gap-3">
                    <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                      <Icon name="inventory_2" className="text-[20px] text-slate-500" /> Your past sessions
                    </h2>
                    <ul className="flex flex-col gap-2">
                      {data!.ownArchived.map((s) => (
                        <li key={s.id}>
                          <button
                            type="button"
                            onClick={() => setDetails(s)}
                            className="w-full text-left p-3 rounded-lg bg-slate-50 hover:bg-slate-100 transition-colors"
                          >
                            <span className="text-sm font-medium text-slate-900">{s.name}</span>
                            <span className="block text-xs text-slate-500">
                              {s.returnedToTenantOn
                                ? `Went back to the tenant calendar on ${fmtDay(s.returnedToTenantOn)}`
                                : range(s.startDate, s.endDate)}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </aside>
            </div>
          </div>
        </main>
        <PageFooter />
      </div>

      {form && (
        <SessionFormModal
          scope="school"
          ownerName={schoolName}
          initial={form === 'new' ? undefined : form}
          existingNames={ownCalendar.filter((s) => form === 'new' || s.id !== form.id).map((s) => s.name)}
          otherSessions={ownCalendar
            .filter((s) => form === 'new' || s.id !== form.id)
            .map((s) => ({ name: s.name, start: s.startDate, end: s.endDate }))}
          currentName={current && isOwn(current) ? current.name : undefined}
          onClose={() => setForm(null)}
          onCreate={onCreate}
          onSave={form === 'new' ? undefined : onSave}
          saving={create.isPending || update.isPending}
        />
      )}

      {details && (
        <SessionDetailsDrawer
          session={details}
          onClose={() => setDetails(null)}
          onEdit={() => {
            setForm(details)
            setDetails(null)
          }}
          lockedReason={isOwn(details) ? undefined : `This session belongs to the ${tenantName} calendar. Only the tenant admin can change it.`}
        />
      )}

      {confirmBack && (
        <Dialog
          title="Go back to the tenant calendar?"
          icon="settings_backup_restore"
          tone="teal"
          onClose={() => setConfirmBack(false)}
          footer={
            <>
              <button type="button" className={btn.secondary} onClick={() => setConfirmBack(false)}>
                Keep our own calendar
              </button>
              <button type="button" className={btn.primary} onClick={doGoBack} disabled={goBack.isPending}>
                <Icon name="settings_backup_restore" className="text-[18px]" /> Use the tenant calendar
              </button>
            </>
          }
        >
          <p>
            {schoolName} will follow the {tenantName} calendar again, starting today.
          </p>
          <ul className="list-disc pl-5 text-xs text-slate-600 flex flex-col gap-1">
            <li>Your current session is archived, not deleted. Attendance, scores and results recorded under it are kept.</li>
            <li>Your sessions that were never used are deleted.</li>
            <li>Your earlier, finished sessions stay as they are.</li>
          </ul>
        </Dialog>
      )}

      {confirmDelete && (
        <Dialog
          title={`Delete ${confirmDelete.name}?`}
          icon="delete"
          tone="amber"
          onClose={() => setConfirmDelete(null)}
          footer={
            <>
              <button type="button" className={btn.secondary} onClick={() => setConfirmDelete(null)}>
                Cancel
              </button>
              <button type="button" className={btn.warn} onClick={() => doDelete(confirmDelete)} disabled={remove.isPending}>
                <Icon name="delete" className="text-[18px]" /> Delete session
              </button>
            </>
          }
        >
          <p>This session was never used, so nothing refers to it. Its terms and holidays are deleted with it.</p>
        </Dialog>
      )}
    </div>
  )
}
