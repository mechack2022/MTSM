// ============================================================================
// TENANT CONFIGURATION - CODE SETS HUB
// ============================================================================
// Central repository for standardized dropdown choices, categories and
// taxonomies inherited by every school under the tenant.
//
// The catalogue below is static for now. Each entry carries the code set
// group it will map to once the backend exposes those groups.
// ============================================================================

import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { TenantAdminSidebar } from '@/components/layout/TenantAdminSidebar'
import { InheritancePanel } from '@/components/config-inheritance/ConfigInheritance'
import { CodeSetsManager } from '@/components/code-sets/CodeSetsManager'
import { useApplicationCodeSets } from '@/hooks/use-application-code-sets'
import { useTenantDashboard } from '@/hooks'

import { PageHeader } from '@/components/layout/PageHeader'
import { PageFooter } from '@/components/layout/PageFooter'
// ----------------------------------------------------------------------------
// Types & catalogue
// ----------------------------------------------------------------------------

type CategoryId = 'academic' | 'health' | 'operations' | 'pastoral'

interface Category {
  id: CategoryId
  title: string
  subtitle: string
  icon: string
  iconClass: string
  badgeClass: string
}

type CardDetail =
  | { kind: 'tags'; tags: string[]; tone?: 'neutral' | 'danger' }
  | { kind: 'swatches'; swatches: { color: string; label: string }[]; caption: string }
  | { kind: 'strip'; left: string; right: string; leftIcon?: string }
  | { kind: 'tiles'; tiles: { title: string; caption: string }[] }

interface CodeSetCard {
  id: string
  category: CategoryId
  group: string // backend code set group this card will map to
  title: string
  description: string
  icon: string
  iconClass: string
  countLabel: string
  countLive?: boolean // shows the green "active" dot
  verified?: boolean
  featured?: boolean
  detail: CardDetail
  footerIcon: string
  footerIconClass?: string
  footerLabel: string
  actionLabel: string
  route?: string
}

const CATEGORIES: Category[] = [
  {
    id: 'academic',
    title: 'Academic & Curriculum Standards',
    subtitle: 'Core structural frameworks, class allocation tags, and assessment tiers',
    icon: 'school',
    iconClass: 'bg-blue-100 text-blue-700',
    badgeClass: 'text-blue-700',
  },
  {
    id: 'health',
    title: 'Early Years & Child Health Taxonomy',
    subtitle: 'Crèche, kindergarten health checks, schedules, and clinical tracking lists',
    icon: 'medical_services',
    iconClass: 'bg-teal-100 text-teal-700',
    badgeClass: 'text-teal-700',
  },
  {
    id: 'operations',
    title: 'Campus Operations & Logistics',
    subtitle: 'Boarding protocols, residential allocation tags, and learner administrative paperwork',
    icon: 'commute',
    iconClass: 'bg-blue-100 text-blue-700',
    badgeClass: 'text-blue-700',
  },
  {
    id: 'pastoral',
    title: 'Pastoral Care & Discipline Taxonomy',
    subtitle: 'Behavioral standards, corrective measures, merits, and learner pastoral dossiers',
    icon: 'balance',
    iconClass: 'bg-amber-100 text-amber-700',
    badgeClass: 'text-amber-700',
  },
]

// TODO: replace counts/details with live data once these groups exist in the code sets API
const CODE_SETS: CodeSetCard[] = [
  {
    id: 'sports-houses',
    category: 'academic',
    group: 'SPORTS_HOUSE',
    title: 'Sports Houses',
    description:
      'Inter-house sports teams, athletic houses, house colors, and learner house allocations across all campuses.',
    icon: 'emoji_events',
    iconClass: 'bg-blue-100 text-blue-700',
    countLabel: '4 Houses Active',
    countLive: true,
    verified: true,
    featured: true,
    detail: {
      kind: 'swatches',
      swatches: [
        { color: 'bg-blue-700', label: 'Blue (Eagles)' },
        { color: 'bg-red-600', label: 'Red (Falcons)' },
        { color: 'bg-teal-600', label: 'Green (Hawks)' },
        { color: 'bg-amber-400', label: 'Gold (Cheetahs)' },
      ],
      caption: 'Standardized Palette',
    },
    footerIcon: 'update',
    footerLabel: 'Updated 2d ago',
    actionLabel: 'Manage Sports Houses',
    route: '/tenant-config/sports-houses',
  },
  {
    id: 'subjects',
    category: 'academic',
    group: 'SUBJECT',
    title: 'Subjects Catalogue',
    description:
      'Comprehensive K-12 subjects master list categorized into Early Years, Primary, JSS Pre-Vocational, and SSS tracks (Science, Arts, Commercial).',
    icon: 'menu_book',
    iconClass: 'bg-teal-100 text-teal-700',
    countLabel: '42 Subjects',
    detail: { kind: 'tags', tags: ['Early Years', 'Primary 1-6', 'JSS', 'SSS Science/Arts'] },
    footerIcon: 'verified_user',
    footerLabel: 'WAEC / NERDC Sync',
    actionLabel: 'Manage Subjects',
    route: '/tenant-config/subjects',
  },
  {
    id: 'grading',
    category: 'academic',
    group: 'GRADING_SCALE',
    title: 'Grading Scales & CA Systems',
    description:
      'UBEC Basic 1–9 5-point scale, WAEC/NECO A1-F9 secondary standard, and Montessori early milestones.',
    icon: 'grade',
    iconClass: 'bg-slate-100 text-blue-700',
    countLabel: '3 Scales Enforced',
    detail: { kind: 'strip', left: 'A1-F9 Nigerian Rubric', right: '100pt Normalized' },
    footerIcon: 'domain',
    footerIconClass: 'text-teal-600',
    footerLabel: 'All Campuses Bound',
    actionLabel: 'Manage Grading',
  },
  {
    id: 'meal-plans',
    category: 'health',
    group: 'MEAL_PLAN',
    title: 'Meal Plans & Dietary Tiers',
    description:
      'Infant puree, toddler balanced nutrition, and allergy-safe alternatives (lactose-free, nut-free).',
    icon: 'restaurant',
    iconClass: 'bg-amber-100 text-amber-700',
    countLabel: '3 Menus',
    detail: { kind: 'tags', tags: ['Lactose Safe', 'Nut Free', 'Infant Semi-Solid'] },
    footerIcon: 'kitchen',
    footerLabel: 'Caterer Standard',
    actionLabel: 'Manage Plans',
  },
  {
    id: 'nap-schedules',
    category: 'health',
    group: 'NAP_SCHEDULE',
    title: 'Nap & Rest Schedules',
    description:
      'Morning nap (11:00 AM - 12:30 PM), afternoon rest (2:00 PM - 3:00 PM) for crèche and nursery pods.',
    icon: 'bedtime',
    iconClass: 'bg-slate-100 text-blue-700',
    countLabel: '2 Cohorts',
    detail: { kind: 'strip', left: 'Crèche Pods 1 & 2', right: '11:00 AM • 2:00 PM' },
    footerIcon: 'schedule',
    footerLabel: 'Pre-K Routine',
    actionLabel: 'Manage Schedules',
  },
  {
    id: 'immunization',
    category: 'health',
    group: 'IMMUNIZATION',
    title: 'Immunization Checklist',
    description:
      'NPHCDA standard schedule (BCG, OPV, Pentavalent, Measles, Yellow Fever, Vitamin A).',
    icon: 'vaccines',
    iconClass: 'bg-teal-100 text-teal-700',
    countLabel: '8 Statutory',
    countLive: true,
    detail: { kind: 'tags', tags: ['BCG', 'OPV 0-3', 'Penta 1-3', 'Yellow Fever'] },
    footerIcon: 'health_and_safety',
    footerLabel: 'Federal MOH Compliance',
    actionLabel: 'Manage Checklist',
  },
  {
    id: 'boarding',
    category: 'operations',
    group: 'BOARDING_TYPE',
    title: 'Dormitory & Boarding Types',
    description: 'Full Boarding (Residential Hall), Weekly Boarder, and Day Pupil commuter bus routes.',
    icon: 'apartment',
    iconClass: 'bg-slate-100 text-blue-700',
    countLabel: '3 Types',
    detail: {
      kind: 'tiles',
      tiles: [
        { title: 'Full Boarding', caption: 'Residential' },
        { title: 'Weekly Boarder', caption: 'Mon - Fri' },
        { title: 'Day Commuter', caption: 'Bus Routes' },
      ],
    },
    footerIcon: 'airline_seat_individual_suite',
    footerLabel: 'Capacity Linked',
    actionLabel: 'Manage Dorms',
  },
  {
    id: 'documents',
    category: 'operations',
    group: 'DOCUMENT_TYPE',
    title: 'Document & Certificate Types',
    description:
      'Birth certificate, transfer certificate, NIMC slip, medical clearance, exeat pass, and term report card.',
    icon: 'description',
    iconClass: 'bg-blue-100 text-blue-700',
    countLabel: '12 Templates',
    detail: { kind: 'tags', tags: ['NIMC Identity', 'Transfer Cert', 'Exeat Pass', 'Medical Waiver'] },
    footerIcon: 'lock_clock',
    footerIconClass: 'text-teal-600',
    footerLabel: 'Digital Vault Ready',
    actionLabel: 'Manage Docs',
  },
  {
    id: 'incidents',
    category: 'pastoral',
    group: 'INCIDENT_TYPE',
    title: 'Incident & Infraction Types',
    description:
      'Late coming, uniform violation, incomplete prep, classroom disruption, and serious misconduct.',
    icon: 'warning',
    iconClass: 'bg-red-100 text-red-600',
    countLabel: '8 Infractions',
    detail: {
      kind: 'tags',
      tone: 'danger',
      tags: ['Tier 1: Tardiness', 'Tier 2: Dress Code', 'Tier 3: Prep', 'Tier 4: Severe'],
    },
    footerIcon: 'gavel',
    footerLabel: 'Trust Disciplinary Board',
    actionLabel: 'Manage Incidents',
  },
  {
    id: 'corrective',
    category: 'pastoral',
    group: 'CORRECTIVE_ACTION',
    title: 'Corrective Actions & Merits',
    description:
      'Verbal reprimand, detention prep, parent conference, formal caution, plus academic merit badges.',
    icon: 'verified',
    iconClass: 'bg-teal-100 text-teal-700',
    countLabel: '6 Protocols',
    detail: {
      kind: 'strip',
      left: 'Merit Points Scale',
      leftIcon: 'military_tech',
      right: 'Formal Intervention Steps',
    },
    footerIcon: 'notifications_active',
    footerIconClass: 'text-teal-600',
    footerLabel: 'Automatic Guardian SMS',
    actionLabel: 'Manage Actions',
  },
]

// Leading integer of a count label ("42 Subjects" -> 42)
const countOf = (label: string) => parseInt(label, 10) || 0

// ----------------------------------------------------------------------------
// Small helpers
// ----------------------------------------------------------------------------

function Icon({ name, className = '' }: { name: string; className?: string }) {
  return (
    <span className={`material-symbols-outlined leading-none ${className}`} aria-hidden="true">
      {name}
    </span>
  )
}

const pill = 'text-[11px] font-bold tracking-wide'

// ----------------------------------------------------------------------------
// Page
// ----------------------------------------------------------------------------

export default function TenantConfigCodeSetsPage() {
  const navigate = useNavigate()
  const { data: dashboard } = useTenantDashboard()
  const totalSchools = dashboard?.statistics.totalSchools ?? 0
  const activeSchools = dashboard?.statistics.activeSchools ?? 0
  const campusLabel = `${totalSchools} ${totalSchools === 1 ? 'school' : 'schools'}`

  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<CategoryId | 'all'>('all')
  const [filterOpen, setFilterOpen] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const filterRef = useRef<HTMLDivElement>(null)
  const customTableRef = useRef<HTMLElement>(null)
  const { data: appCodeSets } = useApplicationCodeSets()

  // Close filter dropdown on outside click
  useEffect(() => {
    if (!filterOpen) return
    const onClick = (e: MouseEvent) => {
      if (!filterRef.current?.contains(e.target as Node)) setFilterOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [filterOpen])

  // Live application code sets (API) + the static taxonomy cards above them
  const liveSets = (appCodeSets ?? []).filter((c) => c.status !== 'ARCHIVED')
  const totalItems =
    CODE_SETS.reduce((sum, c) => sum + countOf(c.countLabel), 0) +
    liveSets.reduce((sum, c) => sum + c.activeValueCount, 0)
  const totalSets = CODE_SETS.length + liveSets.length
  const countByCategory = (id: CategoryId) => CODE_SETS.filter((c) => c.category === id).length

  const visibleSections = useMemo(() => {
    const term = search.toLowerCase().trim()
    return CATEGORIES.filter((cat) => filter === 'all' || cat.id === filter)
      .map((cat) => ({
        category: cat,
        cards: CODE_SETS.filter(
          (c) =>
            c.category === cat.id &&
            (!term ||
              [c.title, c.description, c.countLabel, c.footerLabel, ...tagsOf(c.detail)]
                .join(' ')
                .toLowerCase()
                .includes(term))
        ),
      }))
      .filter((s) => s.cards.length > 0)
  }, [search, filter])

  const filterLabel =
    filter === 'all'
      ? `All Modules (${totalSets})`
      : CATEGORIES.find((c) => c.id === filter)!.title

  const openCard = (card: CodeSetCard) => {
    if (card.route) navigate(card.route)
    else toast(`${card.title} management is coming soon`, { icon: '🛠️' })
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <TenantAdminSidebar />
      <div className="pl-72 pt-16">
        <PageHeader />
        <main className="relative min-h-screen px-8 py-8 w-full">
          <div className="flex flex-col w-full max-w-7xl mx-auto pb-20">
            {/* ── Title & stats ──────────────────────────────────────── */}
            <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-6 pb-6">
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <span className={`${pill} uppercase text-blue-700 bg-blue-100 px-2.5 py-1 rounded-full`}>
                    System Configuration
                  </span>
                  <span className="text-xs text-slate-400">•</span>
                  <span className={`${pill} uppercase text-teal-700 tracking-wider`}>
                    Tenant Level Inherited
                  </span>
                </div>
                <h1 className="text-4xl font-bold tracking-tight text-slate-900">
                  Code Sets Management
                </h1>
                <p className="text-base text-slate-600 max-w-3xl">
                  Central repository for standardized dropdown choices, categories, and taxonomies
                  inherited across all {campusLabel}.
                </p>
              </div>
              <div className="flex items-center gap-3 self-start xl:self-auto bg-slate-100 p-2 rounded-2xl shadow-sm">
                <Stat
                  icon="account_tree"
                  iconClass="bg-blue-100 text-blue-700"
                  label="Active Taxonomies"
                  value={`${totalSets} Domains`}
                />
                <Stat
                  icon="verified"
                  iconClass="bg-teal-100 text-teal-700"
                  label="Total Master Items"
                  value={`${totalItems} Records`}
                />
              </div>
            </div>

            {/* ── School adoption & override policy ─────────────────── */}
            <div className="mb-8">
              <InheritancePanel moduleKey="code-sets" />
            </div>

            {/* ── Search, filter, add ────────────────────────────────── */}
            <div className="bg-white rounded-2xl p-4 shadow-sm mb-10 flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="relative w-full md:w-96 flex items-center">
                <Icon name="search" className="absolute left-3.5 text-[20px] text-slate-400" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full bg-slate-50 pl-10 pr-4 py-2.5 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-slate-100 transition-all"
                  placeholder="Search code sets, categories, or keywords..."
                  type="text"
                />
              </div>
              <div className="flex items-center gap-3 w-full md:w-auto justify-end">
                <div className="relative" ref={filterRef}>
                  <button
                    onClick={() => setFilterOpen((o) => !o)}
                    className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-50 text-slate-900 hover:bg-slate-100 transition-colors shadow-sm"
                  >
                    <Icon name="filter_list" className="text-[18px] text-blue-700" />
                    <span className="text-sm font-semibold max-w-[14rem] truncate">{filterLabel}</span>
                    <Icon name="expand_more" className="text-[16px] text-slate-400" />
                  </button>
                  {filterOpen && (
                    <div className="absolute right-0 mt-2 w-72 bg-white rounded-xl shadow-xl p-2 z-30 flex flex-col gap-1">
                      <FilterOption
                        label="All Categories"
                        count={totalSets}
                        active={filter === 'all'}
                        onClick={() => {
                          setFilter('all')
                          setFilterOpen(false)
                        }}
                      />
                      {CATEGORIES.map((cat) => (
                        <FilterOption
                          key={cat.id}
                          label={cat.title}
                          count={countByCategory(cat.id)}
                          active={filter === cat.id}
                          onClick={() => {
                            setFilter(cat.id)
                            setFilterOpen(false)
                          }}
                        />
                      ))}
                    </div>
                  )}
                </div>
                <button
                  onClick={() => {
                    customTableRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                    setImportOpen(true)
                  }}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white ring-1 ring-slate-200 text-slate-900 hover:bg-slate-50 shadow-sm transition-all"
                >
                  <Icon name="upload_file" className="text-[18px] text-teal-700" />
                  <span className="text-sm font-semibold whitespace-nowrap">Import Excel / CSV</span>
                </button>
                <button
                  onClick={() => {
                    customTableRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                    setModalOpen(true)
                  }}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-700 text-white hover:bg-blue-600 shadow-md hover:shadow-lg transition-all active:scale-[0.98]"
                >
                  <Icon name="add_circle" className="text-[18px]" />
                  <span className="text-sm font-semibold whitespace-nowrap">New Code Set</span>
                </button>
              </div>
            </div>

            {/* ── Category sections ──────────────────────────────────── */}
            {visibleSections.length === 0 && (
              <div className="bg-white rounded-2xl p-12 text-center shadow-sm mb-14">
                <Icon name="search_off" className="text-[40px] text-slate-300" />
                <p className="mt-3 text-sm text-slate-600">
                  No standard taxonomies match “{search}” (application code sets are listed below).{' '}
                  <button onClick={() => setSearch('')} className="text-blue-700 font-semibold hover:underline">
                    Clear search
                  </button>
                </p>
              </div>
            )}

            {visibleSections.map(({ category, cards }) => {
              const total = countByCategory(category.id)
              return (
                <section key={category.id} className="flex flex-col gap-5 mb-14">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shadow-sm ${category.iconClass}`}
                      >
                        <Icon name={category.icon} className="text-[20px]" />
                      </div>
                      <div>
                        <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
                          {category.title}
                        </h2>
                        <span className="text-xs text-slate-600">{category.subtitle}</span>
                      </div>
                    </div>
                    <span
                      className={`${pill} uppercase bg-slate-100 px-3 py-1 rounded-full shrink-0 ${category.badgeClass}`}
                    >
                      {total} {total === 1 ? 'Category' : 'Categories'}
                    </span>
                  </div>
                  <div
                    className={`grid grid-cols-1 md:grid-cols-2 gap-6 ${total >= 3 ? 'xl:grid-cols-3' : ''}`}
                  >
                    {cards.map((card) => (
                      <CodeSetCardView key={card.id} card={card} onOpen={() => openCard(card)} />
                    ))}
                  </div>
                </section>
              )
            })}

            {/* ── Application code sets (live) ───────────────────────── */}
            <section ref={customTableRef} className="flex flex-col gap-5 mb-14 scroll-mt-8">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center shadow-sm bg-violet-100 text-violet-700">
                  <Icon name="dataset" className="text-[20px]" />
                </div>
                <div>
                  <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Application Code Sets</h2>
                  <span className="text-xs text-slate-600">
                    The option lists your schools' forms use. Each trust manages its own; codes never change once created.
                  </span>
                </div>
              </div>
              <CodeSetsManager
                search={search}
                createOpen={modalOpen}
                onCreateOpenChange={setModalOpen}
                importOpen={importOpen}
                onImportOpenChange={setImportOpen}
              />
            </section>

            {/* ── Inheritance notice ─────────────────────────────────── */}
            <div className="relative bg-white rounded-3xl p-8 shadow-sm overflow-hidden flex flex-col md:flex-row items-center gap-8">
              <div className="absolute -right-10 -bottom-10 w-64 h-64 bg-blue-600/5 rounded-full pointer-events-none" />
              <div className="w-16 h-16 rounded-2xl bg-teal-100 text-teal-700 flex items-center justify-center shrink-0 shadow-sm">
                <Icon name="lightbulb" className="text-[36px]" />
              </div>
              <div className="flex flex-col gap-2 flex-grow">
                <div className="flex items-center gap-2">
                  <span className={`${pill} uppercase text-teal-700 tracking-widest`}>Enforced Core Rule</span>
                  <span className="w-1.5 h-1.5 rounded-full bg-teal-600" />
                  <span className="text-xs text-slate-600">Offline sync enabled</span>
                </div>
                <h3 className="text-lg font-semibold text-slate-900">Trust-Wide Inheritance Rule</h3>
                <p className="text-base text-slate-600 max-w-4xl">
                  Any code set item added or updated at the tenant level becomes available in dropdown
                  menus across all {campusLabel}. Local modifications are restricted to authorized
                  campus administrators with trust governance privileges.
                </p>
              </div>
              <div className="shrink-0 flex flex-col items-center md:items-end justify-center gap-2 bg-slate-50 px-5 py-3.5 rounded-2xl">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-teal-600 animate-pulse" />
                  <span className="text-sm font-semibold text-slate-900">
                    {activeSchools}/{totalSchools} Campuses Active
                  </span>
                </div>
                <span className="text-xs text-slate-600 text-right">Inheriting tenant code sets</span>
              </div>
            </div>
          </div>
        </main>
        <PageFooter />
      </div>

    </div>
  )
}

// ----------------------------------------------------------------------------
// Sub-components
// ----------------------------------------------------------------------------

function tagsOf(detail: CardDetail): string[] {
  switch (detail.kind) {
    case 'tags':
      return detail.tags
    case 'swatches':
      return detail.swatches.map((s) => s.label)
    case 'strip':
      return [detail.left, detail.right]
    case 'tiles':
      return detail.tiles.map((t) => t.title)
  }
}

function Stat(props: { icon: string; iconClass: string; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 px-4 py-2 bg-white rounded-xl shadow-sm">
      <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${props.iconClass}`}>
        <Icon name={props.icon} className="text-[18px]" />
      </div>
      <div className="flex flex-col">
        <span className={`${pill} text-slate-500 uppercase`}>{props.label}</span>
        <span className="text-lg font-semibold text-slate-900">{props.value}</span>
      </div>
    </div>
  )
}

function FilterOption(props: { label: string; count: number; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={props.onClick}
      className={`w-full text-left px-3 py-2 rounded-lg text-sm flex items-center justify-between gap-3 hover:bg-slate-100 ${
        props.active ? 'bg-blue-50 text-blue-800 font-semibold' : 'text-slate-900'
      }`}
    >
      <span>{props.label}</span>
      <span className={`${pill} text-slate-400`}>{props.count}</span>
    </button>
  )
}

function CardDetailView({ detail }: { detail: CardDetail }) {
  switch (detail.kind) {
    case 'tags':
      return (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {detail.tags.map((t, i) => (
            <span
              key={t}
              className={`${pill} px-2 py-0.5 rounded ${
                detail.tone === 'danger'
                  ? `bg-red-50 text-red-600 ${i === detail.tags.length - 1 ? 'bg-red-100' : ''}`
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {t}
            </span>
          ))}
        </div>
      )
    case 'swatches':
      return (
        <div className="flex items-center gap-2 pt-2">
          {detail.swatches.map((s) => (
            <span
              key={s.label}
              title={s.label}
              className={`w-5 h-5 rounded-full ring-2 ring-white shadow-sm ${s.color}`}
            />
          ))}
          <span className={`${pill} text-slate-400 ml-1`}>{detail.caption}</span>
        </div>
      )
    case 'strip':
      return (
        <div className="p-2.5 rounded-xl bg-slate-50 flex items-center justify-between gap-2 text-slate-600">
          <span className={`${pill} flex items-center gap-1 ${detail.leftIcon ? 'text-teal-700' : ''}`}>
            {detail.leftIcon && <Icon name={detail.leftIcon} className="text-[14px]" />}
            {detail.left}
          </span>
          <span className={`${pill} text-blue-700`}>{detail.right}</span>
        </div>
      )
    case 'tiles':
      return (
        <div className="grid grid-cols-3 gap-2 pt-2">
          {detail.tiles.map((t) => (
            <div key={t.title} className="p-2.5 rounded-xl bg-slate-100 text-center">
              <span className={`${pill} block text-slate-900`}>{t.title}</span>
              <span className="text-xs text-slate-500">{t.caption}</span>
            </div>
          ))}
        </div>
      )
  }
}

function CodeSetCardView({ card, onOpen }: { card: CodeSetCard; onOpen: () => void }) {
  return (
    <div
      className={`relative bg-white rounded-2xl p-6 shadow-sm transition-all duration-300 flex flex-col justify-between group overflow-hidden ${
        card.featured ? 'hover:shadow-xl' : 'hover:shadow-lg'
      }`}
    >
      {card.featured && (
        <div className="absolute top-0 right-0 w-32 h-32 bg-blue-600/5 rounded-bl-full pointer-events-none transition-transform group-hover:scale-110" />
      )}
      <div className="flex flex-col gap-4 relative z-10">
        <div className="flex items-start justify-between">
          <div className={`w-12 h-12 rounded-xl flex items-center justify-center shadow-sm ${card.iconClass}`}>
            <Icon name={card.icon} className="text-[24px]" />
          </div>
          {card.countLive ? (
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-50 text-teal-800">
              <span className="w-2 h-2 rounded-full bg-teal-600" />
              <span className={pill}>{card.countLabel}</span>
            </div>
          ) : (
            <span className={`${pill} px-3 py-1 rounded-full bg-slate-100 text-slate-600`}>
              {card.countLabel}
            </span>
          )}
        </div>
        <div>
          <h3 className="text-lg font-semibold text-slate-900 mb-1 flex items-center gap-1.5">
            {card.title}
            {card.verified && <Icon name="verified" className="text-[16px] text-amber-600" />}
          </h3>
          <p className="text-sm text-slate-600 line-clamp-2">{card.description}</p>
        </div>
        <CardDetailView detail={card.detail} />
      </div>
      <div className="mt-6 pt-4 flex items-center justify-between gap-3 relative z-10">
        <span className="text-xs text-slate-600 flex items-center gap-1">
          <Icon name={card.footerIcon} className={`text-[14px] ${card.footerIconClass ?? 'text-slate-400'}`} />
          {card.footerLabel}
        </span>
        <button
          onClick={onOpen}
          className={
            card.featured
              ? 'inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-700 text-white text-sm font-semibold hover:bg-blue-600 shadow-sm hover:shadow transition-all'
              : 'inline-flex items-center gap-1 px-3 py-2 rounded-xl text-blue-700 text-sm font-semibold hover:bg-slate-100 transition-colors'
          }
        >
          {card.actionLabel}
          <Icon name="arrow_forward" className="text-[18px]" />
        </button>
      </div>
    </div>
  )
}
