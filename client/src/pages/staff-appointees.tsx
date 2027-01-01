// ============================================================================
// STAFF & APPOINTEES PAGE
// ============================================================================
// The tenant admin's leaders in every campus: School Admins, principals, head
// teachers, bursars and registrars. Other staff are listed but belong to their school.

import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import AppointStaffModal from '@/components/modals/AppointStaffModal'
import EditStaffModal from '@/components/modals/EditStaffModal'
import ReassignStaffModal from '@/components/modals/ReassignStaffModal'
import AppointmentSuccessModal from '@/components/modals/AppointmentSuccessModal'

import { PageHeader } from '@/components/layout/PageHeader'
import { PageFooter } from '@/components/layout/PageFooter'
import { TablePager, usePagination } from '@/components/table/TablePager'
import { UnifiedSidebar } from '@/components/layout/UnifiedSidebar'
import { errorMessage } from '@/components/code-sets/ui'
import { useAppoint, useAppointExisting, useAppointees, useEditAppointee, useReassignAppointee, useResendAppointee, useSuspendAppointee } from '@/hooks/use-appointees'
import { STATUS, initialsOf, works, type Appointee, type AppointeeResult, type AppointExistingRequest, type AppointRequest, type EditAppointeeRequest, type ReassignRequest } from '@/lib/appointees/types'
import { formatOrgName, formatPersonName } from '@/lib/format-name'
import { displayPhone } from '@/lib/validations/phone'

type Filter = 'all' | 'principals' | 'bursars' | 'registrars' | 'pending' | 'staff'

const FILTERS: Record<Filter, (p: Appointee) => boolean> = {
  all: (p) => p.appointee,
  principals: (p) => p.job === 'PRINCIPAL' || p.job === 'VICE_PRINCIPAL' || p.job === 'HEAD_TEACHER',
  bursars: (p) => p.job === 'BURSAR',
  registrars: (p) => p.job === 'REGISTRAR',
  pending: (p) => p.appointee && p.status === 'PENDING',
  staff: () => true,
}

const AVATARS = ['bg-blue-100 text-blue-700', 'bg-teal-100 text-teal-700', 'bg-purple-100 text-purple-700', 'bg-gray-100 text-gray-700']
const avatarOf = (p: Appointee) =>
  p.status === 'PENDING' ? 'bg-amber-100 text-amber-800' : AVATARS[[...p.id].reduce((n, c) => n + c.charCodeAt(0), 0) % AVATARS.length]

function downloadCsv(rows: Appointee[]) {
  // A leading = + - @ would run as a formula in Excel
  const esc = (v: unknown) => { const s = String(v ?? ''); return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"` }
  const lines = [
    ['Name', 'Email', 'Phone', 'Role', 'App access', 'Campus', 'Staff ID', 'Status'],
    ...rows.map((p) => [formatPersonName(p.name), p.email, displayPhone(p.phone), p.jobLabel, p.accessLabel, formatOrgName(p.school), p.staffNumber, STATUS[p.status].label]),
  ]
  const url = URL.createObjectURL(new Blob(['\uFEFF' + lines.map((x) => x.map(esc).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = 'staff-and-appointees.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

const failed = (e: unknown) => { toast.error(errorMessage(e, 'That could not be saved. Try again.')) }

export default function StaffAppointeesPage() {
  const { data, isLoading, isError, refetch } = useAppointees()
  const appoint = useAppoint()
  const appointExisting = useAppointExisting()
  const edit = useEditAppointee()
  const reassign = useReassignAppointee()
  const suspend = useSuspendAppointee()
  const resend = useResendAppointee()

  const [searchTerm, setSearchTerm] = useState('')
  const [selectedCampus, setSelectedCampus] = useState('all')
  const [filterRole, setFilterRole] = useState<Filter>('all')
  const [open, setOpen] = useState<'appoint' | 'edit' | 'reassign' | null>(null)
  const [selectedStaff, setSelectedStaff] = useState<Appointee | null>(null)
  const [appointed, setAppointed] = useState<AppointeeResult | null>(null)
  const [menu, setMenu] = useState<{ staff: Appointee; top: number; right: number } | null>(null)

  // The row menu floats over the table, so it closes when anything moves
  useEffect(() => {
    if (!menu) return
    const close = () => setMenu(null)
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
      window.removeEventListener('keydown', key)
    }
  }, [menu])

  const people = data?.people ?? []
  const campuses = data?.campuses ?? []
  const jobs = data?.jobs ?? []
  const q = searchTerm.trim().toLowerCase()
  const filteredStaff = people.filter((p) =>
    FILTERS[filterRole](p)
    && (selectedCampus === 'all' || p.schoolId === selectedCampus)
    && (!q || p.name.toLowerCase().includes(q) || p.email.toLowerCase().includes(q)))

  const totalAppointees = people.filter((p) => p.appointee && p.status !== 'INACTIVE' && p.status !== 'TERMINATED').length
  const pendingInvites = people.filter(FILTERS.pending).length
  const led = campuses.filter((c) => c.led).length
  const notLed = campuses.filter((c) => !c.led).map((c) => formatOrgName(c.name))
  const shown = (n: number | string) => (data ? n : '—')

  const openFor = (what: 'edit' | 'reassign', staff: Appointee) => {
    setSelectedStaff(staff)
    setOpen(what)
  }

  const handleResend = (staff: Appointee) =>
    resend.mutate(staff.id, {
      onSuccess: (r) => r.emailSent ? toast.success(`Login email sent to ${staff.email}`) : toast(`${formatPersonName(staff.name)} has already signed in, so no email was sent.`),
      onError: failed,
    })

  const handleAppointStaff = (r: AppointRequest) =>
    appoint.mutate(r, { onSuccess: (done) => { setOpen(null); setAppointed(done) }, onError: failed })

  const handleAppointExisting = (r: AppointExistingRequest) =>
    appointExisting.mutate(r, { onSuccess: (done) => { setOpen(null); setAppointed(done) }, onError: failed })

  const handleSaveStaff = (r: EditAppointeeRequest) =>
    selectedStaff && edit.mutate({ id: selectedStaff.id, ...r }, {
      onSuccess: (done) => {
        setOpen(null)
        if (done.emailSent === false) toast.error('Saved, but the login email could not be sent. Use Resend.')
        else toast.success(`Changes saved for ${formatPersonName(done.person.name)}`)
      },
      onError: failed,
    })

  const handleConfirmReassignment = (r: ReassignRequest) =>
    selectedStaff && reassign.mutate({ id: selectedStaff.id, ...r }, {
      onSuccess: ({ person }) => { setOpen(null); toast.success(`${formatPersonName(person.name)} is now ${person.jobLabel} of ${formatOrgName(person.school)}`) },
      onError: failed,
    })

  const handleSuspendStaff = (staff: Appointee) => {
    const name = formatPersonName(staff.name)
    const stop = works(staff)
    if (stop && !confirm(`Suspend ${name}? They can't sign in until you restore them. If they are a class teacher, the class will need a new one.`)) return
    suspend.mutate({ id: staff.id, suspend: stop }, {
      onSuccess: () => { setOpen(null); toast.success(stop ? `${name} can no longer sign in` : `${name} can sign in again`) },
      onError: failed,
    })
  }

  const canManage = (p: Appointee) => p.appointee && p.kind === 'STAFF'

  const pager = usePagination(filteredStaff, { pageSize: 10, resetOn: [searchTerm, selectedCampus, filterRole] })
  return (
    <div className="min-h-screen bg-gray-50 flex">
      <UnifiedSidebar />

      {/* Main Container */}
      <div className="pl-72 w-full flex flex-col min-h-screen">
        {/* Top Navigation Header */}
        <PageHeader offsetClassName="left-72" />
        <div className="h-16" aria-hidden />

        {/* Main Content Area */}
        <main className="w-full px-8 py-8 flex flex-col gap-6 max-w-7xl mx-auto">
          {/* Page Header */}
          <header className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="flex flex-col gap-1.5">
              <h1 className="font-extrabold text-2xl md:text-3xl text-gray-900 tracking-tight">Staff & Appointees</h1>
              <p className="text-sm text-gray-500 font-normal leading-relaxed">
                Manage appointed school leadership and staff across your campuses.
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <button
                onClick={() => downloadCsv(filteredStaff)}
                disabled={!filteredStaff.length}
                title="Downloads the people listed below"
                className="disabled:opacity-50 flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 font-semibold text-xs tracking-wide shadow-sm hover:border-gray-300 transition-all">
                <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
                <span>Export CSV</span>
              </button>
              <button
                onClick={() => setOpen('appoint')}
                disabled={!campuses.length}
                className="disabled:opacity-50 flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs tracking-wide shadow-md transition-all"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
                </svg>
                <span>+ Appoint Staff</span>
              </button>
            </div>
          </header>

          {/* KPI Metric Cards Grid */}
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Total Appointees</span>
                <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shadow-sm">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0m-5 8a2 2 0 100-4 2 2 0 000 4zm0 0c1.306 0 2.417.835 2.83 2M9 14a3.001 3.001 0 00-2.83 2M15 11h3m-3 4h2" />
                  </svg>
                </div>
              </div>
              <div className="mt-3">
                <span className="font-bold text-3xl text-gray-900">{shown(totalAppointees)}</span>
                <p className="text-xs text-gray-500 mt-1">School Admins, Principals, Bursars, Registrars</p>
              </div>
            </div>

            <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Campuses Covered</span>
                <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 shadow-sm">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                  </svg>
                </div>
              </div>
              <div className="mt-3">
                <div className="flex items-baseline gap-2">
                  <span className="font-bold text-3xl text-gray-900">{shown(`${led} of ${campuses.length}`)}</span>
                  {campuses.length > 0 && (
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${notLed.length ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'}`}>
                      {Math.round((led / campuses.length) * 100)}% Assigned
                    </span>
                  )}
                </div>
                <p className="text-xs text-gray-500 mt-1 truncate" title={notLed.join(', ')}>
                  {!campuses.length ? 'With a Principal or Head Teacher' : notLed.length ? `No Principal or Head Teacher: ${notLed.join(', ')}` : 'Each has a Principal or Head Teacher'}
                </p>
              </div>
            </div>

            <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Pending Invites</span>
                <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600 shadow-sm">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                  </svg>
                </div>
              </div>
              <div className="mt-3">
                <div className="flex items-baseline gap-2">
                  <span className="font-bold text-3xl text-gray-900">{shown(pendingInvites)}</span>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-xs font-semibold">Awaiting First Sign-in</span>
                </div>
                <p className="text-xs text-gray-500 mt-1">Leaders who haven't signed in yet</p>
              </div>
            </div>
          </section>

          {/* Filter, Search & Campus Select Module */}
          <section className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm flex flex-col gap-3.5">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="relative flex-1">
                <svg className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <input
                  className="w-full pl-11 pr-4 py-2 rounded-xl bg-gray-50 border border-gray-200 text-gray-800 placeholder:text-gray-400 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:bg-white transition-all"
                  placeholder="Search by name or email..."
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <div className="relative shrink-0">
                <select
                  className="appearance-none bg-gray-50 border border-gray-200 hover:border-gray-300 text-gray-700 text-xs font-semibold pl-3.5 pr-9 py-2.5 rounded-xl cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  value={selectedCampus}
                  onChange={(e) => setSelectedCampus(e.target.value)}
                >
                  <option value="all">All Campuses</option>
                  {campuses.map((c) => <option key={c.id} value={c.id}>{formatOrgName(c.name)}</option>)}
                </select>
                <svg className="w-4 h-4 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </div>
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5 pt-0.5">
              <button
                onClick={() => setFilterRole('all')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all ${
                  filterRole === 'all'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                }`}
              >
                All Appointees
              </button>
              <button
                onClick={() => setFilterRole('principals')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all ${
                  filterRole === 'principals'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                }`}
              >
                Principals & Vice Principals
              </button>
              <button
                onClick={() => setFilterRole('bursars')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all ${
                  filterRole === 'bursars'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                }`}
              >
                Bursars & Financial Officers
              </button>
              <button
                onClick={() => setFilterRole('registrars')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all ${
                  filterRole === 'registrars'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                }`}
              >
                Registrars
              </button>
              <button
                onClick={() => setFilterRole('pending')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 ${
                  filterRole === 'pending'
                    ? 'bg-amber-600 text-white shadow-sm'
                    : 'bg-amber-50 border border-amber-200 text-amber-800'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                Pending Invites ({shown(pendingInvites)})
              </button>
              <button
                onClick={() => setFilterRole('staff')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all ${
                  filterRole === 'staff'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                }`}
              >
                All Staff
              </button>
            </div>
          </section>

          {/* Main Staff Directory Table */}
          <section className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden flex flex-col">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200 text-gray-500 text-[11px] font-bold uppercase tracking-wider">
                    <th className="py-3.5 px-6">Name & Email</th>
                    <th className="py-3.5 px-6">Appointed Role</th>
                    <th className="py-3.5 px-6">Assigned Campus</th>
                    <th className="py-3.5 px-6">Phone Number</th>
                    <th className="py-3.5 px-6">Status</th>
                    <th className="py-3.5 px-6 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-gray-800 text-sm">
                  {!pager.pageRows.length && (
                    <tr>
                      <td colSpan={6} className="py-12 px-6 text-center text-sm text-gray-500">
                        {isLoading ? 'Loading...' : isError ? (
                          <>
                            The list could not be loaded.{' '}
                            <button onClick={() => refetch()} className="font-semibold text-blue-600 hover:underline">Try again</button>
                          </>
                        ) : q || selectedCampus !== 'all' ? 'Nobody matches this search.'
                          : filterRole === 'pending' ? 'Everyone has signed in.'
                          : filterRole === 'staff' || filterRole === 'all' ? 'Nobody has been added yet.'
                          : 'Nobody holds this office yet. Use Appoint Staff to add someone.'}
                      </td>
                    </tr>
                  )}
                  {pager.pageRows.map((staff) => (
                    <tr
                      key={`${staff.id}-${staff.schoolId}`}
                      className={`transition-colors ${
                        staff.status === 'PENDING'
                          ? 'hover:bg-amber-50/40 bg-amber-50/15'
                          : 'hover:bg-gray-50/80'
                      }`}
                    >
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-3">
                          <div className={`w-9 h-9 rounded-full ${avatarOf(staff)} font-bold text-xs flex items-center justify-center shrink-0`}>
                            {initialsOf(staff.name)}
                          </div>
                          <div className="flex flex-col min-w-0">
                            <span className="font-semibold text-gray-900 truncate">{formatPersonName(staff.name)}</span>
                            <span className="text-xs text-gray-500 truncate">{staff.email}</span>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-6">
                        <span className="font-medium text-gray-800 text-xs">{staff.jobLabel}</span>
                      </td>
                      <td className="py-4 px-6">
                        <span className="text-xs text-gray-600">{formatOrgName(staff.school)}</span>
                      </td>
                      <td className="py-4 px-6 font-mono text-xs text-gray-600">
                        {staff.phone ? displayPhone(staff.phone) : '—'}
                      </td>
                      <td className="py-4 px-6">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${STATUS[staff.status].pill}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${STATUS[staff.status].dot}`}></span> {STATUS[staff.status].label}
                        </span>
                      </td>
                      <td className="py-4 px-6 text-right">
                        <div className="inline-flex items-center gap-2">
                          {!staff.appointee ? (
                            <span className="text-xs text-gray-400 whitespace-nowrap">Managed by the school</span>
                          ) : staff.status === 'PENDING' ? (
                            <button
                              onClick={() => handleResend(staff)}
                              disabled={resend.isPending}
                              className="px-2.5 py-1 text-xs font-semibold text-amber-700 hover:bg-amber-100 rounded-lg transition-colors disabled:opacity-50"
                            >
                              Resend
                            </button>
                          ) : !canManage(staff) ? null : works(staff) ? (
                            <>
                              <button
                                onClick={() => openFor('reassign', staff)}
                                className="px-2.5 py-1 text-xs font-semibold text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
                              >
                                Reassign
                              </button>
                              <button
                                onClick={() => openFor('edit', staff)}
                                className="px-2.5 py-1 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                              >
                                Edit
                              </button>
                            </>
                          ) : (
                            <button
                              onClick={() => handleSuspendStaff(staff)}
                              disabled={suspend.isPending}
                              className="px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors disabled:opacity-50"
                            >
                              Restore
                            </button>
                          )}
                          <button
                            aria-label={`More for ${formatPersonName(staff.name)}`}
                            aria-haspopup="menu"
                            onClick={(e) => {
                              const r = e.currentTarget.getBoundingClientRect()
                              setMenu({ staff, top: Math.min(r.bottom + 4, window.innerHeight - 190), right: window.innerWidth - r.right })
                            }}
                            className="p-1 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z" />
                            </svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <TablePager pager={pager} noun={filterRole === 'staff' ? 'staff' : 'appointed staff'} />
          </section>
        </main>
        <PageFooter />
      </div>

      {/* Row menu */}
      {menu && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setMenu(null)} />
          <div role="menu" style={{ top: menu.top, right: menu.right }} className="fixed z-50 w-44 py-1.5 bg-white border border-gray-200 rounded-xl shadow-lg text-xs font-medium text-gray-700">
            {canManage(menu.staff) && (
              <>
                <button role="menuitem" onClick={() => { openFor('edit', menu.staff); setMenu(null) }} className="w-full text-left px-3.5 py-2 hover:bg-gray-50">Edit details</button>
                {works(menu.staff) && <button role="menuitem" onClick={() => { openFor('reassign', menu.staff); setMenu(null) }} className="w-full text-left px-3.5 py-2 hover:bg-gray-50">Reassign</button>}
              </>
            )}
            <button
              role="menuitem"
              onClick={() => {
                navigator.clipboard.writeText(menu.staff.email).then(() => toast.success('Email copied'), () => toast.error('The email could not be copied'))
                setMenu(null)
              }}
              className="w-full text-left px-3.5 py-2 hover:bg-gray-50"
            >
              Copy email
            </button>
            {canManage(menu.staff) && (
              <button role="menuitem" onClick={() => { const p = menu.staff; setMenu(null); handleSuspendStaff(p) }} className={`w-full text-left px-3.5 py-2 hover:bg-gray-50 ${works(menu.staff) ? 'text-red-600' : 'text-emerald-700'}`}>
                {works(menu.staff) ? 'Suspend access' : 'Restore access'}
              </button>
            )}
          </div>
        </>
      )}

      <AppointStaffModal
        isOpen={open === 'appoint'}
        onClose={() => setOpen(null)}
        campuses={campuses}
        jobs={jobs}
        people={people}
        isSubmitting={appoint.isPending || appointExisting.isPending}
        onSubmit={handleAppointStaff}
        onSubmitExisting={handleAppointExisting}
      />

      <EditStaffModal
        isOpen={open === 'edit'}
        onClose={() => setOpen(null)}
        staff={selectedStaff}
        campuses={campuses}
        jobs={jobs}
        busy={edit.isPending || suspend.isPending}
        onSave={handleSaveStaff}
        onSuspend={handleSuspendStaff}
      />

      <ReassignStaffModal
        isOpen={open === 'reassign'}
        onClose={() => setOpen(null)}
        staff={selectedStaff}
        campuses={campuses}
        jobs={jobs}
        busy={reassign.isPending}
        onReassign={handleConfirmReassignment}
      />

      <AppointmentSuccessModal
        isOpen={!!appointed}
        onClose={() => setAppointed(null)}
        result={appointed}
        resending={resend.isPending}
        onResend={() => appointed && resend.mutate(appointed.person.id, {
          onSuccess: (r) => { setAppointed(r.emailSent === false ? { ...r, emailSent: true } : r); toast.success(`Login email sent to ${r.person.email}`) },
          onError: failed,
        })}
      />
    </div>
  )
}
