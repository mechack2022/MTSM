// ============================================================================
// TENANT CONFIGURATION - ACADEMIC CALENDAR
// ============================================================================
// Manage academic sessions, terms and holiday schedules inherited by every
// campus. Sessions and terms come from /api/v1/academic-calendar
// (see docs/ACADEMIC_CALENDAR_API.md). The school-adoption panel above the
// metrics still uses the dummy config-inheritance store.
// ============================================================================

import { useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import {
  useAcademicSessions,
  useActivateSession,
  useCreateSession,
  useDeleteSession,
  useUpdateSession,
} from '@/hooks/use-academic-calendar'
import { useNavigate } from 'react-router-dom'
import { downloadSessionCsv, SessionDetailsDrawer } from '@/components/academic-calendar/SessionDetailsDrawer'
import type { AcademicSession as ApiSession, SessionInput } from '@/types'
import { TenantAdminSidebar } from '@/components/layout/TenantAdminSidebar'
import { InheritancePanel, PolicyPicker } from '@/components/config-inheritance/ConfigInheritance'
import {
  calendarSnapshot,
  inheritanceActions,
  moduleStats,
  useModuleConfig,
  type OverridePolicy,
} from '@/components/config-inheritance/store'

import { PageHeader } from '@/components/layout/PageHeader'
import { PageFooter } from '@/components/layout/PageFooter'
interface CreateOpts {
  makeCurrent: boolean
  autoSync: boolean
  /** Set when the session is published as the tenant default calendar. */
  defaultPolicy?: OverridePolicy
}

const DEFAULT_TERM_LABELS = ['First Term', 'Second Term', 'Third Term']

// ----------------------------------------------------------------------------
// Types & dummy data
// ----------------------------------------------------------------------------

type SessionStatus = 'current' | 'upcoming' | 'archived'
type TermStatus = 'completed' | 'active' | 'upcoming'

interface Term {
  name: string
  start: string // ISO date
  end: string
  weeks: number
  midTerm: string
  status?: TermStatus
  currentWeek?: number
  notes?: { icon: string; text: string; tone: 'success' | 'warning' | 'neutral' }[]
  action?: string
}

interface ArchiveSnapshot {
  enrolled: number
  passRate: number
  campuses: number
  closedBy: string
  checksum: string
}

interface AcademicSession {
  id: string
  name: string // e.g. 2024/2025
  start: string
  end: string
  status: SessionStatus
  approval?: string
  terms: Term[]
  enrolled?: number
  progress?: { percent: number; week: number; totalWeeks: number }
  archive?: ArchiveSnapshot
}

const CAMPUS_COUNT = 15

/** "28–31 Oct" style label for a mid-term break, or "Not set". */
function midTermLabel(start: string | null, end: string | null) {
  if (!start || !end) return 'Not set'
  const s = new Date(start + 'T00:00:00')
  const e = new Date(end + 'T00:00:00')
  const sameMonth = s.getMonth() === e.getMonth()
  const day = (d: Date) => d.getDate()
  const mon = (d: Date) => d.toLocaleDateString('en-GB', { month: 'short' })
  return sameMonth ? `${mon(s)} ${day(s)}–${day(e)}` : `${mon(s)} ${day(s)} – ${mon(e)} ${day(e)}`
}

/** Maps an API session onto the shape the cards below render. */
function fromApi(a: ApiSession): AcademicSession {
  return {
    id: a.id,
    name: a.name,
    start: a.startDate,
    end: a.endDate,
    status: a.status.toLowerCase() as SessionStatus,
    approval:
      a.status === 'UPCOMING'
        ? a.inheritStatutoryHolidays
          ? `Planned — ${a.holidayCount} public holidays inherited`
          : 'Planned — custom holiday schedule'
        : undefined,
    terms: a.terms.map((t) => ({
      name: t.name,
      start: t.startDate,
      end: t.endDate,
      weeks: t.weeks,
      midTerm: midTermLabel(t.midTermStart, t.midTermEnd),
      status: t.status.toLowerCase() as TermStatus,
      currentWeek: t.currentWeek ?? undefined,
    })),
    progress:
      a.status === 'CURRENT' && a.progressPercent != null
        ? { percent: a.progressPercent, week: a.currentWeek ?? 0, totalWeeks: a.totalWeeks }
        : undefined,
  }
}

// ----------------------------------------------------------------------------
// Helpers
// ----------------------------------------------------------------------------

const fmtDate = (iso: string) =>
  new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

const fmtMonthYear = (iso: string) =>
  new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })

const range = (start: string, end: string) => `${fmtDate(start)} – ${fmtDate(end)}`

const weeksBetween = (start: string, end: string) =>
  Math.max(1, Math.round((new Date(end).getTime() - new Date(start).getTime()) / (7 * 86_400_000)))

function Icon({ name, className = '' }: { name: string; className?: string }) {
  return (
    <span className={`material-symbols-outlined leading-none ${className}`} aria-hidden="true">
      {name}
    </span>
  )
}

const pill = 'text-[11px] font-bold tracking-wide'
const btnSoft =
  'flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition-colors'

const noteTone = {
  success: 'text-teal-700',
  warning: 'text-amber-700',
  neutral: 'text-slate-600',
}

// ----------------------------------------------------------------------------
// Page
// ----------------------------------------------------------------------------

type Filter = 'all' | 'current' | 'upcoming' | 'archived'

export default function TenantConfigAcademicCalendarPage() {
  const { data: apiSessions, isLoading, isError, refetch } = useAcademicSessions()
  const sessions = useMemo(() => (apiSessions ?? []).map(fromApi), [apiSessions])
  const createMutation = useCreateSession()
  const activateMutation = useActivateSession()
  const deleteMutation = useDeleteSession()
  const updateMutation = useUpdateSession()
  const navigate = useNavigate()
  const apiById = useMemo(() => new Map((apiSessions ?? []).map((a) => [a.id, a])), [apiSessions])
  const [details, setDetails] = useState<{ id: string; tab: 'terms' | 'holidays' } | null>(null)
  const [editId, setEditId] = useState<string | null>(null)
  const editing = editId ? apiById.get(editId) : undefined

  const download = (id: string) => {
    const session = apiById.get(id)
    if (session) downloadSessionCsv(session).catch(() => toast.error('Download failed'))
  }
  const [filter, setFilter] = useState<Filter>('all')
  const [syncBanner, setSyncBanner] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)

  const current = sessions.find((s) => s.status === 'current')
  const upcoming = sessions.filter((s) => s.status === 'upcoming')
  const archived = sessions.filter((s) => s.status === 'archived')
  const activeTerm = current?.terms.find((t) => t.status === 'active')
  const activeTermIndex = current ? current.terms.findIndex((t) => t.status === 'active') : -1

  const visible = useMemo(
    () => sessions.filter((s) => filter === 'all' || s.status === filter),
    [sessions, filter]
  )

  const handleSync = () => {
    setSyncing(true)
    setSyncBanner(false)
    // Simulated sync until the backend exists
    setTimeout(() => {
      setSyncing(false)
      setSyncBanner(true)
      toast.success(`Calendar synced to all ${CAMPUS_COUNT} campuses`)
    }, 1200)
  }

  const activateSession = (id: string) => {
    const name = sessions.find((s) => s.id === id)?.name
    activateMutation.mutate(id, {
      onSuccess: () => toast.success(`${name} is now the current academic session`),
    })
  }

  const deleteDraft = (id: string) => {
    const name = sessions.find((s) => s.id === id)?.name
    deleteMutation.mutate(id, {
      onSuccess: () => {
        setConfirmDelete(null)
        toast.success(`${name} deleted`)
      },
    })
  }

  const saveSession = async (input: SessionInput) => {
    if (!editId) return
    const updated = await updateMutation.mutateAsync({ id: editId, input })
    setEditId(null)
    toast.success(`${updated.name} session updated`)
  }

  /** Called by the modal; resolves on success so the modal can close. Errors are shown in the modal. */
  const createSession = async (input: SessionInput, opts: CreateOpts) => {
    const created = await createMutation.mutateAsync(input)
    setModalOpen(false)
    setFilter('all')
    toast.success(
      `${created.name} Academic Session ${opts.makeCurrent ? 'created and set as current' : 'saved as upcoming'}` +
        (created.holidayCount ? ` · ${created.holidayCount} public holidays added` : '') +
        '.'
    )

    // Journey 1 & 4: publish as the tenant default (dummy inheritance store for now)
    if (opts.defaultPolicy) {
      const reverted = inheritanceActions.setPolicy('academic-calendar', opts.defaultPolicy)
      const res = inheritanceActions.publish(
        'academic-calendar',
        calendarSnapshot(
          `${created.name} Academic Calendar`,
          created.terms.map((t, i) => ({ name: DEFAULT_TERM_LABELS[i] ?? t.name, start: t.startDate, end: t.endDate }))
        ),
        `${created.name} published as the default calendar`
      )
      toast.success(
        `Default calendar v${res.version} published to ${res.reached} school${res.reached === 1 ? '' : 's'}` +
          (res.skipped ? ` · ${res.skipped} custom unaffected` : '') +
          (reverted ? ` · ${reverted} custom archived (enforced)` : '')
      )
    }
  }


  const filters: { id: Filter; label: string }[] = [
    { id: 'all', label: `All (${sessions.length})` },
    { id: 'current', label: 'Active' },
    { id: 'upcoming', label: 'Upcoming' },
    { id: 'archived', label: 'Archived' },
  ]

  return (
    <div className="min-h-screen bg-slate-50">
      <TenantAdminSidebar />
      <div className="pl-72 pt-16">
        <PageHeader />
        <main className="relative min-h-screen px-8 py-8 w-full overflow-hidden">
          <div className="absolute -top-32 -right-20 w-96 h-96 bg-blue-600/10 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute top-48 -left-20 w-80 h-80 bg-teal-600/10 rounded-full blur-3xl pointer-events-none" />

          <div className="relative flex flex-col w-full max-w-7xl mx-auto">
            {/* ── Title & actions ─────────────────────────────────────── */}
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6 pb-8">
              <div className="flex flex-col space-y-1">
                <div className="flex items-center gap-2">
                  <span className={`${pill} px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800 uppercase`}>
                    Master Schedule
                  </span>
                  <span className="text-slate-400 text-xs">•</span>
                  <span className="text-slate-600 text-xs font-semibold flex items-center gap-1">
                    <Icon name="verified" className="text-[16px] text-teal-600" /> Multi-Campus Trust
                  </span>
                </div>
                <h1 className="text-3xl font-bold tracking-tight text-slate-900">
                  Academic Calendar Management
                </h1>
                <p className="text-sm text-slate-600 max-w-2xl">
                  Configure and control academic years, terms, and holiday schedules across all{' '}
                  {CAMPUS_COUNT} schools within the trust.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  onClick={handleSync}
                  disabled={syncing}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white hover:bg-slate-100 text-slate-900 transition-all active:scale-95 shadow-sm group disabled:opacity-70"
                >
                  <Icon
                    name="sync"
                    className={`text-[19px] text-teal-600 transition-transform duration-500 ${
                      syncing ? 'animate-spin' : 'group-hover:rotate-180'
                    }`}
                  />
                  <span className="text-sm font-semibold">
                    {syncing ? 'Syncing…' : 'Sync Calendar to All Campuses'}
                  </span>
                </button>
                <button
                  onClick={() => setModalOpen(true)}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-600 text-white transition-all shadow-md hover:shadow-lg active:scale-95"
                >
                  <Icon name="add_circle" className="text-[20px]" />
                  <span className="text-sm font-semibold">New Academic Session</span>
                </button>
              </div>
            </div>

            {/* ── Sync banner ─────────────────────────────────────────── */}
            {syncBanner && (
              <div className="mb-6 p-4 rounded-xl bg-teal-50 text-teal-900 flex items-center justify-between shadow-sm">
                <div className="flex items-center gap-3">
                  <Icon name="cloud_done" className="text-[22px] text-teal-600" />
                  <div>
                    <p className="text-sm font-semibold leading-tight">Master Calendar Distributed</p>
                    <p className="text-xs opacity-90">
                      All {CAMPUS_COUNT} campuses received the updated session, term and holiday schedule.
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setSyncBanner(false)}
                  aria-label="Dismiss"
                  className="w-8 h-8 rounded-full hover:bg-teal-900/10 flex items-center justify-center"
                >
                  <Icon name="close" className="text-[18px]" />
                </button>
              </div>
            )}

            {/* ── School adoption & override policy ─────────────────── */}
            <div className="mb-8">
              <InheritancePanel moduleKey="academic-calendar" />
            </div>

            {/* ── Overview metrics ────────────────────────────────────── */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
              <MetricCard
                label="Current Session"
                badge={
                  current ? (
                    <div className="flex items-center gap-2 px-2.5 py-1 rounded-full bg-teal-100">
                      <span className="w-2 h-2 rounded-full bg-teal-600 animate-pulse" />
                      <span className={`${pill} text-teal-800 uppercase`}>Operational</span>
                    </div>
                  ) : null
                }
                footer={
                  <>
                    <span className="flex items-center gap-1.5 text-slate-600 text-xs">
                      <Icon name="date_range" className="text-[16px] text-blue-700" />
                      {current ? `${fmtMonthYear(current.start)} – ${fmtMonthYear(current.end)}` : '—'}
                    </span>
                    <span className="flex items-center gap-1 text-teal-700 text-xs font-semibold">
                      <Icon name="domain" className="text-[16px]" /> {CAMPUS_COUNT} Campuses
                    </span>
                  </>
                }
              >
                {current ? (
                  <>
                    <span className="block text-4xl font-bold tracking-tight text-blue-700 mb-1">
                      {current.name}
                    </span>
                    <span className="block text-lg font-semibold text-teal-700 mb-3">
                      {activeTerm
                        ? `Term ${activeTermIndex + 1} Active (Week ${activeTerm.currentWeek})`
                        : 'Between terms'}
                    </span>
                  </>
                ) : (
                  <span className="block text-lg font-semibold text-slate-500 mb-3">No active session</span>
                )}
              </MetricCard>

              <MetricCard
                label="Upcoming Sessions"
                badge={
                  <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-100">
                    <Icon name="schedule" className="text-[14px] text-blue-700" />
                    <span className={`${pill} text-blue-800 uppercase`}>Pipeline</span>
                  </div>
                }
                footer={
                  <>
                    <span className="flex items-center gap-1.5 text-teal-700 text-xs font-medium">
                      <Icon name="bolt" className="text-[16px]" /> Auto-provisioning enabled
                    </span>
                    <span className={`${pill} px-2 py-0.5 rounded bg-slate-100 text-slate-600`}>
                      Board Approved
                    </span>
                  </>
                }
              >
                <div className="flex items-baseline gap-2 mb-1">
                  <span className="text-4xl font-bold tracking-tight text-slate-900">{upcoming.length}</span>
                  <span className="text-sm text-slate-600">Sessions pre-configured</span>
                </div>
                {upcoming
                  .slice()
                  .sort((a, b) => a.start.localeCompare(b.start))
                  .map((s, i) => (
                    <p
                      key={s.id}
                      className={i === 0 ? 'text-sm text-blue-700 font-medium' : 'text-xs text-slate-600'}
                    >
                      {s.name} {s.terms.length ? 'Scheduled' : 'In Planning'}
                    </p>
                  ))}
              </MetricCard>

              <MetricCard
                label="Past Archived Sessions"
                badge={<span className="w-2.5 h-2.5 rounded-full bg-slate-300" />}
                footer={
                  <>
                    <span className="text-xs text-slate-600 flex items-center gap-1">
                      <Icon name="folder_zip" className="text-[15px] text-slate-400" /> Preserved Audit Vault
                    </span>
                    <button
                      onClick={() => setFilter('archived')}
                      className="text-xs font-semibold text-blue-700 hover:underline flex items-center"
                    >
                      Inspect <Icon name="chevron_right" className="text-[14px]" />
                    </button>
                  </>
                }
              >
                <span className="block text-4xl font-bold tracking-tight text-slate-900 mb-1">
                  {archived.length} Sessions
                </span>
                <p className="text-xs text-slate-600 line-clamp-1 mb-1">
                  {archived.map((s) => s.name).join(', ') || 'None yet'}
                </p>
                <span className="flex items-center gap-1 text-slate-600 text-xs">
                  <Icon name="verified_user" className="text-[16px] text-slate-400" /> Locked historical
                  records
                </span>
              </MetricCard>
            </div>

            {/* ── Registry header & filters ───────────────────────────── */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-blue-100 flex items-center justify-center text-blue-700">
                  <Icon name="calendar_month" className="text-[22px]" />
                </div>
                <div>
                  <h2 className="text-2xl font-semibold text-slate-900">
                    All Academic Sessions (Master Registry)
                  </h2>
                  <p className="text-xs text-slate-600">
                    Term timetables, mid-term breaks, and campus overrides
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 bg-slate-200/60 p-1 rounded-xl" role="tablist">
                {filters.map((f) => (
                  <button
                    key={f.id}
                    role="tab"
                    aria-selected={filter === f.id}
                    onClick={() => setFilter(f.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      filter === f.id ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* ── Session cards ───────────────────────────────────────── */}
            <div className="space-y-6">
              {isLoading && (
                <div className="bg-white rounded-2xl p-12 text-center shadow-sm text-sm text-slate-600">
                  Loading academic sessions…
                </div>
              )}
              {isError && (
                <div className="bg-white rounded-2xl p-12 text-center shadow-sm text-sm text-slate-600">
                  Couldn't load academic sessions.{' '}
                  <button onClick={() => refetch()} className="text-blue-700 font-semibold hover:underline">
                    Try again
                  </button>
                </div>
              )}
              {!isLoading && !isError && visible.length === 0 && (
                <div className="bg-white rounded-2xl p-12 text-center shadow-sm text-sm text-slate-600">
                  {sessions.length === 0 ? (
                    <>
                      No academic sessions yet.{' '}
                      <button onClick={() => setModalOpen(true)} className="text-blue-700 font-semibold hover:underline">
                        Create the first one
                      </button>
                    </>
                  ) : (
                    'No sessions in this view.'
                  )}
                </div>
              )}
              {visible.map((s) =>
                s.status === 'current' ? (
                  <CurrentSessionCard
                    key={s.id}
                    session={s}
                    onDetails={() => setDetails({ id: s.id, tab: 'terms' })}
                    onEdit={() => setEditId(s.id)}
                  />
                ) : s.status === 'upcoming' ? (
                  <UpcomingSessionCard
                    key={s.id}
                    session={s}
                    confirmingDelete={confirmDelete === s.id}
                    onActivate={() => activateSession(s.id)}
                    onAskDelete={() => setConfirmDelete(s.id)}
                    onCancelDelete={() => setConfirmDelete(null)}
                    onDelete={() => deleteDraft(s.id)}
                    onDetails={() => setDetails({ id: s.id, tab: 'terms' })}
                    onEdit={() => setEditId(s.id)}
                  />
                ) : (
                  <ArchivedSessionCard
                    key={s.id}
                    session={s}
                    onDetails={() => setDetails({ id: s.id, tab: 'terms' })}
                    onDownload={() => download(s.id)}
                    onAudit={() => navigate('/tenant-admin/audit-logs')}
                  />
                )
              )}
            </div>

            {/* ── Holiday rules banner ────────────────────────────────── */}
            <div className="mt-10 rounded-2xl bg-slate-100 p-6 flex flex-col md:flex-row items-center justify-between gap-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-teal-100 flex items-center justify-center text-teal-800 shrink-0">
                  <Icon name="festival" className="text-[26px]" />
                </div>
                <div>
                  <h4 className="text-lg font-semibold text-slate-900">State & National Holiday Rules</h4>
                  <p className="text-sm text-slate-600">
                    Lagos, Ogun, and FCT Abuja state observances cascade into regional school timetables
                    without breaking term assessments.
                  </p>
                </div>
              </div>
              <button
                onClick={() =>
                  current
                    ? setDetails({ id: current.id, tab: 'holidays' })
                    : toast.error('Create or activate a session first, then configure its holidays.')
                }
                className="px-4 py-2 rounded-lg bg-white hover:bg-slate-200 text-slate-900 text-sm font-semibold shrink-0 transition-colors shadow-sm"
              >
                Configure Statutory Holidays
              </button>
            </div>

            {/* ── Footer ──────────────────────────────────────────────── */}
            <div className="mt-12 mb-4 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-slate-500 text-xs">
              <div className="flex items-center gap-2">
                <Icon name="verified" className="text-[18px] text-teal-600" />
                <span>Calendar settings apply to every campus in the trust (NDPA 2023 compliant data handling).</span>
              </div>
              <span className="flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-teal-600" /> Central sync active
              </span>
            </div>
          </div>
        </main>
        <PageFooter />
      </div>

      {details && apiById.get(details.id) && (
        <SessionDetailsDrawer
          key={details.id + details.tab}
          session={apiById.get(details.id)!}
          initialTab={details.tab}
          onClose={() => setDetails(null)}
          onEdit={() => {
            setEditId(details.id)
            setDetails(null)
          }}
        />
      )}

      {editing && (
        <NewSessionModal
          initial={editing}
          existingNames={sessions.filter((x) => x.id !== editing.id).map((x) => x.name)}
          onClose={() => setEditId(null)}
          onCreate={async () => undefined}
          onSave={saveSession}
          saving={updateMutation.isPending}
        />
      )}

      {modalOpen && (
        <NewSessionModal
          existingNames={sessions.map((s) => s.name)}
          currentName={current?.name}
          onClose={() => setModalOpen(false)}
          onCreate={createSession}
          saving={createMutation.isPending}
        />
      )}
    </div>
  )
}

// ----------------------------------------------------------------------------
// Metric card
// ----------------------------------------------------------------------------

function MetricCard(props: {
  label: string
  badge: React.ReactNode
  footer: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div className="relative bg-white rounded-2xl p-6 shadow-sm overflow-hidden flex flex-col justify-between hover:shadow-md transition-shadow">
      <div>
        <div className="flex items-center justify-between mb-4">
          <span className="text-xs font-semibold text-slate-600 uppercase tracking-wider">{props.label}</span>
          {props.badge}
        </div>
        {props.children}
      </div>
      <div className="mt-4 bg-slate-50 -mx-6 -mb-6 px-6 py-3.5 flex items-center justify-between gap-2">
        {props.footer}
      </div>
    </div>
  )
}

// ----------------------------------------------------------------------------
// Current session
// ----------------------------------------------------------------------------

function ProgressRing({ percent }: { percent: number }) {
  return (
    <div className="relative w-12 h-12 flex items-center justify-center">
      <svg className="w-12 h-12 -rotate-90" viewBox="0 0 36 36">
        <path
          className="text-slate-200"
          d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
          fill="none"
          stroke="currentColor"
          strokeWidth="3.5"
        />
        <path
          className="text-blue-700"
          d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
          fill="none"
          stroke="currentColor"
          strokeDasharray={`${percent}, 100`}
          strokeLinecap="round"
          strokeWidth="3.5"
        />
      </svg>
      <span className={`absolute ${pill} text-blue-700`}>{percent}%</span>
    </div>
  )
}

function CurrentSessionCard({
  session: s,
  onDetails,
  onEdit,
}: {
  session: AcademicSession
  onDetails: () => void
  onEdit: () => void
}) {
  const activeIndex = s.terms.findIndex((t) => t.status === 'active')

  return (
    <div className="bg-white rounded-2xl p-7 shadow-md relative overflow-hidden">
      <div className="absolute left-0 top-0 bottom-0 w-2 bg-gradient-to-b from-blue-700 via-teal-600 to-teal-200" />

      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-6 pl-2">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-3">
            <span className="relative flex w-3 h-3">
              <span className="absolute inline-flex h-full w-full rounded-full bg-teal-500 opacity-75 animate-ping" />
              <span className="relative inline-flex w-3 h-3 rounded-full bg-teal-600" />
            </span>
            <h3 className="text-3xl font-bold tracking-tight text-slate-900">{s.name} Academic Session</h3>
            <span className={`${pill} px-3 py-1 rounded-full bg-teal-100 text-teal-800 uppercase flex items-center gap-1`}>
              <Icon name="flag" className="text-[14px]" /> Current Session
            </span>
            {activeIndex >= 0 && (
              <span className={`${pill} px-3 py-1 rounded-full bg-blue-100 text-blue-800 uppercase flex items-center gap-1`}>
                <Icon name="play_circle" className="text-[14px]" /> Term {activeIndex + 1} Active
              </span>
            )}
          </div>
          <p className="text-slate-600 text-sm flex items-center gap-2 flex-wrap">
            <span className="font-semibold text-blue-700">{range(s.start, s.end)}</span>
            <span>•</span>
            <span>Official operational session for all {CAMPUS_COUNT} campuses</span>
            {s.enrolled !== undefined && (
              <>
                <span>•</span>
                <span className="inline-flex items-center gap-1 bg-slate-100 px-2 py-0.5 rounded text-slate-900 font-medium text-xs">
                  <Icon name="group" className="text-[15px] text-teal-600" />
                  {s.enrolled.toLocaleString()} enrolled learners active
                </span>
              </>
            )}
          </p>
        </div>
        {s.progress && (
          <div className="flex items-center gap-4 bg-slate-50 px-4 py-3 rounded-xl shrink-0">
            <div className="flex flex-col text-right">
              <span className="text-xs font-semibold text-slate-900">Annual Session Progress</span>
              <span className="text-xs text-slate-600">
                {s.progress.percent}% Completed (Week {s.progress.week}/{s.progress.totalWeeks})
              </span>
            </div>
            <ProgressRing percent={s.progress.percent} />
          </div>
        )}
      </div>

      {/* Terms */}
      <div className="mt-2 space-y-3.5 pl-2">
        {s.terms.map((t, i) => (
          <TermRow key={t.name} term={t} index={i} onAction={onDetails} />
        ))}
      </div>

      {/* Actions */}
      <div className="mt-6 pt-5 flex flex-wrap items-center justify-between gap-4 pl-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <button onClick={onDetails} className={btnSoft}>
            <Icon name="visibility" className="text-[17px] text-blue-700" /> View Term Details &amp; Holidays
          </button>
          <button onClick={onEdit} className={btnSoft}>
            <Icon name="edit_calendar" className="text-[17px] text-teal-600" /> Edit Dates
          </button>
          <button
            disabled
            title="School-specific calendars aren't available yet. Every school currently follows this trust calendar."
            className={`${btnSoft} opacity-50 cursor-not-allowed hover:bg-slate-100`}
          >
            <Icon name="tune" className="text-[17px] text-slate-500" /> Calendar Overrides
            <span className={`${pill} ml-1 px-1.5 py-0.5 rounded bg-slate-200 text-slate-500 uppercase`}>Not available yet</span>
          </button>
        </div>
        <button
          onClick={() => window.print()}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-50 hover:bg-slate-100 text-blue-700 text-xs font-semibold transition-colors"
        >
          <Icon name="print" className="text-[17px]" /> Print Wall Calendar
        </button>
      </div>
    </div>
  )
}

function TermRow({ term: t, index, onAction }: { term: Term; index: number; onAction: () => void }) {
  const icons = ['menu_book', 'auto_stories', 'school']

  if (t.status === 'active') {
    return (
      <div className="bg-blue-600/5 rounded-xl p-5 shadow-sm relative overflow-hidden flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        <div className="absolute -right-12 -top-12 w-32 h-32 bg-teal-500/10 rounded-full blur-xl pointer-events-none" />
        <div className="flex items-start gap-4">
          <div className="w-11 h-11 rounded-xl bg-teal-600 flex items-center justify-center text-white shrink-0 shadow-sm mt-0.5">
            <Icon name={icons[index] ?? 'event'} className="text-[22px]" />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="text-lg font-bold text-blue-700">{t.name}</span>
              <span className={`${pill} px-2.5 py-0.5 rounded-full bg-teal-100 text-teal-800 uppercase flex items-center gap-1`}>
                <span className="w-1.5 h-1.5 rounded-full bg-teal-600 animate-pulse" /> Active Term
              </span>
              {t.currentWeek && (
                <span className={`${pill} px-2 py-0.5 rounded bg-blue-100 text-blue-800`}>
                  Week {t.currentWeek} of {t.weeks}
                </span>
              )}
            </div>
            <p className="text-sm text-slate-900 font-medium">
              {range(t.start, t.end)} ({t.weeks} weeks) |{' '}
              <span className="text-amber-700 font-semibold">Mid-term break: {t.midTerm}</span>
            </p>
            {t.notes && (
              <div className="flex flex-wrap items-center gap-3 pt-1">
                {t.notes.map((n) => (
                  <span
                    key={n.text}
                    className={`inline-flex items-center gap-1.5 text-xs bg-white px-2.5 py-1 rounded-md shadow-sm ${noteTone[n.tone]}`}
                  >
                    <Icon name={n.icon} className="text-[16px]" /> {n.text}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2.5 self-end lg:self-center shrink-0">
          <button
            onClick={onAction}
            className="px-3.5 py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-600 transition-all shadow-sm"
          >
            {t.action}
          </button>
        </div>
      </div>
    )
  }

  const completed = t.status === 'completed'
  const daysToOpen = Math.ceil((new Date(t.start).getTime() - Date.now()) / 86_400_000)

  return (
    <div className="bg-slate-50 rounded-xl p-4 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 transition-colors hover:bg-slate-100">
      <div className="flex items-start gap-4">
        <div
          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
            completed ? 'bg-blue-100 text-blue-700' : 'bg-amber-100 text-amber-700'
          }`}
        >
          <Icon name={icons[index] ?? 'event'} className="text-[20px]" />
        </div>
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="text-lg font-semibold text-slate-900">{t.name}</span>
            {completed ? (
              <span className={`${pill} px-2.5 py-0.5 rounded-full bg-slate-200 text-slate-700 uppercase flex items-center gap-1`}>
                <Icon name="check_circle" className="text-[13px] text-teal-600" /> Completed
              </span>
            ) : (
              <span className={`${pill} px-2.5 py-0.5 rounded-full bg-slate-200 text-slate-700 uppercase`}>
                Upcoming{daysToOpen > 0 ? ` (Opens in ${daysToOpen} days)` : ''}
              </span>
            )}
            <span className="text-xs text-slate-500">• {t.weeks} Weeks</span>
          </div>
          <p className="text-xs text-slate-600">
            {range(t.start, t.end)} | Mid-term break: {t.midTerm}
          </p>
          {t.notes?.map((n) => (
            <p key={n.text} className={`text-xs font-medium flex items-center gap-1.5 ${noteTone[n.tone]}`}>
              <Icon name={n.icon} className="text-[16px]" /> {n.text}
            </p>
          ))}
        </div>
      </div>
      {t.action && (
        <button
          onClick={onAction}
          className="px-3 py-1.5 rounded-lg bg-white text-slate-900 text-xs font-semibold hover:bg-slate-200 transition-colors self-end lg:self-center"
        >
          {t.action}
        </button>
      )}
    </div>
  )
}

// ----------------------------------------------------------------------------
// Upcoming session
// ----------------------------------------------------------------------------

function UpcomingSessionCard(props: {
  session: AcademicSession
  confirmingDelete: boolean
  onActivate: () => void
  onAskDelete: () => void
  onCancelDelete: () => void
  onDelete: () => void
  onDetails: () => void
  onEdit: () => void
}) {
  const { session: s } = props
  const totalWeeks = s.terms.reduce((n, t) => n + t.weeks, 0)
  const planned = s.terms.length > 0

  return (
    <div className="bg-white rounded-2xl p-7 shadow-sm transition-all hover:shadow-md">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-5">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-3">
            <span className="w-3 h-3 rounded-full bg-blue-300" />
            <h3 className="text-2xl font-semibold text-slate-900">{s.name} Academic Session</h3>
            <span className={`${pill} px-3 py-0.5 rounded-full bg-slate-100 text-blue-700 uppercase`}>
              {planned ? 'Upcoming' : 'In Planning'}
            </span>
          </div>
          <p className="text-slate-600 text-sm flex items-center gap-2 flex-wrap">
            <span className="font-medium text-slate-900">{range(s.start, s.end)}</span>
            {s.approval && (
              <>
                <span>•</span>
                <span>{s.approval}</span>
              </>
            )}
            {planned && (
              <>
                <span>•</span>
                <span className="text-teal-700 font-medium">Admissions intake scheduled</span>
              </>
            )}
          </p>
        </div>
        <span className="px-2.5 py-1 rounded bg-slate-100 text-slate-600 text-xs font-semibold self-start xl:self-auto">
          {planned ? `${totalWeeks} Scheduled Weeks Total` : 'Terms not yet defined'}
        </span>
      </div>

      {planned ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 my-2">
          {s.terms.map((t) => (
            <div key={t.name} className="p-3.5 rounded-xl bg-slate-50">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold text-slate-900">{t.name}</span>
                <span className={`${pill} text-slate-600`}>{t.weeks} wks</span>
              </div>
              <p className="text-xs text-slate-600">{range(t.start, t.end)}</p>
              <p className={`${pill} text-slate-400 mt-1`}>Mid-term: {t.midTerm}</p>
            </div>
          ))}
        </div>
      ) : (
        <div className="p-4 rounded-xl bg-slate-50 text-sm text-slate-600 flex items-center gap-2">
          <Icon name="edit_note" className="text-[20px] text-slate-400" />
          Define terms and mid-term breaks before this session can be activated.
        </div>
      )}

      <div className="mt-5 pt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={props.onDetails} className={btnSoft}>
            <Icon name="visibility" className="text-[17px] text-blue-700" /> View Details
          </button>
          <button onClick={props.onEdit} className={btnSoft}>
            <Icon name="edit_calendar" className="text-[17px] text-teal-600" /> Edit Session
          </button>
          <button
            onClick={props.onActivate}
            disabled={!planned}
            title={planned ? undefined : 'Define terms first'}
            className="px-3 py-2 rounded-lg bg-slate-100 hover:bg-blue-700 hover:text-white text-blue-700 text-xs font-semibold transition-colors flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-slate-100 disabled:hover:text-blue-700"
          >
            <Icon name="power_settings_new" className="text-[16px]" /> Set as Current (Activate)
          </button>
        </div>
        {props.confirmingDelete ? (
          <div className="flex items-center gap-2">
            <span className="text-xs text-red-700 font-medium">Delete this draft?</span>
            <button
              onClick={props.onCancelDelete}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              onClick={props.onDelete}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-600 text-white hover:bg-red-700"
            >
              Delete
            </button>
          </div>
        ) : (
          <button
            onClick={props.onAskDelete}
            className="text-red-600 hover:bg-red-50 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1"
          >
            <Icon name="delete" className="text-[16px]" /> Delete Draft
          </button>
        )}
      </div>
    </div>
  )
}

// ----------------------------------------------------------------------------
// Archived session
// ----------------------------------------------------------------------------

function ArchivedSessionCard({
  session: s,
  onDetails,
  onDownload,
  onAudit,
}: {
  session: AcademicSession
  onDetails: () => void
  onDownload: () => void
  onAudit: () => void
}) {
  const a = s.archive
  return (
    <div className="bg-white rounded-2xl p-7 shadow-sm transition-all opacity-90 hover:opacity-100 hover:shadow-md">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-3">
            <span className="w-3 h-3 rounded-full bg-slate-400" />
            <h3 className="text-2xl font-semibold text-slate-900">{s.name} Academic Session</h3>
            <span className={`${pill} px-3 py-0.5 rounded-full bg-slate-100 text-slate-600 uppercase`}>
              Archived
            </span>
          </div>
          <p className="text-slate-600 text-sm flex items-center gap-2 flex-wrap">
            <span>{range(s.start, s.end)}</span>
            <span>•</span>
            <span>All {s.terms.length} terms concluded</span>
            <span>•</span>
            <span className="font-medium text-slate-900">End-of-year broadsheets locked</span>
          </p>
        </div>
        <div className="flex items-center gap-2 text-slate-500 text-xs">
          <Icon name="lock" className="text-[16px]" /> Records locked
        </div>
      </div>

      {a && (
        <div className="bg-slate-50 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-6 flex-wrap">
            <Snapshot label="Enrolled Batch" value={`${a.enrolled.toLocaleString()} Learners`} />
            <Snapshot
              label="Pass Rate"
              value={a.passRate ? `${a.passRate}% Promotion` : 'Pending'}
              className="text-teal-700"
            />
            <Snapshot label="Participating Campuses" value={`${a.campuses} Campuses`} />
            <Snapshot label="Closure Status" value={`Closed by ${a.closedBy}`} className="text-slate-600" />
          </div>
          <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 text-xs">
            Checksum: {a.checksum}
          </span>
        </div>
      )}

      <div className="mt-4 pt-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={onDetails} className={btnSoft}>
            <Icon name="visibility" className="text-[17px] text-blue-700" /> View Details
          </button>
          <button onClick={onDownload} className={btnSoft}>
            <Icon name="download" className="text-[17px] text-teal-600" /> Download Calendar (.CSV)
          </button>
          <button
            disabled
            title="Broadsheets come from the Academic Records module, which isn't connected yet."
            className={`${btnSoft} opacity-50 cursor-not-allowed hover:bg-slate-100`}
          >
            <Icon name="analytics" className="text-[17px] text-blue-700" /> Historical Broadsheets
            <span className={`${pill} ml-1 px-1.5 py-0.5 rounded bg-slate-200 text-slate-500 uppercase`}>Not available yet</span>
          </button>
        </div>
        <button
          onClick={onAudit}
          className="flex items-center gap-1 text-slate-600 hover:text-slate-900 text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors"
        >
          <Icon name="manage_search" className="text-[17px]" /> Audit Trail
        </button>
      </div>
    </div>
  )
}

function Snapshot({ label, value, className = 'text-slate-900' }: { label: string; value: string; className?: string }) {
  return (
    <div>
      <p className={`${pill} uppercase text-slate-400`}>{label}</p>
      <p className={`text-sm font-semibold ${className}`}>{value}</p>
    </div>
  )
}

// ----------------------------------------------------------------------------
// New session modal
// ----------------------------------------------------------------------------

interface TermDraft {
  start: string
  end: string
  /** Optional mid-term break dates (both or neither) */
  midStart: string
  midEnd: string
}

const TERM_NAMES = ['Term 1 (First Term)', 'Term 2 (Second Term)', 'Term 3 (Third Term / Promotional)']

type DraftStatus = 'draft' | 'active'

function NewSessionModal(props: {
  existingNames: string[]
  currentName?: string
  onClose: () => void
  onCreate: (input: SessionInput, opts: CreateOpts) => Promise<void>
  saving: boolean
  /** Edit mode: prefill from this session and save via onSave. */
  initial?: ApiSession
  onSave?: (input: SessionInput) => Promise<void>
}) {
  const editing = !!props.initial
  // Suggest the year after the latest existing session
  const latestStartYear = Math.max(0, ...props.existingNames.map((n) => parseInt(n, 10) || 0))
  // No sessions yet → suggest the session starting this September
  const y = latestStartYear ? latestStartYear + 1 : new Date().getFullYear()

  const [label, setLabel] = useState(props.initial?.label ?? `${y}/${y + 1} Academic Session`)
  const [status, setStatus] = useState<DraftStatus>('draft')
  const [sessionStart, setSessionStart] = useState(props.initial?.startDate ?? `${y}-09-07`)
  const [sessionEnd, setSessionEnd] = useState(props.initial?.endDate ?? `${y + 1}-07-23`)
  const [terms, setTerms] = useState<TermDraft[]>(
    props.initial?.terms.map((t) => ({
      start: t.startDate,
      end: t.endDate,
      midStart: t.midTermStart ?? '',
      midEnd: t.midTermEnd ?? '',
    })) ?? [
    { start: `${y}-09-07`, end: `${y}-12-18`, midStart: `${y}-10-26`, midEnd: `${y}-10-30` },
    { start: `${y + 1}-01-11`, end: `${y + 1}-04-09`, midStart: `${y + 1}-02-22`, midEnd: `${y + 1}-02-26` },
    { start: `${y + 1}-04-26`, end: `${y + 1}-07-23`, midStart: `${y + 1}-06-14`, midEnd: `${y + 1}-06-18` },
  ])
  // Term labels: keep the session's own names when editing
  const termLabel = (i: number) => props.initial?.terms[i]?.name ?? TERM_NAMES[i] ?? `Term ${i + 1}`
  const [inheritHolidays, setInheritHolidays] = useState(true)
  const [autoSync, setAutoSync] = useState(true)
  const calendarModule = useModuleConfig('academic-calendar')
  const customSchools = moduleStats(calendarModule).custom
  const [setAsDefault, setSetAsDefault] = useState(false)
  const [policy, setPolicy] = useState<OverridePolicy>(calendarModule.policy)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && props.onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [props])

  const updateTerm = (i: number, patch: Partial<TermDraft>) => {
    setError(null)
    setTerms((prev) => prev.map((t, j) => (j === i ? { ...t, ...patch } : t)))
  }

  const termWeeks = terms.map((t) => (t.start && t.end && t.end > t.start ? weeksBetween(t.start, t.end) : 0))
  const totalWeeks = termWeeks.reduce((a, b) => a + b, 0)

  // Returns the API payload or sets an error and returns null (the server re-validates)
  const build = (): SessionInput | null => {
    const match = label.trim().match(/^(\d{4})\/(\d{4})/)
    if (!match) {
      setError('The label must start with the session years, e.g. "2026/2027 Academic Session".')
      return null
    }
    if (Number(match[2]) !== Number(match[1]) + 1) {
      setError('The second year must follow the first, e.g. 2026/2027.')
      return null
    }
    const name = `${match[1]}/${match[2]}`
    if (props.existingNames.includes(name)) {
      setError(`The ${name} session already exists.`)
      return null
    }
    if (!sessionStart || !sessionEnd || sessionEnd <= sessionStart) {
      setError('Session end date must be after the session start date.')
      return null
    }
    for (let i = 0; i < terms.length; i++) {
      const t = terms[i]
      if (!t.start || !t.end || t.end <= t.start) {
        setError(`${termLabel(i)}: end date must be after the start date.`)
        return null
      }
      if (i > 0 && t.start <= terms[i - 1].end) {
        setError(`${termLabel(i)} must start after ${termLabel(i - 1)} ends.`)
        return null
      }
      if (!!t.midStart !== !!t.midEnd) {
        setError(`${termLabel(i)}: give both mid-term break dates, or neither.`)
        return null
      }
      if (t.midStart && (t.midStart < t.start || t.midEnd > t.end || t.midEnd < t.midStart)) {
        setError(`${termLabel(i)}: the mid-term break must fall within the term.`)
        return null
      }
    }
    if (terms[0].start < sessionStart || terms[terms.length - 1].end > sessionEnd) {
      setError('All terms must fall within the session start and end dates.')
      return null
    }

    return {
      name,
      label: label.trim(),
      startDate: sessionStart,
      endDate: sessionEnd,
      inheritStatutoryHolidays: inheritHolidays,
      terms: terms.map((t, i) => ({
        name: props.initial?.terms[i]?.name ?? DEFAULT_TERM_LABELS[i],
        startDate: t.start,
        endDate: t.end,
        midTermStart: t.midStart || null,
        midTermEnd: t.midEnd || null,
      })),
    }
  }

  const submit = async (makeCurrent: boolean) => {
    const input = build()
    if (!input || props.saving) return
    try {
      if (editing && props.onSave) {
        await props.onSave(input)
        return
      }
      await props.onCreate(
        { ...input, makeCurrent },
        { makeCurrent, autoSync, defaultPolicy: setAsDefault ? policy : undefined }
      )
    } catch (err) {
      // Server-side validation message (e.g. overlapping dates)
      const message = err && typeof err === 'object' && 'message' in err ? String((err as { message: unknown }).message) : ''
      setError(message || 'Could not create the session. Please try again.')
    }
  }

  const field =
    'w-full px-3.5 py-2.5 rounded-lg bg-slate-50 text-slate-900 text-sm focus:outline-none focus:bg-slate-100 focus:ring-2 focus:ring-blue-500/20 transition-colors'
  const termField =
    'w-full px-2.5 py-1.5 rounded-lg bg-white text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20'
  const sectionLabel = `${pill} uppercase tracking-wider text-blue-700`

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      onMouseDown={(e) => e.target === e.currentTarget && props.onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-session-title"
        className="w-full max-w-[640px] bg-white rounded-xl shadow-2xl overflow-hidden flex flex-col my-auto"
      >
        {/* Header */}
        <div className="px-6 pt-6 pb-5 flex items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-11 h-11 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
              <Icon name="calendar_add_on" className="text-[24px]" />
            </div>
            <div>
              <h2 id="new-session-title" className="text-[22px] leading-[30px] font-semibold tracking-tight text-slate-900">
                {editing ? `Edit ${props.initial!.name} Session` : 'Add New Academic Session'}
              </h2>
              <p className="text-xs text-slate-600 mt-1">
                Configure academic year dates, term structure, and mid-term breaks for all {CAMPUS_COUNT} campuses.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={props.onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors shrink-0"
          >
            <Icon name="close" className="text-[20px]" />
          </button>
        </div>

        {/* Body */}
        <form
          id="new-session-form"
          onSubmit={(e) => {
            e.preventDefault()
            submit(status === 'active')
          }}
          className="px-6 pb-6 flex flex-col gap-6 max-h-[70vh] overflow-y-auto"
        >
          {/* 01 — identity & dates */}
          <div className="flex flex-col gap-4">
            <span className={sectionLabel}>01 • Session Identity &amp; Dates</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2 flex flex-col gap-1.5">
                <label htmlFor="session-label" className="text-xs font-semibold text-slate-900">
                  Session Name / Label <span className="text-red-600">*</span>
                </label>
                <input
                  id="session-label"
                  value={label}
                  onChange={(e) => {
                    setError(null)
                    setLabel(e.target.value)
                  }}
                  placeholder="e.g., 2026/2027 Academic Session"
                  className={field}
                />
              </div>

              {!editing && (
              <div className="sm:col-span-2 flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-slate-900">Session Status</span>
                <div role="radiogroup" aria-label="Session Status" className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-50">
                  {(
                    [
                      { id: 'draft', label: 'Upcoming / Draft' },
                      { id: 'active', label: 'Set as Current Active' },
                    ] as const
                  ).map((opt) => {
                    const on = status === opt.id
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => setStatus(opt.id)}
                        className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                          on ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <span className={`w-2 h-2 rounded-full ${on ? 'bg-blue-700' : 'bg-slate-400/50'}`} />
                        {opt.label}
                      </button>
                    )
                  })}
                </div>
                {status === 'active' && props.currentName && (
                  <p className="text-xs text-amber-800 bg-amber-50 px-3 py-2 rounded-lg flex items-center gap-2">
                    <Icon name="warning" className="text-[16px]" />
                    The current {props.currentName} session will be archived when this one is created.
                  </p>
                )}
              </div>
              )}

              <div className="flex flex-col gap-1.5">
                <label htmlFor="session-start" className="text-xs font-semibold text-slate-900">
                  Session Start Date <span className="text-red-600">*</span>
                </label>
                <input
                  id="session-start"
                  type="date"
                  value={sessionStart}
                  onChange={(e) => {
                    setError(null)
                    setSessionStart(e.target.value)
                  }}
                  className={field}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="session-end" className="text-xs font-semibold text-slate-900">
                  Session End Date <span className="text-red-600">*</span>
                </label>
                <input
                  id="session-end"
                  type="date"
                  value={sessionEnd}
                  onChange={(e) => {
                    setError(null)
                    setSessionEnd(e.target.value)
                  }}
                  className={field}
                />
              </div>
            </div>
          </div>

          {/* 02 — term structure */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className={sectionLabel}>02 • Term Structure (3-Term Standard)</span>
              <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-100 text-teal-800 ${pill}`}>
                <Icon name="schedule" className="text-[14px]" />
                Total Duration: {totalWeeks} Weeks • {terms.length} Terms
              </span>
            </div>
            <div className="flex flex-col gap-2.5">
              {terms.map((t, i) => (
                <div key={i} className="p-3.5 rounded-xl bg-slate-50 flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className={`w-6 h-6 rounded-md bg-blue-100 text-blue-700 flex items-center justify-center ${pill}`}>
                        T{i + 1}
                      </span>
                      <span className="text-sm font-semibold text-slate-900">{termLabel(i)}</span>
                    </div>
                    <span className={`text-xs ${termWeeks[i] ? 'text-slate-600' : 'text-red-600'}`}>
                      {termWeeks[i] ? `${termWeeks[i]} Weeks` : 'Invalid dates'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <label className="flex flex-col gap-1 text-xs text-slate-600">
                      Start Date
                      <input
                        type="date"
                        value={t.start}
                        onChange={(e) => updateTerm(i, { start: e.target.value })}
                        className={termField}
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-xs text-slate-600">
                      End Date
                      <input
                        type="date"
                        value={t.end}
                        onChange={(e) => updateTerm(i, { end: e.target.value })}
                        className={termField}
                      />
                    </label>
                    <div className="flex flex-col gap-1 text-xs text-slate-600">
                      Mid-Term Break <span className="text-slate-400">(optional)</span>
                      <div className="flex items-center gap-1">
                        <input
                          type="date"
                          aria-label={`${termLabel(i)} mid-term start`}
                          value={t.midStart}
                          min={t.start}
                          max={t.end}
                          onChange={(e) => updateTerm(i, { midStart: e.target.value })}
                          className={termField}
                        />
                        <span className="text-slate-400">–</span>
                        <input
                          type="date"
                          aria-label={`${termLabel(i)} mid-term end`}
                          value={t.midEnd}
                          min={t.midStart || t.start}
                          max={t.end}
                          onChange={(e) => updateTerm(i, { midEnd: e.target.value })}
                          className={termField}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 03 — inheritance & sync (create only) */}
          {!editing && (
          <div className="flex flex-col gap-3">
            <span className={sectionLabel}>03 • Trust-Wide Inheritance &amp; Sync</span>
            <div className="flex flex-col gap-2.5">
              <SwitchRow
                icon="event_busy"
                label="Inherit State & National Statutory Holidays (Lagos, Ogun, FCT)"
                checked={inheritHolidays}
                onChange={setInheritHolidays}
              />
              <SwitchRow
                icon="sync_saved_locally"
                label={`Auto-sync calendar to all ${CAMPUS_COUNT} campus SQLite nodes upon creation`}
                checked={autoSync}
                onChange={setAutoSync}
              />
            </div>
          </div>
          )}

          {/* 04 — configuration scope & school policy (create only) */}
          {!editing && (
          <div className="flex flex-col gap-3">
            <span className={sectionLabel}>04 • Configuration Scope &amp; School Policy</span>
            <SwitchRow
              icon="verified"
              label="Set as default academic calendar — inherited by schools under this tenant"
              checked={setAsDefault}
              onChange={setSetAsDefault}
            />
            {setAsDefault && (
              <>
                <span className="text-xs font-semibold text-slate-900">School-level customization policy</span>
                <PolicyPicker module={calendarModule} value={policy} onChange={setPolicy} />
                {policy === 'enforce' && customSchools > 0 ? (
                  <p className="text-xs text-violet-900 bg-violet-50 px-3 py-2 rounded-lg flex items-start gap-2">
                    <Icon name="lock" className="text-[16px]" />
                    {customSchools} school{customSchools === 1 ? ' uses' : 's use'} a custom calendar. Enforcing switches
                    {customSchools === 1 ? ' it' : ' them'} back to this default; their calendars are archived, not deleted.
                  </p>
                ) : (
                  <p className="text-xs text-slate-600 bg-slate-50 px-3 py-2 rounded-lg flex items-start gap-2">
                    <Icon name="account_tree" className="text-[16px] text-teal-700" />
                    Publishing reaches every school currently inheriting the default. Schools with their own calendar
                    {policy === 'allow' ? ' keep it.' : ' are switched back.'}
                  </p>
                )}
              </>
            )}
          </div>
          )}

          {error && (
            <p role="alert" className="text-sm text-red-700 bg-red-50 px-3 py-2 rounded-lg flex items-center gap-2">
              <Icon name="error" className="text-[18px]" /> {error}
            </p>
          )}
        </form>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 flex items-center justify-between gap-3 flex-wrap">
          <button
            type="button"
            onClick={() => submit(false)}
            disabled={props.saving}
            hidden={editing}
            className="px-4 py-2.5 rounded-lg text-sm font-semibold text-slate-600 hover:bg-slate-200 hover:text-slate-900 transition-colors disabled:opacity-50"
          >
            Save as Draft
          </button>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={props.onClose}
              className="px-4 py-2.5 rounded-lg bg-slate-200 text-slate-900 text-sm font-semibold hover:bg-slate-300 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="new-session-form"
              disabled={props.saving}
              className="px-5 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-all shadow-sm flex items-center gap-2 disabled:opacity-60"
            >
              <Icon name={props.saving ? 'progress_activity' : 'add'} className={`text-[18px] ${props.saving ? 'animate-spin' : ''}`} />
              {props.saving ? 'Saving…' : editing ? 'Save Changes' : 'Create Academic Session'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

function SwitchRow(props: { icon: string; label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={props.checked}
      onClick={() => props.onChange(!props.checked)}
      className="w-full flex items-center justify-between gap-4 p-3.5 rounded-xl bg-slate-50 hover:bg-slate-100 transition-colors text-left"
    >
      <span className="flex items-center gap-3">
        <Icon name={props.icon} className="text-teal-700 text-[20px]" />
        <span className="text-sm text-slate-900">{props.label}</span>
      </span>
      <span
        className={`w-11 h-6 rounded-full p-0.5 flex items-center shrink-0 transition-colors ${
          props.checked ? 'bg-blue-600 justify-end' : 'bg-slate-300 justify-start'
        }`}
      >
        <span className="w-5 h-5 rounded-full bg-white shadow-sm" />
      </span>
    </button>
  )
}
