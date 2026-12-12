import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useCurrentSchool } from '@/hooks/use-schools'
import { useAuth } from '@/store'
import { Sidebar } from '@/components/layout/Sidebar'
import { useSessionOptions } from '@/hooks/use-academic-calendar'
import { CurrentSessionText } from '@/components/academic/CurrentSessionText'

// Dummy student academic records
const dummyAcademicRecords = [
  {
    id: '1',
    name: 'Bassey Emmanuel Okon',
    regId: 'EDM-2021-0894',
    classArm: 'SSS 2 Science A',
    subjects: {
      english: 78,
      maths: 92,
      science: 88,
      civic: 84,
      econ: 85,
    },
    termTotal: 427,
    average: 85.5,
    rank: '1st of 38',
    remarks: 'Distinction',
    remarksColor: 'text-green-600',
    status: 'Approved',
    statusColor: 'bg-green-100 text-green-700',
    avatarBg: 'bg-blue-100 text-blue-700',
  },
  {
    id: '2',
    name: 'Samuel E. Bassey',
    regId: 'EDM-2023-1402',
    classArm: 'Basic 4 Emerald',
    subjects: {
      english: 84,
      maths: 80,
      science: 88,
      civic: 76,
      econ: 82,
    },
    termTotal: 410,
    average: 82.0,
    rank: '2nd of 32',
    remarks: 'Excellent',
    remarksColor: 'text-blue-600',
    status: 'Approved',
    statusColor: 'bg-green-100 text-green-700',
    avatarBg: 'bg-teal-100 text-teal-700',
  },
  {
    id: '3',
    name: 'Amina Bello',
    regId: 'EDM-2022-0419',
    classArm: 'JSS 2 Sapphire',
    subjects: {
      english: 81,
      maths: 75,
      science: 86,
      civic: 79,
      econ: 80,
    },
    termTotal: 401,
    average: 80.2,
    rank: '3rd of 41',
    remarks: 'Very Good',
    remarksColor: 'text-green-600',
    status: 'Approved',
    statusColor: 'bg-green-100 text-green-700',
    avatarBg: 'bg-orange-100 text-orange-700',
  },
  {
    id: '4',
    name: 'Chidera Eze',
    regId: 'EDM-2023-0104',
    classArm: 'SSS 1 Commercial',
    subjects: {
      english: 64,
      maths: 58,
      science: 70,
      civic: 62,
      econ: 64,
    },
    termTotal: 318,
    average: 63.5,
    rank: '14th of 35',
    remarks: 'Credit',
    remarksColor: 'text-gray-700',
    status: 'Pending CA2 Makeup',
    statusColor: 'bg-yellow-100 text-yellow-700',
    avatarBg: 'bg-red-100 text-red-700',
  },
]

export default function AcademicRecordsGradesPage() {
  const navigate = useNavigate()
  const { data: school, isLoading } = useCurrentSchool()
  const { user } = useAuth()
  const [selectedTier, setSelectedTier] = useState('all')
  const [selectedClass, setSelectedClass] = useState('All Classes (JSS & SSS)')
  // Terms from the academic calendar: started/finished terms of current and past sessions
  const { sessions, currentTerm } = useSessionOptions()
  const termOptions = sessions
    .filter((s) => s.status !== 'UPCOMING')
    // newest session first (hook order), latest term first within it
    .flatMap((s) =>
      [...s.terms]
        .filter((t) => t.status !== 'UPCOMING')
        .sort((a, b) => b.sequence - a.sequence)
        .map((t) => ({ id: t.id, label: `${t.name} (${s.name})` }))
    )
  const [termChoice, setSelectedTerm] = useState('')
  // During a break the summary's term is the next (not yet started) one, which isn't listed
  const defaultTerm = termOptions.find((t) => t.id === currentTerm?.id)?.id ?? termOptions[0]?.id ?? ''
  const selectedTerm = termChoice || defaultTerm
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
          <div className="flex flex-col w-full space-y-6 pb-12 max-w-[1440px] mx-auto">
            {/* Top Command & Action Bar */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex flex-col space-y-1">
                <div className="flex items-center gap-2 text-gray-600 text-sm">
                  <span className="hover:text-blue-600 cursor-pointer transition-colors">Student Management</span>
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                  <span className="text-blue-600 font-semibold">5. Academic Records & Grades • Term 2 Broadsheets</span>
                </div>
                <h1 className="text-3xl font-bold text-gray-900 tracking-tight">
                  Academic Records & Examination Ledger
                </h1>
                <p className="text-sm text-gray-600 max-w-4xl">
                  Manage Continuous Assessment (CA1, CA2, CA3), term examination scores, broadsheets, grading rubrics, and statutory WAEC/BECE candidate progression.
                </p>
              </div>

              {/* Action Group */}
              <div className="flex flex-wrap items-center gap-2 pt-2 lg:pt-0">
                <button className="px-4 py-2.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-900 text-sm transition-all flex items-center gap-2 shadow-sm">
                  <svg className="w-4 h-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                  </svg>
                  <span>Export Ministry Gazettes (NERDC / SUBEB)</span>
                </button>
                <button className="px-4 py-2.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-900 text-sm transition-all flex items-center gap-2 shadow-sm">
                  <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                  </svg>
                  <span>Generate Term Broadsheet</span>
                </button>
                <button className="px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm transition-all flex items-center gap-2 shadow-md hover:shadow-lg">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  <span>+ Enter Batch Scores</span>
                </button>
              </div>
            </div>

            {/* Key Performance & Assessment Metrics Bento Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Card 1: Score Submissions */}
              <div className="p-6 rounded-xl bg-white shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between">
                <div className="flex items-start justify-between">
                  <div className="flex flex-col">
                    <span className="text-xs text-gray-500 uppercase tracking-wider font-bold">Assessment Inflow</span>
                    <span className="text-2xl text-gray-900 mt-1 font-bold">88.4%</span>
                  </div>
                  <div className="w-11 h-11 rounded-lg bg-green-100 text-green-600 flex items-center justify-center">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                    </svg>
                  </div>
                </div>
                <div className="mt-4">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-gray-600 font-medium">342 of 387 Subject Batches</span>
                    <span className="text-green-600 font-bold">45 Pending</span>
                  </div>
                  <div className="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
                    <div className="bg-green-600 h-full rounded-full transition-all duration-500" style={{ width: '88.4%' }}></div>
                  </div>
                </div>
              </div>

              {/* Card 2: Campus Average */}
              <div className="p-6 rounded-xl bg-white shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between">
                <div className="flex items-start justify-between">
                  <div className="flex flex-col">
                    <span className="text-xs text-gray-500 uppercase tracking-wider font-bold">Campus Merit Level</span>
                    <span className="text-2xl text-gray-900 mt-1 font-bold">71.8%</span>
                  </div>
                  <div className="w-11 h-11 rounded-lg bg-gray-200 text-blue-600 flex items-center justify-center">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                    </svg>
                  </div>
                </div>
                <div className="mt-4 flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full bg-gray-100 text-blue-600 text-xs uppercase font-bold">B2 Merit Benchmark</span>
                  <span className="text-xs text-gray-600">+3.2% vs Term 1</span>
                </div>
              </div>

              {/* Card 3: WAEC / BECE Status */}
              <div className="p-6 rounded-xl bg-white shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between">
                <div className="flex items-start justify-between">
                  <div className="flex flex-col">
                    <span className="text-xs text-gray-500 uppercase tracking-wider font-bold">WAEC / BECE Status</span>
                    <span className="text-2xl text-gray-900 mt-1 font-bold">98.6%</span>
                  </div>
                  <div className="w-11 h-11 rounded-lg bg-orange-100 text-orange-600 flex items-center justify-center">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                    </svg>
                  </div>
                </div>
                <div className="mt-4 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-green-600"></span>
                  <span className="text-xs text-gray-600">FCT State Center Aligned</span>
                </div>
              </div>

              {/* Card 4: Sign-off Queue */}
              <div className="p-6 rounded-xl bg-white shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between">
                <div className="flex items-start justify-between">
                  <div className="flex flex-col">
                    <span className="text-xs text-red-600 uppercase tracking-wider font-bold">Principal Sign-off</span>
                    <span className="text-2xl text-gray-900 mt-1 font-bold">14 Broadsheets</span>
                  </div>
                  <div className="w-11 h-11 rounded-lg bg-red-100 text-red-600 flex items-center justify-center">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                </div>
                <div className="mt-4 flex items-center justify-between">
                  <span className="text-xs text-gray-600">Awaiting Executive Review</span>
                  <button className="text-xs text-blue-600 font-semibold hover:underline">Review Now</button>
                </div>
              </div>
            </div>

            {/* Statutory Nigerian Assessment Formula Banner */}
            <div className="bg-gray-50 rounded-xl p-6 shadow-sm flex flex-col space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                {/* Statutory Breakdown */}
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-gray-900 font-semibold flex items-center gap-1.5 mr-2">
                    <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                    </svg>
                    Statutory Nigerian Scheme:
                  </span>
                  <div className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white shadow-sm">
                    <span className="text-xs text-gray-500 uppercase">CA 1:</span>
                    <span className="text-xs font-bold text-blue-600">10%</span>
                  </div>
                  <span className="text-gray-600 font-bold text-xs">+</span>
                  <div className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white shadow-sm">
                    <span className="text-xs text-gray-500 uppercase">CA 2:</span>
                    <span className="text-xs font-bold text-blue-600">10%</span>
                  </div>
                  <span className="text-gray-600 font-bold text-xs">+</span>
                  <div className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white shadow-sm">
                    <span className="text-xs text-gray-500 uppercase">CA 3 / Practical:</span>
                    <span className="text-xs font-bold text-green-600">20%</span>
                  </div>
                  <span className="text-gray-600 font-bold text-xs">+</span>
                  <div className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white shadow-sm">
                    <span className="text-xs text-gray-500 uppercase">Terminal Exam:</span>
                    <span className="text-xs font-bold text-gray-900">60%</span>
                  </div>
                  <span className="text-gray-600 font-bold text-xs">=</span>
                  <div className="flex items-center gap-1 px-3 py-1 rounded-lg bg-blue-600 text-white font-bold shadow-sm">
                    <span className="text-xs">100% CUMULATIVE</span>
                  </div>
                </div>

                {/* Quick Control toggles */}
                <div className="flex items-center gap-2">
                  <button className="px-3 py-1.5 rounded-lg bg-white hover:bg-gray-100 text-gray-900 text-xs flex items-center gap-1.5 shadow-sm transition-colors">
                    <svg className="w-4 h-4 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
                    </svg>
                    <span>Edit Formula Rubrics</span>
                  </button>
                </div>
              </div>

              {/* Tier Filter Tabs */}
              <div className="flex items-center gap-1 overflow-x-auto pb-1 pt-1 border-t border-gray-200">
                <button
                  onClick={() => setSelectedTier('all')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs shrink-0 transition-colors ${
                    selectedTier === 'all'
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'bg-white text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                  }`}
                >
                  All Tiers (1,452 Students)
                </button>
                <button
                  onClick={() => setSelectedTier('early')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs shrink-0 transition-colors ${
                    selectedTier === 'early'
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'bg-white text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                  }`}
                >
                  Early Years (Milestones)
                </button>
                <button
                  onClick={() => setSelectedTier('primary')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs shrink-0 transition-colors ${
                    selectedTier === 'primary'
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'bg-white text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                  }`}
                >
                  Primary (UBE Basic 1-6)
                </button>
                <button
                  onClick={() => setSelectedTier('jss')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs shrink-0 transition-colors ${
                    selectedTier === 'jss'
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'bg-white text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                  }`}
                >
                  Junior Secondary (JSS 1-3 BECE)
                </button>
                <button
                  onClick={() => setSelectedTier('sss')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs shrink-0 transition-colors ${
                    selectedTier === 'sss'
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'bg-white text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                  }`}
                >
                  Senior Secondary (SSS 1-3 WAEC/NECO)
                </button>
              </div>
            </div>

            {/* Main Ledger & Broadsheet Container */}
            <div className="bg-white rounded-xl shadow-sm overflow-hidden flex flex-col">
              {/* Table Header & Search Tools */}
              <div className="p-6 bg-white flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-4 flex-1">
                  <div className="relative flex-1 max-w-md">
                    <svg className="absolute left-3 top-2.5 w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full pl-10 pr-4 py-2 rounded-lg bg-gray-50 text-gray-900 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 shadow-inner"
                      placeholder="Search by student name, Reg ID, or broadsheet arm..."
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={selectedClass}
                      onChange={(e) => setSelectedClass(e.target.value)}
                      className="px-3 py-2 rounded-lg bg-gray-50 text-gray-900 text-xs focus:outline-none cursor-pointer"
                    >
                      <option>All Classes (JSS & SSS)</option>
                      <option>SSS 2 Science A</option>
                      <option>Basic 4 Emerald</option>
                      <option>JSS 2 Sapphire</option>
                      <option>SSS 1 Commercial</option>
                    </select>
                    <select
                      value={selectedTerm}
                      onChange={(e) => setSelectedTerm(e.target.value)}
                      className="px-3 py-2 rounded-lg bg-gray-50 text-gray-900 text-xs focus:outline-none cursor-pointer"
                    >
                      {termOptions.length === 0 && <option value="">No terms yet</option>}
                      {termOptions.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Quick Action Controls */}
                <div className="flex items-center gap-2">
                  <button className="p-2 rounded-lg bg-gray-50 text-gray-600 hover:text-gray-900 transition-colors" title="Filter columns">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
                    </svg>
                  </button>
                  <button className="p-2 rounded-lg bg-gray-50 text-gray-600 hover:text-gray-900 transition-colors" title="Refresh records">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                  </button>
                </div>
              </div>

              {/* Broadsheet Table */}
              <div className="overflow-x-auto w-full">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-100 text-gray-600 text-xs uppercase tracking-wider">
                      <th className="py-3 px-4 font-semibold">Student Name & ID</th>
                      <th className="py-3 px-3 font-semibold">Class & Arm</th>
                      <th className="py-3 px-3 font-semibold text-center">English Lang</th>
                      <th className="py-3 px-3 font-semibold text-center">Gen Maths</th>
                      <th className="py-3 px-3 font-semibold text-center">Basic Sci / Phys</th>
                      <th className="py-3 px-3 font-semibold text-center">Civic / Chem</th>
                      <th className="py-3 px-3 font-semibold text-center">Econ / Tech</th>
                      <th className="py-3 px-3 font-semibold text-center">Term Total</th>
                      <th className="py-3 px-3 font-semibold text-center">Average</th>
                      <th className="py-3 px-3 font-semibold text-center">Rank</th>
                      <th className="py-3 px-3 font-semibold">Remarks</th>
                      <th className="py-3 px-3 font-semibold text-center">Status</th>
                      <th className="py-3 px-4 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-sm text-gray-900">
                    {dummyAcademicRecords.map((record) => (
                      <tr key={record.id} className="hover:bg-gray-50 transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3">
                            <div className={`w-8 h-8 rounded-full ${record.avatarBg} flex items-center justify-center font-bold text-xs`}>
                              {record.name.split(' ').map(n => n[0]).join('').substring(0, 2)}
                            </div>
                            <div className="flex flex-col">
                              <span className="font-semibold text-gray-900 leading-tight">{record.name}</span>
                              <span className="text-xs text-gray-600 font-mono">{record.regId}</span>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-3">
                          <span className="px-2 py-0.5 rounded-full bg-gray-100 text-xs font-medium text-gray-900">
                            {record.classArm}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 text-center font-medium">{record.subjects.english}</td>
                        <td className={`py-3.5 px-3 text-center ${record.subjects.maths >= 85 ? 'font-bold text-blue-600' : 'font-medium'}`}>
                          {record.subjects.maths}
                        </td>
                        <td className={`py-3.5 px-3 text-center ${record.subjects.science >= 85 ? 'font-bold text-blue-600' : 'font-medium'}`}>
                          {record.subjects.science}
                        </td>
                        <td className="py-3.5 px-3 text-center font-medium">{record.subjects.civic}</td>
                        <td className="py-3.5 px-3 text-center font-medium">{record.subjects.econ}</td>
                        <td className="py-3.5 px-3 text-center font-mono font-semibold">{record.termTotal}</td>
                        <td className="py-3.5 px-3 text-center">
                          <span className="font-semibold text-green-600">{record.average}%</span>
                        </td>
                        <td className="py-3.5 px-3 text-center">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold ${
                            record.rank.startsWith('1st') ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'
                          }`}>
                            {record.rank}
                          </span>
                        </td>
                        <td className="py-3.5 px-3">
                          <span className={`${record.remarksColor} font-semibold text-xs`}>{record.remarks}</span>
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full ${record.statusColor} text-xs font-semibold`}>
                            {record.status.includes('Approved') ? (
                              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                              </svg>
                            ) : (
                              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                              </svg>
                            )}
                            {record.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button className="p-1.5 rounded-lg text-gray-600 hover:text-blue-600 hover:bg-gray-100 transition-colors">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z" />
                            </svg>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Table Pagination */}
              <div className="px-6 py-4 bg-gray-50 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-gray-600">
                <div className="flex items-center gap-2">
                  <span>Showing <strong className="text-gray-900">1 - 4</strong> of 1,452 Students</span>
                  <span className="w-1 h-1 rounded-full bg-gray-400"></span>
                  <span className="text-green-600 font-medium">32 Class Broadsheets Active</span>
                </div>
                <div className="flex items-center gap-1">
                  <button className="px-2.5 py-1 rounded bg-white text-gray-900 text-xs hover:bg-gray-100 transition-colors disabled:opacity-50" disabled>
                    Previous
                  </button>
                  <button className="px-2.5 py-1 rounded bg-blue-600 text-white text-xs">1</button>
                  <button className="px-2.5 py-1 rounded bg-white text-gray-900 text-xs hover:bg-gray-100 transition-colors">2</button>
                  <button className="px-2.5 py-1 rounded bg-white text-gray-900 text-xs hover:bg-gray-100 transition-colors">3</button>
                  <span className="px-1 text-gray-400">...</span>
                  <button className="px-2.5 py-1 rounded bg-white text-gray-900 text-xs hover:bg-gray-100 transition-colors">36</button>
                  <button className="px-2.5 py-1 rounded bg-white text-gray-900 text-xs hover:bg-gray-100 transition-colors">
                    Next
                  </button>
                </div>
              </div>
            </div>

            {/* Operational Command Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Card 1: Report Card Publishing */}
              <div className="p-6 rounded-xl bg-white shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between space-y-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-lg bg-gray-100 text-blue-600 flex items-center justify-center shrink-0">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                    </svg>
                  </div>
                  <div className="flex flex-col">
                    <h3 className="text-base font-bold text-gray-900">Publish Term Report Cards</h3>
                    <p className="text-xs text-gray-600 mt-1">
                      Dispatch digital student e-dossiers with QR verification to parents via SMS and secure student portal accounts.
                    </p>
                  </div>
                </div>
                <div className="pt-2">
                  <button className="w-full py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm transition-colors flex items-center justify-center gap-2">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                    </svg>
                    <span>Publish Term Report Cards</span>
                  </button>
                </div>
              </div>

              {/* Card 2: Lock Assessment Ledger */}
              <div className="p-6 rounded-xl bg-white shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between space-y-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-lg bg-orange-100 text-orange-600 flex items-center justify-center shrink-0">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                  </div>
                  <div className="flex flex-col">
                    <h3 className="text-base font-bold text-gray-900">Lock Assessment Ledger</h3>
                    <p className="text-xs text-gray-600 mt-1">
                      Freeze score adjustments for Term 2. Subject teachers will require supervisory OTP override for post-lock edits.
                    </p>
                  </div>
                </div>
                <div className="pt-2">
                  <button className="w-full py-2.5 px-4 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-900 text-sm transition-colors flex items-center justify-center gap-2">
                    <svg className="w-4 h-4 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                    </svg>
                    <span>Lock Assessment Ledger</span>
                  </button>
                </div>
              </div>

              {/* Card 3: Grade Moderation */}
              <div className="p-6 rounded-xl bg-white shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between space-y-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-lg bg-green-100 text-green-600 flex items-center justify-center shrink-0">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                    </svg>
                  </div>
                  <div className="flex flex-col">
                    <h3 className="text-base font-bold text-gray-900">Grade Moderation Committee</h3>
                    <p className="text-xs text-gray-600 mt-1">
                      Standardize subject mark bell-curves, review border scores (49% to 50%), and calibrate WAEC/BECE predictive indices.
                    </p>
                  </div>
                </div>
                <div className="pt-2">
                  <button className="w-full py-2.5 px-4 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-900 text-sm transition-colors flex items-center justify-center gap-2">
                    <svg className="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
                    </svg>
                    <span>Open Moderation Studio</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Bottom Ecosystem Navigation & Offline Verification Banner */}
            <div className="rounded-xl bg-gradient-to-r from-blue-600 to-blue-700 p-6 text-white shadow-md flex flex-col lg:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-white/10 backdrop-blur-md flex items-center justify-center shrink-0">
                  <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4m0 5c0 2.21-3.582 4-8 4s-8-1.79-8-4" />
                  </svg>
                </div>
                <div className="flex flex-col">
                  <span className="text-base font-bold leading-tight">SQLite Local Storage Synced</span>
                  <p className="text-xs text-white/80 mt-0.5">
                    Term 2 Broadsheets cryptographically mirrored locally. Complete offline resilience for power and connectivity drops.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/10 backdrop-blur-sm text-xs">
                  <span className="w-2 h-2 rounded-full bg-green-400 animate-ping"></span>
                  <span className="font-mono text-xs">SYNC SECURE (0.42s)</span>
                </div>
                <button className="px-4 py-2 rounded-lg bg-white text-blue-600 hover:bg-gray-100 text-xs transition-colors font-bold shadow-sm">
                  Backup Ledger (.sql)
                </button>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}
