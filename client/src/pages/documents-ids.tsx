import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Sidebar } from '@/components/layout/Sidebar'
import { useAuth } from '@/store'
import { useCurrentSchool } from '@/hooks/use-schools'
import { CurrentSessionText } from '@/components/academic/CurrentSessionText'

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

interface StudentDocument {
  id: string
  name: string
  registrationNumber: string
  photo: string
  classArm: string
  tier: string
  cardStatus: 'ready' | 'active' | 'queued'
  cardStatusLabel: string
  cardStatusColor: string
  photoCheck: string
  issuedDate: string
  selected: boolean
}

// ============================================================================
// DUMMY DATA
// ============================================================================

const dummyStudentDocuments: StudentDocument[] = [
  {
    id: '1',
    name: 'Samuel E. Bassey',
    registrationNumber: 'PRI-2022-042',
    photo: 'https://i.pravatar.cc/150?img=12',
    classArm: 'Basic 4 Emerald',
    tier: 'Primary Section',
    cardStatus: 'ready',
    cardStatusLabel: 'READY TO PRINT',
    cardStatusColor: 'bg-orange-100 text-orange-700',
    photoCheck: 'HD Verified',
    issuedDate: '2025-02-18',
    selected: true,
  },
  {
    id: '2',
    name: 'Bassey Emmanuel Okon',
    registrationNumber: 'SEC-2021-118',
    photo: 'https://i.pravatar.cc/150?img=13',
    classArm: 'SSS 2 Science A',
    tier: 'Senior Secondary',
    cardStatus: 'active',
    cardStatusLabel: 'ACTIVE / IN USE',
    cardStatusColor: 'bg-green-100 text-green-700',
    photoCheck: 'HD Verified',
    issuedDate: '2024-09-12',
    selected: false,
  },
  {
    id: '3',
    name: 'Amina Bello',
    registrationNumber: 'SEC-2023-089',
    photo: 'https://i.pravatar.cc/150?img=10',
    classArm: 'JSS 2 Sapphire',
    tier: 'Junior Secondary',
    cardStatus: 'active',
    cardStatusLabel: 'ACTIVE / IN USE',
    cardStatusColor: 'bg-green-100 text-green-700',
    photoCheck: 'HD Verified',
    issuedDate: '2024-09-18',
    selected: false,
  },
  {
    id: '4',
    name: 'Tariere Ebiama',
    registrationNumber: 'NUR-2024-015',
    photo: 'https://i.pravatar.cc/150?img=5',
    classArm: 'Nursery 1 Sunshine',
    tier: 'Early Years / ECCDE',
    cardStatus: 'queued',
    cardStatusLabel: 'QUEUED FOR PRINT',
    cardStatusColor: 'bg-gray-200 text-gray-700',
    photoCheck: 'HD Verified',
    issuedDate: 'Pending',
    selected: false,
  },
  {
    id: '5',
    name: 'Chidera Eze',
    registrationNumber: 'SEC-2022-204',
    photo: 'https://i.pravatar.cc/150?img=9',
    classArm: 'SSS 1 Commercial',
    tier: 'Senior Secondary',
    cardStatus: 'active',
    cardStatusLabel: 'ACTIVE / IN USE',
    cardStatusColor: 'bg-green-100 text-green-700',
    photoCheck: 'HD Verified',
    issuedDate: '2024-10-04',
    selected: false,
  },
]

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export default function DocumentsIdsPage() {
  const navigate = useNavigate()
  const { data: school, isLoading } = useCurrentSchool()
  const { user } = useAuth()
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedTab, setSelectedTab] = useState('id-badges')
  const [students, setStudents] = useState(dummyStudentDocuments)

  const selectedStudent = students.find((s) => s.selected) || students[0]

  const handleRowClick = (id: string) => {
    setStudents(students.map((s) => ({ ...s, selected: s.id === id })))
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

        <div className="p-8 max-w-[1600px] mx-auto space-y-8">
          {/* Page Header */}
          <section className="flex flex-col xl:flex-row xl:items-end justify-between gap-6">
            <div className="flex flex-col gap-2 max-w-3xl">
              <div className="flex items-center flex-wrap gap-2 mb-1">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gray-100 text-gray-700 text-sm">
                  <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                  </svg>
                  <span className="font-semibold">Student Management</span>
                </div>
                <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-100 text-blue-700 text-sm font-semibold">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-600"></span>
                  <span>7. Documents &amp; IDs • Smart ID Cards &amp; Transcripts</span>
                </div>
                <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
                <span className="text-sm text-gray-600">NDPA Compliant</span>
              </div>
              <h1 className="text-4xl font-bold text-gray-900 tracking-tight">
                Documents, Certifications &amp; Smart ID Studio
              </h1>
              <p className="text-gray-600">
                Generate encrypted QR smart student ID cards, official admission letters, termly transcripts, BECE/WAEC exam clearance slips, and transfer certificates.
              </p>
            </div>

            <div className="flex items-center flex-wrap gap-3">
              <button className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold text-sm transition-colors shadow-sm">
                <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path d="M12 14l9-5-9-5-9 5 9 5z" />
                  <path d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 14l9-5-9-5-9 5 9 5zm0 0l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14zm-4 6v-7.5l4-2.222" />
                </svg>
                <span>Generate Admission Letters</span>
              </button>
              <button className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold text-sm transition-colors shadow-sm">
                <svg className="w-5 h-5 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <span>Issue Official Transcript</span>
              </button>
              <button className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm transition-all shadow-md hover:shadow-lg">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                </svg>
                <span>+ Batch Print ID Cards</span>
              </button>
            </div>
          </section>

          {/* Metrics Grid */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Metric 1: Smart IDs */}
            <div className="p-6 rounded-xl bg-white shadow-sm border border-gray-200 hover:shadow-md transition-shadow relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-24 h-24 bg-blue-50 rounded-bl-full pointer-events-none group-hover:scale-110 transition-transform"></div>
              <div className="relative flex items-center justify-between mb-3">
                <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center text-blue-600">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0m-5 8a2 2 0 100-4 2 2 0 000 4zm0 0c1.306 0 2.417.835 2.83 2M9 14a3.001 3.001 0 00-2.83 2M15 11h3m-3 4h2" />
                  </svg>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-bold px-2 py-1 rounded-full bg-green-100 text-green-700">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-600"></span> 97.5% Coverage
                </span>
              </div>
              <div className="relative">
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-bold text-gray-900">1,392</span>
                  <span className="text-sm text-gray-600 font-medium">/ 1,428 Active</span>
                </div>
                <p className="text-sm font-semibold text-gray-900 mt-1">Smart IDs Issued</p>
                <div className="w-full bg-gray-200 h-1.5 rounded-full overflow-hidden mt-3">
                  <div className="bg-blue-600 h-full rounded-full" style={{ width: '97.5%' }}></div>
                </div>
                <span className="text-xs text-gray-600 block mt-2">Encrypted QR &amp; Barcode Ready</span>
              </div>
            </div>

            {/* Metric 2: Pending Print */}
            <div className="p-6 rounded-xl bg-white shadow-sm border border-gray-200 hover:shadow-md transition-shadow relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-24 h-24 bg-orange-50 rounded-bl-full pointer-events-none group-hover:scale-110 transition-transform"></div>
              <div className="relative flex items-center justify-between mb-3">
                <div className="w-10 h-10 rounded-lg bg-orange-100 flex items-center justify-center text-orange-600">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-bold px-2 py-1 rounded-full bg-orange-100 text-orange-700">
                  BATCH QUEUED
                </span>
              </div>
              <div className="relative">
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-bold text-gray-900">36</span>
                  <span className="text-sm text-orange-600 font-semibold">Cards Pending</span>
                </div>
                <p className="text-sm font-semibold text-gray-900 mt-1">Pending Card Printing</p>
                <div className="w-full bg-gray-200 h-1.5 rounded-full overflow-hidden mt-3">
                  <div className="bg-orange-600 h-full rounded-full" style={{ width: '32%' }}></div>
                </div>
                <span className="text-xs text-gray-600 block mt-2">Fresh Intakes &amp; Replacements</span>
              </div>
            </div>

            {/* Metric 3: Transcripts */}
            <div className="p-6 rounded-xl bg-white shadow-sm border border-gray-200 hover:shadow-md transition-shadow relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-24 h-24 bg-green-50 rounded-bl-full pointer-events-none group-hover:scale-110 transition-transform"></div>
              <div className="relative flex items-center justify-between mb-3">
                <div className="w-10 h-10 rounded-lg bg-green-100 flex items-center justify-center text-green-600">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-bold px-2 py-1 rounded-full bg-gray-100 text-gray-700">
                  Term 2 (2024/25)
                </span>
              </div>
              <div className="relative">
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-bold text-gray-900">48</span>
                  <span className="text-sm text-green-600 font-semibold">Completed</span>
                </div>
                <p className="text-sm font-semibold text-gray-900 mt-1">Transcripts Generated</p>
                <div className="w-full bg-gray-200 h-1.5 rounded-full overflow-hidden mt-3">
                  <div className="bg-green-600 h-full rounded-full" style={{ width: '78%' }}></div>
                </div>
                <span className="text-xs text-gray-600 block mt-2">Digitally Signed &amp; Red-Wax Sealed</span>
              </div>
            </div>

            {/* Metric 4: Transfer Certificates */}
            <div className="p-6 rounded-xl bg-white shadow-sm border border-gray-200 hover:shadow-md transition-shadow relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-24 h-24 bg-blue-50/50 rounded-bl-full pointer-events-none group-hover:scale-110 transition-transform"></div>
              <div className="relative flex items-center justify-between mb-3">
                <div className="w-10 h-10 rounded-lg bg-gray-200 flex items-center justify-center text-blue-600">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4" />
                  </svg>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-bold px-2 py-1 rounded-full bg-gray-100 text-gray-600">
                  SUBEB Verified
                </span>
              </div>
              <div className="relative">
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-bold text-gray-900">14</span>
                  <span className="text-sm text-gray-600 font-medium">Dispatched</span>
                </div>
                <p className="text-sm font-semibold text-gray-900 mt-1">Transfer Clearances</p>
                <div className="w-full bg-gray-200 h-1.5 rounded-full overflow-hidden mt-3">
                  <div className="bg-gray-500 h-full rounded-full" style={{ width: '100%' }}></div>
                </div>
                <span className="text-xs text-gray-600 block mt-2">Authorized Inter-State Exits</span>
              </div>
            </div>
          </section>

          {/* Document Category Tabs */}
          <section className="flex items-center gap-2 overflow-x-auto pb-2">
            <button
              onClick={() => setSelectedTab('id-badges')}
              className={`px-4 py-3 rounded-lg font-semibold text-sm whitespace-nowrap shadow-sm flex items-center gap-2 transition-colors ${
                selectedTab === 'id-badges'
                  ? 'bg-blue-600 text-white'
                  : 'bg-white text-gray-700 hover:bg-gray-100'
              }`}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0m-5 8a2 2 0 100-4 2 2 0 000 4zm0 0c1.306 0 2.417.835 2.83 2M9 14a3.001 3.001 0 00-2.83 2M15 11h3m-3 4h2" />
              </svg>
              <span>Student Smart ID Badges</span>
              {selectedTab === 'id-badges' && <span className="w-2 h-2 rounded-full bg-white"></span>}
            </button>
            <button
              onClick={() => setSelectedTab('admission-letters')}
              className={`px-4 py-3 rounded-lg font-semibold text-sm whitespace-nowrap shadow-sm flex items-center gap-2 transition-colors ${
                selectedTab === 'admission-letters'
                  ? 'bg-blue-600 text-white'
                  : 'bg-white text-gray-700 hover:bg-gray-100'
              }`}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
              <span>Official Admission Letters</span>
              <span className="text-xs px-2 py-0.5 rounded bg-gray-200 text-gray-700">ECCDE / PRI / SEC</span>
            </button>
            <button
              onClick={() => setSelectedTab('transcripts')}
              className={`px-4 py-3 rounded-lg font-semibold text-sm whitespace-nowrap shadow-sm flex items-center gap-2 transition-colors ${
                selectedTab === 'transcripts'
                  ? 'bg-blue-600 text-white'
                  : 'bg-white text-gray-700 hover:bg-gray-100'
              }`}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <span>Academic Transcripts &amp; Records</span>
            </button>
            <button
              onClick={() => setSelectedTab('exam-slips')}
              className={`px-4 py-3 rounded-lg font-semibold text-sm whitespace-nowrap shadow-sm flex items-center gap-2 transition-colors ${
                selectedTab === 'exam-slips'
                  ? 'bg-blue-600 text-white'
                  : 'bg-white text-gray-700 hover:bg-gray-100'
              }`}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
              </svg>
              <span>WAEC / NECO / BECE Exam Slips</span>
            </button>
          </section>

          {/* Main Workspace: Preview + Table */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left: ID Card Preview (4 cols) */}
            <div className="lg:col-span-4 flex flex-col gap-6 sticky top-24">
              <div className="p-6 rounded-xl bg-white shadow-sm border border-gray-200">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                    <span className="text-lg font-semibold text-gray-900">Live Badge Preview</span>
                  </div>
                  <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-green-100 text-green-700 uppercase">
                    CR-80 PVC Format
                  </span>
                </div>
                <p className="text-sm text-gray-600 mb-6">
                  ISO 7810 format (85.60 × 53.98 mm) with embedded dynamic SHA-256 encrypted verification payload.
                </p>

                {/* PVC ID Card */}
                <div className="relative w-full max-w-sm mx-auto rounded-2xl overflow-hidden shadow-xl bg-gradient-to-b from-blue-700 via-blue-600 to-blue-900 text-white p-6 flex flex-col justify-between aspect-[1/1.55]">
                  {/* Background Pattern */}
                  <div className="absolute inset-0 opacity-10">
                    <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
                      <circle cx="100" cy="80" r="140" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 3" />
                      <circle cx="240" cy="300" r="160" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 5" />
                    </svg>
                  </div>

                  {/* Card Header */}
                  <div className="relative z-10 flex items-center justify-between pb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 rounded-full bg-white text-blue-600 flex items-center justify-center font-bold shadow-md">
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path d="M12 14l9-5-9-5-9 5 9 5z" />
                          <path d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 14l9-5-9-5-9 5 9 5zm0 0l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14zm-4 6v-7.5l4-2.222" />
                        </svg>
                      </div>
                      <div className="flex flex-col">
                        <span className="text-sm leading-tight font-bold tracking-tight uppercase">
                          {school?.name?.split(' ')[0] || 'Kingsway'} Academy
                        </span>
                        <span className="text-[9px] text-blue-200 uppercase tracking-wider">
                          Federal Capital Territory, Abuja
                        </span>
                      </div>
                    </div>
                    {/* Chip */}
                    <div className="w-8 h-6 rounded bg-gradient-to-tr from-yellow-300 via-yellow-100 to-yellow-400 shadow-inner flex items-center justify-center">
                      <div className="w-5 h-3.5 border border-yellow-600/40 rounded-sm"></div>
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="relative z-10 flex flex-col items-center my-auto">
                    {/* Photo */}
                    <div className="relative mb-3">
                      <div className="w-24 h-28 rounded-xl overflow-hidden shadow-lg bg-white p-1">
                        <img
                          src={selectedStudent.photo}
                          alt={selectedStudent.name}
                          className="w-full h-full object-cover rounded-lg"
                        />
                      </div>
                      <div className="absolute -bottom-1.5 -right-1.5 w-6 h-6 rounded-full bg-green-500 flex items-center justify-center text-white shadow-md">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                      </div>
                    </div>

                    {/* Name & Reg */}
                    <span className="text-lg text-center font-bold leading-tight">{selectedStudent.name}</span>
                    <span className="text-sm font-mono text-blue-200 font-semibold tracking-wider mt-1">
                      {selectedStudent.registrationNumber}
                    </span>

                    {/* Tier Badge */}
                    <div className="mt-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md text-xs font-semibold tracking-wide">
                      {selectedStudent.classArm}
                    </div>
                  </div>

                  {/* Bio Grid */}
                  <div className="relative z-10 bg-white/10 backdrop-blur-md rounded-xl p-3 text-xs grid grid-cols-3 gap-2 mb-2">
                    <div className="flex flex-col">
                      <span className="text-[9px] uppercase tracking-wider text-blue-200">DOB</span>
                      <span className="font-semibold">14 May 2015</span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[9px] uppercase tracking-wider text-blue-200">Blood Grp</span>
                      <span className="font-bold text-yellow-300">O+</span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[9px] uppercase tracking-wider text-blue-200">Emergency</span>
                      <span className="font-semibold truncate">+234 803 912</span>
                    </div>
                  </div>

                  {/* Footer: QR Code */}
                  <div className="relative z-10 flex items-center justify-between pt-1">
                    <div className="flex flex-col max-w-[170px]">
                      <div className="flex items-center gap-1 text-[10px]">
                        <svg className="w-3 h-3 text-green-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                        </svg>
                        <span className="font-bold uppercase tracking-wider">NDPA SECURE ID</span>
                      </div>
                      <span className="text-[8px] text-blue-200 leading-tight">
                        Scan for real-time digital credentials &amp; school record verification
                      </span>
                    </div>
                    <div className="w-12 h-12 bg-white rounded-lg p-1 shadow flex items-center justify-center">
                      <div className="w-full h-full bg-gray-900 rounded flex items-center justify-center text-white text-[8px] font-mono">
                        QR
                      </div>
                    </div>
                  </div>
                </div>

                {/* Controls */}
                <div className="mt-6 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-gray-600 text-sm">
                    <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                    <span>
                      Dynamic Data Binding: <strong>Active</strong>
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center text-gray-700 hover:bg-gray-200 transition-colors">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 0v3m0-3h3m-3 0H7" />
                      </svg>
                    </button>
                    <button className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center text-gray-700 hover:bg-gray-200 transition-colors">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                      </svg>
                    </button>
                    <button className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center text-blue-600 hover:bg-blue-600 hover:text-white transition-colors">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>

              {/* Specifications */}
              <div className="p-6 rounded-xl bg-gray-100 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-gray-900">Security Spec: PVC-CR80 Encrypted</span>
                  <span className="text-xs font-bold px-2 py-1 rounded bg-white text-green-600">256-Bit</span>
                </div>
                <p className="text-xs text-gray-600">
                  Compatible with zebra/fargo dual-sided card printers with UV security overlay and SUBEB centralized
                  accreditation barcode reading.
                </p>
                <div className="flex items-center gap-2 pt-1">
                  <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  <span className="text-sm font-medium text-gray-900">Automatic Cloud Ledger Backup Synchronized</span>
                </div>
              </div>
            </div>

            {/* Right: Table (8 cols) */}
            <div className="lg:col-span-8 flex flex-col gap-6">
              {/* Search & Filters */}
              <div className="p-6 rounded-xl bg-white shadow-sm border border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-2 flex-1 max-w-md">
                  <div className="relative w-full">
                    <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                    <input
                      type="text"
                      placeholder="Search by student name, admission number, or arm..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full pl-10 pr-4 py-2 rounded-lg bg-gray-100 text-gray-900 text-sm placeholder:text-gray-500 focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-500 transition-all"
                    />
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <button className="flex items-center gap-2 px-3 py-2 rounded-lg bg-gray-100 text-gray-700 text-sm hover:bg-gray-200 transition-colors">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
                    </svg>
                    <span>All Arms</span>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>
                  <button className="flex items-center gap-2 px-3 py-2 rounded-lg bg-gray-100 text-gray-700 text-sm hover:bg-gray-200 transition-colors">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                    </svg>
                    <span>Filter Status</span>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>
                  <button className="px-3 py-2 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm transition-colors flex items-center gap-2">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                    </svg>
                    <span>Export CSV</span>
                  </button>
                </div>
              </div>

              {/* Table */}
              <div className="rounded-xl bg-white shadow-sm border border-gray-200 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="bg-gray-100 text-gray-700 text-sm font-semibold">
                        <th className="py-4 px-4 w-10">
                          <input type="checkbox" className="rounded accent-blue-600 w-4 h-4" />
                        </th>
                        <th className="py-4 px-4">Student Name &amp; Reg No</th>
                        <th className="py-4 px-4">Class Tier &amp; Arm</th>
                        <th className="py-4 px-4">Card Status</th>
                        <th className="py-4 px-4">Photo Check</th>
                        <th className="py-4 px-4">Issued Date</th>
                        <th className="py-4 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="text-gray-900 text-sm">
                      {students.map((student) => (
                        <tr
                          key={student.id}
                          onClick={() => handleRowClick(student.id)}
                          className={`cursor-pointer hover:bg-gray-50 transition-colors ${
                            student.selected ? 'bg-blue-50' : ''
                          }`}
                        >
                          <td className="py-3 px-4">
                            <input
                              type="checkbox"
                              checked={student.selected}
                              onChange={() => handleRowClick(student.id)}
                              className="rounded accent-blue-600 w-4 h-4"
                            />
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-lg overflow-hidden bg-gray-200">
                                <img src={student.photo} alt={student.name} className="w-full h-full object-cover" />
                              </div>
                              <div className="flex flex-col">
                                <span className="font-bold text-gray-900">{student.name}</span>
                                <span className="text-sm text-blue-600 font-mono">{student.registrationNumber}</span>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex flex-col">
                              <span className="font-medium text-gray-900">{student.classArm}</span>
                              <span className="text-sm text-gray-600">{student.tier}</span>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${student.cardStatusColor}`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${student.cardStatus === 'ready' ? 'bg-orange-600 animate-pulse' : student.cardStatus === 'active' ? 'bg-green-600' : 'bg-gray-500'}`}></span>
                              {student.cardStatusLabel}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <span className="inline-flex items-center gap-1 text-green-600 text-sm font-semibold">
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                              </svg>
                              {student.photoCheck}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <span className="text-sm text-gray-600 font-mono">{student.issuedDate}</span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${student.cardStatus === 'ready' ? 'bg-blue-600 text-white hover:bg-blue-700' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}>
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                                </svg>
                              </button>
                              <button className="w-8 h-8 rounded-lg bg-gray-100 text-gray-700 flex items-center justify-center hover:bg-gray-200 transition-colors">
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                                </svg>
                              </button>
                              <button className="w-8 h-8 rounded-lg bg-gray-100 text-gray-700 flex items-center justify-center hover:bg-gray-200 transition-colors">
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

                {/* Pagination */}
                <div className="p-6 bg-gray-50 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-gray-600 text-sm border-t border-gray-200">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-gray-900">1 student selected</span>
                    <span>• Showing 1–5 of 1,428 enrolled students</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button className="px-3 py-1 rounded-lg bg-white text-gray-700 hover:bg-gray-100 font-semibold text-sm">
                      Previous
                    </button>
                    <button className="w-8 h-8 rounded-lg bg-blue-600 text-white font-semibold text-sm">1</button>
                    <button className="w-8 h-8 rounded-lg bg-white text-gray-700 hover:bg-gray-100 font-semibold text-sm">
                      2
                    </button>
                    <button className="w-8 h-8 rounded-lg bg-white text-gray-700 hover:bg-gray-100 font-semibold text-sm">
                      3
                    </button>
                    <span>...</span>
                    <button className="w-8 h-8 rounded-lg bg-white text-gray-700 hover:bg-gray-100 font-semibold text-sm">
                      286
                    </button>
                    <button className="px-3 py-1 rounded-lg bg-white text-gray-700 hover:bg-gray-100 font-semibold text-sm">
                      Next
                    </button>
                  </div>
                </div>
              </div>

              {/* Fast Action Banners */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Admission Letters */}
                <div className="p-6 rounded-xl bg-white shadow-sm border border-gray-200 flex items-start gap-6">
                  <div className="w-12 h-12 rounded-xl bg-blue-100 flex items-center justify-center text-blue-600">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                    </svg>
                  </div>
                  <div className="flex flex-col flex-1">
                    <span className="text-lg font-semibold text-gray-900">Offer &amp; Admission Letters</span>
                    <p className="text-sm text-gray-600 mt-1">
                      Generate authenticated acceptance letters with tuition schedules, medical forms, and custom school
                      crest watermark.
                    </p>
                    <div className="flex items-center gap-2 mt-4">
                      <button className="px-3 py-2 rounded-lg bg-gray-100 text-gray-700 text-sm font-semibold hover:bg-gray-200 transition-colors">
                        Choose Template
                      </button>
                      <button className="px-3 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors">
                        Batch Compile (84)
                      </button>
                    </div>
                  </div>
                </div>

                {/* Exam Slips */}
                <div className="p-6 rounded-xl bg-white shadow-sm border border-gray-200 flex items-start gap-6">
                  <div className="w-12 h-12 rounded-xl bg-green-100 flex items-center justify-center text-green-600">
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                    </svg>
                  </div>
                  <div className="flex flex-col flex-1">
                    <span className="text-lg font-semibold text-gray-900">External Exam Clearance Slips</span>
                    <p className="text-sm text-gray-600 mt-1">
                      WAEC, NECO &amp; BECE photo docket clearance cards with financial clearance verification stamp
                      and biometric index.
                    </p>
                    <div className="flex items-center gap-2 mt-4">
                      <button className="px-3 py-2 rounded-lg bg-gray-100 text-gray-700 text-sm font-semibold hover:bg-gray-200 transition-colors">
                        Verify Eligibility
                      </button>
                      <button className="px-3 py-2 rounded-lg bg-green-600 text-white text-sm font-semibold hover:opacity-90 transition-colors">
                        Print Exam Cards
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Connectivity Banner */}
          <section className="p-6 rounded-xl bg-white shadow-sm border border-gray-200 flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-6">
              <div className="w-10 h-10 rounded-lg bg-green-100 text-green-600 flex items-center justify-center">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4m0 5c0 2.21-3.582 4-8 4s-8-1.79-8-4" />
                </svg>
              </div>
              <div className="flex flex-col">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-gray-900">Local SQLite Smart Card Cache</span>
                  <span className="text-xs font-bold px-2 py-1 rounded-full bg-green-100 text-green-700 uppercase">
                    Zero Internet Latency
                  </span>
                </div>
                <span className="text-sm text-gray-600">
                  All 1,428 student biometric photo records, QR hashes, and blood group registries are cached locally.
                  PVC batch printing functions 100% offline.
                </span>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-gray-100 text-gray-700 text-sm">
                <span className="w-2 h-2 rounded-full bg-green-600 animate-pulse"></span>
                <span>Printer: Zebra ZC300 (USB Connected)</span>
              </div>
              <button className="px-4 py-2 rounded-lg bg-gray-100 text-gray-700 text-sm font-semibold hover:bg-gray-200 transition-colors flex items-center gap-2">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
                </svg>
                <span>Card Layout Studio Settings</span>
              </button>
            </div>
          </section>
        </div>
      </main>
    </div>
  )
}
