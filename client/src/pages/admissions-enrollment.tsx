import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useCurrentSchool } from '@/hooks/use-schools'
import { useAuth } from '@/store'
import { useLogout } from '@/hooks/use-auth'
import { Sidebar } from '@/components/layout/Sidebar'
import { sessionStatusSuffix, useSessionOptions } from '@/hooks/use-academic-calendar'
import { CurrentSessionText } from '@/components/academic/CurrentSessionText'

// Dummy applicant data
const dummyApplicants = [
  {
    id: '1',
    name: 'Olawale T. Adeleke',
    regRef: 'ADM-2025-084',
    age: 14,
    targetTier: 'Senior Secondary (SSS 1)',
    targetTrack: 'Science & STEM Track',
    intakeType: 'Fresh Intake (BECE)',
    priorSchool: "St. Finbarr's, Yaba (8 As)",
    ninStatus: 'verified',
    ninNumber: 'NIN: 4920...210',
    pipelineStatus: 'Placement Ready',
    statusColor: 'bg-teal-100',
    statusTextColor: 'text-teal-700',
    actionType: 'assign',
  },
  {
    id: '2',
    name: 'Chiamaka P. Okeke',
    regRef: 'ADM-2025-091',
    age: 8,
    targetTier: 'Primary (Basic 3)',
    targetTrack: 'Emerald Arm Candidate',
    intakeType: 'Lateral Transfer',
    priorSchool: 'Corona School, Ikoyi',
    ninStatus: 'verified',
    ninNumber: 'BC-LAG-849201',
    pipelineStatus: 'Paid (100%)',
    statusColor: 'bg-blue-100',
    statusTextColor: 'text-blue-700',
    actionType: 'enrol',
  },
  {
    id: '3',
    name: 'Farouk Abdullahi',
    regRef: 'ADM-2025-104',
    age: 11,
    targetTier: 'Junior Secondary (JSS 1)',
    targetTrack: 'Pre-Vocational Core',
    intakeType: 'Fresh Intake (NCE 88%)',
    priorSchool: 'Crescent Nursery & Pri',
    ninStatus: 'verified',
    ninNumber: 'NIN Verified',
    pipelineStatus: 'Interview: 92/100',
    statusColor: 'bg-gray-100',
    statusTextColor: 'text-gray-700',
    actionType: 'offer',
  },
  {
    id: '4',
    name: 'Tariere Ebiama',
    regRef: 'ADM-2025-112',
    age: 3,
    targetTier: 'Early Years (Nursery 1)',
    targetTrack: 'Sunshine Pod',
    intakeType: 'Fresh Intake',
    priorSchool: 'Home Care',
    ninStatus: 'pending',
    ninNumber: 'Awaiting Guardian NIN',
    pipelineStatus: 'Doc Review',
    statusColor: 'bg-red-100',
    statusTextColor: 'text-red-700',
    actionType: 'sms',
  },
  {
    id: '5',
    name: 'Emeka S. Eze',
    regRef: 'ADM-2025-119',
    age: 15,
    targetTier: 'Senior Secondary (SSS 2)',
    targetTrack: 'Commercial & Accounts',
    intakeType: 'Inter-State Transfer',
    priorSchool: 'FGC Enugu',
    ninStatus: 'verified',
    ninNumber: 'SUBEB #TR-8812',
    pipelineStatus: 'Placement Ready',
    statusColor: 'bg-teal-100',
    statusTextColor: 'text-teal-700',
    actionType: 'assign',
  },
  {
    id: '6',
    name: 'Aisha Danjuma',
    regRef: 'ADM-2025-125',
    age: 6,
    targetTier: 'Primary (Basic 1)',
    targetTrack: 'Gold Arm',
    intakeType: 'Fresh Intake',
    priorSchool: 'Local Authority Nur',
    ninStatus: 'verified',
    ninNumber: 'Stamped & Verified',
    pipelineStatus: 'Awaiting 2nd Instal',
    statusColor: 'bg-yellow-100',
    statusTextColor: 'text-yellow-700',
    actionType: 'payment',
  },
]

export default function AdmissionsEnrollmentPage() {
  const navigate = useNavigate()
  const { data: school, isLoading } = useCurrentSchool()
  const { user } = useAuth()
  const { mutate: logout } = useLogout()
  const [selectedTab, setSelectedTab] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedTier, setSelectedTier] = useState('All Tiers')
  // Intake batches = current and upcoming sessions from the academic calendar
  const { sessions, currentSession } = useSessionOptions()
  const batchOptions = sessions.filter((s) => s.status !== 'ARCHIVED').reverse()
  const [batchChoice, setSelectedBatch] = useState('')
  const selectedBatch = batchChoice || currentSession?.id || batchOptions[0]?.id || ''

  if (isLoading || !school) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
          <span className="text-gray-600 font-medium">Loading school information...</span>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Sidebar />

      <div className="pl-72">
        {/* Header */}
        <header className="fixed top-0 left-72 right-0 h-20 bg-white/85 backdrop-blur-xl shadow-sm z-40 px-8 flex items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-green-50 text-green-700">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-600 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-green-600"></span>
              </span>
              <span className="text-xs font-semibold">Online & Synced</span>
            </div>
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-50 text-blue-700">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <span className="text-xs font-semibold"><CurrentSessionText format="{session} Session • {term} ({week})" /></span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <button className="w-10 h-10 rounded-xl flex items-center justify-center text-gray-600 hover:bg-gray-100 transition-all">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
              </svg>
            </button>
            <div className="flex items-center gap-3">
              <div className="flex flex-col text-right">
                <span className="text-sm font-bold text-gray-900 leading-tight">{user?.fullName || 'Admin User'}</span>
                <span className="text-xs text-gray-600 leading-tight">School Administrator</span>
              </div>
              <div className="w-10 h-10 rounded-full bg-blue-600 flex items-center justify-center shadow-sm">
                <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
              </div>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="relative pt-20 bg-white min-h-screen px-8 py-6 w-full">
          <div className="flex flex-col w-full space-y-6 pb-12 max-w-[1440px] mx-auto">
            {/* Breadcrumb & Title Section */}
            <div className="flex flex-col gap-4">
              {/* Breadcrumb Bar */}
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <span className="hover:text-blue-600 transition-colors cursor-pointer">Student Management</span>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                  <span className="text-blue-600 font-semibold">Admissions & Enrollment</span>
                  <span className="mx-1.5 text-gray-400">/</span>
                  <span className="text-gray-400 text-xs">Suite 02 • Active Intake Pipeline</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-green-100 text-green-700 text-xs font-bold uppercase">
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                    </svg>
                    NDPA 2023 Compliant
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gray-200 text-gray-700 text-xs font-bold">
                    <CurrentSessionText format="{session}" /> Mid-Year & Next Session
                  </span>
                </div>
              </div>

              {/* Title & Action Buttons */}
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                <div className="space-y-2">
                  <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight">
                    Admissions & Enrollment Hub
                  </h1>
                  <p className="text-sm text-gray-600 max-w-3xl">
                    Manage new applications, entrance examination cohorts, transfer verification clearances, and statutory classroom placement from Crèche through SSS 3.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3 self-start lg:self-center">
                  <button className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold text-sm transition-all shadow-sm">
                    <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                    </svg>
                    <span>Transfer Clearance Desk</span>
                  </button>
                  <button className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white hover:bg-gray-50 text-gray-700 font-semibold text-sm transition-all shadow-sm">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                    </svg>
                    <span>Create Intake Batch</span>
                  </button>
                  <button
                    onClick={() => navigate('/enroll-student')}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 text-white font-bold text-sm hover:bg-blue-700 transition-all shadow-md"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
                    </svg>
                    <span>+ New Applicant Registration</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Executive KPI Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white p-6 rounded-2xl shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow">
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Total Applications</span>
                    <div className="text-4xl font-extrabold text-gray-900">186</div>
                  </div>
                  <div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center text-blue-600">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                  </div>
                </div>
                <div className="pt-4 flex items-center gap-2 text-green-600 text-xs font-bold">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                  </svg>
                  <span>+14% vs last session</span>
                  <span className="text-gray-400 font-normal">| Term 2 & '25/26</span>
                </div>
              </div>

              <div className="bg-white p-6 rounded-2xl shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow">
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Entrance Screening</span>
                    <div className="text-4xl font-extrabold text-gray-900">42</div>
                  </div>
                  <div className="w-12 h-12 rounded-xl bg-orange-100 flex items-center justify-center text-orange-600">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                </div>
                <div className="pt-4 flex items-center gap-1.5 text-gray-600 text-xs">
                  <span className="w-2 h-2 rounded-full bg-orange-600 animate-pulse"></span>
                  <span className="font-semibold text-orange-600">Common Entrance Test</span>
                  <span className="text-gray-400">this Saturday</span>
                </div>
              </div>

              <div className="bg-white p-6 rounded-2xl shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow">
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Clearance & Verified</span>
                    <div className="text-4xl font-extrabold text-gray-900">28</div>
                  </div>
                  <div className="w-12 h-12 rounded-xl bg-teal-100 flex items-center justify-center text-teal-600">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
                    </svg>
                  </div>
                </div>
                <div className="pt-4 flex items-center gap-1.5 text-gray-600 text-xs">
                  <svg className="w-4 h-4 text-teal-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 11c0 3.517-1.009 6.799-2.753 9.571m-3.44-2.04l.054-.09A13.916 13.916 0 008 11a4 4 0 118 0c0 1.017-.07 2.019-.203 3m-2.118 6.844A21.88 21.88 0 0015.171 17m3.839 1.132c.645-2.266.99-4.659.99-7.132A8 8 0 008 4.07M3 15.364c.64-1.319 1-2.8 1-4.364 0-1.457.39-2.823 1.07-4" />
                  </svg>
                  <span>NIN & Medicals passed, ready for Arm</span>
                </div>
              </div>

              <div className="bg-white p-6 rounded-2xl shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow">
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Enrolled & Matriculated</span>
                    <div className="text-4xl font-extrabold text-blue-600">116</div>
                  </div>
                  <div className="w-12 h-12 rounded-xl bg-gray-200 flex items-center justify-center text-blue-600">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path d="M12 14l9-5-9-5-9 5 9 5z" />
                      <path d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 14l9-5-9-5-9 5 9 5zm0 0l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14zm-4 6v-7.5l4-2.222" />
                    </svg>
                  </div>
                </div>
                <div className="pt-4 flex items-center gap-1.5 text-gray-600 text-xs">
                  <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0m-5 8a2 2 0 100-4 2 2 0 000 4zm0 0c1.306 0 2.417.835 2.83 2M9 14a3.001 3.001 0 00-2.83 2M15 11h3m-3 4h2" />
                  </svg>
                  <span>Fees cleared, ID cards dispatched</span>
                </div>
              </div>
            </div>

            {/* Stage Pipeline Navigation Tabs */}
            <div className="bg-white p-2 rounded-2xl shadow-sm overflow-x-auto">
              <div className="flex items-center gap-1 min-w-[760px]">
                <button
                  onClick={() => setSelectedTab('all')}
                  className={`flex-1 py-3 px-4 rounded-xl text-center font-semibold text-sm transition-all flex items-center justify-center gap-2 ${
                    selectedTab === 'all'
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  <span>All Applications</span>
                  <span className="px-2 py-0.5 rounded-full bg-white/20 text-xs font-bold">186</span>
                </button>
                <button
                  onClick={() => setSelectedTab('review')}
                  className={`flex-1 py-3 px-4 rounded-xl text-center font-semibold text-sm transition-all flex items-center justify-center gap-2 ${
                    selectedTab === 'review'
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  <span>Document & NIN Review</span>
                  <span className="px-2 py-0.5 rounded-full bg-gray-200 text-gray-700 text-xs font-bold">34</span>
                </button>
                <button
                  onClick={() => setSelectedTab('entrance')}
                  className={`flex-1 py-3 px-4 rounded-xl text-center font-semibold text-sm transition-all flex items-center justify-center gap-2 ${
                    selectedTab === 'entrance'
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  <span>Entrance / Aptitude</span>
                  <span className="px-2 py-0.5 rounded-full bg-gray-200 text-gray-700 text-xs font-bold">42</span>
                </button>
                <button
                  onClick={() => setSelectedTab('offer')}
                  className={`flex-1 py-3 px-4 rounded-xl text-center font-semibold text-sm transition-all flex items-center justify-center gap-2 ${
                    selectedTab === 'offer'
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  <span>Provisional Offer</span>
                  <span className="px-2 py-0.5 rounded-full bg-gray-200 text-gray-700 text-xs font-bold">28</span>
                </button>
                <button
                  onClick={() => setSelectedTab('ready')}
                  className={`flex-1 py-3 px-4 rounded-xl text-center font-semibold text-sm transition-all flex items-center justify-center gap-2 ${
                    selectedTab === 'ready'
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  <span>Placement Ready</span>
                  <span className="px-2 py-0.5 rounded-full bg-teal-100 text-teal-700 text-xs font-bold">18</span>
                </button>
                <button
                  onClick={() => setSelectedTab('matriculated')}
                  className={`flex-1 py-3 px-4 rounded-xl text-center font-semibold text-sm transition-all flex items-center justify-center gap-2 ${
                    selectedTab === 'matriculated'
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  <span>Matriculated</span>
                  <span className="px-2 py-0.5 rounded-full bg-gray-200 text-gray-700 text-xs font-bold">64</span>
                </button>
              </div>
            </div>

            {/* Main Workspace Split */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              {/* Left Column: Pipeline Table & Filters */}
              <div className="xl:col-span-8 space-y-4">
                {/* Controls & Filter Toolbar */}
                <div className="bg-white p-4 rounded-2xl shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
                  <div className="relative flex-1">
                    <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-gray-50 text-gray-900 placeholder:text-gray-400 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                      placeholder="Search applicant by Name, Reg Ref, NIN, or Guardian contact..."
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gray-100 text-gray-900 text-xs">
                      <span className="text-gray-500">Tier:</span>
                      <select
                        value={selectedTier}
                        onChange={(e) => setSelectedTier(e.target.value)}
                        className="bg-transparent font-bold text-gray-900 focus:outline-none cursor-pointer"
                      >
                        <option>All Tiers</option>
                        <option>Early Years (Crèche/Nursery)</option>
                        <option>Primary (Basic 1-6)</option>
                        <option>Junior Secondary (JSS 1-3)</option>
                        <option>Senior Secondary (SSS 1-3)</option>
                      </select>
                    </div>
                    <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gray-100 text-gray-900 text-xs">
                      <span className="text-gray-500">Batch:</span>
                      <select
                        value={selectedBatch}
                        onChange={(e) => setSelectedBatch(e.target.value)}
                        className="bg-transparent font-bold text-gray-900 focus:outline-none cursor-pointer"
                      >
                        {batchOptions.length === 0 && <option value="">No sessions yet</option>}
                        {batchOptions.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} Session
                            {sessionStatusSuffix(s.status)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <button className="p-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-600 transition-colors" title="Export CSV">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                      </svg>
                    </button>
                    <button className="p-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-600 transition-colors" title="Batch Operations">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
                      </svg>
                    </button>
                  </div>
                </div>

                {/* Applicant Records Table */}
                <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
                  <div className="p-4 bg-gray-50 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-base font-bold text-gray-900">Active Applicant Cohort</span>
                      <span className="px-2.5 py-0.5 rounded-full bg-gray-200 text-gray-700 text-xs font-bold">Showing 6 of 186</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button className="px-3 py-1.5 rounded-lg bg-white text-blue-600 text-xs font-bold hover:bg-gray-50 transition-colors shadow-sm">
                        Batch Approve Offers (4 Selected)
                      </button>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="bg-gray-100 text-gray-600 text-xs uppercase tracking-wider">
                          <th className="py-3.5 pl-4 pr-2 w-10">
                            <input type="checkbox" className="rounded text-blue-600 focus:ring-blue-600 cursor-pointer w-4 h-4" />
                          </th>
                          <th className="py-3.5 px-3">Applicant & Dossier</th>
                          <th className="py-3.5 px-3">Target Tier / Track</th>
                          <th className="py-3.5 px-3">Intake & Prior School</th>
                          <th className="py-3.5 px-3">Statutory Verification</th>
                          <th className="py-3.5 px-3">Pipeline Status</th>
                          <th className="py-3.5 pr-4 pl-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {dummyApplicants.map((applicant) => (
                          <tr key={applicant.id} className="hover:bg-gray-50 transition-colors group">
                            <td className="py-4 pl-4 pr-2">
                              <input type="checkbox" className="rounded text-blue-600 focus:ring-blue-600 cursor-pointer w-4 h-4" />
                            </td>
                            <td className="py-4 px-3">
                              <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-700 text-sm font-bold flex items-center justify-center flex-shrink-0">
                                  {applicant.name.split(' ').map(n => n[0]).join('').substring(0, 2)}
                                </div>
                                <div className="flex flex-col">
                                  <span className="text-sm font-bold text-gray-900 group-hover:text-blue-600 transition-colors">{applicant.name}</span>
                                  <div className="flex items-center gap-2 text-gray-400 text-xs">
                                    <span>{applicant.regRef}</span>
                                    <span>•</span>
                                    <span>Age {applicant.age}</span>
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="py-4 px-3">
                              <div className="flex flex-col">
                                <span className="text-sm font-bold text-gray-900">{applicant.targetTier}</span>
                                <span className="text-blue-600 text-xs font-semibold">{applicant.targetTrack}</span>
                              </div>
                            </td>
                            <td className="py-4 px-3">
                              <div className="flex flex-col">
                                <span className="text-xs font-semibold text-gray-900">{applicant.intakeType}</span>
                                <span className="text-gray-600 text-xs truncate max-w-[150px]">{applicant.priorSchool}</span>
                              </div>
                            </td>
                            <td className="py-4 px-3">
                              <div className={`flex items-center gap-1.5 text-xs font-semibold ${applicant.ninStatus === 'verified' ? 'text-green-600' : 'text-orange-600'}`}>
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  {applicant.ninStatus === 'verified' ? (
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                  ) : (
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                  )}
                                </svg>
                                <span className="truncate">{applicant.ninNumber}</span>
                              </div>
                            </td>
                            <td className="py-4 px-3">
                              <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full ${applicant.statusColor} ${applicant.statusTextColor} text-xs font-bold`}>
                                {applicant.pipelineStatus.includes('Placement') && (
                                  <span className="w-1.5 h-1.5 rounded-full bg-teal-600"></span>
                                )}
                                {applicant.pipelineStatus}
                              </span>
                            </td>
                            <td className="py-4 pr-4 pl-3 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                {applicant.actionType === 'assign' && (
                                  <button className="px-2.5 py-1 rounded-lg bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 transition-all">
                                    Assign Arm
                                  </button>
                                )}
                                {applicant.actionType === 'enrol' && (
                                  <button className="px-2.5 py-1 rounded-lg bg-gray-100 text-gray-700 text-xs font-bold hover:bg-gray-200 transition-all">
                                    Confirm Enrol
                                  </button>
                                )}
                                {applicant.actionType === 'offer' && (
                                  <button className="px-2.5 py-1 rounded-lg bg-gray-100 text-blue-600 text-xs font-bold hover:bg-gray-200 transition-all">
                                    Issue Offer
                                  </button>
                                )}
                                {applicant.actionType === 'sms' && (
                                  <button className="px-2.5 py-1 rounded-lg bg-gray-100 text-gray-700 text-xs font-bold hover:bg-gray-200 transition-all">
                                    SMS Guardian
                                  </button>
                                )}
                                {applicant.actionType === 'payment' && (
                                  <button className="px-2.5 py-1 rounded-lg bg-gray-100 text-gray-700 text-xs font-bold hover:bg-gray-200 transition-all">
                                    Check Payment
                                  </button>
                                )}
                                <button className="p-1 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-700 transition-colors">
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

                  {/* Table Footer Pagination */}
                  <div className="p-4 bg-gray-50 flex flex-col sm:flex-row items-center justify-between gap-3 text-gray-600 text-xs">
                    <span>
                      Page 1 of 31 • Showing 6 entries • Instant SQLite In-Memory Query (<span className="font-bold text-green-600">1.8ms</span>)
                    </span>
                    <div className="flex items-center gap-1">
                      <button className="px-3 py-1.5 rounded-lg bg-white text-gray-600 hover:text-gray-900 hover:bg-gray-100 text-xs font-semibold shadow-sm transition-colors">Previous</button>
                      <button className="w-8 h-8 rounded-lg bg-blue-600 text-white text-xs font-bold shadow-sm">1</button>
                      <button className="w-8 h-8 rounded-lg bg-white text-gray-600 hover:text-gray-900 hover:bg-gray-100 text-xs font-semibold shadow-sm transition-colors">2</button>
                      <button className="w-8 h-8 rounded-lg bg-white text-gray-600 hover:text-gray-900 hover:bg-gray-100 text-xs font-semibold shadow-sm transition-colors">3</button>
                      <span className="px-1 text-gray-400">...</span>
                      <button className="px-3 py-1.5 rounded-lg bg-white text-gray-600 hover:text-gray-900 hover:bg-gray-100 text-xs font-semibold shadow-sm transition-colors">Next</button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Live Capacity Matrix & Verification Hub */}
              <div className="xl:col-span-4 space-y-4">
                {/* Live Classroom Capacity Matrix Card */}
                <div className="bg-white p-6 rounded-2xl shadow-sm space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                      </svg>
                      <h2 className="text-base font-bold text-gray-900">Available Placement Seats</h2>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-teal-100 text-teal-700 text-xs font-bold uppercase">50 Vacancies</span>
                  </div>
                  <p className="text-xs text-gray-600">
                    Live classroom arm vacancy index for Term 2 mid-intake and next session statutory placements.
                  </p>

                  {/* Tiers Breakdown */}
                  <div className="space-y-2">
                    {/* Early Years */}
                    <div className="p-3.5 rounded-xl bg-gray-50 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-gray-900">Early Years (Crèche & Nursery)</span>
                        <span className="text-xs font-bold text-green-600">6 Vacant Cribs/Desks</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
                        <div className="bg-green-600 h-2 rounded-full" style={{ width: '85%' }}></div>
                      </div>
                      <div className="flex justify-between text-xs text-gray-500">
                        <span>34/40 Enrolled (85%)</span>
                        <span>4 Pods Active</span>
                      </div>
                    </div>

                    {/* Primary */}
                    <div className="p-3.5 rounded-xl bg-gray-50 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-gray-900">Primary (Basic 1 - 6)</span>
                        <span className="text-xs font-bold text-blue-600">18 Seats Left</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
                        <div className="bg-blue-600 h-2 rounded-full" style={{ width: '91%' }}></div>
                      </div>
                      <div className="flex justify-between text-xs text-gray-500">
                        <span>182/200 Enrolled (91%)</span>
                        <span>Gemstone Arms (Diamond/Gold)</span>
                      </div>
                    </div>

                    {/* Junior Secondary */}
                    <div className="p-3.5 rounded-xl bg-gray-50 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-gray-900">Junior Secondary (JSS 1 - 3)</span>
                        <span className="text-xs font-bold text-orange-600">14 Seats Left</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
                        <div className="bg-orange-600 h-2 rounded-full" style={{ width: '88%' }}></div>
                      </div>
                      <div className="flex justify-between text-xs text-gray-500">
                        <span>106/120 Enrolled (88%)</span>
                        <span>Tech & Pre-Vocational Arms</span>
                      </div>
                    </div>

                    {/* Senior Secondary */}
                    <div className="p-3.5 rounded-xl bg-gray-50 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-bold text-gray-900">Senior Secondary (SSS 1 - 3)</span>
                        <span className="text-xs font-bold text-green-600">12 Seats Left</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
                        <div className="bg-teal-600 h-2 rounded-full" style={{ width: '92%' }}></div>
                      </div>
                      <div className="grid grid-cols-3 gap-1 pt-1 text-xs text-center">
                        <div className="p-1 rounded bg-gray-100 font-semibold text-blue-600">STEM: 4</div>
                        <div className="p-1 rounded bg-gray-100 font-semibold text-green-600">Comm: 5</div>
                        <div className="p-1 rounded bg-gray-100 font-semibold text-orange-600">Arts: 3</div>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2">
                    <button className="w-full py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-900 text-sm font-bold transition-colors flex items-center justify-center gap-2">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
                      </svg>
                      <span>Rebalance Arm Quotas</span>
                    </button>
                  </div>
                </div>

                {/* NIN & Clearance Verification Status Card */}
                <div className="bg-white p-6 rounded-2xl shadow-sm space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-green-100 text-green-600 flex items-center justify-center flex-shrink-0">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                      </svg>
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-gray-900">Verification Engine</h3>
                      <p className="text-xs text-gray-500">NIMC / UBEC / State Ministry Link</p>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between p-2.5 rounded-xl bg-gray-50 text-xs">
                      <span className="text-gray-900 font-semibold">NIMC vNIN Gateway</span>
                      <span className="text-green-600 font-bold flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-green-600"></span> Operational
                      </span>
                    </div>
                    <div className="flex items-center justify-between p-2.5 rounded-xl bg-gray-50 text-xs">
                      <span className="text-gray-900 font-semibold">SUBEB Transfer Clearances</span>
                      <span className="text-blue-600 font-bold">12 Verified Today</span>
                    </div>
                    <div className="flex items-center justify-between p-2.5 rounded-xl bg-gray-50 text-xs">
                      <span className="text-gray-900 font-semibold">Immunization Card Scans</span>
                      <span className="text-green-600 font-bold">98% Compliant</span>
                    </div>
                  </div>

                  <button className="w-full py-2 rounded-xl bg-gray-100 text-blue-600 text-xs font-bold hover:bg-gray-200 transition-colors">
                    Run Batch NIN Verification (18 Pending)
                  </button>
                </div>
              </div>
            </div>

            {/* Statutory Compliance Banner */}
            <div className="p-6 rounded-2xl bg-white shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-green-600 text-white flex items-center justify-center flex-shrink-0 shadow-sm">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                </div>
                <div className="flex flex-col">
                  <span className="text-sm font-bold text-gray-900">Federal Ministry of Education & UBEC Admission Quotas Enforced</span>
                  <span className="text-xs text-gray-600">Classroom teacher-to-pupil ratios maintained at 1:25 (Primary) and 1:30 (Secondary). All applicant biometric records protected under Nigeria Data Protection Act (NDPA 2023).</span>
                </div>
              </div>
              <div className="flex items-center gap-3 flex-shrink-0">
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-green-100 text-green-700 text-xs font-bold">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4m0 5c0 2.21-3.582 4-8 4s-8-1.79-8-4" />
                  </svg>
                  <span>Local SQLite Sync: 1,452 In-Memory</span>
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}
