// ============================================================================
// APPOINT STAFF MEMBER MODAL
// ============================================================================
// The tenant admin appoints a school's leader: someone already on a school's staff,
// who keeps their record and login, or a new person, whose staff record, login and
// sign-in email are made when this is sent.

import { useEffect, useState, FormEvent } from 'react'
import { PhoneInput } from '@/components/forms/PhoneInput'
import { formatOrgName, formatPersonName } from '@/lib/format-name'
import { phoneFieldError } from '@/lib/validations/phone'
import { initialsOf, works, type Appointee, type AppointeeCampus, type AppointeeJob, type AppointExistingRequest, type AppointRequest, type JobCode } from '@/lib/appointees/types'

interface AppointStaffModalProps {
  isOpen: boolean
  onClose: () => void
  campuses: AppointeeCampus[]
  jobs: AppointeeJob[]
  people: Appointee[]
  isSubmitting: boolean
  /** The page closes the pop-up once it is saved; on an error the form keeps what was typed. */
  onSubmit: (data: AppointRequest) => void
  onSubmitExisting: (data: AppointExistingRequest) => void
}

const OFFICES: { code: JobCode; title: string; text: string }[] = [
  { code: 'PRINCIPAL', title: 'Principal / Head of School', text: 'Chief Executive & Academic Officer' },
  { code: 'VICE_PRINCIPAL', title: 'Vice Principal / Deputy Head', text: 'Academic & Curricular Governance' },
  { code: 'HEAD_TEACHER', title: 'Head Teacher', text: 'Leads the primary or junior section' },
  { code: 'BURSAR', title: 'Bursar / Director of Finance', text: 'Financial Oversight' },
  { code: 'REGISTRAR', title: 'Campus Administrator / Registrar', text: 'Admissions & Learner Records' },
]

export default function AppointStaffModal({ isOpen, onClose, campuses, jobs, people, isSubmitting, onSubmit, onSubmitExisting }: AppointStaffModalProps) {
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [campus, setCampus] = useState('')
  const [role, setRole] = useState<JobCode>('PRINCIPAL')
  const [nameError, setNameError] = useState<string | null>(null)
  const [phoneError, setPhoneError] = useState<string | null>(null)

  const [mode, setMode] = useState<'existing' | 'new'>('existing')
  const [search, setSearch] = useState('')
  const [picked, setPicked] = useState<Appointee | null>(null)
  const [emailOwner, setEmailOwner] = useState<Appointee | null>(null)

  const staff = people.filter((p) => p.kind === 'STAFF' && works(p))
  const q = search.trim().toLowerCase()
  const found = staff.filter((p) => !q || [p.name, p.email, p.staffNumber ?? '', p.school, p.jobLabel].some((v) => v.toLowerCase().includes(q)))

  // A fresh form each time it opens, on the first campus still without a leader
  useEffect(() => {
    if (!isOpen) return
    setFullName(''); setEmail(''); setPhone(''); setNameError(null); setPhoneError(null)
    setMode(staff.length ? 'existing' : 'new'); setSearch(''); setPicked(null); setEmailOwner(null)
    setCampus((campuses.find((c) => !c.led) ?? campuses[0])?.id ?? '')
    setRole('PRINCIPAL')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen])

  const offered = campuses.find((c) => c.id === campus)?.jobs ?? []
  const offices = OFFICES.filter((o) => offered.includes(o.code))
  const job = offices.some((o) => o.code === role) ? role : offices[0]?.code
  const existing = mode === 'existing'
  const access = existing && picked?.accessLabel === 'School Admin' ? picked.accessLabel : jobs.find((j) => j.code === job)?.accessLabel
  const moves = existing && !!picked && picked.schoolId !== campus
  const same = existing && !!picked && !moves && picked.job === job

  const pick = (p: Appointee) => {
    setPicked(p)
    setCampus(p.schoolId)
    setMode('existing')
    setEmailOwner(null)
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (isSubmitting) return
    if (existing) {
      if (picked && job && !same) onSubmitExisting({ id: picked.id, schoolId: campus, job })
      return
    }
    const owner = staff.find((p) => p.email.toLowerCase() === email.trim().toLowerCase()) ?? null
    setEmailOwner(owner)
    const noName = fullName.trim().split(/\s+/).length < 2 ? 'Enter the first name and the last name' : null
    const noPhone = phoneFieldError(phone, { required: true })
    setNameError(noName)
    setPhoneError(noPhone)
    if (owner || noName || noPhone || !campus || !job) return
    onSubmit({ fullName: fullName.trim(), email: email.trim(), phone, schoolId: campus, job })
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto bg-slate-900/40 backdrop-blur-sm">
      {/* Modal Card */}
      <div className="relative w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden my-8 flex flex-col">
        {/* Modal Header */}
        <div className="px-6 py-5 border-b border-gray-200 bg-gray-50 flex items-start justify-between">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center flex-shrink-0 mt-0.5">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
              </svg>
            </div>
            <div className="flex flex-col">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="text-lg font-bold text-gray-900 tracking-tight">Appoint Senior School Executive</h2>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-700 text-[11px] font-bold tracking-wide">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-600"></span>
                  PROPRIETOR MANDATE
                </span>
              </div>
              <p className="text-sm text-gray-600 mt-1">
                Appoint the Principal, Head Teacher, Bursar or Registrar of one of your campuses.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-600 hover:text-gray-900 flex items-center justify-center transition-colors flex-shrink-0 ml-3"
            title="Close dialog"
            type="button"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Modal Form Body */}
        <form id="appointStaffForm" onSubmit={handleSubmit} className="px-6 py-5 space-y-6 max-h-[calc(85vh-140px)] overflow-y-auto overscroll-contain">
          {/* SECTION 1: Personal Information */}
          <div className="space-y-4">
            <div className="flex items-center gap-2.5 pb-0.5">
              <div className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs font-bold shadow-sm">1</div>
              <span className="text-sm font-bold text-gray-900">Senior Executive Appointee Information</span>
            </div>

            {/* Someone already in the system, or a new person */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Who are you appointing?">
              {([['existing', 'Existing staff', 'Already on the staff of one of your campuses'], ['new', 'New person', 'Not in the system yet']] as const).map(([value, title, text]) => {
                const on = mode === value
                return (
                  <label key={value} className={`relative flex items-start p-3 rounded-xl border-2 cursor-pointer transition-all ${
                    on ? 'border-blue-600 bg-blue-50' : 'border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50'
                  }`}>
                    <input checked={on} className="sr-only peer" name="appointWho" type="radio" value={value} onChange={() => setMode(value)} />
                    <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center mr-2.5 mt-0.5 flex-shrink-0 ${
                      on ? 'border-blue-600 bg-blue-600' : 'border-gray-300 bg-white'
                    }`}>
                      <span className={`w-1.5 h-1.5 rounded-full bg-white ${on ? 'opacity-100' : 'opacity-0'}`}></span>
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className={`text-xs font-bold leading-snug ${on ? 'text-blue-600' : 'text-gray-900'}`}>{title}</span>
                      <span className="text-[11px] text-gray-600 leading-tight mt-0.5">{text}</span>
                    </div>
                  </label>
                )
              })}
            </div>

            {existing && (picked ? (
              <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center shrink-0">{initialsOf(picked.name)}</div>
                <div className="flex flex-col min-w-0 flex-1">
                  <span className="text-sm font-semibold text-gray-900 truncate">{formatPersonName(picked.name)}</span>
                  <span className="text-xs text-gray-600 truncate">{picked.jobLabel}, {formatOrgName(picked.school)}</span>
                  <span className="text-xs text-gray-500 truncate">{picked.email}</span>
                </div>
                <button type="button" onClick={() => setPicked(null)} className="px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100 rounded-lg transition-colors">Change</button>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="relative flex items-center">
                  <svg className="w-4 h-4 absolute left-3.5 text-gray-500 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                  <input
                    className="w-full pl-10 pr-4 py-2 rounded-lg border border-gray-300 bg-gray-50 focus:bg-white text-gray-900 placeholder:text-gray-500 text-sm focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none transition-all"
                    aria-label="Search staff"
                    placeholder="Search by name, email, staff ID, role or campus"
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault() }}
                  />
                </div>
                <div className="max-h-52 overflow-y-auto rounded-xl border border-gray-200 divide-y divide-gray-100">
                  {found.map((p) => (
                    <button key={p.id} type="button" onClick={() => pick(p)} className="w-full text-left px-3 py-2 flex items-center gap-3 hover:bg-gray-50 transition-colors">
                      <span className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 text-[11px] font-bold flex items-center justify-center shrink-0">{initialsOf(p.name)}</span>
                      <span className="flex flex-col min-w-0 flex-1">
                        <span className="text-sm font-semibold text-gray-900 truncate">{formatPersonName(p.name)}</span>
                        <span className="text-xs text-gray-500 truncate">{p.email}</span>
                      </span>
                      <span className="flex flex-col items-end min-w-0 max-w-[45%]">
                        <span className="text-xs font-medium text-gray-700 truncate max-w-full">{p.jobLabel}</span>
                        <span className="text-[11px] text-gray-500 truncate max-w-full">{formatOrgName(p.school)}</span>
                      </span>
                    </button>
                  ))}
                  {!found.length && (
                    <p className="px-3 py-6 text-center text-xs text-gray-500">
                      {staff.length ? 'Nobody matches this search.' : 'No staff have been added yet.'} Choose <strong>New person</strong> to add someone.
                    </p>
                  )}
                </div>
              </div>
            ))}

            {!existing && <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Full Legal Name */}
              <div className="md:col-span-2 space-y-1.5">
                <label className="block text-xs font-semibold text-gray-900" htmlFor="fullName">Full Legal Name</label>
                <div className="relative flex items-center">
                  <svg className="w-4 h-4 absolute left-3.5 text-gray-500 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                  <input
                    className="w-full pl-10 pr-4 py-2 rounded-lg border border-gray-300 bg-gray-50 focus:bg-white text-gray-900 placeholder:text-gray-500 text-sm focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none transition-all"
                    id="fullName"
                    placeholder="e.g. Daniel Adeleke"
                    required
                    type="text"
                    value={fullName}
                    onChange={(e) => { setFullName(e.target.value); setNameError(null) }}
                  />
                </div>
                {nameError && <span className="block text-[11px] text-red-600">{nameError}</span>}
              </div>

              {/* Official Email Address */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-gray-900" htmlFor="staffEmail">Official Email Address</label>
                <div className="relative flex items-center">
                  <svg className="w-4 h-4 absolute left-3.5 text-gray-500 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                  </svg>
                  <input
                    className="w-full pl-10 pr-4 py-2 rounded-lg border border-gray-300 bg-gray-50 focus:bg-white text-gray-900 placeholder:text-gray-500 text-sm focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none transition-all"
                    id="staffEmail"
                    placeholder="e.g. d.adeleke@yourschool.ng"
                    required
                    type="email"
                    value={email}
                    onChange={(e) => { setEmail(e.target.value); setEmailOwner(null) }}
                  />
                </div>
                {emailOwner && (
                  <span className="block text-[11px] text-red-600">
                    This is {formatPersonName(emailOwner.name)}, already on the staff of {formatOrgName(emailOwner.school)}.{' '}
                    <button type="button" onClick={() => pick(emailOwner)} className="font-bold underline">Appoint them</button>
                  </span>
                )}
              </div>

              {/* Nigerian Mobile Phone */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-gray-900" htmlFor="phoneNumber">Nigerian Mobile Phone</label>
                <PhoneInput
                  id="phoneNumber"
                  required
                  value={phone}
                  onChange={(v) => { setPhone(v); setPhoneError(null) }}
                  error={phoneError}
                  className="w-full pr-4 py-2 rounded-lg border border-gray-300 bg-gray-50 focus:bg-white text-gray-900 placeholder:text-gray-500 text-sm focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none transition-all"
                />
                <span className="block text-[11px] text-gray-600">Kept on their staff record. Sign-in details go to the email</span>
              </div>
            </div>}
          </div>

          {/* SECTION 2: Role & Campus Assignment */}
          <div className="space-y-4 pt-1">
            <div className="flex items-center gap-2.5 pb-0.5">
              <div className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs font-bold shadow-sm">2</div>
              <span className="text-sm font-bold text-gray-900">Executive Role &amp; Campus Assignment</span>
            </div>

            <div className="space-y-3">
              {/* Target Campus */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-gray-900" htmlFor="targetCampus">Governing Campus Jurisdiction</label>
                <div className="relative flex items-center">
                  <svg className="w-4 h-4 absolute left-3.5 text-blue-600 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                  </svg>
                  <select
                    className="w-full pl-10 pr-10 py-2 rounded-lg border border-gray-300 bg-gray-50 focus:bg-white text-gray-900 text-sm focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none appearance-none cursor-pointer transition-all"
                    id="targetCampus"
                    value={campus}
                    onChange={(e) => setCampus(e.target.value)}
                  >
                    {campuses.map((c) => <option key={c.id} value={c.id}>{formatOrgName(c.name)}</option>)}
                  </select>
                  <svg className="w-4 h-4 absolute right-3 text-gray-500 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </div>

              {/* Designated Appointed Senior Executive Role 2x2 grid */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-gray-900">Senior Executive Appointed Office</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {offices.map((o) => {
                    const on = o.code === job
                    return (
                      <label key={o.code} className={`relative flex items-start p-3 rounded-xl border-2 cursor-pointer transition-all ${
                        on ? 'border-blue-600 bg-blue-50' : 'border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50'
                      }`}>
                        <input checked={on} className="sr-only peer" name="appointedRole" type="radio" value={o.code} onChange={() => setRole(o.code)} />
                        <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center mr-2.5 mt-0.5 flex-shrink-0 ${
                          on ? 'border-blue-600 bg-blue-600' : 'border-gray-300 bg-white'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full bg-white ${on ? 'opacity-100' : 'opacity-0'}`}></span>
                        </div>
                        <div className="flex flex-col min-w-0">
                          <span className={`text-xs font-bold leading-snug ${on ? 'text-blue-600' : 'text-gray-900'}`}>{o.title}</span>
                          <span className="text-[11px] text-gray-600 leading-tight mt-0.5">{o.text}</span>
                        </div>
                      </label>
                    )
                  })}
                </div>
              </div>

              {/* Governance Callout Note */}
              <div className="p-3 rounded-xl bg-gray-50 border border-gray-200 flex items-start gap-2.5">
                <svg className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <p className="text-[11px] text-gray-600 leading-relaxed">
                  <strong className="text-gray-900 font-semibold">Notice:</strong> {same ? `${formatPersonName(picked!.name)} already holds this office here. Choose another office or campus. ` : ''}
                  {moves ? `${formatPersonName(picked!.name)} leaves ${formatOrgName(picked!.school)} at once. Their class and lessons there must be handed over first. ` : ''}
                  {access ? `This login will have ${access} access. ` : ''}Teachers and support staff are added by the school itself, in its own portal.
                </p>
              </div>
            </div>
          </div>

          {/* SECTION 3: Credentials & Staff ID */}
          <div className="space-y-4 pt-1">
            <div className="flex items-center gap-2.5 pb-0.5">
              <div className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs font-bold shadow-sm">3</div>
              <span className="text-sm font-bold text-gray-900">Staff ID &amp; Login</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
              {/* Staff number: made by the system */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-gray-900" htmlFor="staffId">Staff ID</label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <svg className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-blue-600 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                    </svg>
                    <input
                      className="w-full pl-9 pr-3 py-2 rounded-lg border border-gray-300 bg-gray-100 text-gray-500 text-xs font-semibold focus:outline-none"
                      id="staffId"
                      readOnly
                      type="text"
                      value={!existing ? 'Given automatically when you appoint' : picked ? picked.staffNumber ?? '—' : 'Stays the same'}
                    />
                  </div>
                </div>
              </div>

              {/* Credential Delivery Method Badge Banner */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-gray-900">Credential Delivery</label>
                <div className="p-2.5 rounded-lg bg-blue-50 border border-blue-200 flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center flex-shrink-0">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 19v-8.93a2 2 0 01.89-1.664l7-4.666a2 2 0 012.22 0l7 4.666A2 2 0 0121 10.07V19M3 19a2 2 0 002 2h14a2 2 0 002-2M3 19l6.75-4.5M21 19l-6.75-4.5M3 10l6.75 4.5M21 10l-6.75 4.5m0 0l-1.14.76a2 2 0 01-2.22 0l-1.14-.76" />
                    </svg>
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="text-xs font-bold text-gray-900">Email</span>
                    <span className="text-[11px] text-gray-600 leading-tight">{existing ? 'Tells them and the School Admin. Their email and password stay the same' : 'Sends their sign-in details to the address above'}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </form>

        {/* Modal Footer Actions */}
        <div className="px-6 py-4 border-t border-gray-200 bg-gray-50 flex flex-col-reverse sm:flex-row items-center justify-end gap-3">
          <button
            onClick={onClose}
            className="w-full sm:w-auto px-4 py-2 rounded-lg border border-gray-300 bg-white hover:bg-gray-100 text-gray-900 text-xs font-medium transition-colors text-center"
            type="button"
          >
            Cancel
          </button>
          <button
            onClick={(e) => {
              e.preventDefault()
              const form = document.getElementById('appointStaffForm') as HTMLFormElement
              if (form) form.requestSubmit()
            }}
            disabled={isSubmitting || !job || (existing && (!picked || same))}
            className="w-full sm:w-auto px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm flex items-center justify-center gap-1.5 transition-all transform active:scale-[0.98] disabled:opacity-50"
            type="button"
          >
            {isSubmitting ? (
              <>
                <svg className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" viewBox="0 0 24 24"></svg>
                <span>Appointing...</span>
              </>
            ) : (
              <>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
                <span>{existing ? '+ Appoint Senior Leader' : <>+ Appoint Senior Leader &amp; Send Login</>}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
