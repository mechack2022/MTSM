import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Sidebar } from '@/components/layout/Sidebar'
import { useAuth } from '@/store'
import { useCurrentSchool } from '@/hooks/use-schools'
import { CurrentSessionText } from '@/components/academic/CurrentSessionText'

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

interface ConductRecord {
  id: string
  date: string
  timeContext: string
  studentName: string
  studentInitials: string
  admissionNumber: string
  classArm: string
  categoryType: string
  categoryColor: string
  categoryLabel: string
  narrative: string
  description: string
  reportedBy: string
  reporterRole: string
  action: string
  actionStatus: string
  actionColor: string
}

// ============================================================================
// DUMMY DATA
// ============================================================================

const dummyConductRecords: ConductRecord[] = [
  {
    id: '1',
    date: 'Today, 08:15 AM',
    timeContext: 'Morning Roll Call',
    studentName: 'Chidera Eze',
    studentInitials: 'CE',
    admissionNumber: 'SSS-2024-091',
    classArm: 'SSS 1 Commercial',
    categoryType: 'infraction',
    categoryColor: 'bg-orange-100 text-orange-700',
    categoryLabel: 'INFRACTION • LEVEL 1',
    narrative: 'Lateness & Uniform Irregularity',
    description:
      'Missed morning devotions assembly twice; non-regulation footwear reported by assembly prefects.',
    reportedBy: 'Mr. O. Adeleke',
    reporterRole: 'Discipline Committee / Teacher',
    action: '1-hr Library Duty + SMS Sent',
    actionStatus: 'Status: In Progress',
    actionColor: 'text-orange-600',
  },
  {
    id: '2',
    date: 'Yesterday, 02:40 PM',
    timeContext: 'Term 2 STEM Awards',
    studentName: 'Bassey Emmanuel Okon',
    studentInitials: 'BO',
    admissionNumber: 'SSS-2024-072',
    classArm: 'SSS 2 Science A',
    categoryType: 'commendation',
    categoryColor: 'bg-green-100 text-green-700',
    categoryLabel: 'HONOR COMMENDATION',
    narrative: 'National Math Olympiad (1st Place)',
    description:
      'Secured gold trophy representing Federal Capital Territory in National Mathematical Centre competitions.',
    reportedBy: 'Dr. Ngozi Nwosu',
    reporterRole: 'Head of Sciences (HOD)',
    action: '+50 Merit Points & Plaque',
    actionStatus: 'Status: Recorded & Dispatched',
    actionColor: 'text-green-600',
  },
  {
    id: '3',
    date: '18 Feb 2025, 11:20 AM',
    timeContext: 'Primary Tier Inspection',
    studentName: 'Samuel E. Bassey',
    studentInitials: 'SB',
    admissionNumber: 'PRI-2022-042',
    classArm: 'Basic 4 Emerald',
    categoryType: 'merit',
    categoryColor: 'bg-green-100 text-green-700',
    categoryLabel: 'PEER MERIT AWARD',
    narrative: 'Outstanding Peer Mentorship',
    description:
      'Volunteered daily as reading buddy for junior transition pupils in Basic 1 English literacy sessions.',
    reportedBy: 'Mrs. K. Ibrahim',
    reporterRole: 'Class Lead Teacher',
    action: '+20 Merits & Star Badge',
    actionStatus: 'Status: Recorded & Synced',
    actionColor: 'text-green-600',
  },
  {
    id: '4',
    date: '17 Feb 2025, 01:15 PM',
    timeContext: 'Guidance Intake Referral',
    studentName: 'Farouk Abdullahi',
    studentInitials: 'FA',
    admissionNumber: 'JSS-2025-104',
    classArm: 'JSS 1 Pre-Vocational',
    categoryType: 'counseling',
    categoryColor: 'bg-blue-100 text-blue-700',
    categoryLabel: 'COUNSELING DOSSIER',
    narrative: 'Classroom Attention & Restlessness',
    description:
      'Noticed abrupt shifts in focus and fatigue during afternoon curriculum blocks. Non-punitive counseling requested.',
    reportedBy: 'Mallam U. Garba',
    reporterRole: 'Form Tutor & Prefect Advisor',
    action: 'Mrs. Alabi Consultation (Thurs)',
    actionStatus: 'Status: Active Session Active',
    actionColor: 'text-blue-600',
  },
]

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export default function DisciplineBehaviorPage() {
  const navigate = useNavigate()
  const { data: school, isLoading } = useCurrentSchool()
  const { user } = useAuth()
  const [selectedTier, setSelectedTier] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')

  if (isLoading) {
    return (
      <div className="flex h-screen">
        <Sidebar />
        <div className="flex-1 ml-72 flex items-center justify-center">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Loading...</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar />

      <main className="flex-1 ml-72 overflow-y-auto">
        {/* Header */}
        <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-xl border-b border-gray-200">
          <div className="px-8 py-4 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-green-50 text-green-700 border border-green-200">
                <span className="w-2 h-2 rounded-full bg-green-600 animate-pulse"></span>
                <span className="text-xs font-bold tracking-wide uppercase">Online &amp; Synced</span>
              </div>
              <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-gray-100 text-gray-700">
                <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                <span className="text-xs font-semibold"><CurrentSessionText format="{session} Session • {term} ({week})" /></span>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-sm font-semibold text-gray-900">{user?.fullName}</span>
              <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center text-white text-sm font-semibold">
                {user?.fullName?.charAt(0) || 'U'}
              </div>
            </div>
          </div>
        </header>

        <div className="p-8 max-w-[1600px] mx-auto space-y-8">
          {/* Page Header */}
          <section className="flex flex-col xl:flex-row xl:items-end justify-between gap-6">
            <div className="flex flex-col max-w-3xl">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xs font-bold uppercase text-blue-600 tracking-widest">Student Management</span>
                <span className="text-gray-400">•</span>
                <span className="text-sm text-gray-600">6. Discipline &amp; Behavior Ledger</span>
                <span className="text-gray-400">•</span>
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-green-100/50 text-green-700 text-xs font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-600"></span>
                  ACTIVE TERM 2
                </span>
              </div>
              <h1 className="text-4xl font-extrabold text-gray-900 tracking-tight">
                Discipline, Conduct &amp; Student Guidance
              </h1>
              <p className="text-gray-600 mt-2">
                Track behavior infractions, merit points, prefect citations, guidance counseling dossiers, and parent
                intervention notices across all academic tiers.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold text-sm transition-all shadow-sm">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <span>Generate Conduct Broadsheet</span>
              </button>
              <button className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-green-600 hover:opacity-95 text-white font-semibold text-sm transition-all shadow-sm">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                </svg>
                <span>+ Award Merit</span>
              </button>
              <button className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:opacity-90 text-white font-semibold text-sm transition-all shadow-md">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3" />
                </svg>
                <span>+ Log Conduct Incident</span>
              </button>
            </div>
          </section>

          {/* KPI Cards */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Card 1: Active Conduct Flags */}
            <div className="p-6 rounded-xl bg-white shadow-sm border border-gray-200 flex flex-col justify-between hover:translate-y-[-2px] transition-transform">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-orange-600 tracking-wider">
                    Infraction Pipeline
                  </span>
                  <div className="w-10 h-10 rounded-lg bg-orange-100 flex items-center justify-center text-orange-600">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 21v-4m0 0V5a2 2 0 012-2h6.5l1 1H21l-3 6 3 6h-8.5l-1-1H5a2 2 0 00-2 2zm9-13.5V9" />
                    </svg>
                  </div>
                </div>
                <div className="mt-6">
                  <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-bold text-gray-900">12</span>
                    <span className="text-sm font-semibold text-orange-600">Active Flags</span>
                  </div>
                  <p className="text-sm text-gray-600 mt-1">8 minor conduct cases, 4 under guidance review</p>
                </div>
              </div>
              <div className="mt-6 flex items-center justify-between text-sm bg-gray-100 px-3 py-2 rounded-lg">
                <span className="text-gray-600">Resolution rate: 82%</span>
                <span className="text-orange-600 font-semibold">4 Escalated</span>
              </div>
            </div>

            {/* Card 2: Commendations & Merits */}
            <div className="p-6 rounded-xl bg-white shadow-sm border border-gray-200 flex flex-col justify-between hover:translate-y-[-2px] transition-transform">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-green-600 tracking-wider">
                    Positive Reinforcement
                  </span>
                  <div className="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center text-green-600">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
                    </svg>
                  </div>
                </div>
                <div className="mt-6">
                  <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-bold text-gray-900">428</span>
                    <span className="text-sm font-semibold text-green-600">Total Merits</span>
                  </div>
                  <p className="text-sm text-gray-600 mt-1">+24 awarded this week for leadership &amp; STEM</p>
                </div>
              </div>
              <div className="mt-6 flex items-center justify-between text-sm bg-gray-100 px-3 py-2 rounded-lg">
                <span className="text-gray-600">Weekly surge: +14.2%</span>
                <span className="text-green-600 font-semibold">32 Prefect Citations</span>
              </div>
            </div>

            {/* Card 3: Confidential Guidance */}
            <div className="p-6 rounded-xl bg-white shadow-sm border border-gray-200 flex flex-col justify-between hover:translate-y-[-2px] transition-transform">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-blue-600 tracking-wider">
                    Safeguarding &amp; Support
                  </span>
                  <div className="w-10 h-10 rounded-lg bg-gray-200 flex items-center justify-center text-blue-600">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                    </svg>
                  </div>
                </div>
                <div className="mt-6">
                  <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-bold text-gray-900">9</span>
                    <span className="text-sm font-semibold text-blue-600">Counseling Dossiers</span>
                  </div>
                  <p className="text-sm text-gray-600 mt-1">Confidential child safeguarding &amp; behavioral plans</p>
                </div>
              </div>
              <div className="mt-6 flex items-center justify-between text-sm bg-gray-100 px-3 py-2 rounded-lg">
                <span className="text-gray-600">5 Peer-to-Peer</span>
                <span className="text-blue-600 font-semibold">NDPA Encrypted</span>
              </div>
            </div>

            {/* Card 4: Good Standing Rate */}
            <div className="p-6 rounded-xl bg-white shadow-sm border border-gray-200 flex flex-col justify-between hover:translate-y-[-2px] transition-transform">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-gray-600 tracking-wider">Campus Standard</span>
                  <div className="w-10 h-10 rounded-lg bg-gray-200 flex items-center justify-center text-blue-600">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                    </svg>
                  </div>
                </div>
                <div className="mt-6">
                  <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-bold text-gray-900">98.2%</span>
                    <span className="text-sm font-semibold text-green-600">Good Standing</span>
                  </div>
                  <p className="text-sm text-gray-600 mt-1">1,402 of 1,428 students with zero citations</p>
                </div>
              </div>
              <div className="mt-6 flex items-center justify-between text-sm bg-gray-100 px-3 py-2 rounded-lg">
                <span className="text-gray-600">Campus Target: 97.5%</span>
                <span className="text-green-600 font-semibold">Exceeding (+0.7%)</span>
              </div>
            </div>
          </section>

          {/* Tier Filter Tabs */}
          <section className="bg-white rounded-xl p-3 shadow-sm border border-gray-200 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setSelectedTier('all')}
                className={`px-4 py-2 rounded-lg font-semibold text-sm transition-all ${
                  selectedTier === 'all' ? 'bg-blue-600 text-white' : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                All Tiers (Campus-wide)
              </button>
              <button
                onClick={() => setSelectedTier('early')}
                className={`px-4 py-2 rounded-lg font-semibold text-sm transition-all ${
                  selectedTier === 'early' ? 'bg-blue-600 text-white' : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                Early Years (Habits &amp; Social)
              </button>
              <button
                onClick={() => setSelectedTier('primary')}
                className={`px-4 py-2 rounded-lg font-semibold text-sm transition-all ${
                  selectedTier === 'primary' ? 'bg-blue-600 text-white' : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                Primary (Classroom Conduct)
              </button>
              <button
                onClick={() => setSelectedTier('jss')}
                className={`px-4 py-2 rounded-lg font-semibold text-sm transition-all ${
                  selectedTier === 'jss' ? 'bg-blue-600 text-white' : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                Junior Sec (UBE Rules &amp; Civics)
              </button>
              <button
                onClick={() => setSelectedTier('sss')}
                className={`px-4 py-2 rounded-lg font-semibold text-sm transition-all ${
                  selectedTier === 'sss' ? 'bg-blue-600 text-white' : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                Senior Sec (SSCE Code &amp; Prefects)
              </button>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex items-center">
                <svg className="absolute left-3 w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <input
                  type="text"
                  placeholder="Search student, adm no, or tag..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 pr-4 py-2 bg-gray-100 text-gray-900 placeholder:text-gray-500 rounded-lg text-sm outline-none w-56 lg:w-64 focus:bg-white focus:ring-2 focus:ring-blue-500 transition-all"
                />
              </div>
              <button className="p-2 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
                </svg>
              </button>
            </div>
          </section>

          {/* Main Table */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <div className="p-6 bg-gray-50 flex flex-wrap items-center justify-between gap-4 border-b border-gray-200">
              <div className="flex items-center gap-3">
                <span className="text-lg font-bold text-gray-900">Verified Student Conduct Feed</span>
                <span className="px-3 py-1 rounded-full bg-gray-200 text-gray-700 text-xs font-bold">
                  LIVE AUDIT LOG
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-600">Showing latest records for <CurrentSessionText format="{session} {term}" /></span>
                <button className="text-blue-600 hover:underline text-sm font-semibold ml-2 inline-flex items-center gap-1">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>{' '}
                  Refresh
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-gray-100 text-gray-700 text-xs font-bold uppercase tracking-wider">
                    <th className="py-4 px-6">Date &amp; Time</th>
                    <th className="py-4 px-6">Student &amp; Adm No</th>
                    <th className="py-4 px-6">Arm / Tier</th>
                    <th className="py-4 px-6">Category / Type</th>
                    <th className="py-4 px-6">Narrative &amp; Citation</th>
                    <th className="py-4 px-6">Reported By</th>
                    <th className="py-4 px-6">Sanction / Merit Action</th>
                    <th className="py-4 px-6 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="text-sm">
                  {dummyConductRecords.map((record, index) => (
                    <tr
                      key={record.id}
                      className={`hover:bg-gray-50 transition-colors border-b border-gray-100 ${
                        index % 2 === 1 ? 'bg-white' : 'bg-gray-50/30'
                      }`}
                    >
                      <td className="py-4 px-6 whitespace-nowrap">
                        <div className="text-sm font-semibold text-gray-900">{record.date}</div>
                        <div className="text-xs text-gray-600">{record.timeContext}</div>
                      </td>
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-3">
                          <div className={`w-8 h-8 rounded-full ${record.categoryType === 'commendation' || record.categoryType === 'merit' ? 'bg-green-100 text-green-700' : record.categoryType === 'counseling' ? 'bg-blue-100 text-blue-700' : 'bg-gray-200 text-gray-700'} flex items-center justify-center text-xs font-bold`}>
                            {record.studentInitials}
                          </div>
                          <div>
                            <div className="text-sm font-semibold text-gray-900">{record.studentName}</div>
                            <div className="text-sm text-gray-600">{record.admissionNumber}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-6 whitespace-nowrap">
                        <span className="px-2 py-1 rounded bg-gray-100 text-gray-700 text-xs font-bold">
                          {record.classArm}
                        </span>
                      </td>
                      <td className="py-4 px-6 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full ${record.categoryColor} text-xs font-bold`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${record.categoryType === 'infraction' ? 'bg-orange-600' : record.categoryType === 'commendation' || record.categoryType === 'merit' ? 'bg-green-600' : 'bg-blue-600'}`}></span>
                          {record.categoryLabel}
                        </span>
                      </td>
                      <td className="py-4 px-6 max-w-xs">
                        <div className={`font-semibold ${record.categoryType === 'commendation' || record.categoryType === 'merit' ? 'text-green-700' : record.categoryType === 'counseling' ? 'text-blue-700' : 'text-gray-900'}`}>
                          {record.narrative}
                        </div>
                        <div className="text-sm text-gray-600 line-clamp-2">{record.description}</div>
                      </td>
                      <td className="py-4 px-6 whitespace-nowrap">
                        <div className="text-sm text-gray-900">{record.reportedBy}</div>
                        <div className="text-xs text-gray-600">{record.reporterRole}</div>
                      </td>
                      <td className="py-4 px-6">
                        <div className={`inline-flex items-center gap-1 text-sm font-semibold ${record.actionColor}`}>
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            {record.categoryType === 'commendation' || record.categoryType === 'merit' ? (
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                            ) : record.categoryType === 'counseling' ? (
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                            ) : (
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                            )}
                          </svg>
                          <span>{record.action}</span>
                        </div>
                        <div className="text-xs text-gray-600">{record.actionStatus}</div>
                      </td>
                      <td className="py-4 px-6 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <button className="p-2 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 19a2 2 0 01-2-2V7a2 2 0 012-2h4l2 2h4a2 2 0 012 2v1M5 19h14a2 2 0 002-2v-5a2 2 0 00-2-2H9a2 2 0 00-2 2v5a2 2 0 01-2 2z" />
                            </svg>
                          </button>
                          {record.categoryType === 'infraction' ? (
                            <button className="p-2 rounded-lg bg-orange-100 text-orange-600 hover:opacity-90">
                              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                              </svg>
                            </button>
                          ) : record.categoryType === 'counseling' ? (
                            <button className="p-2 rounded-lg bg-blue-100 text-blue-600 hover:opacity-90">
                              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                              </svg>
                            </button>
                          ) : (
                            <button className="p-2 rounded-lg bg-green-100 text-green-600 hover:opacity-90">
                              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                              </svg>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="p-6 bg-gray-50 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-gray-200">
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <span>Showing 4 of 428 recorded ledger cases</span>
                <span>•</span>
                <span className="inline-flex items-center gap-1 text-green-600 font-semibold">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  Audited &amp; Timestamped
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button disabled className="px-3 py-2 rounded-lg bg-gray-100 text-gray-400 text-sm font-semibold">
                  Previous
                </button>
                <button className="w-8 h-8 rounded-lg bg-blue-600 text-white text-sm font-bold">1</button>
                <button className="w-8 h-8 rounded-lg bg-gray-100 text-gray-700 hover:bg-gray-200 text-sm">2</button>
                <button className="w-8 h-8 rounded-lg bg-gray-100 text-gray-700 hover:bg-gray-200 text-sm">3</button>
                <button className="px-3 py-2 rounded-lg bg-gray-100 text-gray-700 hover:bg-gray-200 text-sm font-semibold">
                  Next
                </button>
              </div>
            </div>
          </div>

          {/* Bottom Analytics Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Category Distribution */}
            <div className="p-6 rounded-xl bg-white shadow-sm border border-gray-200">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h3 className="text-lg font-bold text-gray-900">Category Distribution</h3>
                  <p className="text-sm text-gray-600">Term 2 Conduct Taxonomy</p>
                </div>
                <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 3.055A9.001 9.001 0 1020.945 13H11V3.055z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.488 9H15V3.512A9.025 9.025 0 0120.488 9z" />
                </svg>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="inline-flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-green-600"></span> Commendations / Merits
                  </span>
                  <span className="font-semibold text-gray-900">65% (286)</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="inline-flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-orange-600"></span> Minor Lateness &amp; Dress
                  </span>
                  <span className="font-semibold text-gray-900">22% (97)</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="inline-flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-600"></span> Counseling &amp; Welfare
                  </span>
                  <span className="font-semibold text-gray-900">13% (57)</span>
                </div>
              </div>

              <div className="mt-6 bg-gray-100 px-4 py-3 rounded-lg flex items-center justify-between text-sm text-gray-600">
                <span>Prefect Ledgers Verified</span>
                <span className="text-green-600 font-semibold">100% Up to date</span>
              </div>
            </div>

            {/* Safeguarding Protocol */}
            <div className="p-6 rounded-xl bg-white shadow-sm border border-gray-200">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-lg font-bold text-gray-900">Safeguarding &amp; Escalation</h3>
                  <p className="text-sm text-gray-600">Tier-based disciplinary framework</p>
                </div>
                <div className="w-9 h-9 rounded-lg bg-gray-200 flex items-center justify-center text-blue-600">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                </div>
              </div>

              <div className="space-y-3">
                <div className="p-3 rounded-lg bg-gray-50 flex items-start gap-3">
                  <div className="w-7 h-7 rounded-full bg-green-100 text-green-700 flex items-center justify-center text-xs font-bold">
                    1
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-gray-900">Tier 1: Prefect &amp; Form Tutor Notice</div>
                    <div className="text-sm text-gray-600 mt-0.5">
                      Verbal advisory and morning assembly reflection service.
                    </div>
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-gray-50 flex items-start gap-3">
                  <div className="w-7 h-7 rounded-full bg-orange-100 text-orange-700 flex items-center justify-center text-xs font-bold">
                    2
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-gray-900">Tier 2: Parent SMS Notification</div>
                    <div className="text-sm text-gray-600 mt-0.5">
                      Automated SMS dispatch to registered guardian phone.
                    </div>
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-gray-50 flex items-start gap-3">
                  <div className="w-7 h-7 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-xs font-bold">
                    3
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-gray-900">Tier 3: Guidance &amp; Counseling Board</div>
                    <div className="text-sm text-gray-600 mt-0.5">Formal case docket (NDPA confidential).</div>
                  </div>
                </div>
              </div>

              <button className="mt-4 w-full py-2.5 rounded-lg bg-gray-100 text-blue-600 text-sm font-semibold hover:bg-gray-200 transition-colors flex items-center justify-center gap-2">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <span>Review School Rules &amp; Sanctions Matrix</span>
              </button>
            </div>

            {/* House Points */}
            <div className="p-6 rounded-xl bg-white shadow-sm border border-gray-200">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-lg font-bold text-gray-900">House Points &amp; Merits</h3>
                  <p className="text-sm text-gray-600">Inter-house conduct standings</p>
                </div>
                <div className="w-9 h-9 rounded-lg bg-green-100 flex items-center justify-center text-green-600">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
                  </svg>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <div className="flex items-center justify-between text-sm font-semibold mb-1">
                    <span className="text-gray-900 flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-blue-600"></span> Blue House (Lugard)
                    </span>
                    <span className="text-blue-600 font-bold">1,240 pts</span>
                  </div>
                  <div className="w-full bg-gray-200 h-2 rounded-full overflow-hidden">
                    <div className="bg-blue-600 h-full rounded-full" style={{ width: '88%' }}></div>
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between text-sm font-semibold mb-1">
                    <span className="text-gray-900 flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-green-600"></span> Green House (Dan Fodio)
                    </span>
                    <span className="text-green-600 font-bold">1,180 pts</span>
                  </div>
                  <div className="w-full bg-gray-200 h-2 rounded-full overflow-hidden">
                    <div className="bg-green-600 h-full rounded-full" style={{ width: '82%' }}></div>
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between text-sm font-semibold mb-1">
                    <span className="text-gray-900 flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-yellow-600"></span> Yellow House (Moremi)
                    </span>
                    <span className="text-yellow-600 font-bold">1,020 pts</span>
                  </div>
                  <div className="w-full bg-gray-200 h-2 rounded-full overflow-hidden">
                    <div className="bg-yellow-600 h-full rounded-full" style={{ width: '71%' }}></div>
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between text-sm font-semibold mb-1">
                    <span className="text-gray-900 flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-red-600"></span> Red House (Queen Amina)
                    </span>
                    <span className="text-gray-600 font-bold">960 pts</span>
                  </div>
                  <div className="w-full bg-gray-200 h-2 rounded-full overflow-hidden">
                    <div className="bg-gray-500 h-full rounded-full" style={{ width: '65%' }}></div>
                  </div>
                </div>
              </div>

              <div className="mt-4 p-3 rounded-lg bg-gray-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
                  </svg>
                  <span className="text-sm font-semibold text-gray-900">Weekly Trophy Cup</span>
                </div>
                <span className="text-xs font-bold bg-green-600 text-white px-2 py-0.5 rounded-full">BLUE HOUSE</span>
              </div>
            </div>
          </div>

          {/* Bottom Navigation */}
          <div className="bg-gray-100 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="w-8 h-8 rounded-lg bg-gray-200 flex items-center justify-center text-gray-700">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 19a2 2 0 01-2-2V7a2 2 0 012-2h4l2 2h4a2 2 0 012 2v1M5 19h14a2 2 0 002-2v-5a2 2 0 00-2-2H9a2 2 0 00-2 2v5a2 2 0 01-2 2z" />
                </svg>
              </div>
              <div>
                <span className="text-sm font-bold text-gray-900 block">Student Management Sub-Modules</span>
                <p className="text-sm text-gray-600">Switch context without leaving the student records domain</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button onClick={() => navigate('/student-directory')} className="px-3 py-2 rounded-lg bg-white hover:bg-gray-50 text-gray-700 text-sm transition-colors">
                1. Profiles
              </button>
              <button onClick={() => navigate('/admissions-enrollment')} className="px-3 py-2 rounded-lg bg-white hover:bg-gray-50 text-gray-700 text-sm transition-colors">
                2. Admissions
              </button>
              <button onClick={() => navigate('/student-attendance')} className="px-3 py-2 rounded-lg bg-white hover:bg-gray-50 text-gray-700 text-sm transition-colors">
                3. Attendance
              </button>
              <button onClick={() => navigate('/classes-sections')} className="px-3 py-2 rounded-lg bg-white hover:bg-gray-50 text-gray-700 text-sm transition-colors">
                4. Classes &amp; Arms
              </button>
              <button onClick={() => navigate('/academic-records-grades')} className="px-3 py-2 rounded-lg bg-white hover:bg-gray-50 text-gray-700 text-sm transition-colors">
                5. Academic Grades
              </button>
              <span className="px-3 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold">
                6. Discipline &amp; Behavior
              </span>
              <button onClick={() => navigate('/documents-ids')} className="px-3 py-2 rounded-lg bg-white hover:bg-gray-50 text-gray-700 text-sm transition-colors">
                7. IDs &amp; Documents
              </button>
              <a className="px-3 py-2 rounded-lg bg-white hover:bg-gray-50 text-gray-700 text-sm transition-colors">
                8. Import/Export
              </a>
            </div>
          </div>

          {/* Compliance Footer */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-6 py-6 border-t border-gray-200 text-sm text-gray-600">
            <div className="flex items-center gap-6">
              <div className="inline-flex items-center gap-2 text-green-600">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span className="font-semibold">NDPA 2023 Compliant</span>
              </div>
              <span>•</span>
              <span>Child Rights Act (2003) &amp; Confidential Behavioral Safeguarding Protocol Active</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-green-600"></span>
              <span>Local SQLite Store: Encrypted • Mirror Synchronized with Federal Ministry Standards</span>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
