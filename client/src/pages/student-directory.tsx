import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useCurrentSchool, useSchoolTiers } from '@/hooks/use-schools'
import { useLeavingNotices, useStudents } from '@/hooks/use-students'
import { useClassArms } from '@/hooks/use-class-arms'
import { useReferenceData, type ReferenceData } from '@/hooks/use-locations'
import { useCodeSetBundle } from '@/hooks/use-application-code-sets'
import type { Student } from '@/types/student'
import type { SchoolSection } from '@/types/class-arm'
import { UnifiedSidebar } from '@/components/layout/UnifiedSidebar'
import { CurrentSessionText } from '@/components/academic/CurrentSessionText'

import { PageHeader } from '@/components/layout/PageHeader'
import { PageFooter } from '@/components/layout/PageFooter'
import { ImportStudentsModal } from '@/components/students/ImportStudentsModal'
import { SendGuardianLoginsModal, pendingGuardians } from '@/components/students/SendGuardianLoginsModal'
import { formatFullName, formatPersonName } from '@/lib/format-name'
// ----------------------------------------------------------------------------
// Real learners from /api/v1/students, shaped into the row model this page renders
// ----------------------------------------------------------------------------

type TierFilter = 'all' | 'early_years' | 'primary' | 'jss' | 'sss'

const TIER_SECTION: Record<Exclude<TierFilter, 'all'>, SchoolSection> = {
  early_years: 'EARLY_YEARS',
  primary: 'PRIMARY',
  jss: 'JUNIOR_SECONDARY',
  sss: 'SENIOR_SECONDARY',
}

const TIER_LABEL: Record<TierFilter, string> = {
  all: 'All Composite Tiers',
  early_years: 'Early Years & Nursery',
  primary: 'Primary Basic 1–6',
  jss: 'Junior Secondary',
  sss: 'Senior Secondary',
}

type NinFilter = 'all' | 'linked' | 'pending'
type StatusFilter = 'active' | 'archived' | 'all'

interface DirectoryRow {
  id: string
  name: string
  admissionNo: string
  gender: string
  classArm: string
  classArmId: string
  tier: SchoolSection
  house: string
  houseColor: string
  guardian: string
  guardianPhone: string
  guardianRelation: string
  guardianEmail: string
  nin: string
  ninVerified: boolean
  status: string
  statusColor: string
  dateOfBirth: string
  bloodGroup: string
  stateOfOrigin: string
  address: string
  photoUrl: string | null
}

type LabelMaps = Record<string, Record<string, string>>

const LABEL_SETS = ['GENDER', 'BLOOD_GROUP', 'GENOTYPE', 'RELATIONSHIP']

const titleCase = (v: string) => v.toLowerCase().replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())

const initials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .join('')
    .substring(0, 2)
    .toUpperCase()

function formatDob(iso: string): string {
  if (!iso) return '—'
  const dob = new Date(`${iso}T00:00:00`)
  if (Number.isNaN(dob.getTime())) return iso
  const now = new Date()
  let age = now.getFullYear() - dob.getFullYear()
  if (now.getMonth() < dob.getMonth() || (now.getMonth() === dob.getMonth() && now.getDate() < dob.getDate())) age--
  const date = dob.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
  return `${date} (${age} yr${age === 1 ? '' : 's'})`
}

function toRow(s: Student, labels: LabelMaps, reference: ReferenceData | undefined): DirectoryRow {
  const label = (set: string, code: string | null | undefined) => (code ? labels[set]?.[code] ?? titleCase(code) : '')
  const state = reference?.states.find((st) => st.id === s.stateOfOriginId)?.name
  const lga = reference?.localGovernments.find((l) => l.id === s.lgaId)?.name
  const genotype = label('GENOTYPE', s.genotype)
  const blood = label('BLOOD_GROUP', s.bloodGroup)
  const active = s.status === 'ACTIVE'
  return {
    id: s.id,
    name: formatPersonName(s.fullName) || formatFullName(s.firstName, s.lastName),
    admissionNo: s.admissionNumber,
    gender: label('GENDER', s.gender) || '—',
    classArm: s.classArmName ?? 'Unassigned',
    classArmId: s.classArmId,
    tier: s.schoolSection,
    house: 'Not assigned',
    houseColor: 'bg-gray-300',
    guardian: s.guardian?.fullName ?? '—',
    guardianPhone: s.guardian?.phone ?? '—',
    guardianRelation: label('RELATIONSHIP', s.guardian?.relationship) || 'Guardian',
    guardianEmail: s.guardian?.email ?? '',
    nin: s.nin || 'Not provided',
    ninVerified: !!s.nin,
    status: active ? 'Active' : titleCase(s.status),
    statusColor: active ? 'bg-green-500' : 'bg-orange-500',
    dateOfBirth: formatDob(s.dateOfBirth),
    bloodGroup: [genotype, blood && `Blood Group ${blood}`].filter(Boolean).join(' • ') || '—',
    stateOfOrigin: state ? (lga ? `${state} (${lga} LGA)` : state) : '—',
    address: s.residentialAddress || 'No address on file',
    photoUrl: s.photoUrl,
  }
}

const pct = (part: number, total: number) => (total ? `${Math.round((part / total) * 1000) / 10}%` : '0%')

function downloadRosterCsv(rows: DirectoryRow[]) {
  const header = ['Admission No', 'Name', 'Gender', 'Class Arm', 'Tier', 'Guardian', 'Guardian Phone', 'Guardian Email', 'Relationship', 'NIN', 'Status', 'Date of Birth', 'State of Origin']
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`
  const lines = rows.map((r) =>
    [r.admissionNo, r.name, r.gender, r.classArm, titleCase(r.tier), r.guardian, r.guardianPhone, r.guardianEmail, r.guardianRelation, r.ninVerified ? r.nin : '', r.status, r.dateOfBirth, r.stateOfOrigin]
      .map(esc)
      .join(',')
  )
  const blob = new Blob([[header.map(esc).join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `learner-roster-${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

export default function StudentDirectoryPage() {
  const navigate = useNavigate()
  const { data: school, isLoading } = useCurrentSchool()
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('active')
  // Archived learners are only fetched when the status filter asks for them
  const { data: students = [], isLoading: studentsLoading, isError: studentsError } = useStudents({
    includeArchived: statusFilter !== 'active',
  })
  const { data: arms = [] } = useClassArms()
  const { data: reference } = useReferenceData()
  // Code labels (e.g. O_POS -> "O+") from the tenant's code sets; retired values kept for old records
  const { data: labels = {} } = useCodeSetBundle<LabelMaps>({
    select: (b) => {
      const out: LabelMaps = {}
      for (const set of LABEL_SETS) {
        out[set] = Object.fromEntries((b.codeSets[set]?.options ?? []).map((o) => [o.code, o.label]))
      }
      return out
    },
  })

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [dialog, setDialog] = useState<'import' | 'logins' | null>(null)
  // Learners whose guardians' logins were held back by an import
  const waitingLogins = useMemo(() => students.filter((s) => s.status === 'ACTIVE' && pendingGuardians(s).length > 0), [students])
  const waitingParents = useMemo(
    () => new Set(waitingLogins.flatMap((s) => pendingGuardians(s).map((g) => g.email.toLowerCase()))).size,
    [waitingLogins]
  )
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedTier, setSelectedTier] = useState<TierFilter>('all')
  // ?arm=<id>: opened from a class's "View learners"
  const [searchParams] = useSearchParams()
  const [selectedClass, setSelectedClass] = useState(searchParams.get('arm') ?? 'all')
  const [ninFilter, setNinFilter] = useState<NinFilter>('all')
  const [pageSize, setPageSize] = useState(7)
  const [page, setPage] = useState(1)

  const allRows = useMemo(() => students.map((s) => toRow(s, labels, reference)), [students, labels, reference])

  const tierCount = (t: Exclude<TierFilter, 'all'>) => allRows.filter((r) => r.tier === TIER_SECTION[t]).length
  const total = allRows.length
  const ninLinked = allRows.filter((r) => r.ninVerified).length
  const activeCount = allRows.filter((r) => r.status === 'Active').length
  const offeredTiers = ((school as { educationalTiers?: string[] } | undefined)?.educationalTiers ?? []).length || 4
  const topology = (school as { topology?: string } | undefined)?.topology
  // Only the tiers this school offers get a filter button and a count
  const schoolTiers = useSchoolTiers()
  const shownTiers = (Object.keys(TIER_SECTION) as Exclude<TierFilter, 'all'>[]).filter((t) => schoolTiers.offers(TIER_SECTION[t]))

  const rows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return allRows.filter((r) => {
      if (selectedTier !== 'all' && r.tier !== TIER_SECTION[selectedTier]) return false
      if (selectedClass !== 'all' && r.classArmId !== selectedClass) return false
      if (ninFilter === 'linked' && !r.ninVerified) return false
      if (ninFilter === 'pending' && r.ninVerified) return false
      if (statusFilter === 'archived' && r.status !== 'Archived') return false
      if (!q) return true
      return [r.name, r.admissionNo, r.ninVerified ? r.nin : '', r.guardian, r.guardianPhone, r.guardianEmail].some((v) =>
        v.toLowerCase().includes(q)
      )
    })
  }, [allRows, searchQuery, selectedTier, selectedClass, ninFilter, statusFilter])

  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize))
  const currentPage = Math.min(page, pageCount)
  const pageRows = rows.slice((currentPage - 1) * pageSize, currentPage * pageSize)
  const firstShown = rows.length ? (currentPage - 1) * pageSize + 1 : 0
  const lastShown = (currentPage - 1) * pageSize + pageRows.length
  const pageButtons = Array.from(new Set([1, 2, 3, pageCount].filter((n) => n <= pageCount)))

  const selectedStudent = rows.find((r) => r.id === selectedId) ?? rows[0] ?? null
  const setSelectedStudent = (r: DirectoryRow) => setSelectedId(r.id)
  const resetPage = <T,>(fn: (v: T) => void) => (v: T) => {
    fn(v)
    setPage(1)
  }
  const visibleArms = arms
    .filter((a) => selectedTier === 'all' || a.schoolSection === TIER_SECTION[selectedTier])
    .sort((a, b) => a.fullName.localeCompare(b.fullName))
  const clearAll = () => {
    setSearchQuery('')
    setSelectedTier('all')
    setSelectedClass('all')
    setNinFilter('all')
    setStatusFilter('active')
    setPage(1)
  }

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
      {/* Shared Sidebar Component */}
      <UnifiedSidebar />

      {/* Main Content */}
      <div className="pl-72">
        {/* Header */}
        <PageHeader />

        {/* Page Content */}
        <main className="relative pt-20 bg-white min-h-screen px-8 py-6 w-full">
          <div className="flex flex-col w-full space-y-6 pb-12 max-w-[1440px] mx-auto">
            {/* Breadcrumb & Title */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white p-6 rounded-xl shadow-sm">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-gray-600 text-sm">
                  <span className="hover:text-blue-600 cursor-pointer transition-colors">Learner Management</span>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                  <span className="text-blue-600 font-semibold">Learner Directory / Profiles</span>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                  <span className="text-gray-400">Master Learner Bio-data & Dossiers</span>
                </div>
                <div className="flex items-center gap-3">
                  <h1 className="text-3xl font-bold text-gray-900">Learner Directory & Profiles</h1>
                  <span className="px-3 py-1 rounded-full bg-green-100 text-green-700 text-xs font-bold uppercase">NIMC Edge Verified</span>
                </div>
                <p className="text-sm text-gray-600 max-w-3xl">
                  Central authority for Nigerian curriculum learners. View, search, and manage learner bio-data, statutory NIMC / NIN verification, class arm allocations, emergency guardians, and comprehensive academic dossiers across Early Years to SSS 3.
                </p>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-3 flex-shrink-0">
                <button
                  onClick={() => downloadRosterCsv(rows)}
                  disabled={!rows.length}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-gray-100 text-gray-700 font-medium hover:bg-gray-200 transition-all shadow-sm disabled:opacity-50"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  <span>Export Roster</span>
                </button>
                <button className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-gray-100 text-gray-700 font-medium hover:bg-gray-200 transition-all shadow-sm">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0m-5 8a2 2 0 100-4 2 2 0 000 4zm0 0c1.306 0 2.417.835 2.83 2M9 14a3.001 3.001 0 00-2.83 2M15 11h3m-3 4h2" />
                  </svg>
                  <span>Batch ID Cards</span>
                </button>
                <button
                  onClick={() => setDialog('import')}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white border border-blue-200 text-blue-700 font-semibold hover:bg-blue-50 transition-all shadow-sm"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                  </svg>
                  <span>Import Learners</span>
                </button>
                <button
                  onClick={() => navigate('/enroll-student')}
                  className="flex items-center gap-2 px-6 py-2.5 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700 transition-all shadow-md"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
                  </svg>
                  <span>+ Enroll New Learner</span>
                </button>
              </div>
            </div>

            <LeavingNoticesBanner />

            {waitingLogins.length > 0 && (
              <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 flex items-center gap-4 flex-wrap">
                <span className="w-10 h-10 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center flex-shrink-0">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                  </svg>
                </span>
                <div className="flex-1 min-w-[240px] text-sm">
                  <p className="font-semibold text-amber-900">
                    {waitingParents} parent{waitingParents === 1 ? " hasn't" : "s haven't"} been sent their login yet
                  </p>
                  <p className="text-amber-800">
                    Their accounts were made by an import ({waitingLogins.length} learner{waitingLogins.length === 1 ? '' : 's'}). Send the logins when
                    you're ready: everyone, a class, or single learners.
                  </p>
                </div>
                <button onClick={() => setDialog('logins')} className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold">
                  Send guardian logins
                </button>
              </div>
            )}

            {/* Stats Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <div className="p-4 bg-white rounded-xl shadow-sm flex items-start justify-between">
                <div className="space-y-1">
                  <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Total Enrolled</span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-bold text-gray-900">{total.toLocaleString()}</span>
                    <span className="px-2 py-0.5 rounded bg-green-100 text-green-700 text-xs font-bold">{activeCount.toLocaleString()} Active</span>
                  </div>
                  <p className="text-xs text-gray-600">Active <CurrentSessionText format="{session}" /> Session • {pct(activeCount, total)} active</p>
                </div>
                <div className="w-11 h-11 rounded-xl bg-blue-100 flex items-center justify-center text-blue-600 flex-shrink-0 shadow-sm">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                  </svg>
                </div>
              </div>

              <div className="p-4 bg-white rounded-xl shadow-sm flex items-start justify-between">
                <div className="space-y-1">
                  <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Academic Tiers</span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-bold text-gray-900">{offeredTiers} Tier{offeredTiers === 1 ? '' : 's'}</span>
                    <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-700 text-xs font-bold">{topology ? titleCase(topology) : 'Composite'}</span>
                  </div>
                  <p className="text-xs text-gray-600">
                    {shownTiers.map((t) => `${({ early_years: 'EY', primary: 'Pri', jss: 'JSS', sss: 'SSS' } as const)[t]}: ${tierCount(t)}`).join(' | ')}
                  </p>
                </div>
                <div className="w-11 h-11 rounded-xl bg-blue-100 flex items-center justify-center text-blue-600 flex-shrink-0 shadow-sm">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                  </svg>
                </div>
              </div>

              <div className="p-4 bg-white rounded-xl shadow-sm flex items-start justify-between">
                <div className="space-y-1">
                  <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Statutory NIN Linked</span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-bold text-green-700">{pct(ninLinked, total)}</span>
                    <span className="px-2 py-0.5 rounded bg-green-100 text-green-700 text-xs font-bold">{total && ninLinked / total >= 0.9 ? 'High Trust' : 'Needs Follow-up'}</span>
                  </div>
                  <p className="text-xs text-gray-600">{ninLinked.toLocaleString()} NIN on file • {(total - ninLinked).toLocaleString()} Pending</p>
                </div>
                <div className="w-11 h-11 rounded-xl bg-green-100 flex items-center justify-center text-green-600 flex-shrink-0 shadow-sm">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                </div>
              </div>

              <div className="p-4 bg-white rounded-xl shadow-sm flex items-start justify-between">
                <div className="space-y-1">
                  <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Term Clearance Status</span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-bold text-gray-900">—</span>
                    <span className="px-2 py-0.5 rounded bg-orange-100 text-orange-700 text-xs font-bold"><CurrentSessionText format="{term}" /></span>
                  </div>
                  <p className="text-xs text-gray-600">No fee records yet</p>
                </div>
                <div className="w-11 h-11 rounded-xl bg-orange-100 flex items-center justify-center text-orange-600 flex-shrink-0 shadow-sm">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
                  </svg>
                </div>
              </div>
            </div>

            {/* Tier Filter Pills */}
            <div className="bg-white p-3 rounded-xl shadow-sm flex flex-wrap items-center gap-2">
              <button
                onClick={() => resetPage(setSelectedTier)('all')}
                className={`px-4 py-2 rounded-lg font-medium text-sm transition-all ${
                  selectedTier === 'all'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                All Tiers ({total.toLocaleString()} Learners)
              </button>
              {shownTiers.includes('early_years') && (
              <button
                onClick={() => resetPage(setSelectedTier)('early_years')}
                className={`px-4 py-2 rounded-lg font-medium text-sm transition-all flex items-center gap-2 ${
                  selectedTier === 'early_years'
                    ? 'bg-green-600 text-white shadow-sm'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-green-500"></span>
                <span>Early Years & Nursery ({tierCount('early_years')} • {pct(tierCount('early_years'), total)})</span>
              </button>
              )}
              {shownTiers.includes('primary') && (
              <button
                onClick={() => resetPage(setSelectedTier)('primary')}
                className={`px-4 py-2 rounded-lg font-medium text-sm transition-all flex items-center gap-2 ${
                  selectedTier === 'primary'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-blue-600"></span>
                <span>Primary Basic 1–6 ({tierCount('primary')} • {pct(tierCount('primary'), total)})</span>
              </button>
              )}
              {shownTiers.includes('jss') && (
              <button
                onClick={() => resetPage(setSelectedTier)('jss')}
                className={`px-4 py-2 rounded-lg font-medium text-sm transition-all flex items-center gap-2 ${
                  selectedTier === 'jss'
                    ? 'bg-orange-600 text-white shadow-sm'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-orange-600"></span>
                <span>Junior Secondary (JSS 1–3) ({tierCount('jss')} • {pct(tierCount('jss'), total)})</span>
              </button>
              )}
              {shownTiers.includes('sss') && (
              <button
                onClick={() => resetPage(setSelectedTier)('sss')}
                className={`px-4 py-2 rounded-lg font-medium text-sm transition-all flex items-center gap-2 ${
                  selectedTier === 'sss'
                    ? 'bg-gray-700 text-white shadow-sm'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-gray-700"></span>
                <span>Senior Secondary (SSS 1–3) ({tierCount('sss')} • {pct(tierCount('sss'), total)})</span>
              </button>
              )}
            </div>

            {/* Search & Filter Bar */}
            <div className="bg-white p-4 rounded-xl shadow-sm space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                {/* Search */}
                <div className="md:col-span-4 relative">
                  <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => resetPage(setSearchQuery)(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 bg-gray-50 text-gray-900 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/20 placeholder:text-gray-400"
                    placeholder="Search by name, admission no, NIN, or guardian..."
                  />
                </div>

                {/* Class Filter */}
                <div className="md:col-span-2">
                  <select
                    value={selectedClass}
                    onChange={(e) => resetPage(setSelectedClass)(e.target.value)}
                    className="w-full px-3 py-2 bg-gray-50 text-gray-900 rounded-lg text-sm focus:outline-none cursor-pointer"
                  >
                    <option value="all">All Classes & Arms</option>
                    {visibleArms.map((a) => (
                      <option key={a.id} value={a.id}>{a.fullName}</option>
                    ))}
                  </select>
                </div>

                {/* House Filter */}
                <div className="md:col-span-2">
                  <select className="w-full px-3 py-2 bg-gray-50 text-gray-900 rounded-lg text-sm focus:outline-none cursor-pointer">
                    <option>All Houses</option>
                    <option>Blue House (Lugard)</option>
                    <option>Green House (Dan Fodio)</option>
                    <option>Red House (Queen Amina)</option>
                    <option>Yellow House (Moremi)</option>
                  </select>
                </div>

                {/* NIN Status */}
                <div className="md:col-span-2">
                  <select
                    value={ninFilter}
                    onChange={(e) => resetPage(setNinFilter)(e.target.value as NinFilter)}
                    className="w-full px-3 py-2 bg-gray-50 text-gray-900 rounded-lg text-sm focus:outline-none cursor-pointer"
                  >
                    <option value="all">NIN: All Statuses</option>
                    <option value="linked">NIN on File</option>
                    <option value="pending">Pending / Not Provided</option>
                  </select>
                </div>

                {/* Enrollment Status */}
                <div className="md:col-span-2">
                  <select
                    value={statusFilter}
                    onChange={(e) => resetPage(setStatusFilter)(e.target.value as StatusFilter)}
                    className="w-full px-3 py-2 bg-gray-50 text-gray-900 rounded-lg text-sm focus:outline-none cursor-pointer"
                  >
                    <option value="active">Status: Active Enrolled</option>
                    <option value="archived">Archived (Left School)</option>
                    <option value="all">All incl. Archived</option>
                  </select>
                </div>
              </div>

              {/* Active Filters */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Active Filters:</span>
                <span className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-gray-100 text-gray-900 text-xs">
                  <span>Tier: {TIER_LABEL[selectedTier]}</span>
                  <button onClick={() => resetPage(setSelectedTier)('all')} className="text-gray-500 hover:text-red-600 leading-none">✕</button>
                </span>
                <span className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-gray-100 text-gray-900 text-xs">
                  <span>Session: <CurrentSessionText format="{session}" /></span>
                  <button className="text-gray-500 hover:text-red-600 leading-none">✕</button>
                </span>
                {ninFilter !== 'all' && (
                  <span className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-green-100 text-green-700 text-xs font-semibold">
                    <span>{ninFilter === 'linked' ? 'NIN on File' : 'NIN Pending'}</span>
                    <button onClick={() => resetPage(setNinFilter)('all')} className="text-green-700 hover:text-red-600 leading-none">✕</button>
                  </span>
                )}
                <button onClick={clearAll} className="text-blue-600 hover:underline text-xs font-semibold ml-2">Clear all filters</button>
              </div>
            </div>

            {/* Main Workspace - Table & Dossier */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Student Table */}
              <div className="lg:col-span-8 bg-white rounded-xl shadow-sm overflow-hidden flex flex-col">
                {/* Table Header */}
                <div className="px-4 py-3 bg-gray-50 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-gray-900">Roster Directory</span>
                    <span className="px-2 py-0.5 rounded-full bg-gray-200 text-gray-700 text-xs font-bold">{pageRows.length} of {total.toLocaleString()} Shown</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-gray-600">Bulk Actions:</span>
                    <button className="px-3 py-1 bg-white rounded text-gray-700 hover:text-blue-600 text-xs font-medium shadow-sm flex items-center gap-1">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                      </svg>
                      <span>Print Slips</span>
                    </button>
                    <button className="px-3 py-1 bg-white rounded text-gray-700 hover:text-blue-600 text-xs font-medium shadow-sm flex items-center gap-1">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                      </svg>
                      <span>Parent Broadcast</span>
                    </button>
                  </div>
                </div>

                {/* Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-gray-100 text-gray-600 text-xs uppercase tracking-wider">
                      <tr>
                        <th className="py-3 px-3 w-10 text-center">
                          <input type="checkbox" className="rounded text-blue-600 focus:ring-0" />
                        </th>
                        <th className="py-3 px-3">Learner & Admission</th>
                        <th className="py-3 px-3">Tier & Arm</th>
                        <th className="py-3 px-3">House</th>
                        <th className="py-3 px-3">Primary Guardian</th>
                        <th className="py-3 px-3">Statutory NIN</th>
                        <th className="py-3 px-3">Compliance</th>
                        <th className="py-3 px-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {pageRows.length === 0 && (
                        <tr>
                          <td colSpan={8} className="py-10 px-3 text-center text-sm text-gray-500">
                            {studentsLoading
                              ? 'Loading learners…'
                              : studentsError
                                ? 'Could not load learners. Please refresh the page.'
                                : total === 0
                                  ? 'No learners enrolled yet. Use “+ Enroll New Learner” to add the first one.'
                                  : 'No learners match the current filters.'}
                          </td>
                        </tr>
                      )}
                      {pageRows.map((student) => (
                        <tr
                          key={student.id}
                          onClick={() => setSelectedStudent(student)}
                          className={`${
                            selectedStudent?.id === student.id
                              ? 'bg-blue-50 hover:bg-blue-100'
                              : 'hover:bg-gray-50'
                          } transition-colors cursor-pointer`}
                        >
                          <td className="py-3.5 px-3 text-center">
                            <input
                              type="checkbox"
                              checked={selectedStudent?.id === student.id}
                              onChange={() => {}}
                              className="rounded text-blue-600 focus:ring-0"
                            />
                          </td>
                          <td className="py-3.5 px-3">
                            <div className="flex items-center gap-3">
                              <div className={`w-10 h-10 rounded-full ${selectedStudent?.id === student.id ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-700'} flex items-center justify-center font-bold text-sm flex-shrink-0`}>
                                {initials(student.name)}
                              </div>
                              <div className="flex flex-col min-w-0">
                                <span className={`font-semibold truncate ${selectedStudent?.id === student.id ? 'text-blue-600' : 'text-gray-900'}`}>
                                  {student.name}
                                </span>
                                <span className="text-xs text-gray-600">{student.admissionNo} • {student.gender}</span>
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-3">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 text-xs font-bold">
                              {student.classArm}
                            </span>
                          </td>
                          <td className="py-3.5 px-3">
                            <div className="flex items-center gap-1.5 text-xs text-gray-900">
                              <span className={`w-2.5 h-2.5 rounded-full ${student.houseColor}`}></span>
                              <span>{student.house}</span>
                            </div>
                          </td>
                          <td className="py-3.5 px-3">
                            <div className="flex flex-col">
                              <span className="text-xs font-semibold text-gray-900">{student.guardian}</span>
                              <span className="text-xs text-gray-600">{student.guardianPhone} ({student.guardianRelation})</span>
                            </div>
                          </td>
                          <td className="py-3.5 px-3">
                            <div className="flex items-center gap-1.5">
                              <svg className={`w-4 h-4 ${student.ninVerified ? 'text-green-600' : 'text-gray-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                              </svg>
                              <span className={`text-xs ${student.ninVerified ? 'font-mono text-gray-900' : 'text-gray-500'}`}>{student.nin}</span>
                            </div>
                          </td>
                          <td className="py-3.5 px-3">
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full ${student.statusColor === 'bg-green-500' ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'} text-xs font-bold`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${student.statusColor}`}></span>
                              {student.status}
                            </span>
                          </td>
                          <td className="py-3.5 px-3 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                onClick={() => setSelectedStudent(student)}
                                className={`px-3 py-1 rounded ${
                                  selectedStudent?.id === student.id
                                    ? 'bg-blue-600 text-white'
                                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                                } text-xs font-medium shadow-sm`}
                              >
                                Inspect
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation()
                                  navigate(`/students/${student.id}`)
                                }}
                                title="Open full profile"
                                className="p-1 rounded text-gray-500 hover:text-gray-700 hover:bg-gray-100"
                              >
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
                <div className="p-4 bg-gray-50 flex flex-col sm:flex-row items-center justify-between gap-3 text-gray-600 text-sm">
                  <div className="flex items-center gap-2">
                    <span>Showing <span className="font-bold text-gray-900">{firstShown}–{lastShown}</span> of <span className="font-bold text-gray-900">{rows.length.toLocaleString()}</span> learner profiles</span>
                    <span className="text-gray-400">•</span>
                    <span>Rows per page:</span>
                    <select
                      value={pageSize}
                      onChange={(e) => resetPage(setPageSize)(Number(e.target.value))}
                      className="bg-white text-gray-900 px-2 py-0.5 rounded text-xs"
                    >
                      <option>7</option>
                      <option>15</option>
                      <option>50</option>
                      <option>100</option>
                    </select>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setPage(Math.max(1, currentPage - 1))}
                      disabled={currentPage === 1}
                      className="px-3 py-1 rounded bg-white text-gray-600 hover:text-gray-900 hover:bg-gray-100 text-xs disabled:opacity-50"
                    >
                      Previous
                    </button>
                    {pageButtons.map((n, i) => (
                      <span key={n} className="contents">
                        {i > 0 && n - pageButtons[i - 1] > 1 && <span className="px-1 text-gray-400">...</span>}
                        <button
                          onClick={() => setPage(n)}
                          className={
                            n === currentPage
                              ? 'px-3 py-1 rounded bg-blue-600 text-white text-xs font-bold'
                              : 'px-3 py-1 rounded bg-white text-gray-600 hover:text-gray-900 hover:bg-gray-100 text-xs'
                          }
                        >
                          {n}
                        </button>
                      </span>
                    ))}
                    <button
                      onClick={() => setPage(Math.min(pageCount, currentPage + 1))}
                      disabled={currentPage === pageCount}
                      className="px-3 py-1 rounded bg-white text-gray-600 hover:text-gray-900 hover:bg-gray-100 text-xs disabled:opacity-50"
                    >
                      Next
                    </button>
                  </div>
                </div>
              </div>

              {/* Quick Profile Dossier */}
              {!selectedStudent ? (
                <div className="lg:col-span-4 bg-white rounded-xl shadow-sm p-6 text-center text-sm text-gray-500">
                  {studentsLoading ? 'Loading learner profile…' : 'Select a learner to view their profile.'}
                </div>
              ) : (
              <div className="lg:col-span-4 bg-white rounded-xl shadow-sm overflow-hidden flex flex-col space-y-4 p-6">
                {/* Header */}
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="relative">
                      <div className="w-16 h-16 rounded-2xl bg-blue-600 text-white flex items-center justify-center text-2xl font-bold shadow-md">
                        {initials(selectedStudent.name)}
                      </div>
                      <span className={`absolute -bottom-1 -right-1 w-5 h-5 rounded-full ${selectedStudent.ninVerified ? 'bg-green-500' : 'bg-gray-400'} text-white flex items-center justify-center shadow-xs`}>
                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                        </svg>
                      </span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-lg font-bold text-gray-900 leading-tight">{selectedStudent.name}</span>
                      <span className="text-sm text-blue-600 font-semibold">{selectedStudent.admissionNo}</span>
                      <span className="text-xs text-gray-500 mt-0.5">{selectedStudent.classArm} • {titleCase(selectedStudent.tier)}</span>
                    </div>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full ${selectedStudent.statusColor === 'bg-green-500' ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'} text-xs font-bold`}>
                    {selectedStudent.status}
                  </span>
                </div>

                {/* Photo */}
                <div className="relative w-full h-44 rounded-xl overflow-hidden shadow-inner bg-gray-200">
                  {selectedStudent.photoUrl ? (
                    <img
                      src={selectedStudent.photoUrl}
                      alt={selectedStudent.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-5xl font-bold text-gray-400">
                      {initials(selectedStudent.name)}
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-gray-900/80 via-transparent to-transparent flex items-end p-3">
                    <div className="flex items-center justify-between w-full text-white text-xs">
                      <div className="flex items-center gap-1.5">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0m-5 8a2 2 0 100-4 2 2 0 000 4zm0 0c1.306 0 2.417.835 2.83 2M9 14a3.001 3.001 0 00-2.83 2M15 11h3m-3 4h2" />
                        </svg>
                        <span>{selectedStudent.admissionNo}</span>
                      </div>
                      <span className="bg-white/20 backdrop-blur-md px-2 py-0.5 rounded">{selectedStudent.house}</span>
                    </div>
                  </div>
                </div>

                {/* Demographics */}
                <div className="bg-gray-50 p-4 rounded-xl space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-gray-900 uppercase tracking-wider">Statutory Demographics</span>
                    <span className={`text-xs font-bold ${selectedStudent.ninVerified ? 'text-green-600' : 'text-orange-600'}`}>{selectedStudent.ninVerified ? 'NIN on File' : 'NIN Pending'}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-1 text-sm">
                    <div className="flex flex-col bg-white p-2 rounded-lg">
                      <span className="text-gray-500 text-[11px] font-medium">Date of Birth (Age)</span>
                      <span className="font-semibold text-gray-900">{selectedStudent.dateOfBirth}</span>
                    </div>
                    <div className="flex flex-col bg-white p-2 rounded-lg">
                      <span className="text-gray-500 text-[11px] font-medium">Genotype & Blood</span>
                      <span className="font-semibold text-gray-900">{selectedStudent.bloodGroup}</span>
                    </div>
                    <div className="flex flex-col bg-white p-2 rounded-lg">
                      <span className="text-gray-500 text-[11px] font-medium">State of Origin (LGA)</span>
                      <span className="font-semibold text-gray-900 truncate">{selectedStudent.stateOfOrigin}</span>
                    </div>
                    <div className="flex flex-col bg-white p-2 rounded-lg">
                      <span className="text-gray-500 text-[11px] font-medium">National Identity (NIN)</span>
                      <span className="font-mono font-bold text-blue-600 truncate">{selectedStudent.nin}</span>
                    </div>
                  </div>
                </div>

                {/* Academic Standing */}
                {selectedStudent.tier !== 'EARLY_YEARS' && (
                  <div className="bg-gray-50 p-4 rounded-xl space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-gray-900 uppercase tracking-wider">Academic Standing (<CurrentSessionText format="{term}" />)</span>
                      <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-700 text-xs font-bold">No results yet</span>
                    </div>
                    <div className="space-y-2 text-sm">
                      <div>
                        <div className="flex justify-between items-center mb-1">
                          <span className="text-gray-600">Weighted Cumulative Average</span>
                          <span className="font-bold text-gray-900">—</span>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
                          <div className="bg-blue-600 h-2 rounded-full" style={{ width: '0%' }}></div>
                        </div>
                      </div>
                      <div>
                        <div className="flex justify-between items-center mb-1">
                          <span className="text-gray-600">Term Roll-call Attendance</span>
                          <span className="font-bold text-green-600">—</span>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
                          <div className="bg-green-600 h-2 rounded-full" style={{ width: '0%' }}></div>
                        </div>
                      </div>
                      <div className="pt-1 flex items-center justify-between text-xs text-gray-600">
                        <span>Behavioral Conduct: <strong className="text-gray-900 font-semibold">No records</strong></span>
                        <span>Infractions: <strong className="text-green-600 font-semibold">None recorded</strong></span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Guardian Info */}
                <div className="bg-gray-50 p-4 rounded-xl space-y-2">
                  <span className="text-xs font-bold text-gray-900 uppercase tracking-wider">Guardian Authority</span>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-base font-bold text-gray-900">{selectedStudent.guardian}</span>
                      <span className="px-2 py-0.5 rounded bg-gray-200 text-gray-700 text-xs font-medium">{selectedStudent.guardianRelation} (Primary)</span>
                    </div>
                    <p className="text-sm text-gray-600 flex items-center gap-1.5">
                      <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                      </svg>
                      <span>{selectedStudent.guardianPhone}</span>
                    </p>
                    <p className="text-sm text-gray-600 flex items-center gap-1.5">
                      <svg className="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                      </svg>
                      <span className="truncate">{selectedStudent.address}</span>
                    </p>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="space-y-2 pt-1">
                  <button
                    onClick={() => navigate(`/students/${selectedStudent.id}`)}
                    className="w-full py-2.5 px-4 rounded-lg bg-blue-600 text-white font-semibold flex items-center justify-center gap-2 hover:bg-blue-700 transition-all shadow-md"
                  >
                    <span>Full Comprehensive Dossier</span>
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                    </svg>
                  </button>
                  <div className="grid grid-cols-2 gap-2">
                    <button className="py-2 px-3 rounded-lg bg-gray-100 text-gray-700 font-medium flex items-center justify-center gap-1 hover:bg-gray-200 transition-colors text-sm">
                      <svg className="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0m-5 8a2 2 0 100-4 2 2 0 000 4zm0 0c1.306 0 2.417.835 2.83 2M9 14a3.001 3.001 0 00-2.83 2M15 11h3m-3 4h2" />
                      </svg>
                      <span>Issue Smart ID</span>
                    </button>
                    <button className="py-2 px-3 rounded-lg bg-gray-100 text-gray-700 font-medium flex items-center justify-center gap-1 hover:bg-gray-200 transition-colors text-sm">
                      <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                      <span>Print Transcript</span>
                    </button>
                  </div>
                </div>
              </div>
              )}
            </div>
          </div>
        </main>
          {dialog === 'import' && <ImportStudentsModal onClose={() => setDialog(null)} onSendLogins={() => setDialog('logins')} />}
          {dialog === 'logins' && <SendGuardianLoginsModal students={students} onClose={() => setDialog(null)} />}
          <PageFooter />
      </div>
    </div>
  )
}

/** Parents' reports (family portal) that a learner has left: archive them so they leave the registers. */
function LeavingNoticesBanner() {
  const { data: notices = [] } = useLeavingNotices()
  if (notices.length === 0) return null
  return (
    <section className="rounded-2xl bg-amber-50 ring-1 ring-amber-200 p-5">
      <h2 className="font-bold text-amber-900 flex items-center gap-2">
        <span className="material-symbols-outlined text-[20px]">logout</span>
        {notices.length === 1 ? 'A parent says their child has left' : `Parents say ${notices.length} learners have left`}
      </h2>
      <p className="text-sm text-amber-900/80 mt-0.5">
        Reported in the parent portal. Archive each learner so they're no longer marked absent, or open them to dismiss the report if they haven't left.
      </p>
      <ul className="mt-3 divide-y divide-amber-100 bg-white rounded-xl ring-1 ring-amber-100">
        {notices.map((n) => (
          <li key={n.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="text-sm">
              <p className="font-semibold text-gray-900">
                <Link to={`/students/${n.studentId}`} className="hover:underline">{formatPersonName(n.learnerName)}</Link> <span className="font-normal text-gray-500">· {n.admissionNumber}{n.className ? ` · ${n.className}` : ''}</span>
              </p>
              <p className="text-gray-600">
                {n.reportedBy ? formatPersonName(n.reportedBy) : 'A parent'}, {new Date(n.reportedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                {n.note ? `: "${n.note}"` : ''}
              </p>
            </div>
            <Link to={`/students/${n.studentId}?archive=1`} className="px-3 py-1.5 rounded-lg bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700">
              Archive
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
