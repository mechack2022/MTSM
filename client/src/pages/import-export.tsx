import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Sidebar } from '@/components/layout/Sidebar'
import { useAuth } from '@/store'
import { useCurrentSchool } from '@/hooks/use-schools'
import { CurrentSessionText } from '@/components/academic/CurrentSessionText'

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

interface DataTransferLog {
  id: string
  timestamp: string
  operationType: string
  operationBadge: string
  operationColor: string
  dataset: string
  authorizedBy: string
  authorInitials: string
  records: string
  status: string
  receiptLabel: string
}

// ============================================================================
// DUMMY DATA
// ============================================================================

const dummyLogs: DataTransferLog[] = [
  {
    id: '1',
    timestamp: 'Today • 08:42 AM',
    operationType: 'Bulk Import',
    operationBadge: 'cloud_upload',
    operationColor: 'bg-blue-100 text-blue-700',
    dataset: 'JSS 1 Cohort 2024/2025 (Streams A-D)',
    authorizedBy: 'Taiwo Mashood',
    authorInitials: 'TM',
    records: '186 Learners',
    status: 'Complete 100%',
    receiptLabel: 'Manifest #ING-2024-0982',
  },
  {
    id: '2',
    timestamp: 'Today • 06:30 AM',
    operationType: 'SUBEB API Sync',
    operationBadge: 'sync',
    operationColor: 'bg-teal-100 text-teal-700',
    dataset: 'State Registry Harmonization FCT-ABJ',
    authorizedBy: 'Automated Cron Daemon',
    authorInitials: 'SYS',
    records: '1,428 Learners',
    status: 'Complete 100%',
    receiptLabel: 'Sync Hash: a89f01bc32e',
  },
  {
    id: '3',
    timestamp: 'Yesterday • 04:15 PM',
    operationType: 'Export Gazette',
    operationBadge: 'download',
    operationColor: 'bg-gray-100 text-gray-700',
    dataset: 'UBEC Term 1 Census Aggregate',
    authorizedBy: 'Taiwo Mashood',
    authorInitials: 'TM',
    records: '1,410 Learners',
    status: 'Complete 100%',
    receiptLabel: 'Export #UBEC-2024-Q1',
  },
  {
    id: '4',
    timestamp: '14 Oct 2024 • 11:20 AM',
    operationType: 'WAEC Porting',
    operationBadge: 'key',
    operationColor: 'bg-amber-100 text-amber-700',
    dataset: 'Senior Secondary (SSS 3) Biometric Port',
    authorizedBy: 'Taiwo Mashood',
    authorInitials: 'TM',
    records: '112 Candidates',
    status: 'Complete 100%',
    receiptLabel: 'WAEC Capsule #WEC-NG-24-9021',
  },
]

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export default function ImportExportPage() {
  const navigate = useNavigate()
  const { data: school, isLoading } = useCurrentSchool()
  const { user } = useAuth()
  const [selectedTier, setSelectedTier] = useState('primary')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [autoProvisionArms, setAutoProvisionArms] = useState(true)
  const [generatePasskeys, setGeneratePasskeys] = useState(true)
  const [verifyNIN, setVerifyNIN] = useState(true)

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0])
    }
  }

  const handleExport = (format: string) => {
    alert(`Downloading ${format}...`)
  }

  const handleIngest = () => {
    if (!selectedFile) {
      alert('Please select a file first')
      return
    }
    alert(`Processing ingestion for ${selectedFile.name}...`)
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
                <span className="font-semibold text-gray-900">Import / Export</span>
                <span className="inline-block w-1 h-1 rounded-full bg-gray-400 mx-1"></span>
                <span className="text-xs font-bold uppercase text-green-600 tracking-wider">CSV, Excel &amp; SUBEB Regulatory Porting</span>
              </div>
              <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Data Import &amp; Export Operations</h1>
              <p className="text-gray-600 mt-1 max-w-3xl">
                Bulk upload learner cohorts via standardized CSV/Excel templates, synchronize state SUBEB/UBEC registries, and export statutory reporting gazettes.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold text-sm transition-all shadow-sm">
                <svg className="w-5 h-5 text-teal-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                <span>SUBEB Registry Sync</span>
              </button>
              <button onClick={() => handleExport('Campus Master Roll (XLSX)')} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold text-sm transition-all shadow-sm">
                <svg className="w-5 h-5 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M3 14h18m-9-4v8m-7 0h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
                <span>Export Roster (Excel)</span>
              </button>
              <button className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm transition-all shadow-md">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v3m0 0v3m0-3h3m-3 0H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span>New Bulk Learner Import</span>
              </button>
            </div>
          </section>

          {/* Operational Pipeline Metrics Grid */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Card 1 */}
            <div className="p-6 rounded-xl bg-white shadow-sm border-b-4 border-teal-600 hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Processed Cohorts</span>
                  <div className="text-4xl font-bold text-gray-900 mt-1">1,428</div>
                </div>
                <div className="w-10 h-10 rounded-lg bg-teal-100 text-teal-600 flex items-center justify-center">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
                  </svg>
                </div>
              </div>
              <div className="flex items-center gap-2 text-teal-600 text-sm font-semibold">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span>0 Parsing Errors • Clean Roll</span>
              </div>
            </div>

            {/* Card 2 */}
            <div className="p-6 rounded-xl bg-white shadow-sm border-b-4 border-blue-600 hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Standardized Sheets</span>
                  <div className="text-4xl font-bold text-gray-900 mt-1">6 Specs</div>
                </div>
                <div className="w-10 h-10 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                </div>
              </div>
              <div className="flex items-center gap-2 text-gray-600 text-sm">
                <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
                <span>Nursery, Basic 1-6, JSS, SSS</span>
              </div>
            </div>

            {/* Card 3 */}
            <div className="p-6 rounded-xl bg-white shadow-sm border-b-4 border-amber-600 hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">SUBEB API Synchronization</span>
                  <div className="text-4xl font-bold text-gray-900 mt-1">99.4%</div>
                </div>
                <div className="w-10 h-10 rounded-lg bg-amber-100 text-amber-600 flex items-center justify-center">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                </div>
              </div>
              <div className="flex items-center gap-2 text-amber-600 text-sm font-semibold">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span>Today at 06:30 AM • FCT Board</span>
              </div>
            </div>

            {/* Card 4 */}
            <div className="p-6 rounded-xl bg-white shadow-sm border-b-4 border-gray-400 hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Statutory Gazettes</span>
                  <div className="text-4xl font-bold text-gray-900 mt-1">12 Audits</div>
                </div>
                <div className="w-10 h-10 rounded-lg bg-gray-200 text-gray-700 flex items-center justify-center">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                </div>
              </div>
              <div className="flex items-center gap-2 text-gray-600 text-sm">
                <svg className="w-4 h-4 text-teal-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
                <span>UBEC Census &amp; State Education</span>
              </div>
            </div>
          </section>

          {/* Dual Panel Operations Workspace */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-8">
            {/* Panel 1: Bulk Upload Wizard (7 Cols) */}
            <div className="xl:col-span-7 flex flex-col rounded-xl bg-white shadow-sm p-8">
              <div className="flex items-center justify-between pb-6 mb-6 border-b border-gray-200">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                    </svg>
                  </div>
                  <div className="flex flex-col">
                    <h2 className="text-lg font-semibold text-gray-900">Bulk CSV / Excel Upload Wizard</h2>
                    <span className="text-sm text-gray-600">Validated against National Curriculum and NIMC identity standards</span>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full bg-gray-100 text-blue-600 text-xs font-bold uppercase">v3.4 Importer</span>
              </div>

              {/* Step 1: Target Academic Tier */}
              <div className="flex flex-col gap-3 mb-6">
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-blue-600 text-white text-xs flex items-center justify-center font-bold">1</span>
                  <label className="text-sm font-semibold text-gray-900">Select Target Academic Tier &amp; Class Arm</label>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-1">
                  {[
                    { value: 'early_years', label: 'Early Years', sub: 'Crèche & KG' },
                    { value: 'primary', label: 'Primary Section', sub: 'Basic 1 to 6' },
                    { value: 'jss', label: 'Junior Secondary', sub: 'JSS 1 - JSS 3' },
                    { value: 'sss', label: 'Senior Secondary', sub: 'SSS 1 - SSS 3' },
                  ].map((tier) => (
                    <label key={tier.value} className="cursor-pointer">
                      <input
                        type="radio"
                        name="academic_tier"
                        value={tier.value}
                        checked={selectedTier === tier.value}
                        onChange={(e) => setSelectedTier(e.target.value)}
                        className="sr-only peer"
                      />
                      <div className="p-3 rounded-lg bg-gray-100 peer-checked:bg-blue-600 peer-checked:text-white text-gray-700 text-center transition-all hover:bg-gray-200 flex flex-col items-center">
                        <span className="text-sm font-semibold">{tier.label}</span>
                        <span className="text-xs opacity-80">{tier.sub}</span>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              {/* Step 2: Download Template */}
              <div className="flex flex-col gap-3 mb-6 bg-gray-50 p-6 rounded-xl">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-teal-600 text-white text-xs flex items-center justify-center font-bold">2</span>
                    <span className="text-sm font-semibold text-gray-900">Pre-Formatted Headers &amp; Mandatory Fields</span>
                  </div>
                  <span className="text-sm text-gray-600">Updated for <CurrentSessionText format="{session}" /> Session</span>
                </div>
                <p className="text-sm text-gray-600 mt-1">
                  Use the prescribed columns to avoid rejection: <code className="bg-gray-200 px-1.5 py-0.5 rounded text-blue-600 font-mono text-xs">Learner_NIN</code>, <code className="bg-gray-200 px-1.5 py-0.5 rounded text-blue-600 font-mono text-xs">State_Of_Origin</code>, <code className="bg-gray-200 px-1.5 py-0.5 rounded text-blue-600 font-mono text-xs">LGA</code>, <code className="bg-gray-200 px-1.5 py-0.5 rounded text-blue-600 font-mono text-xs">Emergency_Contact</code>.
                </p>
                <div className="flex flex-wrap items-center gap-2 mt-2">
                  <button onClick={() => alert('Downloading Primary Basic Template (.xlsx)')} className="flex items-center gap-2 px-4 py-2 rounded-lg bg-white hover:bg-gray-100 text-blue-600 text-sm font-semibold shadow-sm transition-colors">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                    </svg>
                    <span>Download Primary Basic Template (.xlsx)</span>
                  </button>
                  <button onClick={() => alert('Downloading Secondary JSS/SSS Template (.xlsx)')} className="flex items-center gap-2 px-4 py-2 rounded-lg bg-white hover:bg-gray-100 text-blue-600 text-sm font-semibold shadow-sm transition-colors">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                    </svg>
                    <span>Download Secondary JSS/SSS Template (.xlsx)</span>
                  </button>
                </div>
              </div>

              {/* Step 3: File Upload */}
              <div className="flex flex-col gap-3 mb-6">
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-blue-600 text-white text-xs flex items-center justify-center font-bold">3</span>
                  <span className="text-sm font-semibold text-gray-900">File Intake &amp; Real-time Header Mapping</span>
                </div>
                <div className="mt-1 flex flex-col items-center justify-center p-8 rounded-xl bg-gray-50 border-2 border-dashed border-gray-300 hover:border-blue-500 transition-all cursor-pointer group text-center">
                  <input
                    type="file"
                    accept=".csv,.xlsx"
                    onChange={handleFileSelect}
                    className="hidden"
                    id="file-input"
                  />
                  <label htmlFor="file-input" className="cursor-pointer flex flex-col items-center w-full">
                    <div className="w-14 h-14 rounded-2xl bg-white text-blue-600 flex items-center justify-center mb-3 shadow-sm group-hover:scale-110 transition-transform">
                      <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                      </svg>
                    </div>
                    <span className="text-lg font-semibold text-gray-900">Drag &amp; drop learner roster here, or <span className="text-blue-600 underline">browse local files</span></span>
                    <span className="text-sm text-gray-600 mt-1">Supports CSV, XLSX up to 25MB • Up to 2,000 learners per batch</span>
                    <div className="flex items-center gap-2 mt-3 px-3 py-1 rounded-full bg-teal-100 text-teal-700 text-xs font-bold">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                      </svg>
                      <span>Automatic NIMC vNIN Validation &amp; Sub-Arm Auto-Assignment</span>
                    </div>
                  </label>
                </div>
                {selectedFile && (
                  <div className="mt-3 p-4 rounded-lg bg-gray-100 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <svg className="w-6 h-6 text-teal-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                      <div className="flex flex-col">
                        <span className="text-sm font-semibold text-gray-900">{selectedFile.name}</span>
                        <span className="text-sm text-gray-600">{(selectedFile.size / 1024).toFixed(1)} KB • Ready for dry-run</span>
                      </div>
                    </div>
                    <button onClick={() => setSelectedFile(null)} className="p-1 rounded hover:bg-gray-200 text-gray-600">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                )}
              </div>

              {/* Advanced Parser Controls */}
              <div className="flex flex-col gap-3 mb-6">
                <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Ingestion Policies &amp; Directives</span>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <label className="flex items-start gap-2.5 p-3 rounded-lg bg-gray-50 cursor-pointer hover:bg-gray-100 transition-colors">
                    <input
                      type="checkbox"
                      checked={autoProvisionArms}
                      onChange={(e) => setAutoProvisionArms(e.target.checked)}
                      className="mt-1 rounded text-blue-600 focus:ring-0"
                    />
                    <div className="flex flex-col">
                      <span className="text-sm font-semibold text-gray-900">Auto-provision arms</span>
                      <span className="text-xs text-gray-600">Distribute to Diamond, Gold, Emerald</span>
                    </div>
                  </label>
                  <label className="flex items-start gap-2.5 p-3 rounded-lg bg-gray-50 cursor-pointer hover:bg-gray-100 transition-colors">
                    <input
                      type="checkbox"
                      checked={generatePasskeys}
                      onChange={(e) => setGeneratePasskeys(e.target.checked)}
                      className="mt-1 rounded text-blue-600 focus:ring-0"
                    />
                    <div className="flex flex-col">
                      <span className="text-sm font-semibold text-gray-900">Generate passkeys</span>
                      <span className="text-xs text-gray-600">Parent portal access codes via SMS</span>
                    </div>
                  </label>
                  <label className="flex items-start gap-2.5 p-3 rounded-lg bg-gray-50 cursor-pointer hover:bg-gray-100 transition-colors">
                    <input
                      type="checkbox"
                      checked={verifyNIN}
                      onChange={(e) => setVerifyNIN(e.target.checked)}
                      className="mt-1 rounded text-blue-600 focus:ring-0"
                    />
                    <div className="flex flex-col">
                      <span className="text-sm font-semibold text-gray-900">NIMC vNIN verify</span>
                      <span className="text-xs text-gray-600">Match against Federal Identity gateway</span>
                    </div>
                  </label>
                </div>
              </div>

              {/* Action Row */}
              <div className="flex items-center justify-between pt-6 mt-auto border-t border-gray-200">
                <button onClick={() => setSelectedFile(null)} className="px-4 py-2 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold text-sm transition-colors">
                  Reset Ingestion Wizard
                </button>
                <button onClick={handleIngest} className="flex items-center gap-2 px-6 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm shadow-md transition-all">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span>Execute Cohort Import</span>
                </button>
              </div>
            </div>

            {/* Panel 2: Export & Regulatory Sync Roster (5 Cols) */}
            <div className="xl:col-span-5 flex flex-col rounded-xl bg-white shadow-sm p-8">
              <div className="flex items-center justify-between pb-6 mb-6 border-b border-gray-200">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-teal-100 text-teal-600 flex items-center justify-center">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                  </div>
                  <div className="flex flex-col">
                    <h2 className="text-lg font-semibold text-gray-900">Regulatory Export Roster</h2>
                    <span className="text-sm text-gray-600">Approved gazettes for SUBEB, UBEC &amp; Examination councils</span>
                  </div>
                </div>
              </div>

              {/* Export Item Cards */}
              <div className="flex flex-col gap-4 flex-1">
                {/* Format 1 */}
                <div className="p-4 rounded-xl bg-gray-50 hover:bg-gray-100 transition-all flex flex-col gap-2">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded bg-blue-100 text-blue-600 flex items-center justify-center shrink-0">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                        </svg>
                      </div>
                      <div className="flex flex-col">
                        <span className="text-sm font-semibold text-gray-900">UBEC National School Census</span>
                        <span className="text-xs text-gray-600">Age distribution, special needs &amp; gender stratification</span>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-gray-200 text-gray-700 text-xs font-bold uppercase">Statutory</span>
                  </div>
                  <div className="flex items-center justify-between pt-1 text-gray-600 text-sm">
                    <span>Period: <CurrentSessionText format="{session}" /> Session</span>
                    <div className="flex items-center gap-2">
                      <button onClick={() => handleExport('UBEC National Census (CSV)')} className="px-2.5 py-1 rounded bg-white hover:bg-gray-200 text-blue-600 text-xs font-semibold shadow-sm">CSV</button>
                      <button onClick={() => handleExport('UBEC National Census (XLSX)')} className="px-2.5 py-1 rounded bg-blue-600 text-white text-xs font-semibold shadow-sm">XLSX</button>
                    </div>
                  </div>
                </div>

                {/* Format 2 */}
                <div className="p-4 rounded-xl bg-gray-50 hover:bg-gray-100 transition-all flex flex-col gap-2">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded bg-teal-100 text-teal-600 flex items-center justify-center shrink-0">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                        </svg>
                      </div>
                      <div className="flex flex-col">
                        <span className="text-sm font-semibold text-gray-900">State Ministry Annual Statistical Digest</span>
                        <span className="text-xs text-gray-600">Terminal retention, arm population, teacher ratios</span>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-gray-200 text-gray-700 text-xs font-bold uppercase">State Bureau</span>
                  </div>
                  <div className="flex items-center justify-between pt-1 text-gray-600 text-sm">
                    <span>FCT Education Secretariat format</span>
                    <button onClick={() => handleExport('State Annual Statistical Digest')} className="flex items-center gap-1 px-3 py-1 rounded bg-teal-600 text-white text-xs font-semibold shadow-sm">
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                      </svg>
                      <span>Download CSV</span>
                    </button>
                  </div>
                </div>

                {/* Format 3 */}
                <div className="p-4 rounded-xl bg-gray-50 hover:bg-gray-100 transition-all flex flex-col gap-2">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                        </svg>
                      </div>
                      <div className="flex flex-col">
                        <span className="text-sm font-semibold text-gray-900">WAEC / NECO Registration Dossier</span>
                        <span className="text-xs text-gray-600">Encrypted candidate biometrics, subject selections</span>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-700 text-xs font-bold uppercase">SSS 3 Cohort</span>
                  </div>
                  <div className="flex items-center justify-between pt-1 text-gray-600 text-sm">
                    <span>SHA-256 Signature Sealed</span>
                    <button onClick={() => handleExport('WAEC/NECO Registration Dossier (Encrypted XML)')} className="flex items-center gap-1 px-3 py-1 rounded bg-amber-600 text-white text-xs font-semibold shadow-sm">
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                      </svg>
                      <span>Encrypted XML</span>
                    </button>
                  </div>
                </div>

                {/* Format 4 */}
                <div className="p-4 rounded-xl bg-gray-50 hover:bg-gray-100 transition-all flex flex-col gap-2">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded bg-gray-200 text-gray-700 flex items-center justify-center shrink-0">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0m-5 8a2 2 0 100-4 2 2 0 000 4zm0 0c1.306 0 2.417.835 2.83 2M9 14a3.001 3.001 0 00-2.83 2M15 11h3m-3 4h2" />
                        </svg>
                      </div>
                      <div className="flex flex-col">
                        <span className="text-sm font-semibold text-gray-900">Campus Student Master Roll</span>
                        <span className="text-xs text-gray-600">Crèche through SSS 3 comprehensive master roll</span>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-gray-200 text-gray-700 text-xs font-bold uppercase">Internal</span>
                  </div>
                  <div className="flex items-center justify-between pt-1 text-gray-600 text-sm">
                    <span>1,428 enrolled students</span>
                    <button onClick={() => handleExport('Campus Master Roll (XLSX)')} className="flex items-center gap-1 px-3 py-1 rounded bg-white hover:bg-gray-200 text-blue-600 text-xs font-semibold shadow-sm">
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                      </svg>
                      <span>Export XLSX</span>
                    </button>
                  </div>
                </div>

                {/* Format 5 */}
                <div className="p-4 rounded-xl bg-gray-50 hover:bg-gray-100 transition-all flex flex-col gap-2">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded bg-teal-100 text-teal-700 flex items-center justify-center shrink-0">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
                        </svg>
                      </div>
                      <div className="flex flex-col">
                        <span className="text-sm font-semibold text-gray-900">Fee &amp; Clearance Ledger Export</span>
                        <span className="text-xs text-gray-600">Bursary reconciliation, invoice states &amp; waivers</span>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-gray-200 text-gray-700 text-xs font-bold uppercase">Bursary</span>
                  </div>
                  <div className="flex items-center justify-between pt-1 text-gray-600 text-sm">
                    <span>Term 2 Financials</span>
                    <button onClick={() => handleExport('Fee & Clearance Ledger (CSV)')} className="flex items-center gap-1 px-3 py-1 rounded bg-white hover:bg-gray-200 text-teal-600 text-xs font-semibold shadow-sm">
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                      </svg>
                      <span>CSV Ledger</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Recent Data Transfer Log */}
          <div className="flex flex-col rounded-xl bg-white shadow-sm p-8">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 mb-6 border-b border-gray-200">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-gray-100 text-blue-600 flex items-center justify-center">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <div className="flex flex-col">
                  <h3 className="text-lg font-semibold text-gray-900">Recent Porting &amp; Sync Audit Trails</h3>
                  <span className="text-sm text-gray-600">Real-time ledger of inbound spreadsheets, automated porting and regulatory pushes</span>
                </div>
              </div>
              <div className="flex items-center bg-gray-50 px-3 py-1.5 rounded-lg text-gray-600 text-sm">
                <svg className="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
                </svg>
                <span>Show: All 2024 Logs</span>
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="bg-gray-100 text-gray-600 text-xs uppercase tracking-wider">
                    <th className="py-3 px-4 rounded-l-lg">Timestamp</th>
                    <th className="py-3 px-4">Operation Type</th>
                    <th className="py-3 px-4">Dataset / Entity</th>
                    <th className="py-3 px-4">Authorized Super Admin</th>
                    <th className="py-3 px-4">Records</th>
                    <th className="py-3 px-4">Integrity Status</th>
                    <th className="py-3 px-4 text-right rounded-r-lg">Receipt / Manifest</th>
                  </tr>
                </thead>
                <tbody className="text-gray-700">
                  {dummyLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-gray-50 transition-colors border-b border-gray-100">
                      <td className="py-4 px-4 font-mono text-xs text-gray-600">{log.timestamp}</td>
                      <td className="py-4 px-4">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full ${log.operationColor} text-xs font-bold uppercase`}>
                          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                          </svg>
                          {log.operationType}
                        </span>
                      </td>
                      <td className="py-4 px-4 font-semibold text-gray-900">{log.dataset}</td>
                      <td className="py-4 px-4 flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-blue-600 text-white text-xs flex items-center justify-center font-bold">
                          {log.authorInitials}
                        </div>
                        <span>{log.authorizedBy}</span>
                      </td>
                      <td className="py-4 px-4 font-semibold">{log.records}</td>
                      <td className="py-4 px-4">
                        <span className="inline-flex items-center gap-1.5 text-teal-600 text-sm font-semibold">
                          <span className="w-1.5 h-1.5 rounded-full bg-teal-600"></span>
                          <span>{log.status}</span>
                        </span>
                      </td>
                      <td className="py-4 px-4 text-right">
                        <button onClick={() => alert(`Viewing ${log.receiptLabel}`)} className="text-blue-600 hover:underline text-sm font-semibold inline-flex items-center gap-1">
                          <span>Manifest</span>
                          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                          </svg>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Compliance Banner */}
          <div className="rounded-xl bg-gradient-to-r from-blue-600 to-blue-700 text-white p-8 flex flex-col md:flex-row items-center justify-between gap-6 shadow-md relative overflow-hidden">
            <div className="absolute -right-8 -bottom-8 opacity-10 pointer-events-none">
              <svg className="w-48 h-48" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
              </svg>
            </div>
            <div className="flex flex-col gap-2 max-w-2xl z-10">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md w-fit mb-1">
                <svg className="w-4 h-4 text-teal-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
                <span className="text-xs font-bold uppercase tracking-wider">Federal Ministry of Education Data Standards</span>
              </div>
              <h3 className="text-2xl font-bold">Nigeria National Education Data Gateway (NEDG) Compliant</h3>
              <p className="text-blue-100">
                Every export generated through this portal adheres to the National Curriculum classification format, UNESCO ISCED standards, and the National Identity Management Commission (NIMC) verification protocols.
              </p>
            </div>
            <div className="flex items-center gap-3 z-10 shrink-0">
              <button onClick={() => alert('Viewing SUBEB Security Protocols & Encryption Manifest')} className="px-5 py-2.5 rounded-lg bg-white text-blue-600 font-semibold text-sm shadow-sm hover:bg-gray-100 transition-all">
                Security Documentation
              </button>
            </div>
          </div>

          {/* Bottom Status Bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-6 rounded-xl bg-white shadow-sm">
            <div className="flex items-center gap-6">
              <div className="flex items-center gap-2 text-gray-600 text-sm">
                <svg className="w-5 h-5 text-teal-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4m0 5c0 2.21-3.582 4-8 4s-8-1.79-8-4" />
                </svg>
                <span>Local SQLite Store: <strong>1,452 Records</strong> in cache</span>
              </div>
              <span className="hidden md:inline text-gray-400">•</span>
              <div className="hidden md:flex items-center gap-2 text-gray-600 text-sm">
                <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4.001 4.001 0 003 15z" />
                </svg>
                <span>SUBEB Cloud Endpoint: <strong>api.subeb.fct.gov.ng (Connected)</strong></span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold text-sm transition-colors">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 10l7-7m0 0l7 7m-7-7v18" />
                </svg>
                <span>Back to Top</span>
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
