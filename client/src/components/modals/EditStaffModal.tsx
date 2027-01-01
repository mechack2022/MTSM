// ============================================================================
// EDIT STAFF MODAL
// ============================================================================
// The tenant admin corrects a leader's details or office, or stops their login

import { useState, useEffect } from 'react'
import { PhoneInput } from '@/components/forms/PhoneInput'
import { formatOrgName, formatPersonName } from '@/lib/format-name'
import { phoneFieldError } from '@/lib/validations/phone'
import { STATUS, initialsOf, works, type Appointee, type AppointeeCampus, type AppointeeJob, type EditAppointeeRequest } from '@/lib/appointees/types'

interface EditStaffModalProps {
  isOpen: boolean
  onClose: () => void
  staff: Appointee | null
  campuses: AppointeeCampus[]
  jobs: AppointeeJob[]
  busy: boolean
  /** The page closes the pop-up once it is saved. */
  onSave: (data: EditAppointeeRequest) => void
  onSuspend: (staff: Appointee) => void
}

export default function EditStaffModal({ isOpen, onClose, staff, campuses, jobs, busy, onSave, onSuspend }: EditStaffModalProps) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [job, setJob] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isOpen || !staff) return
    setName(staff.name); setEmail(staff.email); setPhone(staff.phone ?? ''); setJob(staff.job ?? ''); setError(null)
  }, [isOpen, staff])

  if (!isOpen || !staff) return null

  const offered = campuses.find((c) => c.id === staff.schoolId)?.jobs ?? []
  const options = jobs.filter((j) => offered.includes(j.code)).map((j) => ({ code: j.code as string, label: j.label }))
  // Someone with a leader's access can hold another title, such as Head of Department
  if (staff.job && !options.some((o) => o.code === staff.job)) options.unshift({ code: staff.job, label: staff.jobLabel })
  const access = job === staff.job ? staff.accessLabel : jobs.find((j) => j.code === job)?.accessLabel
  const emailLocked = staff.status !== 'PENDING'

  const handleSave = () => {
    const wrong = name.trim().split(/\s+/).length < 2 ? 'Enter the first name and the last name.'
      : !/^\S+@\S+\.\S+$/.test(email.trim()) ? 'Enter a valid email.'
      : phoneFieldError(phone, { required: !!staff.phone })
    setError(wrong)
    if (!wrong) onSave({ fullName: name.trim(), email: email.trim(), phone: phone || null, job })
  }

  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) {
      onClose()
    }
  }

  return (
    <div
      className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto"
      onClick={handleBackdropClick}
    >
      {/* Modal Dialog */}
      <div className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl flex flex-col my-auto overflow-hidden">
        {/* Modal Header */}
        <div className="p-6 pb-5 bg-gray-50 flex items-start justify-between">
          <div className="flex items-start gap-4">
            <div className="relative">
              <div className="w-14 h-14 rounded-2xl shadow-sm bg-blue-100 text-blue-700 font-bold text-lg flex items-center justify-center">
                {initialsOf(staff.name)}
              </div>
              <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-green-100 flex items-center justify-center shadow-sm">
                <svg className="w-3 h-3 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
              </div>
            </div>
            <div className="flex flex-col">
              <div className="flex items-center gap-2.5">
                <h3 className="text-lg font-bold text-gray-900 font-display">Edit Staff Details</h3>
                <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wider ${STATUS[staff.status].pill}`}>
                  {STATUS[staff.status].label}
                </span>
              </div>
              <p className="text-sm text-gray-600 mt-0.5">
                Update contact details and role title for {formatPersonName(staff.name)}.
              </p>
            </div>
          </div>
          {/* Close Button */}
          <button
            onClick={onClose}
            aria-label="Close dialog"
            className="w-8 h-8 rounded-lg text-gray-500 hover:text-gray-900 hover:bg-gray-100 transition-colors flex items-center justify-center"
            type="button"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Quick Info Strip */}
        <div className="px-6 py-2.5 bg-gray-100/60 flex flex-wrap items-center gap-4 text-gray-600 text-sm">
          {staff.staffNumber && (
            <>
              <div className="flex items-center gap-1.5">
                <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0m-5 8a2 2 0 100-4 2 2 0 000 4zm0 0c1.306 0 2.417.835 2.83 2M9 14a3.001 3.001 0 00-2.83 2M15 11h3m-3 4h2" />
                </svg>
                <span>Staff ID:</span>
                <span className="font-bold text-gray-900">{staff.staffNumber}</span>
              </div>
              <span className="text-gray-400">•</span>
            </>
          )}
          <div className="flex items-center gap-1.5">
            <svg className="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            <span>Campus:</span>
            <span className="font-bold text-gray-900">{formatOrgName(staff.school)}</span>
          </div>
        </div>

        {/* Modal Body (Form Fields) */}
        <div className="p-6 flex flex-col gap-5 overflow-y-auto max-h-[calc(85vh-200px)]">
          {/* Row 1: Full Name & Phone */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-semibold text-gray-900">Full Name</label>
              <div className="relative flex items-center">
                <svg className="w-4 h-4 absolute left-3.5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
                <input
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-gray-50 text-gray-900 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 transition-all"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-semibold text-gray-900">Phone Number</label>
              <PhoneInput
                value={phone}
                onChange={setPhone}
                className="w-full pr-3.5 py-2.5 rounded-xl bg-gray-50 text-gray-900 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 transition-all"
              />
            </div>
          </div>

          {/* Row 2: Email & Designation */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-semibold text-gray-900">Official Email</label>
              <div className="relative flex items-center">
                <svg className="w-4 h-4 absolute left-3.5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
                <input
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-gray-50 text-gray-900 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 transition-all"
                  type="email"
                  value={email}
                  readOnly={emailLocked}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <span className="text-xs text-gray-500">
                {emailLocked ? 'They sign in with this email, so it stays.' : 'A new address gets a new login email.'}
              </span>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-semibold text-gray-900">Appointed Designation</label>
              <div className="relative flex items-center">
                <svg className="w-4 h-4 absolute left-3.5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                </svg>
                <select
                  className="w-full pl-10 pr-8 py-2.5 rounded-xl bg-gray-50 text-gray-900 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 transition-all appearance-none cursor-pointer"
                  value={job}
                  onChange={(e) => setJob(e.target.value)}
                >
                  {options.map((o) => <option key={o.code} value={o.code}>{o.label}</option>)}
                </select>
                <svg className="w-4 h-4 absolute right-3 pointer-events-none text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </div>
              {access && <span className="text-xs text-gray-500">Their login has {access} access.</span>}
            </div>
          </div>
          {error && <p className="text-sm text-red-600 font-medium" role="alert">{error}</p>}
        </div>
        {/* Modal Footer */}
        <div className="p-6 bg-gray-50 flex items-center justify-between">
          {/* Destructive Action Link */}
          <button
            onClick={() => onSuspend(staff)}
            disabled={busy}
            className="text-red-600 hover:text-red-700 text-sm font-medium flex items-center gap-1.5 hover:underline transition-all"
            type="button"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
            </svg>
            {works(staff) ? 'Suspend Access' : 'Restore Access'}
          </button>
          {/* Right CTA Actions */}
          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl bg-white hover:bg-gray-100 text-gray-900 text-sm font-medium transition-colors shadow-sm border border-gray-200"
              type="button"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={busy}
              className="disabled:opacity-50 px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow-md flex items-center gap-2 transition-all"
              type="button"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" />
              </svg>
              {busy ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
