import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Sidebar } from '@/components/layout/Sidebar'
import { useAuth } from '@/store'
import { useCurrentSchool } from '@/hooks/use-schools'
import { CurrentSessionText } from '@/components/academic/CurrentSessionText'

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

interface HouseDistribution {
  blue: number
  red: number
  green: number
  yellow: number
}

interface ClassArm {
  id: string
  name: string
  tier: string
  tierBadgeColor: string
  room: string
  icon: string
  iconColor: string
  formTeacher: string
  secondaryInfo: string
  secondaryLabel: string
  enrollment: {
    current: number
    max: number
    percentage: number
  }
  ratio: string
  slotsLeft: number | null
  isFull: boolean
  houseDistribution: HouseDistribution
  status: string
  statusIcon: string
}

interface UnassignedStudent {
  id: string
  name: string
  initials: string
  admissionId: string
  targetClass: string
  proposedArm: string
  proposedHouse: 'blue' | 'red' | 'green' | 'yellow'
}

// ============================================================================
// DUMMY DATA
// ============================================================================

const dummyClassArms: ClassArm[] = [
  {
    id: '1',
    name: 'Basic 4 — Emerald',
    tier: 'PRIMARY TIER',
    tierBadgeColor: 'bg-secondary-container text-on-secondary-container',
    room: 'Room P-102',
    icon: 'eco',
    iconColor: 'text-secondary',
    formTeacher: 'Mrs. Patience Okon',
    secondaryInfo: 'Samuel Bassey',
    secondaryLabel: 'Lead Prefect',
    enrollment: {
      current: 28,
      max: 30,
      percentage: 93.3,
    },
    ratio: '1:28',
    slotsLeft: 2,
    isFull: false,
    houseDistribution: { blue: 25, red: 25, green: 25, yellow: 25 },
    status: 'Timetable Active',
    statusIcon: 'check_circle',
  },
  {
    id: '2',
    name: 'SSS 2 — Science A',
    tier: 'SENIOR TIER • STEM',
    tierBadgeColor: 'bg-primary-fixed text-on-primary-fixed',
    room: 'Physics Lab S-204',
    icon: 'science',
    iconColor: 'text-primary',
    formTeacher: 'Mr. Chinedu Okafor',
    secondaryInfo: 'Pure Sciences (WAEC/NECO)',
    secondaryLabel: 'Subject Stream',
    enrollment: {
      current: 30,
      max: 30,
      percentage: 100,
    },
    ratio: '1:30',
    slotsLeft: null,
    isFull: true,
    houseDistribution: { blue: 27, red: 23, green: 27, yellow: 23 },
    status: 'Waitlist Active (3)',
    statusIcon: 'swap_horiz',
  },
  {
    id: '3',
    name: 'JSS 2 — Sapphire',
    tier: 'JUNIOR TIER',
    tierBadgeColor: 'bg-surface-container-highest text-on-surface',
    room: 'Class Block J-04',
    icon: 'diamond',
    iconColor: 'text-primary',
    formTeacher: 'Mr. Ibrahim Bello',
    secondaryInfo: 'Pre-Vocational / ICT Track',
    secondaryLabel: 'Curriculum Focus',
    enrollment: {
      current: 29,
      max: 30,
      percentage: 96.6,
    },
    ratio: '1:29',
    slotsLeft: 1,
    isFull: false,
    houseDistribution: { blue: 24, red: 28, green: 24, yellow: 24 },
    status: 'Full Continuous Assess.',
    statusIcon: 'verified',
  },
  {
    id: '4',
    name: 'Nursery 2 — Sunshine',
    tier: 'EARLY YEARS',
    tierBadgeColor: 'bg-tertiary-fixed text-on-tertiary-fixed-variant',
    room: 'Activity Wing B',
    icon: 'light_mode',
    iconColor: 'text-tertiary',
    formTeacher: 'Miss Grace Adebayo',
    secondaryInfo: 'Blessing Udoh',
    secondaryLabel: 'Assistant Nanny',
    enrollment: {
      current: 22,
      max: 25,
      percentage: 88,
    },
    ratio: '1:11 (Co-Taught)',
    slotsLeft: 3,
    isFull: false,
    houseDistribution: { blue: 27, red: 23, green: 27, yellow: 23 },
    status: 'Montessori Pod',
    statusIcon: 'mood',
  },
]

const dummyUnassignedStudents: UnassignedStudent[] = [
  {
    id: '1',
    name: 'Fatima Abdullahi',
    initials: 'FA',
    admissionId: 'ADM-2024-098',
    targetClass: 'Basic 4',
    proposedArm: 'Basic 4 Emerald',
    proposedHouse: 'blue',
  },
  {
    id: '2',
    name: 'Chukwuemeka Eze',
    initials: 'CE',
    admissionId: 'ADM-2024-104',
    targetClass: 'SSS 2',
    proposedArm: 'SSS 2 Science B',
    proposedHouse: 'red',
  },
  {
    id: '3',
    name: 'Amina Al-Hassan',
    initials: 'AA',
    admissionId: 'ADM-2024-112',
    targetClass: 'JSS 2',
    proposedArm: 'JSS 2 Sapphire',
    proposedHouse: 'green',
  },
  {
    id: '4',
    name: 'Oluwaseun Bakare',
    initials: 'OB',
    admissionId: 'ADM-2024-115',
    targetClass: 'Nursery 2',
    proposedArm: 'Nur 2 Sunshine',
    proposedHouse: 'yellow',
  },
  {
    id: '5',
    name: 'Khadijah Oladipo',
    initials: 'KO',
    admissionId: 'ADM-2024-118',
    targetClass: 'Basic 1',
    proposedArm: 'Basic 1 Gold',
    proposedHouse: 'blue',
  },
  {
    id: '6',
    name: 'David Nwachukwu',
    initials: 'DN',
    admissionId: 'ADM-2024-121',
    targetClass: 'SSS 1',
    proposedArm: 'SSS 1 Commercial',
    proposedHouse: 'red',
  },
]

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export default function ClassesSectionsPage() {
  const navigate = useNavigate()
  const { data: school, isLoading } = useCurrentSchool()
  const { user } = useAuth()
  const [selectedTier, setSelectedTier] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')

  const houseColors = {
    blue: 'bg-blue-600',
    red: 'bg-red-600',
    green: 'bg-green-600',
    yellow: 'bg-yellow-600',
  }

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

        <div className="p-8 max-w-[1440px] mx-auto space-y-8">
          {/* Breadcrumbs & Page Header */}
          <section className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
            <div className="flex flex-col">
              <div className="flex items-center gap-2 text-sm text-gray-600 mb-2">
                <button onClick={() => navigate('/student-directory')} className="hover:text-blue-600 transition-colors">
                  Student Management
                </button>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
                <span className="font-semibold text-gray-900">Classes &amp; Sections</span>
                <span className="inline-block w-1 h-1 rounded-full bg-gray-400 mx-1"></span>
                <span className="text-xs font-bold uppercase text-green-600 tracking-wider">Roster &amp; House Placement</span>
              </div>
              <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Classes &amp; Sections Allocation</h1>
              <p className="text-gray-600 mt-1">
                Organize learners into classroom arms, subject tracks, and institutional sports houses across the 4 educational tiers.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold text-sm transition-all shadow-sm">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3" />
                </svg>
                <span>Rebalance Class Quotas</span>
              </button>
              <button className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold text-sm transition-all shadow-sm">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
                <span>Download Arms Broadsheet</span>
              </button>
              <button className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm transition-all shadow-md">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
                </svg>
                <span>+ Bulk Arm Allocation</span>
              </button>
            </div>
          </section>

          {/* Key Metrics Grid */}
          <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6">
            {/* Card 1: Total Active Arms */}
            <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-200 hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <span className="text-xs font-bold uppercase text-gray-500 tracking-wider">Classroom Infrastructure</span>
                  <div className="text-4xl font-bold text-gray-900 mt-2">32</div>
                  <span className="text-lg font-semibold text-gray-900 mt-1 block">Total Active Arms</span>
                </div>
                <div className="w-11 h-11 rounded-lg bg-blue-100 flex items-center justify-center text-blue-600">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                  </svg>
                </div>
              </div>
              <div className="flex items-center justify-between text-sm text-gray-600 pt-3 border-t border-gray-200">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-600"></span>
                  4 Educational Tiers Configured
                </span>
                <span className="text-sm font-bold text-blue-600">100% Active</span>
              </div>
            </div>

            {/* Card 2: Average Arm Size */}
            <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-200 hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <span className="text-xs font-bold uppercase text-green-600 tracking-wider">Compliance Benchmark</span>
                  <div className="text-4xl font-bold text-gray-900 mt-2">29.8</div>
                  <span className="text-lg font-semibold text-gray-900 mt-1 block">Students / Arm</span>
                </div>
                <div className="w-11 h-11 rounded-lg bg-green-100 flex items-center justify-center text-green-600">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
              </div>
              <div className="flex items-center justify-between text-sm pt-3 border-t border-gray-200">
                <span className="text-gray-600">UBEC Benchmark: 1:30 Max</span>
                <span className="inline-flex items-center gap-1 text-green-600 text-sm font-bold">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  Compliant
                </span>
              </div>
            </div>

            {/* Card 3: Unassigned Learners */}
            <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-200 hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <span className="text-xs font-bold uppercase text-orange-600 tracking-wider">Action Needed</span>
                  <div className="text-4xl font-bold text-orange-700 mt-2">06</div>
                  <span className="text-lg font-semibold text-gray-900 mt-1 block">Unassigned Learners</span>
                </div>
                <div className="w-11 h-11 rounded-lg bg-orange-100 flex items-center justify-center text-orange-600">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                </div>
              </div>
              <div className="flex items-center justify-between text-sm text-gray-600 pt-3 border-t border-gray-200">
                <span>Fresh Intake 2024/25</span>
                <a href="#unassigned-drawer" className="text-sm font-bold text-orange-600 hover:underline inline-flex items-center gap-0.5">
                  Resolve Now
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </a>
              </div>
            </div>

            {/* Card 4: Sports Houses Balance */}
            <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-200 hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <span className="text-xs font-bold uppercase text-gray-500 tracking-wider">House System Parity</span>
                  <div className="text-4xl font-bold text-gray-900 mt-2">1,428</div>
                  <span className="text-lg font-semibold text-gray-900 mt-1 block">Total House Cadets</span>
                </div>
                <div className="w-11 h-11 rounded-lg bg-gray-200 flex items-center justify-center text-blue-600">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
                  </svg>
                </div>
              </div>
              <div className="grid grid-cols-4 gap-2 pt-3 border-t border-gray-200">
                <div className="flex flex-col bg-gray-100 py-2 rounded text-center">
                  <span className="text-blue-600 font-bold">358</span>
                  <span className="text-[10px] text-gray-600 uppercase font-semibold">Blue</span>
                </div>
                <div className="flex flex-col bg-gray-100 py-2 rounded text-center">
                  <span className="text-red-600 font-bold">356</span>
                  <span className="text-[10px] text-gray-600 uppercase font-semibold">Red</span>
                </div>
                <div className="flex flex-col bg-gray-100 py-2 rounded text-center">
                  <span className="text-green-600 font-bold">357</span>
                  <span className="text-[10px] text-gray-600 uppercase font-semibold">Green</span>
                </div>
                <div className="flex flex-col bg-gray-100 py-2 rounded text-center">
                  <span className="text-yellow-600 font-bold">357</span>
                  <span className="text-[10px] text-gray-600 uppercase font-semibold">Yellow</span>
                </div>
              </div>
            </div>
          </section>

          {/* Tier Filter Tabs Bar */}
          <section className="bg-white p-4 rounded-xl shadow-sm border border-gray-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-2 overflow-x-auto py-1">
              <button
                onClick={() => setSelectedTier('all')}
                className={`px-4 py-2 rounded-lg font-semibold text-sm whitespace-nowrap transition-colors ${
                  selectedTier === 'all'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                All Tiers (32 Arms)
              </button>
              <button
                onClick={() => setSelectedTier('early')}
                className={`px-4 py-2 rounded-lg font-semibold text-sm whitespace-nowrap transition-colors ${
                  selectedTier === 'early'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                Early Years (4 Pods)
              </button>
              <button
                onClick={() => setSelectedTier('primary')}
                className={`px-4 py-2 rounded-lg font-semibold text-sm whitespace-nowrap transition-colors ${
                  selectedTier === 'primary'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                Primary (12 Arms)
              </button>
              <button
                onClick={() => setSelectedTier('jss')}
                className={`px-4 py-2 rounded-lg font-semibold text-sm whitespace-nowrap transition-colors ${
                  selectedTier === 'jss'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                Junior Secondary (8 Arms)
              </button>
              <button
                onClick={() => setSelectedTier('sss')}
                className={`px-4 py-2 rounded-lg font-semibold text-sm whitespace-nowrap transition-colors ${
                  selectedTier === 'sss'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                Senior Secondary (8 Arms)
              </button>
            </div>

            <div className="flex items-center gap-3">
              <div className="relative flex-1 sm:w-64">
                <svg className="absolute left-3 top-2.5 w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <input
                  type="text"
                  placeholder="Filter arms, teachers, rooms..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-gray-100 pl-10 pr-4 py-2 rounded-lg text-gray-900 text-sm placeholder:text-gray-500 focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-500 transition-all"
                />
              </div>
              <div className="flex items-center bg-gray-100 rounded-lg p-1">
                <button
                  onClick={() => setViewMode('grid')}
                  className={`p-2 rounded ${viewMode === 'grid' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-600'}`}
                  title="Grid View"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 5a1 1 0 011-1h4a1 1 0 011 1v7a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM14 5a1 1 0 011-1h4a1 1 0 011 1v7a1 1 0 01-1 1h-4a1 1 0 01-1-1V5zM4 16a1 1 0 011-1h4a1 1 0 011 1v3a1 1 0 01-1 1H5a1 1 0 01-1-1v-3zM14 16a1 1 0 011-1h4a1 1 0 011 1v3a1 1 0 01-1 1h-4a1 1 0 01-1-1v-3z" />
                  </svg>
                </button>
                <button
                  onClick={() => setViewMode('list')}
                  className={`p-2 rounded ${viewMode === 'list' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-600'}`}
                  title="List View"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                  </svg>
                </button>
              </div>
            </div>
          </section>

          {/* Main Content: Class Arms Grid + Unassigned Queue */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Column: Active Class Arms Grid */}
            <section className="lg:col-span-8 flex flex-col gap-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="text-lg font-semibold text-gray-900">Featured Classroom Arms</span>
                  <span className="px-2.5 py-1 rounded-full bg-gray-200 text-gray-700 text-xs font-bold">
                    Showing 4 of 32 Arms
                  </span>
                </div>
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <span>Sort by:</span>
                  <button className="font-semibold text-blue-600 inline-flex items-center gap-1">
                    Enrollment Capacity
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {dummyClassArms.map((arm) => (
                  <div
                    key={arm.id}
                    className="bg-white rounded-xl p-6 shadow-sm border border-gray-200 hover:shadow-md transition-all duration-200 flex flex-col justify-between group"
                  >
                    <div>
                      <div className="flex items-start justify-between mb-4">
                        <div>
                          <div className="flex items-center gap-2 mb-2">
                            <span className={`px-2 py-0.5 rounded text-xs font-bold uppercase ${arm.tierBadgeColor}`}>
                              {arm.tier}
                            </span>
                            <span className="text-sm text-gray-600">{arm.room}</span>
                          </div>
                          <h3 className="text-lg font-semibold text-gray-900 group-hover:text-blue-600 transition-colors">
                            {arm.name}
                          </h3>
                        </div>
                        <div className={`w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center ${arm.iconColor}`}>
                          <span className="material-symbols-outlined text-[22px]">{arm.icon}</span>
                        </div>
                      </div>

                      {/* Teacher & Secondary Info */}
                      <div className="bg-gray-50 rounded-lg p-3 mb-4 flex flex-col gap-2">
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-gray-600 flex items-center gap-1.5">
                            <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                            </svg>
                            {arm.secondaryLabel === 'Lead Prefect' || arm.secondaryLabel === 'Assistant Nanny' ? 'Form Teacher' : 'Form Tutor'}:
                          </span>
                          <span className="font-semibold text-gray-900">{arm.formTeacher}</span>
                        </div>
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-gray-600 flex items-center gap-1.5">
                            <svg className="w-4 h-4 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                            </svg>
                            {arm.secondaryLabel}:
                          </span>
                          <span className="font-medium text-gray-900 text-right">{arm.secondaryInfo}</span>
                        </div>
                      </div>

                      {/* Capacity Bar */}
                      <div className="flex flex-col gap-2 mb-4">
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-gray-600">Class Enrollment</span>
                          <span className={`font-semibold ${arm.isFull ? 'text-red-600' : 'text-gray-900'}`}>
                            {arm.enrollment.current} / {arm.enrollment.max} {arm.tier.includes('EARLY') ? 'Toddlers' : 'Pupils'}{' '}
                            <span className={arm.isFull ? 'text-red-600' : 'text-green-600'}>
                              ({arm.enrollment.percentage.toFixed(0)}%{arm.isFull ? ' Full' : ''})
                            </span>
                          </span>
                        </div>
                        <div className="w-full bg-gray-200 h-2 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              arm.isFull ? 'bg-red-600' : arm.enrollment.percentage > 95 ? 'bg-blue-600' : 'bg-green-600'
                            }`}
                            style={{ width: `${arm.enrollment.percentage}%` }}
                          ></div>
                        </div>
                        <div className="flex items-center justify-between text-xs text-gray-600 mt-0.5">
                          <span>
                            Teacher-Pupil Ratio: <strong>{arm.ratio}</strong>
                          </span>
                          {arm.isFull ? (
                            <span className="text-red-600 font-bold inline-flex items-center gap-1">
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                              </svg>
                              Cap Reached
                            </span>
                          ) : (
                            <span className="text-green-600 font-semibold">{arm.slotsLeft} Slot{arm.slotsLeft !== 1 ? 's' : ''} Left</span>
                          )}
                        </div>
                      </div>

                      {/* House Distribution */}
                      <div className="mb-4">
                        <span className="text-xs font-bold uppercase text-gray-500 block mb-2">House Distribution</span>
                        <div className="flex items-center gap-1 h-2 rounded-full overflow-hidden w-full bg-gray-200">
                          <div className={`${houseColors.blue} h-full`} style={{ width: `${arm.houseDistribution.blue}%` }} title={`Blue: ${Math.round(arm.enrollment.current * arm.houseDistribution.blue / 100)}`}></div>
                          <div className={`${houseColors.red} h-full`} style={{ width: `${arm.houseDistribution.red}%` }} title={`Red: ${Math.round(arm.enrollment.current * arm.houseDistribution.red / 100)}`}></div>
                          <div className={`${houseColors.green} h-full`} style={{ width: `${arm.houseDistribution.green}%` }} title={`Green: ${Math.round(arm.enrollment.current * arm.houseDistribution.green / 100)}`}></div>
                          <div className={`${houseColors.yellow} h-full`} style={{ width: `${arm.houseDistribution.yellow}%` }} title={`Yellow: ${Math.round(arm.enrollment.current * arm.houseDistribution.yellow / 100)}`}></div>
                        </div>
                      </div>
                    </div>

                    {/* Footer Action */}
                    <div className="pt-4 flex items-center justify-between border-t border-gray-200">
                      <span className="inline-flex items-center gap-1.5 text-sm text-gray-600">
                        <span className="material-symbols-outlined text-[16px] text-green-600">{arm.statusIcon}</span>
                        {arm.status}
                      </span>
                      <button className="px-4 py-2 rounded-lg bg-gray-100 hover:bg-blue-600 text-gray-700 hover:text-white font-semibold text-sm transition-colors inline-flex items-center gap-1.5">
                        <span>Manage Roster</span>
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                        </svg>
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Auto-Allocation Banner */}
              <div className="rounded-xl bg-gray-100 p-6 flex flex-col sm:flex-row items-center justify-between gap-6">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-full bg-blue-600 flex items-center justify-center text-white shadow-sm">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
                    </svg>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-lg font-semibold text-gray-900">Auto-Allocation Algorithm Ready</span>
                    <span className="text-sm text-gray-600">
                      Automatically balance gender ratio and sports house headcount when admitting new pupils.
                    </span>
                  </div>
                </div>
                <button className="px-4 py-2 rounded-lg bg-white hover:bg-gray-50 text-blue-600 font-bold text-sm whitespace-nowrap shadow-sm transition-colors">
                  Configure Rules
                </button>
              </div>
            </section>

            {/* Right Column: Unassigned Learners Queue */}
            <aside className="lg:col-span-4 flex flex-col gap-6" id="unassigned-drawer">
              <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-200">
                <div className="flex items-center justify-between pb-4 mb-4 border-b border-gray-200">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-orange-100 flex items-center justify-center text-orange-600">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-lg font-semibold text-gray-900">Unassigned Queue</span>
                      <span className="text-xs font-bold uppercase text-orange-600 tracking-wider">
                        6 Fresh Intake Students
                      </span>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-orange-100 text-orange-700 text-xs font-bold">
                    Pending Arm
                  </span>
                </div>
                <p className="text-sm text-gray-600 mb-6">
                  Click <strong className="text-gray-900">Assign</strong> to dispatch learners into active classroom arms and calculate optimal house distribution.
                </p>

                {/* Students List */}
                <div className="flex flex-col gap-3">
                  {dummyUnassignedStudents.map((student) => (
                    <div
                      key={student.id}
                      className="p-3 rounded-lg bg-gray-50 hover:bg-gray-100 transition-colors flex flex-col gap-2 group"
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-full bg-gray-300 flex items-center justify-center text-gray-700 text-sm font-bold">
                            {student.initials}
                          </div>
                          <div className="flex flex-col">
                            <span className="text-sm font-semibold text-gray-900">{student.name}</span>
                            <span className="text-xs text-gray-600">
                              {student.admissionId} • {student.targetClass}
                            </span>
                          </div>
                        </div>
                        <button className="px-3 py-1 rounded bg-blue-600 text-white text-xs font-bold uppercase hover:bg-blue-700 transition-colors">
                          Assign
                        </button>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-gray-600 pt-2 border-t border-gray-200">
                        <span>
                          Proposed: <strong className="text-gray-900">{student.proposedArm}</strong>
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          House: <span className={`w-2 h-2 rounded-full ${houseColors[student.proposedHouse]} inline-block`}></span>{' '}
                          {student.proposedHouse.charAt(0).toUpperCase() + student.proposedHouse.slice(1)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Auto-Assign Button */}
                <div className="mt-6 pt-4 flex flex-col gap-2 border-t border-gray-200">
                  <button className="w-full py-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm transition-colors flex items-center justify-center gap-2 shadow-sm">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                    <span>1-Click Auto-Assign All (6)</span>
                  </button>
                  <p className="text-xs text-gray-600 text-center">
                    Uses parity balancing across arms &amp; sports houses
                  </p>
                </div>
              </div>

              {/* Compliance Callout */}
              <div className="rounded-xl bg-white p-6 shadow-sm border border-gray-200 flex flex-col gap-3">
                <div className="flex items-center gap-2 text-green-600">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                  <span className="text-xs font-bold uppercase tracking-wider">Federal Ministry of Education Compliant</span>
                </div>
                <p className="text-sm text-gray-600">
                  All 32 class arms strictly preserve universal Basic Education Commission (UBEC) classroom space allowances and WAEC senior science subject quota guidelines.
                </p>
              </div>
            </aside>
          </div>

          {/* Bottom Navigation Bar */}
          <section className="mt-8 bg-white rounded-xl p-6 shadow-sm border border-gray-200 flex flex-col lg:flex-row items-center justify-between gap-6">
            <div className="flex flex-wrap items-center gap-4">
              <span className="text-xs font-bold uppercase text-gray-500 tracking-wider">Student Management Modules:</span>
              <div className="flex flex-wrap items-center gap-2">
                <button onClick={() => navigate('/student-directory')} className="px-3 py-1 rounded bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm transition-colors">
                  Directory
                </button>
                <button onClick={() => navigate('/admissions-enrollment')} className="px-3 py-1 rounded bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm transition-colors">
                  Admissions
                </button>
                <button onClick={() => navigate('/student-attendance')} className="px-3 py-1 rounded bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm transition-colors">
                  Attendance
                </button>
                <span className="px-3 py-1 rounded bg-blue-600 text-white text-sm font-semibold">
                  Classes &amp; Sections
                </span>
                <button onClick={() => navigate('/academic-records-grades')} className="px-3 py-1 rounded bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm transition-colors">
                  Grades
                </button>
                <button onClick={() => navigate('/discipline-behavior')} className="px-3 py-1 rounded bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm transition-colors">
                  Discipline
                </button>
                <button onClick={() => navigate('/documents-ids')} className="px-3 py-1 rounded bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm transition-colors">
                  ID Cards
                </button>
                <a className="px-3 py-1 rounded bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm transition-colors">
                  Import/Export
                </a>
              </div>
            </div>
            <div className="flex items-center gap-3 text-sm text-gray-600">
              <span className="inline-flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-green-600"></span>
                Campus SQLite Synchronized
              </span>
              <span className="text-gray-400">•</span>
              <span>Version 4.8.2-NG</span>
            </div>
          </section>
        </div>
      </main>
    </div>
  )
}
