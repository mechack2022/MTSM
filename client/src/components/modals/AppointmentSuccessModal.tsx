// ============================================================================
// APPOINTMENT SUCCESS MODAL
// ============================================================================
// Confirmation modal shown after successfully appointing a senior leader
// Says whether the login email went out. The temporary password is only in that email.

import { formatOrgName, formatPersonName } from '@/lib/format-name'
import { initialsOf, type AppointeeResult } from '@/lib/appointees/types'

interface AppointmentSuccessModalProps {
  isOpen: boolean
  onClose: () => void
  result: AppointeeResult | null
  resending: boolean
  onResend: () => void
}

export default function AppointmentSuccessModal({ isOpen, onClose, result, resending, onResend }: AppointmentSuccessModalProps) {
  if (!isOpen || !result) return null
  const { person, emailSent } = result
  // Someone who was already on the staff keeps the login they had
  const keeps = emailSent === null
  const waiting = person.status === 'PENDING'

  return (
    <>
      {/* Modal Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-md z-50 flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200"
        onClick={onClose}
      >
        {/* Modal Card */}
        <div
          className="w-full max-w-xl bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col relative transform transition-all animate-in zoom-in-95 duration-200"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Decorative gradient bar */}
          <div className="h-2 w-full bg-gradient-to-r from-blue-600 via-teal-500 to-blue-500"></div>

          {/* Close Button */}
          <button
            onClick={onClose}
            className="absolute top-5 right-5 p-1.5 rounded-full text-gray-500 hover:text-gray-900 hover:bg-gray-100 transition-colors z-10"
            title="Close confirmation"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>

          {/* Modal Body */}
          <div className="p-6 sm:p-8 flex flex-col gap-6">
            {/* 1. Header & Success Icon */}
            <div className="flex items-start gap-4">
              <div className="flex-shrink-0 w-12 h-12 rounded-2xl bg-teal-50 flex items-center justify-center text-teal-600 shadow-sm ring-4 ring-teal-50/50">
                <svg className="w-7 h-7" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
                </svg>
              </div>
              <div className="flex flex-col pr-6">
                <h2 className="text-xl font-bold text-gray-900 tracking-tight leading-snug">
                  Appointment Made Successfully
                </h2>
                <p className="text-sm text-gray-600 mt-1 leading-relaxed">
                  <span className="font-semibold text-gray-900">{formatPersonName(person.name)}</span>{' '}
                  {keeps ? `is now ${person.jobLabel} of ${formatOrgName(person.school)}.` : emailSent ? 'is appointed, and their sign-in details have been emailed to them.' : 'is appointed, but the login email could not be sent. Use Resend Login Email below.'}
                </p>
              </div>
            </div>

            {/* 2. Appointee Summary Card */}
            <div className="bg-blue-50 rounded-xl p-4 sm:p-5 flex flex-col gap-3.5 shadow-sm">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-blue-600 text-white font-bold flex items-center justify-center shadow-sm text-sm">
                    {initialsOf(person.name)}
                  </div>
                  <div className="flex flex-col">
                    <span className="text-base font-bold text-gray-900">{formatPersonName(person.name)}</span>
                    <span className="text-xs font-semibold text-blue-700">{person.jobLabel}</span>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-blue-100 text-blue-700 text-[11px] font-bold tracking-wider uppercase">
                  Executive
                </span>
              </div>

              <div className="w-full h-px bg-blue-200/50"></div>

              {/* Structured Meta Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-0.5">
                <div className="flex flex-col">
                  <span className="text-xs text-gray-600 flex items-center gap-1">
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                    Assigned Campus
                  </span>
                  <span className="text-xs font-semibold text-gray-900 mt-0.5">{formatOrgName(person.school)}</span>
                </div>
                <div className="flex flex-col">
                  <span className="text-xs text-gray-600 flex items-center gap-1">
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0m-5 8a2 2 0 100-4 2 2 0 000 4zm0 0c1.306 0 2.417.835 2.83 2M9 14a3.001 3.001 0 00-2.83 2M15 11h3m-3 4h2" />
                    </svg>
                    Staff ID
                  </span>
                  <span className="text-xs font-semibold text-gray-900 mt-0.5">{person.staffNumber}</span>
                </div>
                <div className="flex flex-col">
                  <span className="text-xs text-gray-600 flex items-center gap-1">
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
                    </svg>
                    App Access
                  </span>
                  <span className="text-xs font-semibold text-teal-600 mt-0.5">{person.accessLabel}</span>
                </div>
              </div>
            </div>

            {/* 3. Credential & Dispatch Status Tracking */}
            <div className="flex flex-col gap-2.5">
              <span className="text-[11px] font-bold uppercase text-gray-500 tracking-wider">
                Login
              </span>
              <div className="flex flex-col gap-2">
                {/* Official Institutional Email */}
                <div className="flex items-center justify-between p-3 rounded-xl bg-gray-50 transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                      </svg>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-xs font-semibold text-gray-900">{keeps ? 'Login' : 'Login Email'}</span>
                      <span className="text-xs text-gray-600">{keeps ? 'Same email and password as before:' : emailSent ? 'Sent to' : 'Not sent to'} {person.email}</span>
                    </div>
                  </div>
                  <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold ${keeps || emailSent ? 'bg-teal-100 text-teal-700' : 'bg-red-100 text-red-700'}`}>
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={keeps || emailSent ? 'M5 13l4 4L19 7' : 'M6 18L18 6M6 6l12 12'} />
                    </svg>
                    <span>{keeps ? 'Kept' : emailSent ? 'Sent' : 'Not sent'}</span>
                  </div>
                </div>

                {/* First sign-in */}
                <div className="flex items-center justify-between p-3 rounded-xl bg-gray-50 transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-gray-100 text-blue-600 flex items-center justify-center">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                      </svg>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-xs font-semibold text-gray-900">{waiting ? 'First Sign-in' : 'Next Sign-in'}</span>
                      <span className="text-xs text-gray-600">{waiting ? 'They choose their own password. The temporary one is only in their email' : 'They sign out and in again to see their new menu'}</span>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-gray-200 text-gray-700 text-[11px] font-bold">
                    {waiting ? 'Pending' : 'Needed'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* 4. Actions Footer */}
          <div className="p-6 bg-gray-50 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-inner">
            {waiting ? (
            <button
              onClick={onResend}
              disabled={resending}
              className={`w-full sm:w-auto px-4 py-2.5 rounded-lg font-semibold text-sm flex items-center justify-center gap-2 transition-colors ${
                resending
                  ? 'bg-teal-100 text-teal-700'
                  : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
              }`}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
              </svg>
              <span>{resending ? 'Sending...' : 'Resend Login Email'}</span>
            </button>
            ) : <span />}
            <button
              onClick={onClose}
              className="w-full sm:w-auto px-6 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all shadow-md"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>Done &amp; Return to Directory</span>
            </button>
          </div>
        </div>
      </div>
    </>
  )
}
