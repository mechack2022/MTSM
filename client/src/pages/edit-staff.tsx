// ============================================================================
// EDIT/VIEW STAFF DOSSIER PAGE
// ============================================================================
// Comprehensive staff member profile and dossier management
// - 3-column layout (Personal Info, Academic Assignment, Credentials/Actions)
// - Editable personal information
// - Teaching schedule with workload meter
// - Statutory vetting and compliance
// - Administrative actions
// ============================================================================

import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useStaffById, useStaffLogin, useStaffLoginAction, useUpdateStaff } from '@/hooks/use-staff'
import toast from 'react-hot-toast'
import { CodeSetLabel, CodeSetSelect } from '@/components/code-sets/CodeSetField'
import type { UpdateStaffRequest } from '@/types/staff'
import { PhoneInput } from '@/components/forms/PhoneInput'
import { StaffAccessCard } from '@/components/staff/StaffAccessCard'
import { QuickStatsCard, RecentActivityCard, ResponsibilitiesCard, TeachingWorkloadCard } from '@/components/staff/DossierCards'
import { TeacherSubjectsCard } from '@/components/staff/TeacherSubjectsCard'

import { PageHeader } from '@/components/layout/PageHeader'
import { PageFooter } from '@/components/layout/PageFooter'
import { formatPersonName } from '@/lib/format-name'
import { UnifiedSidebar } from '@/components/layout/UnifiedSidebar'
export default function EditStaffPage() {
  const navigate = useNavigate()
  const { staffId } = useParams<{ staffId: string }>()
  const [isEditing, setIsEditing] = useState(false)
  const [draft, setDraft] = useState({ firstName: '', lastName: '', email: '', phone: '', dateOfBirth: '', gender: '', trcnLicenseNumber: '' })
  const [trcnVerified, setTrcnVerified] = useState(false)
  const [askReset, setAskReset] = useState(false)

  const { data: staffData, isLoading } = useStaffById(staffId || null)
  const updateStaff = useUpdateStaff()

  const login = useStaffLogin(staffId || null)
  const loginAction = useStaffLoginAction(staffId || '')
  const hasLogin = login.data?.state === 'ACTIVE' || login.data?.state === 'DISABLED'

  // useUpdateStaff says how each save went
  const handleUpdateEmploymentStatus = (newStatus: NonNullable<UpdateStaffRequest['employmentStatus']>) => {
    if (staffData) updateStaff.mutate({ id: staffData.id, data: { employmentStatus: newStatus } })
  }

  const startEditing = () => {
    if (!staffData) return
    setDraft({
      firstName: staffData.firstName,
      lastName: staffData.lastName,
      email: staffData.email,
      phone: staffData.phone ?? '',
      dateOfBirth: staffData.dateOfBirth ?? '',
      gender: staffData.gender ?? '',
      trcnLicenseNumber: staffData.trcnLicenseNumber ?? '',
    })
    setTrcnVerified(!!staffData.trcnVerified)
    setIsEditing(true)
  }

  const saveChanges = () => {
    if (!staffData) return
    const d = { ...draft, firstName: draft.firstName.trim(), lastName: draft.lastName.trim(), email: draft.email.trim(), trcnLicenseNumber: draft.trcnLicenseNumber.trim() }
    if (!d.firstName || !d.lastName) return toast.error('Enter their first and last name')
    if (!d.email) return toast.error('Enter their email address')
    // Send only what changed
    const data: UpdateStaffRequest = {}
    for (const key of Object.keys(d) as (keyof typeof d)[]) {
      if (d[key] === (staffData[key] ?? '')) continue
      if (!d[key]) return toast.error('A detail already on record can be changed but not left empty')
      data[key] = d[key]
    }
    // A new number starts unchecked on the server, so its tick is always sent with it
    if (trcnVerified !== !!staffData.trcnVerified || data.trcnLicenseNumber) data.trcnVerified = trcnVerified
    if (!Object.keys(data).length) return setIsEditing(false)
    updateStaff.mutate({ id: staffData.id, data }, { onSuccess: () => setIsEditing(false) })
  }

  const resetPassword = () =>
    loginAction.mutate({ kind: 'resend' }, {
      onSuccess: (res) => {
        setAskReset(false)
        if (res.invitationSent === false) toast.error('The new password is set, but the email did not go out. Check the email settings, then try again.')
        else toast.success('A new temporary password has been emailed to them')
      },
    })

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  if (!staffData) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-600">Staff not found</p>
          <button
            onClick={() => navigate('/staff-directory')}
            className="mt-4 text-blue-600 hover:underline"
          >
            Back to Directory
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[var(--md-sys-color-surface-container-lowest,#f8f9fa)]">
      <UnifiedSidebar />

      {/* Main Content */}
      <div className="pl-72">
        {/* Top Header */}
        <PageHeader title="Edit Staff Dossier" back={{ label: 'Staff Directory', to: '/staff-directory' }} />

        {/* Main Content Area */}
        <main className="w-full pt-16 bg-[var(--md-sys-color-surface-container-lowest,#f8f9fa)] min-h-screen px-6 py-6">
          <div className="flex flex-col w-full space-y-6 pb-12 max-w-[1600px] mx-auto">
            {/* Page Header */}
            <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-3 mb-2">
                    <h1 className="text-2xl font-bold text-[var(--md-sys-color-on-surface,#1a1c1e)]">
                      Staff Dossier: {formatPersonName(staffData.fullName)}
                    </h1>
                    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
                      staffData.employmentStatus === 'ACTIVE' ? 'bg-green-50 text-green-700' :
                      staffData.employmentStatus === 'ON_LEAVE' ? 'bg-amber-50 text-amber-700' :
                      staffData.employmentStatus === 'SUSPENDED' ? 'bg-red-50 text-red-700' :
                      'bg-gray-50 text-gray-700'
                    }`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${
                        staffData.employmentStatus === 'ACTIVE' ? 'bg-green-600' :
                        staffData.employmentStatus === 'ON_LEAVE' ? 'bg-amber-600' :
                        staffData.employmentStatus === 'SUSPENDED' ? 'bg-red-600' :
                        'bg-gray-600'
                      }`}></span>
                      {staffData.employmentStatus.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="text-sm text-[var(--md-sys-color-on-surface-variant,#44474e)]">
                    Staff Number: {staffData.staffNumber} · <CodeSetLabel codeSet="STAFF_DEPARTMENT" value={staffData.department} fallback={staffData.department || 'Department not recorded'} />
                  </p>
                </div>
                <div className="flex gap-2">
                  {isEditing && (
                    <button
                      onClick={() => setIsEditing(false)}
                      disabled={updateStaff.isPending}
                      className="px-4 py-2.5 rounded-lg border border-gray-300 text-gray-700 font-semibold text-sm hover:bg-gray-50 transition-all disabled:opacity-50"
                    >
                      Cancel
                    </button>
                  )}
                  <button
                    onClick={isEditing ? saveChanges : startEditing}
                    disabled={updateStaff.isPending}
                    className="disabled:opacity-60 flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--md-sys-color-primary,#1976d2)] hover:bg-blue-700 text-white font-semibold text-sm transition-all shadow-md hover:shadow-lg"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                    {!isEditing ? 'Edit Dossier' : updateStaff.isPending ? 'Saving…' : 'Save Changes'}
                  </button>
                </div>
              </div>
            </div>

            {/* 3-Column Layout: Personal Info (4) + Academic Assignment (5) + Credentials/Actions (3) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Column 1: Personal Information (4 cols) */}
              <div className="lg:col-span-4 space-y-6">
                {/* Staff Photo Card */}
                <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
                  <h3 className="text-sm font-bold text-[var(--md-sys-color-on-surface,#1a1c1e)] uppercase tracking-wide mb-4">
                    Staff Photo
                  </h3>
                  <div className="flex flex-col items-center gap-4">
                    <img
                      src={`https://ui-avatars.com/api/?name=${encodeURIComponent(staffData.fullName)}&background=1976d2&color=fff&size=256`}
                      alt={formatPersonName(staffData.fullName)}
                      className="w-32 h-32 rounded-full object-cover border-4 border-blue-100"
                    />
                    <button disabled title="Staff photos are not stored yet" className="disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 px-4 py-2 rounded-lg bg-gray-100 text-gray-700 text-sm font-medium transition-all">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                      </svg>
                      Upload New Photo
                    </button>
                  </div>
                </div>

                {/* Personal Information Card */}
                <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
                  <h3 className="text-sm font-bold text-[var(--md-sys-color-on-surface,#1a1c1e)] uppercase tracking-wide mb-4">
                    Personal Information
                  </h3>
                  <div className="space-y-4">
                    <div>
                      <label className="text-xs font-semibold text-gray-600 uppercase block mb-1">
                        Full Name
                      </label>
                      {isEditing ? (
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            aria-label="First name"
                            placeholder="First name"
                            value={draft.firstName}
                            onChange={(e) => setDraft({ ...draft, firstName: e.target.value })}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                          />
                          <input
                            type="text"
                            aria-label="Last name"
                            placeholder="Last name"
                            value={draft.lastName}
                            onChange={(e) => setDraft({ ...draft, lastName: e.target.value })}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                          />
                        </div>
                      ) : (
                        <p className="text-sm font-medium text-gray-900">{formatPersonName(staffData.fullName)}</p>
                      )}
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-gray-600 uppercase block mb-1">
                        Email Address
                      </label>
                      {isEditing && !staffData.userId ? (
                        <input
                          type="email"
                          value={draft.email}
                          onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                        />
                      ) : (
                        <p className="text-sm font-medium text-gray-900 break-all">{staffData.email}</p>
                      )}
                      {isEditing && staffData.userId && (
                        <p className="text-xs text-gray-500 mt-1">They sign in with this email, so it can't be changed here.</p>
                      )}
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-gray-600 uppercase block mb-1">
                        Phone Number
                      </label>
                      {isEditing ? (
                        <PhoneInput
                          name="phone"
                          defaultValue={staffData.phone}
                          onChange={(phone) => setDraft((d) => ({ ...d, phone }))}
                          className="w-full pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                        />
                      ) : (
                        <p className="text-sm font-medium text-gray-900">{staffData.phone || 'Not provided'}</p>
                      )}
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-gray-600 uppercase block mb-1">
                        Date of Birth
                      </label>
                      {isEditing ? (
                        <input
                          type="date"
                          value={draft.dateOfBirth}
                          onChange={(e) => setDraft({ ...draft, dateOfBirth: e.target.value })}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                        />
                      ) : (
                        <p className="text-sm font-medium text-gray-900">
                          {staffData.dateOfBirth
                            ? new Date(staffData.dateOfBirth).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
                            : 'Not provided'}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-gray-600 uppercase block mb-1">
                        Gender
                      </label>
                      {isEditing ? (
                        <CodeSetSelect
                          codeSet="GENDER"
                          name="gender"
                          value={draft.gender}
                          onChange={(gender) => setDraft((d) => ({ ...d, gender }))}
                          includeRetired
                          placeholder="Select gender"
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                        />
                      ) : (
                        <p className="text-sm font-medium text-gray-900">
                          <CodeSetLabel codeSet="GENDER" value={staffData.gender} />
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-gray-600 uppercase block mb-1">
                        Next of Kin
                      </label>
                      <p className="text-sm font-medium text-gray-900">
                        {staffData.nextOfKin?.name || 'Not provided'}
                      </p>
                      {staffData.nextOfKin?.relationship && (
                        <p className="text-xs text-gray-600">
                          <CodeSetLabel codeSet="RELATIONSHIP" value={staffData.nextOfKin.relationship} />
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-gray-600 uppercase block mb-1">
                        Emergency Contact
                      </label>
                      <p className="text-sm font-medium text-gray-900">
                        {staffData.nextOfKin?.phone || 'Not provided'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Column 2: Academic Assignment & Teaching Schedule (5 cols) */}
              <div className="lg:col-span-5 space-y-6">
                {/* Employment Information */}
                <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
                  <h3 className="text-sm font-bold text-[var(--md-sys-color-on-surface,#1a1c1e)] uppercase tracking-wide mb-4">
                    Employment & Role
                  </h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-semibold text-gray-600 uppercase block mb-1">
                        Role / Position
                      </label>
                      <p className="text-sm font-medium text-gray-900">{staffData.primaryRoleDisplay}</p>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-gray-600 uppercase block mb-1">
                        Department
                      </label>
                      <p className="text-sm font-medium text-gray-900">
                        <CodeSetLabel codeSet="STAFF_DEPARTMENT" value={staffData.department} fallback={staffData.department || 'Not recorded'} />
                      </p>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-gray-600 uppercase block mb-1">
                        Employment Date
                      </label>
                      <p className="text-sm font-medium text-gray-900">
                        {staffData.dateOfEmployment
                          ? new Date(staffData.dateOfEmployment).toLocaleDateString('en-GB', {
                              day: 'numeric',
                              month: 'long',
                              year: 'numeric',
                            })
                          : 'Not recorded'}
                      </p>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-gray-600 uppercase block mb-1">
                        Employment Type
                      </label>
                      <p className="text-sm font-medium text-gray-900">
                        <CodeSetLabel codeSet="EMPLOYMENT_TYPE" value={staffData.employmentType} fallback={staffData.employmentType || 'Not recorded'} />
                      </p>
                    </div>
                  </div>
                </div>

                <TeachingWorkloadCard staffId={staffData.id} />
                <ResponsibilitiesCard staffId={staffData.id} />
              </div>

              {/* Column 3: Credentials & Administrative Actions (3 cols) */}
              <div className="lg:col-span-3 space-y-6">
                <StaffAccessCard staffId={staffData.id} section={staffData.schoolSection ?? null} email={staffData.email} />
                <TeacherSubjectsCard staffId={staffData.id} />

                {/* Statutory Vetting & Credentials */}
                <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100">
                  <h3 className="text-sm font-bold text-[var(--md-sys-color-on-surface,#1a1c1e)] uppercase tracking-wide mb-4">
                    Statutory Vetting
                  </h3>

                  <div className="space-y-4">
                    <div className={`p-3 rounded-lg border ${
                      staffData.trcnVerified
                        ? 'bg-green-50 border-green-200'
                        : 'bg-amber-50 border-amber-200'
                    }`}>
                      <div className="flex items-center gap-2 mb-1">
                        <svg className={`w-4 h-4 ${staffData.trcnVerified ? 'text-green-600' : 'text-amber-600'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                        </svg>
                        <span className={`text-xs font-bold uppercase ${
                          staffData.trcnVerified ? 'text-green-700' : 'text-amber-700'
                        }`}>
                          {staffData.trcnVerified ? 'TRCN Verified' : 'TRCN Not Verified'}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-gray-900 mb-0.5">
                        {staffData.trcnLicenseNumber || 'Not provided'}
                      </p>
                      <p className="text-xs text-gray-600">
                        {staffData.trcnVerified ? 'Marked as verified by the school' : staffData.trcnLicenseNumber ? 'Number given, not checked yet' : 'No TRCN number on record'}
                      </p>
                      {isEditing && (
                        <div className="mt-3 space-y-2">
                          <input
                            type="text"
                            aria-label="TRCN number"
                            placeholder="TRCN number"
                            value={draft.trcnLicenseNumber}
                            onChange={(e) => {
                              // A tick belongs to the number that was checked
                              setDraft({ ...draft, trcnLicenseNumber: e.target.value })
                              setTrcnVerified(false)
                            }}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                          />
                          <label className="flex items-start gap-2 text-xs text-gray-700">
                            <input
                              type="checkbox"
                              checked={trcnVerified}
                              disabled={!draft.trcnLicenseNumber.trim()}
                              onChange={(e) => setTrcnVerified(e.target.checked)}
                              className="mt-0.5"
                            />
                            We have checked this number with TRCN
                          </label>
                        </div>
                      )}
                    </div>

                    <div className="space-y-2">
                      <button disabled title="Certificates are not stored yet" className="disabled:opacity-50 disabled:cursor-not-allowed w-full flex items-center justify-between px-3 py-2 rounded-lg border border-gray-300">
                        <span className="text-xs font-medium text-gray-700">View TRCN Certificate</span>
                        <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                        </svg>
                      </button>

                      <button disabled title="Certificates are not stored yet" className="disabled:opacity-50 disabled:cursor-not-allowed w-full flex items-center justify-between px-3 py-2 rounded-lg border border-gray-300">
                        <span className="text-xs font-medium text-gray-700">View Police Clearance</span>
                        <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                        </svg>
                      </button>

                      <button disabled title="Certificates are not stored yet" className="disabled:opacity-50 disabled:cursor-not-allowed w-full flex items-center justify-between px-3 py-2 rounded-lg border border-gray-300">
                        <span className="text-xs font-medium text-gray-700">Medical Fitness Certificate</span>
                        <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                        </svg>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Administrative Actions */}
                <div className="bg-gradient-to-br from-purple-50 to-pink-50 rounded-xl p-5 border border-purple-100">
                  <h3 className="text-sm font-bold text-[var(--md-sys-color-on-surface,#1a1c1e)] uppercase tracking-wide mb-3">
                    Admin Actions
                  </h3>

                  <div className="space-y-2">
                    <button
                      onClick={() => setAskReset(true)}
                      disabled={!hasLogin || loginAction.isPending}
                      title={login.data && !hasLogin ? 'They have no login yet' : undefined}
                      className="disabled:opacity-50 w-full flex items-center gap-3 px-3 py-2.5 rounded-lg bg-white hover:bg-purple-50 text-left transition-all border border-transparent hover:border-purple-200">
                      <svg className="w-4 h-4 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                      </svg>
                      <span className="text-sm font-medium text-gray-900">Reset Portal Password</span>
                    </button>
                    {askReset && (
                      <div className="rounded-lg border border-purple-200 bg-white p-3">
                        <p className="text-xs text-gray-700">
                          This emails a new temporary password to <b className="break-all">{staffData.email}</b>. Their current password stops working.
                        </p>
                        <div className="mt-2 flex gap-2">
                          <button
                            onClick={resetPassword}
                            disabled={loginAction.isPending}
                            className="flex-1 px-3 py-2 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-sm font-semibold disabled:opacity-50"
                          >
                            {loginAction.isPending ? 'Working…' : 'Confirm'}
                          </button>
                          <button
                            onClick={() => setAskReset(false)}
                            disabled={loginAction.isPending}
                            className="px-3 py-2 rounded-lg border border-gray-300 text-sm text-gray-700 hover:bg-gray-50"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}

                    <button disabled title="ID badges are not available yet" className="disabled:opacity-50 disabled:cursor-not-allowed w-full flex items-center gap-3 px-3 py-2.5 rounded-lg bg-white text-left transition-all border border-transparent hover:border-purple-200">
                      <svg className="w-4 h-4 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0m-5 8a2 2 0 100-4 2 2 0 000 4zm0 0c1.306 0 2.417.835 2.83 2M9 14a3.001 3.001 0 00-2.83 2M15 11h3m-3 4h2" />
                      </svg>
                      <span className="text-sm font-medium text-gray-900">Re-issue Staff ID Badge</span>
                    </button>

                    {staffData.employmentStatus !== 'ON_LEAVE' && (
                      <button
                        onClick={() => handleUpdateEmploymentStatus('ON_LEAVE')}
                        disabled={updateStaff.isPending}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg bg-white hover:bg-amber-50 text-left transition-all border border-transparent hover:border-amber-200 disabled:opacity-50"
                      >
                        <svg className="w-4 h-4 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                        <span className="text-sm font-medium text-gray-900">Mark On Leave</span>
                      </button>
                    )}

                    {staffData.employmentStatus !== 'SUSPENDED' && (
                      <button
                        onClick={() => handleUpdateEmploymentStatus('SUSPENDED')}
                        disabled={updateStaff.isPending}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg bg-white hover:bg-orange-50 text-left transition-all border border-transparent hover:border-orange-200 disabled:opacity-50"
                      >
                        <svg className="w-4 h-4 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                        </svg>
                        <span className="text-sm font-medium text-gray-900">Suspend Account</span>
                      </button>
                    )}

                    {(staffData.employmentStatus === 'ACTIVE' || staffData.employmentStatus === 'ON_LEAVE') ? (
                      <button
                        onClick={() => handleUpdateEmploymentStatus('INACTIVE')}
                        disabled={updateStaff.isPending}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg bg-white hover:bg-red-50 text-left transition-all border border-transparent hover:border-red-200 disabled:opacity-50"
                      >
                        <svg className="w-4 h-4 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                        </svg>
                        <span className="text-sm font-medium text-gray-900">Deactivate Account</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => handleUpdateEmploymentStatus('ACTIVE')}
                        disabled={updateStaff.isPending}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg bg-white hover:bg-green-50 text-left transition-all border border-transparent hover:border-green-200 disabled:opacity-50"
                      >
                        <svg className="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <span className="text-sm font-medium text-gray-900">Activate Account</span>
                      </button>
                    )}
                  </div>
                </div>

                <QuickStatsCard staffId={staffData.id} />
              </div>
            </div>

            <RecentActivityCard staffId={staffData.id} />
          </div>
        </main>
        <PageFooter />
      </div>
    </div>
  )
}
