import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useCurrentSchool } from '@/hooks/use-schools'
import { useAuth } from '@/store'
import { Sidebar } from '@/components/layout/Sidebar'
import { CurrentSessionText } from '@/components/academic/CurrentSessionText'

// Dummy attendance records
const dummyAttendanceRecords = [
  {
    id: '1',
    name: 'Samuel E. Bassey',
    regNo: 'PRI-2022-042',
    gender: 'Male',
    tier: 'Primary Section',
    classArm: 'Basic 4 Emerald',
    room: 'Rm 14',
    status: 'Present',
    statusColor: 'bg-green-100 text-green-700',
    gateTime: '07:44 AM',
    gateIcon: 'login',
    gateColor: 'text-green-600',
    guardianAlert: 'SMS Delivered (07:46 AM)',
    alertIcon: 'mark_chat_read',
    avatarBg: 'bg-blue-100 text-blue-700',
  },
  {
    id: '2',
    name: 'Chidera Eze',
    regNo: 'SSS-2024-091',
    gender: 'Female',
    tier: 'Senior High',
    classArm: 'SSS 1 Commercial',
    room: 'Block B',
    status: 'Late (29 mins)',
    statusColor: 'bg-orange-100 text-orange-700',
    statusReason: 'Reason: Lekki Toll Traffic',
    gateTime: '08:14 AM',
    gateIcon: 'schedule',
    gateColor: 'text-orange-600',
    guardianAlert: 'Late SMS Dispatched',
    alertIcon: 'mark_chat_read',
    avatarBg: 'bg-orange-100 text-orange-700',
    bgHighlight: 'bg-gray-50',
  },
  {
    id: '3',
    name: 'Amina Bello',
    regNo: 'JSS-2023-114',
    gender: 'Female',
    tier: 'Junior Wing',
    classArm: 'JSS 2 Sapphire',
    room: 'Room 08',
    status: 'Present',
    statusColor: 'bg-green-100 text-green-700',
    gateTime: '07:50 AM',
    gateIcon: 'login',
    gateColor: 'text-green-600',
    guardianAlert: 'Normal (Opt-out SMS)',
    avatarBg: 'bg-teal-100 text-teal-700',
  },
  {
    id: '4',
    name: 'Tariere Ebiama',
    regNo: 'EY-2024-112',
    gender: 'Female',
    tier: 'Early Years',
    classArm: 'Nursery 1 Sunshine',
    room: 'Pod 3',
    status: 'Excused',
    statusColor: 'bg-blue-100 text-blue-700',
    statusReason: 'Medical: Malaria Fever',
    gateTime: '— (Exempted)',
    guardianAlert: 'Doctor Note Verified',
    alertIcon: 'clinical_notes',
    avatarBg: 'bg-blue-200 text-blue-800',
  },
  {
    id: '5',
    name: 'David Adeleke',
    regNo: 'PRI-2021-019',
    gender: 'Male',
    tier: 'Upper Primary',
    classArm: 'Basic 6 Gold',
    room: 'Rm 21',
    status: 'Present',
    statusColor: 'bg-green-100 text-green-700',
    gateTime: '07:38 AM',
    gateIcon: 'login',
    gateColor: 'text-green-600',
    guardianAlert: 'Normal',
    avatarBg: 'bg-teal-200 text-teal-800',
  },
  {
    id: '6',
    name: 'Bassey Emmanuel Okon',
    regNo: 'SSS-2024-072',
    gender: 'Male',
    tier: 'Senior Wing',
    classArm: 'SSS 2 Science A',
    room: 'Lab Quad',
    status: 'Unexcused Absent',
    statusColor: 'bg-red-600 text-white',
    gateTime: 'No Scan Detected',
    gateColor: 'text-red-600',
    guardianAlert: 'Alert Dispatched (08:30 AM)',
    alertIcon: 'sms_failed',
    alertColor: 'bg-red-100 text-red-700',
    avatarBg: 'bg-red-100 text-red-600',
    bgHighlight: 'bg-red-50',
    nameColor: 'text-red-600',
  },
]

export default function StudentAttendancePage() {
  const navigate = useNavigate()
  const { data: school, isLoading } = useCurrentSchool()
  const { user } = useAuth()
  const [selectedTier, setSelectedTier] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')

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
        <header className="fixed top-0 left-72 right-0 h-16 bg-white/85 backdrop-blur-xl shadow-sm z-40 px-8 flex items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-green-100 text-green-700">
              <span className="w-2 h-2 rounded-full bg-green-600 animate-pulse"></span>
              <span className="text-xs font-bold tracking-wide uppercase">Online & Synced</span>
            </div>
            <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-lg bg-gray-100 text-xs text-gray-900">
              <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <span><CurrentSessionText format="{session} Session • {term} ({week})" /></span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <button className="w-9 h-9 rounded-lg flex items-center justify-center text-gray-600 hover:bg-gray-100 transition-colors relative">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
              </svg>
              <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-red-600"></span>
            </button>
            <button className="w-9 h-9 rounded-lg flex items-center justify-center text-gray-600 hover:bg-gray-100 transition-colors">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </button>
            <div className="h-6 w-px bg-gray-300"></div>
            <div className="flex items-center gap-3">
              <div className="hidden md:flex flex-col text-right">
                <span className="text-xs font-semibold text-gray-900 leading-tight">{user?.fullName || 'Admin User'}</span>
                <span className="text-xs text-gray-600 leading-tight">School Admin / Super Admin</span>
              </div>
              <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center shadow-sm">
                <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
              </div>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="relative pt-16 bg-white min-h-screen px-8 py-6 w-full">
          <div className="flex flex-col w-full">
            {/* Breadcrumb & Control Header */}
            <div className="flex flex-col gap-2 mb-8">
              <div className="flex items-center gap-2 text-gray-600 text-xs">
                <span className="hover:text-blue-600 transition-colors cursor-pointer">Student Management</span>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
                <span className="text-blue-600 font-semibold">3. Attendance • Daily & Period Roll Call</span>
                <span className="ml-2 px-2 py-0.5 rounded-full bg-green-100 text-green-700 text-xs font-bold uppercase">UBEC Compliant</span>
              </div>

              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mt-2">
                <div className="max-w-3xl">
                  <h1 className="text-3xl font-bold text-gray-900 tracking-tight">
                    Student Attendance Management
                  </h1>
                  <p className="text-sm text-gray-600 mt-1">
                    Monitor live classroom roll calls, biometric gate entry, period absences, and statutory UBEC attendance compliance across Early Years to SSS 3.
                  </p>
                </div>

                {/* Action Strip */}
                <div className="flex flex-wrap items-center gap-2">
                  <button className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white text-gray-900 shadow-sm hover:bg-gray-50 transition-all text-sm">
                    <svg className="w-4 h-4 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                    </svg>
                    <span className="font-semibold">SMS Absentee Guardians</span>
                    <span className="px-1.5 py-0.5 rounded bg-gray-200 text-gray-600 text-xs">Batch (28)</span>
                  </button>
                  <button className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white text-gray-900 shadow-sm hover:bg-gray-50 transition-all text-sm">
                    <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                    </svg>
                    <span className="font-semibold">Export Gazette</span>
                    <span className="text-xs text-gray-600">CSV/PDF</span>
                  </button>
                  <button className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 text-white shadow-md hover:bg-blue-700 transition-all text-sm">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
                    </svg>
                    <span className="font-bold">+ Mark Cohort Roll Call</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Live Executive Metrics Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
              {/* Metric 1: Overall Present */}
              <div className="p-6 rounded-xl bg-white shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-gray-500 font-semibold uppercase tracking-wider">Overall Present Rate</span>
                  <div className="w-8 h-8 rounded-lg bg-green-100 flex items-center justify-center text-green-600">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                </div>
                <div className="mt-4 flex items-baseline gap-2">
                  <span className="text-4xl text-gray-900 font-extrabold tracking-tight">96.8%</span>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-teal-100 text-teal-700 font-bold flex items-center gap-0.5">
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                    </svg>
                    +1.2%
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-between text-gray-600 text-xs">
                  <span>1,382 / 1,428 enrolled today</span>
                  <span className="text-green-600 font-semibold">Term 2 High</span>
                </div>
                <div className="mt-3 w-full h-2 rounded-full bg-gray-200 overflow-hidden">
                  <div className="bg-green-600 h-full rounded-full transition-all duration-700" style={{ width: '96.8%' }}></div>
                </div>
              </div>

              {/* Metric 2: Unexcused Absences */}
              <div className="p-6 rounded-xl bg-white shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-gray-500 font-semibold uppercase tracking-wider">Unexcused Absences</span>
                  <div className="w-8 h-8 rounded-lg bg-red-100 flex items-center justify-center text-red-600">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7a4 4 0 11-8 0 4 4 0 018 0zM9 14a6 6 0 00-6 6v1h12v-1a6 6 0 00-6-6zM21 12h-6" />
                    </svg>
                  </div>
                </div>
                <div className="mt-4 flex items-baseline gap-2">
                  <span className="text-4xl text-red-600 font-extrabold tracking-tight">28</span>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-bold">Action Required</span>
                </div>
                <div className="mt-2 text-gray-600 text-xs">
                  14 Primary • 9 JSS • 5 SSS
                </div>
                <div className="mt-3 flex items-center gap-1.5 text-red-700 text-xs">
                  <span className="w-2 h-2 rounded-full bg-red-600 animate-ping"></span>
                  <span>Automatic SMS alert queued</span>
                </div>
              </div>

              {/* Metric 3: Late Arrivals */}
              <div className="p-6 rounded-xl bg-white shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-gray-500 font-semibold uppercase tracking-wider">Gate Check-in Late</span>
                  <div className="w-8 h-8 rounded-lg bg-orange-100 flex items-center justify-center text-orange-600">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                </div>
                <div className="mt-4 flex items-baseline gap-2">
                  <span className="text-4xl text-gray-900 font-extrabold tracking-tight">18</span>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-gray-200 text-gray-600">Learners</span>
                </div>
                <div className="mt-2 text-gray-600 text-xs">
                  Avg. Arrival: <span className="font-semibold text-gray-900">8:08 AM</span> (Cut-off 7:45 AM)
                </div>
                <div className="mt-3 flex items-center justify-between text-gray-600 text-xs">
                  <span>Traffic on Lekki-Epe Axis</span>
                  <svg className="w-4 h-4 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                </div>
              </div>

              {/* Metric 4: Biometric Gate Sync */}
              <div className="p-6 rounded-xl bg-white shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-gray-500 font-semibold uppercase tracking-wider">Turnstile Hardware Sync</span>
                  <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center text-blue-600">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 11c0 3.517-1.009 6.799-2.753 9.571m-3.44-2.04l.054-.09A13.916 13.916 0 008 11a4 4 0 118 0c0 1.017-.07 2.019-.203 3m-2.118 6.844A21.88 21.88 0 0015.171 17m3.839 1.132c.645-2.266.99-4.659.99-7.132A8 8 0 008 4.07M3 15.364c.64-1.319 1-2.8 1-4.364 0-1.457.39-2.823 1.07-4" />
                    </svg>
                  </div>
                </div>
                <div className="mt-4 flex items-baseline gap-2">
                  <span className="text-4xl text-blue-600 font-extrabold tracking-tight">100%</span>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-green-100 text-green-700 font-bold uppercase">Online</span>
                </div>
                <div className="mt-2 text-gray-600 text-xs">
                  Main Gate Turnstiles 1 & 2 Active
                </div>
                <div className="mt-3 flex items-center gap-1.5 text-green-600 text-xs">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  <span>Last pulse: 38 seconds ago</span>
                </div>
              </div>
            </div>

            {/* Campus Life & Statutory Summary Banner */}
            <div className="rounded-xl bg-gray-50 p-6 mb-8 shadow-sm flex flex-col xl:flex-row items-center justify-between gap-6">
              <div className="flex items-start gap-4 max-w-2xl">
                <div className="w-12 h-12 rounded-xl bg-blue-600 flex-shrink-0 flex items-center justify-center text-white shadow-sm mt-0.5">
                  <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-base font-bold text-gray-900">Federal Ministry / UBEC Statutory Roll Gazette</span>
                    <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 text-xs font-bold uppercase">FCT Mandate</span>
                  </div>
                  <p className="text-sm text-gray-600 mt-1">
                    Official 75% termly class threshold is enforced. 4 students currently trigger statutory threshold interventions before the upcoming Mid-Term continuous assessments.
                  </p>
                </div>
              </div>

              {/* Quick Biometric Feed */}
              <div className="flex items-center gap-4 w-full xl:w-auto justify-end">
                <div className="flex items-center -space-x-3 overflow-hidden py-1">
                  <img className="inline-block h-10 w-10 rounded-full ring-2 ring-white object-cover" src="https://i.pravatar.cc/200?img=11" alt="Student" />
                  <img className="inline-block h-10 w-10 rounded-full ring-2 ring-white object-cover" src="https://i.pravatar.cc/200?img=32" alt="Student" />
                  <img className="inline-block h-10 w-10 rounded-full ring-2 ring-white object-cover" src="https://i.pravatar.cc/200?img=14" alt="Student" />
                  <div className="h-10 w-10 rounded-full bg-gray-200 flex items-center justify-center font-xs text-gray-600 font-bold ring-2 ring-white">
                    +1.3k
                  </div>
                </div>
                <div className="h-8 w-px bg-gray-300"></div>
                <div className="flex flex-col text-right">
                  <span className="text-xs text-green-600 uppercase font-bold">Biometric Engine</span>
                  <span className="text-base font-bold text-gray-900">ZKTeco BioAccess 4.2</span>
                </div>
              </div>
            </div>

            {/* Cohort Topology Tabs */}
            <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-4 scrollbar-none">
              <button
                onClick={() => setSelectedTier('all')}
                className={`px-4 py-2 rounded-full text-sm font-bold flex items-center gap-2 shadow-sm flex-shrink-0 transition-colors ${
                  selectedTier === 'all'
                    ? 'bg-blue-600 text-white'
                    : 'bg-white text-gray-900 hover:bg-gray-100'
                }`}
              >
                <span>All Tiers</span>
                <span className={`px-2 py-0.5 rounded-full text-xs ${selectedTier === 'all' ? 'bg-white/20 text-white' : 'bg-gray-200 text-gray-700'}`}>1,428</span>
              </button>
              <button
                onClick={() => setSelectedTier('early')}
                className={`px-4 py-2 rounded-full text-sm transition-colors flex items-center gap-2 flex-shrink-0 shadow-sm ${
                  selectedTier === 'early'
                    ? 'bg-blue-600 text-white font-bold'
                    : 'bg-white text-gray-900 hover:bg-gray-100'
                }`}
              >
                <span>Early Years & Nursery</span>
                <span className="px-2 py-0.5 rounded-full bg-green-100 text-green-700 text-xs font-bold">184 • 98.4%</span>
              </button>
              <button
                onClick={() => setSelectedTier('primary')}
                className={`px-4 py-2 rounded-full text-sm transition-colors flex items-center gap-2 flex-shrink-0 shadow-sm ${
                  selectedTier === 'primary'
                    ? 'bg-blue-600 text-white font-bold'
                    : 'bg-white text-gray-900 hover:bg-gray-100'
                }`}
              >
                <span>Primary Basic 1–6</span>
                <span className="px-2 py-0.5 rounded-full bg-green-100 text-green-700 text-xs font-bold">612 • 97.1%</span>
              </button>
              <button
                onClick={() => setSelectedTier('jss')}
                className={`px-4 py-2 rounded-full text-sm transition-colors flex items-center gap-2 flex-shrink-0 shadow-sm ${
                  selectedTier === 'jss'
                    ? 'bg-blue-600 text-white font-bold'
                    : 'bg-white text-gray-900 hover:bg-gray-100'
                }`}
              >
                <span>Junior Secondary (JSS 1–3)</span>
                <span className="px-2 py-0.5 rounded-full bg-gray-200 text-gray-600 text-xs">342 • 95.9%</span>
              </button>
              <button
                onClick={() => setSelectedTier('sss')}
                className={`px-4 py-2 rounded-full text-sm transition-colors flex items-center gap-2 flex-shrink-0 shadow-sm ${
                  selectedTier === 'sss'
                    ? 'bg-blue-600 text-white font-bold'
                    : 'bg-white text-gray-900 hover:bg-gray-100'
                }`}
              >
                <span>Senior Secondary (SSS 1–3)</span>
                <span className="px-2 py-0.5 rounded-full bg-gray-200 text-gray-600 text-xs">290 • 96.2%</span>
              </button>
            </div>

            {/* Filters & Action Bar */}
            <div className="p-4 rounded-xl bg-white shadow-sm mb-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2 flex-1">
                {/* Date Selector */}
                <div className="flex items-center gap-2 px-4 py-2 rounded-lg bg-gray-50 text-xs text-gray-900 cursor-pointer hover:bg-gray-100 transition-colors">
                  <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  <span className="font-semibold">Today, Thursday 20 Feb 2025</span>
                  <svg className="w-4 h-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>

                {/* Arm Filter */}
                <div className="flex items-center gap-2 px-4 py-2 rounded-lg bg-gray-50 text-xs text-gray-900 cursor-pointer hover:bg-gray-100 transition-colors">
                  <svg className="w-4 h-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 5a1 1 0 011-1h4a1 1 0 011 1v7a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM14 5a1 1 0 011-1h4a1 1 0 011 1v7a1 1 0 01-1 1h-4a1 1 0 01-1-1V5zM4 16a1 1 0 011-1h4a1 1 0 011 1v3a1 1 0 01-1 1H5a1 1 0 01-1-1v-3zM14 16a1 1 0 011-1h4a1 1 0 011 1v3a1 1 0 01-1 1h-4a1 1 0 01-1-1v-3z" />
                  </svg>
                  <span>All Arms / Streams</span>
                  <svg className="w-4 h-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>

                {/* Status Filter */}
                <div className="flex items-center gap-2 px-4 py-2 rounded-lg bg-gray-50 text-xs text-gray-900 cursor-pointer hover:bg-gray-100 transition-colors">
                  <svg className="w-4 h-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
                  </svg>
                  <span>Status: All Statuses</span>
                  <svg className="w-4 h-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </div>

              {/* Quick Search Field */}
              <div className="w-full md:w-80 relative">
                <svg className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 rounded-lg bg-gray-50 text-gray-900 text-sm placeholder:text-gray-400 outline-none focus:bg-gray-100 transition-colors"
                  placeholder="Search learner, arm, or reg no..."
                />
              </div>
            </div>

            {/* Roll Call Ledger Table */}
            <div className="w-full bg-white rounded-xl shadow-sm overflow-hidden mb-8">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-100 text-gray-600 text-xs uppercase tracking-wider">
                      <th className="py-3.5 pl-6 pr-2 w-12">
                        <input className="w-4 h-4 rounded text-blue-600 focus:ring-0 cursor-pointer" type="checkbox" />
                      </th>
                      <th className="py-3.5 px-4">Student & Reg No</th>
                      <th className="py-3.5 px-4">Tier & Arm</th>
                      <th className="py-3.5 px-4">Roll Status</th>
                      <th className="py-3.5 px-4">Gate Time</th>
                      <th className="py-3.5 px-4">Guardian Alert Status</th>
                      <th className="py-3.5 pr-6 pl-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="text-gray-900 text-sm">
                    {dummyAttendanceRecords.map((record) => (
                      <tr key={record.id} className={`hover:bg-gray-50 transition-colors group ${record.bgHighlight || ''}`}>
                        <td className="py-4 pl-6 pr-2">
                          <input className="w-4 h-4 rounded text-blue-600 focus:ring-0 cursor-pointer" type="checkbox" />
                        </td>
                        <td className="py-4 px-4">
                          <div className="flex items-center gap-2">
                            <div className={`w-9 h-9 rounded-full ${record.avatarBg} flex items-center justify-center font-bold text-xs uppercase`}>
                              {record.name.split(' ').map(n => n[0]).join('').substring(0, 2)}
                            </div>
                            <div className="flex flex-col">
                              <span className={`text-base font-bold ${record.nameColor || 'text-gray-900'} leading-tight`}>{record.name}</span>
                              <span className="text-xs text-gray-600">{record.regNo} • {record.gender}</span>
                            </div>
                          </div>
                        </td>
                        <td className="py-4 px-4">
                          <div className="flex flex-col">
                            <span className="font-semibold text-gray-900">{record.classArm}</span>
                            <span className="text-xs text-gray-600">{record.tier} ({record.room})</span>
                          </div>
                        </td>
                        <td className="py-4 px-4">
                          <div className="flex flex-col">
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full ${record.statusColor} text-xs font-bold w-fit`}>
                              {record.status.includes('Unexcused') && (
                                <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse"></span>
                              )}
                              {(record.status.includes('Present') || record.status.includes('Excused')) && !record.status.includes('Late') && (
                                <span className="w-1.5 h-1.5 rounded-full bg-green-600"></span>
                              )}
                              {record.status.includes('Late') && (
                                <span className="w-1.5 h-1.5 rounded-full bg-orange-600"></span>
                              )}
                              {record.status}
                            </span>
                            {record.statusReason && (
                              <span className="text-xs text-gray-600 mt-0.5">{record.statusReason}</span>
                            )}
                          </div>
                        </td>
                        <td className="py-4 px-4">
                          {record.gateIcon ? (
                            <div className={`flex items-center gap-1.5 text-xs font-medium ${record.gateColor}`}>
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                {record.gateIcon === 'login' && (
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1" />
                                )}
                                {record.gateIcon === 'schedule' && (
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                )}
                              </svg>
                              <span>{record.gateTime}</span>
                            </div>
                          ) : (
                            <span className={`text-xs ${record.gateColor}`}>{record.gateTime}</span>
                          )}
                        </td>
                        <td className="py-4 px-4">
                          {record.alertIcon ? (
                            <div className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded ${record.alertColor || 'bg-gray-100'} text-xs font-semibold`}>
                              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                {record.alertIcon === 'mark_chat_read' && (
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                                )}
                                {record.alertIcon === 'clinical_notes' && (
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                )}
                                {record.alertIcon === 'sms_failed' && (
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                )}
                              </svg>
                              <span>{record.guardianAlert}</span>
                            </div>
                          ) : (
                            <span className="text-xs text-gray-600">{record.guardianAlert}</span>
                          )}
                        </td>
                        <td className="py-4 pr-6 pl-4 text-right">
                          <div className="flex items-center justify-end gap-1 opacity-80 group-hover:opacity-100 transition-opacity">
                            <button className="w-8 h-8 rounded-lg flex items-center justify-center text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-colors" title="Add Roll Call Note">
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                              </svg>
                            </button>
                            <button
                              className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                                record.status.includes('Unexcused')
                                  ? 'text-white bg-red-600 hover:bg-red-700 shadow-sm'
                                  : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                              }`}
                              title={record.status.includes('Unexcused') ? 'Call Guardian Immediately' : 'Call Guardian'}
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                              </svg>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Table Footer / Pagination */}
              <div className="px-6 py-4 bg-gray-50 flex flex-col sm:flex-row items-center justify-between gap-3 text-gray-600 text-xs">
                <div className="flex items-center gap-2">
                  <span>Showing <strong className="text-gray-900">1 - 6</strong> of <strong className="text-gray-900">1,428</strong> students</span>
                  <span className="inline-block w-1 h-1 rounded-full bg-gray-400"></span>
                  <span>Filtered: All active tiers</span>
                </div>
                <div className="flex items-center gap-1">
                  <button className="px-2.5 py-1 rounded bg-white text-gray-900 text-xs disabled:opacity-40 shadow-sm" disabled>Previous</button>
                  <button className="w-7 h-7 rounded bg-blue-600 text-white text-xs font-bold shadow-sm">1</button>
                  <button className="w-7 h-7 rounded bg-white text-gray-900 text-xs hover:bg-gray-100 shadow-sm">2</button>
                  <button className="w-7 h-7 rounded bg-white text-gray-900 text-xs hover:bg-gray-100 shadow-sm">3</button>
                  <span className="px-1 text-gray-400">...</span>
                  <button className="w-7 h-7 rounded bg-white text-gray-900 text-xs hover:bg-gray-100 shadow-sm">238</button>
                  <button className="px-2.5 py-1 rounded bg-white text-gray-900 text-xs hover:bg-gray-100 shadow-sm">Next</button>
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>

      {/* Persistent Floating Connectivity Beacon */}
      <div className="fixed bottom-6 right-6 z-50 flex items-center gap-3 px-4 py-2.5 rounded-full bg-blue-600 text-white shadow-lg backdrop-blur-md">
        <div className="relative flex items-center justify-center">
          <span className="w-2.5 h-2.5 rounded-full bg-green-400 animate-ping absolute"></span>
          <span className="w-2.5 h-2.5 rounded-full bg-green-400 relative"></span>
        </div>
        <div className="flex flex-col">
          <div className="flex items-center gap-1.5">
            <svg className="w-4 h-4 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
            <span className="text-xs uppercase font-extrabold tracking-wider">Online & Synced</span>
          </div>
          <span className="text-xs text-blue-100 leading-none">SQLite In-Memory • Lekki Gate Turnstile Active</span>
        </div>
      </div>
    </div>
  )
}
