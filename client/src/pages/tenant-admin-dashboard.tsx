// ============================================================================
// TENANT DASHBOARD - Tenant Admin First Page
// ============================================================================
// Proprietor/Tenant Admin dashboard with campus overview and quick actions

import { SessionStartBanner } from '@/components/academic-calendar/SessionStartBanner'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/store'
import { useTenantDashboard } from '@/hooks'
import { useAuditLogs } from '@/hooks/use-audit-logs'
import { useCalendarSummary } from '@/hooks/use-academic-calendar'
import { SECTION_LABEL } from '@/lib/admissions/meta'
import { ago } from '@/lib/platform/meta'
import type { TenantDashboard } from '@/types/tenant'
import AddSchoolModal from '@/components/modals/AddSchoolModal'
import { UnifiedSidebar } from '@/components/layout/UnifiedSidebar'
import toast from 'react-hot-toast'
import { CurrentSessionText } from '@/components/academic/CurrentSessionText'

import { PageHeader } from '@/components/layout/PageHeader'
import { PageFooter } from '@/components/layout/PageFooter'
import { formatOrgName, formatPersonName } from '@/lib/format-name'

type Campus = TenantDashboard['schools'][number]

/** A new school is INACTIVE until it is activated: "Under setup", as on My Schools. */
const STATUS_LABEL: Record<string, string> = { ACTIVE: 'Active', INACTIVE: 'Under setup', SUSPENDED: 'Suspended' }
const TOPOLOGY_LABEL: Record<string, string> = { COMPOSITE: 'Composite', STANDALONE: 'Standalone', SATELLITE: 'Satellite' }
const tierNames = (s: Campus) => Object.entries(SECTION_LABEL).filter(([t]) => s.educationalTiers.includes(t)).map(([, label]) => label).join(', ')

/** Blue for most updates, green for learners and admissions, amber for attendance. */
const updateDot = (category: string) =>
  category === 'ATTENDANCE' ? 'bg-amber-600' : /^(ADMISSION|ENTRANCE|STUDENT)/.test(category) ? 'bg-green-600' : 'bg-blue-600'

const CAMPUSES_SHOWN = 5

function downloadSummary(d: TenantDashboard, when: string) {
  // A leading = + - @ would run as a formula in Excel
  const esc = (v: unknown) => { const s = String(v ?? ''); return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"` }
  const lines = [
    [`${formatOrgName(d.tenantName)}: ${when}`],
    [],
    ['School', 'Campus code', 'Status', 'Sections', 'School head', 'Learners', 'Seat capacity', 'Teachers'],
    ...d.schools.map((s) => [formatOrgName(s.name), s.campusCode, STATUS_LABEL[s.status] ?? s.status, tierNames(s), formatPersonName(s.schoolHeadName), s.currentStudents, s.seatCapacity, s.currentTeachers]),
    ['Total', '', '', '', '', d.statistics.totalCurrentStudents, d.statistics.totalSeatCapacity, d.statistics.totalCurrentTeachers],
  ]
  const url = URL.createObjectURL(new Blob(['\uFEFF' + lines.map((x) => x.map(esc).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = 'term-executive-summary.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

// ============================================================================
// COMPONENT
// ============================================================================

export default function TenantAdminDashboardPage() {
  const navigate = useNavigate()
  const { user, tenant } = useAuth()
  const { data: dashboard, isLoading, isError, refetch } = useTenantDashboard()
  const { data: calendar } = useCalendarSummary()
  const updates = useAuditLogs({ page: 0, size: 3 })
  const [isAddSchoolModalOpen, setIsAddSchoolModalOpen] = useState(false)

  // A figure that hasn't loaded is '—', never 0
  const stats = dashboard?.statistics
  const show = (n: number | undefined) => (n === undefined ? '—' : n.toLocaleString())
  const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`

  // Seats are the learners the tenant's plan allows, not the schools' own capacities added up
  const usage = stats?.quotaUsageRate
  const seatsLeft = stats?.remainingQuota

  const campuses = dashboard?.schools ?? []
  const notActive = stats ? stats.totalSchools - stats.activeSchools : 0
  const states = [...new Set(campuses.map((s) => s.stateName).filter(Boolean))].map((s) => formatOrgName(s))
  const campusNote = [notActive > 0 ? `${notActive} not active yet` : '', states.join(', ')].filter(Boolean).join(' • ')
  const schoolName = (id?: string) => campuses.find((s) => s.id === id)?.name ?? dashboard?.tenantName
  const termName = calendar?.currentTerm?.name

  const openPortal = (school: Campus) =>
    toast(`${formatOrgName(school.name)} is run by its own School Admin${school.schoolHeadName ? `, ${formatPersonName(school.schoolHeadName)}` : ''}. Only their login opens the school's portal.`, { icon: 'ℹ️', duration: 6000 })

  return (
    <div className="min-h-screen bg-white">
      <UnifiedSidebar />
      <div className="pl-72">
        {/* Header */}
        <PageHeader />

        {/* Page Content */}
        <main className="relative pt-20 bg-white min-h-screen px-8 py-6 w-full">
          <div className="flex flex-col w-full">
            <SessionStartBanner className="mb-6" />
            {/* Ambient Glow */}
            <div className="relative w-full">
              <div className="absolute -top-12 -left-12 w-96 h-96 bg-blue-500/5 rounded-full blur-3xl pointer-events-none"></div>
              <div className="absolute top-24 -right-12 w-96 h-96 bg-green-500/5 rounded-full blur-3xl pointer-events-none"></div>

              {/* Welcome Banner */}
              <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-8">
                <div>
                  <div className="flex items-center gap-3">
                    <h1 className="text-3xl font-bold text-gray-900 tracking-tight">
                      Welcome back, {formatPersonName(user?.fullName) || 'Tenant Admin'}
                    </h1>
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-green-100 text-green-700 text-[11px] font-bold uppercase">
                      Proprietor View
                    </span>
                  </div>
                  <p className="text-sm text-gray-600 mt-1.5 flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-gray-900">{dashboard?.tenantName || tenant?.name || (isError ? 'Your organisation' : 'Loading...')}</span>
                    <span className="w-1 h-1 rounded-full bg-gray-400"></span>
                    <span>Code: {dashboard?.tenantCode || tenant?.code || 'N/A'}</span>
                    {(dashboard?.address || tenant?.address) && (
                      <>
                        <span className="w-1 h-1 rounded-full bg-gray-400"></span>
                        <span>{dashboard?.address || tenant?.address}</span>
                      </>
                    )}
                    <span className="w-1 h-1 rounded-full bg-gray-400"></span>
                    <span className="text-green-600 font-semibold"><CurrentSessionText format="{label}" /></span>
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    onClick={() => dashboard && downloadSummary(dashboard, [calendar?.currentSession?.name, termName].filter(Boolean).join(', ') || 'No current term')}
                    disabled={!dashboard}
                    className="px-4 py-2.5 rounded-lg bg-white text-gray-900 text-sm font-medium shadow-sm hover:bg-gray-50 transition-all flex items-center gap-2">
                    <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    <span>Term Executive Summary</span>
                  </button>
                  <button
                    onClick={() => setIsAddSchoolModalOpen(true)}
                    className="px-5 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold shadow-sm hover:bg-blue-700 hover:shadow-md transition-all flex items-center gap-2"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                    <span>Add New School / Campus</span>
                  </button>
                </div>
              </div>

              {/* KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-10">
                {/* Campuses */}
                <div className="p-6 rounded-xl bg-white shadow-sm hover:shadow-md transition-all flex flex-col justify-between border border-gray-100">
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Campuses</span>
                      <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center text-blue-600">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                        </svg>
                      </div>
                    </div>
                    <div className="text-3xl font-bold text-gray-900 tracking-tight">{show(stats?.activeSchools)} Active</div>
                  </div>
                  <div className="mt-4 pt-3 bg-gray-50 -mx-6 -mb-6 px-6 py-3 rounded-b-xl flex items-center gap-1.5">
                    <svg className="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                    </svg>
                    <span className="text-xs text-gray-600 truncate">{!dashboard ? '—' : campusNote || 'No location recorded'}</span>
                  </div>
                </div>

                {/* Students */}
                <div className="p-6 rounded-xl bg-white shadow-sm hover:shadow-md transition-all flex flex-col justify-between border border-gray-100">
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Learner Capacity</span>
                      <div className="w-10 h-10 rounded-xl bg-green-100 flex items-center justify-center text-green-600">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                        </svg>
                      </div>
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl font-bold text-gray-900 tracking-tight">{show(stats?.totalCurrentStudents)}</span>
                      <span className="text-xs text-gray-500">/ {show(dashboard?.studentQuota)} Seats</span>
                    </div>
                    <div className="mt-3 w-full bg-gray-200 rounded-full h-1.5 overflow-hidden">
                      <div className="bg-green-600 h-1.5 rounded-full" style={{ width: `${Math.min(100, usage ?? 0)}%` }}></div>
                    </div>
                  </div>
                  <div className="mt-4 pt-3 bg-gray-50 -mx-6 -mb-6 px-6 py-3 rounded-b-xl flex justify-between items-center text-gray-600 text-xs">
                    <span>{seatsLeft !== undefined && seatsLeft < 0 ? `${show(-seatsLeft)} over the plan` : `${show(seatsLeft)} seats available`}</span>
                    <span className="font-semibold text-green-600">{usage === undefined ? '—' : `${usage.toFixed(1)}% full`}</span>
                  </div>
                </div>

                {/* Staff */}
                <div className="p-6 rounded-xl bg-white shadow-sm hover:shadow-md transition-all flex flex-col justify-between border border-gray-100">
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Academic Staff</span>
                      <div className="w-10 h-10 rounded-xl bg-gray-100 flex items-center justify-center text-gray-900">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0m-5 8a2 2 0 100-4 2 2 0 000 4zm0 0c1.306 0 2.417.835 2.83 2M9 14a3.001 3.001 0 00-2.83 2M15 11h3m-3 4h2" />
                        </svg>
                      </div>
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl font-bold text-gray-900 tracking-tight">{show(stats?.totalCurrentTeachers)}</span>
                      {!!stats?.totalCurrentTeachers && (
                        <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full uppercase ${stats.teachersOnLeave ? 'bg-amber-100 text-amber-700' : 'bg-green-100 text-green-700'}`}>{stats.teachersOnLeave ? `${stats.teachersOnLeave} on leave` : 'All active'}</span>
                      )}
                    </div>
                  </div>
                  <div className="mt-4 pt-3 bg-gray-50 -mx-6 -mb-6 px-6 py-3 rounded-b-xl flex items-center justify-between text-xs text-gray-600">
                    <span>{stats ? `Across ${plural(stats.totalSchools, 'campus', 'campuses')}` : '—'}</span>
                    <span className="text-blue-600 font-semibold">{stats ? plural(stats.schoolLeaders, 'School Head') : '—'}</span>
                  </div>
                </div>

                {/* Fee Collection */}
                {/* The system has no fees yet, so there is no figure to show */}
                <div className="p-6 rounded-xl bg-white shadow-sm hover:shadow-md transition-all flex flex-col justify-between border border-gray-100">
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">{termName ?? 'Term'} Collections</span>
                      <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center text-amber-600">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                        </svg>
                      </div>
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl font-bold text-gray-900 tracking-tight">—</span>
                    </div>
                    <div className="mt-3 w-full bg-gray-200 rounded-full h-1.5 overflow-hidden">
                      <div className="bg-amber-600 h-1.5 rounded-full" style={{ width: '0%' }}></div>
                    </div>
                  </div>
                  <div className="mt-4 pt-3 bg-gray-50 -mx-6 -mb-6 px-6 py-3 rounded-b-xl flex justify-between items-center text-gray-600 text-xs">
                    <span>Fees are not set up yet</span>
                    <span className="font-semibold text-amber-600">—</span>
                  </div>
                </div>
              </div>

              {/* Main Content Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                {/* LEFT: Schools & Campuses */}
                <div className="lg:col-span-8 flex flex-col gap-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-2xl font-semibold text-gray-900 tracking-tight">My Schools & Campuses</h2>
                      <p className="text-xs text-gray-600 mt-0.5">High-level status of the schools operating under {formatOrgName(dashboard?.tenantName || tenant?.name) || 'your institution'}</p>
                    </div>
                    <Link className="text-sm font-medium text-blue-600 hover:text-blue-700 flex items-center gap-1 transition-all" to="/tenant-admin/my-schools-campuses">
                      <span>View All ({show(stats?.totalSchools)})</span>
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </Link>
                  </div>

                  {/* Campus Cards */}
                  {campuses.length > 0 ? (
                    campuses.slice(0, CAMPUSES_SHOWN).map((school) => (
                    <div key={school.id} className="p-6 rounded-xl bg-white shadow-sm hover:shadow-md transition-all flex flex-col md:flex-row gap-6 items-start md:items-center justify-between border border-gray-100">
                      <div className="flex gap-4 items-start flex-1 min-w-0">
                        <div className={`w-14 h-14 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center shrink-0`}>
                          <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                          </svg>
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2.5 flex-wrap">
                            <h3 className="text-lg font-semibold text-gray-900 tracking-tight truncate">{formatOrgName(school.name)}</h3>
                            <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                              school.status === 'ACTIVE' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'
                            }`}>
                              {STATUS_LABEL[school.status] ?? school.status}
                            </span>
                          </div>
                          <p className="text-xs text-gray-600 mt-1">
                            {[TOPOLOGY_LABEL[school.topology] ?? school.topology, tierNames(school)].filter(Boolean).join(' • ')}
                            {school.physicalAddress && ` • ${school.physicalAddress}`}
                          </p>
                          <div className="flex items-center gap-6 mt-3.5 pt-3 bg-gray-50 px-3 py-2 rounded-lg text-gray-600 text-xs">
                            {school.schoolHeadName && (
                              <div className="flex items-center gap-1.5">
                                <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                </svg>
                                <span>Head: <strong className="text-gray-900 font-semibold">{formatPersonName(school.schoolHeadName)}</strong></span>
                              </div>
                            )}
                            <div className="hidden sm:flex items-center gap-1.5">
                              <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                              </svg>
                              <span><strong>{school.currentStudents}</strong> {school.currentStudents === 1 ? 'Learner' : 'Learners'}</span>
                            </div>
                            <div className="hidden sm:flex items-center gap-1.5">
                              <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0m-5 8a2 2 0 100-4 2 2 0 000 4zm0 0c1.306 0 2.417.835 2.83 2M9 14a3.001 3.001 0 00-2.83 2M15 11h3m-3 4h2" />
                              </svg>
                              <span><strong>{school.currentTeachers}</strong> {school.currentTeachers === 1 ? 'Teacher' : 'Teachers'}</span>
                            </div>
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-row md:flex-col items-center md:items-end gap-2 w-full md:w-auto shrink-0 pt-2 md:pt-0">
                        <button onClick={() => openPortal(school)} className="w-full md:w-auto px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition-all flex items-center justify-center gap-1.5 shadow-sm">
                          <span>Enter Portal</span>
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                          </svg>
                        </button>
                        <button onClick={() => navigate(`/tenant-admin/update-school/${school.id}`)} className="w-full md:w-auto px-4 py-2 rounded-lg bg-gray-100 text-gray-600 text-xs font-semibold hover:bg-gray-200 transition-all">
                          Manage Settings
                        </button>
                      </div>
                    </div>
                  ))
                  ) : (
                    <div className="p-8 rounded-xl bg-gray-50 text-center">
                      <p className="text-gray-600">
                        {isLoading ? 'Loading your schools…' : isError ? "Your schools didn't load." : 'No schools found. Add your first school to get started.'}
                      </p>
                      {isError && <button onClick={() => refetch()} className="mt-2 text-sm font-semibold text-blue-600 hover:text-blue-700">Try again</button>}
                    </div>
                  )}

                  {/* Add Campus CTA */}
                  <button
                    onClick={() => setIsAddSchoolModalOpen(true)}
                    className="group p-6 rounded-xl bg-gray-50 hover:bg-gray-100 transition-all flex items-center justify-center gap-3 text-center border border-gray-200 border-dashed"
                  >
                    <div className="w-9 h-9 rounded-lg bg-white flex items-center justify-center text-blue-600 group-hover:scale-105 transition-transform shadow-sm">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                      </svg>
                    </div>
                    <span className="text-sm font-semibold text-gray-900">Set up another campus or branch (e.g. Early Years or Secondary annex)</span>
                  </button>
                </div>

                {/* RIGHT: Quick Actions & Updates */}
                <div className="lg:col-span-4 flex flex-col gap-6">
                  {/* Quick Actions */}
                  <div className="p-6 rounded-xl bg-white shadow-sm border border-gray-100">
                    <div className="flex items-center gap-2 mb-4">
                      <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                      </svg>
                      <h3 className="text-lg font-semibold text-gray-900 tracking-tight">Quick Trust Actions</h3>
                    </div>
                    <div className="flex flex-col gap-2">
                      {[
                        { title: 'Appoint Campus Principal', subtitle: 'Assign leadership to a campus', to: '/tenant-admin/staff-appointees', color: 'text-blue-600' },
                        { title: 'Seat Quota Allocation', subtitle: 'Rebalance capacity limits', to: '/tenant-admin/my-schools-campuses', color: 'text-green-600' },
                        { title: 'Manage Bank Accounts', subtitle: 'Fee collection accounts', to: '/tenant-config/fee-templates', color: 'text-amber-600' },
                        { title: 'Calendar & Term Dates', subtitle: 'Align dates across all branches', to: '/tenant-config/academic-calendar', color: 'text-gray-600' },
                      ].map((action) => (
                        <Link key={action.to} className="p-3.5 rounded-lg bg-gray-50 hover:bg-gray-100 transition-all flex items-center justify-between group" to={action.to}>
                          <div className="flex items-center gap-3">
                            <div className={`w-8 h-8 rounded-lg bg-white flex items-center justify-center ${action.color}`}>
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                              </svg>
                            </div>
                            <div className="text-left">
                              <div className="text-sm font-semibold text-gray-900">{action.title}</div>
                              <div className="text-xs text-gray-600">{action.subtitle}</div>
                            </div>
                          </div>
                          <svg className="w-4 h-4 text-gray-500 group-hover:text-gray-900 group-hover:translate-x-0.5 transition-all" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                          </svg>
                        </Link>
                      ))}
                    </div>
                  </div>

                  {/* Recent Updates */}
                  <div className="p-6 rounded-xl bg-white shadow-sm border border-gray-100">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-lg font-semibold text-gray-900 tracking-tight">Recent Trust Updates</h3>
                      <span className="w-2 h-2 rounded-full bg-green-600"></span>
                    </div>
                    <div className="flex flex-col gap-4">
                      {!updates.data?.content.length && (
                        <p className="text-xs text-gray-600">{updates.isLoading ? 'Loading…' : updates.isError ? "The latest updates didn't load." : 'Nothing has been recorded yet.'}</p>
                      )}
                      {updates.data?.content.map((update) => (
                        <div key={update.id} className="flex gap-3 items-start">
                          <div className={`w-2 h-2 rounded-full ${updateDot(update.category)} mt-2 shrink-0`}></div>
                          <div className="min-w-0">
                            <p className="text-xs text-gray-900 leading-snug break-words">{[update.eventTitle, update.eventDescription].filter(Boolean).join(': ')}</p>
                            <span className="text-[11px] text-gray-500 mt-1 inline-block">{[ago(update.eventTimestamp), formatOrgName(schoolName(update.schoolId))].filter(Boolean).join(' • ')}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="mt-6 pt-4 bg-gray-50 -mx-6 -mb-6 px-6 py-3 rounded-b-xl flex justify-between items-center">
                      <Link className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1 transition-all" to="/tenant-admin/audit-logs">
                        <span>View Full Audit Trail</span>
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                        </svg>
                      </Link>
                      <span className="text-[11px] text-gray-500 uppercase tracking-wider font-bold">EduManage Nigeria</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </main>
        <PageFooter />
      </div>

      {/* Add School Modal */}
      <AddSchoolModal
        isOpen={isAddSchoolModalOpen}
        onClose={() => setIsAddSchoolModalOpen(false)}
      />
    </div>
  )
}
