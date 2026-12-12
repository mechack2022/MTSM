// ============================================================================
// TENANT CONFIGURATION - SUBJECTS CATALOGUE
// ============================================================================
// Standardized K-12 subject directory inherited by every campus.
// Frontend-only for now: all data is dummy data held in local state until the
// subjects API is implemented.
// ============================================================================

import { useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { TenantAdminSidebar } from '@/components/layout/TenantAdminSidebar'
import { InheritancePanel } from '@/components/config-inheritance/ConfigInheritance'

import { PageHeader } from '@/components/layout/PageHeader'
import { PageFooter } from '@/components/layout/PageFooter'
// ----------------------------------------------------------------------------
// Types
// ----------------------------------------------------------------------------

type Tier = 'ey' | 'primary' | 'jss' | 'sss'
type SubjectType = 'core' | 'elective' | 'elective-mandatory' | 'pre-voc' | 'trade'
type Track = 'stem' | 'arts' | 'commercial' | 'languages' | 'general'
type Grading = 'ubec' | 'waec' | 'narrative'

interface Subject {
  id: string
  code: string
  name: string
  description: string
  icon: string
  tier: Tier
  type: SubjectType
  track: Track
  grading: Grading
  periods: number // per week, 30-minute periods
  adoption: number // campuses offering
  assessment: string
  lab?: boolean
  active: boolean
}

const CAMPUS_COUNT = 15

const TIERS: Record<Tier, { label: string; short: string }> = {
  ey: { label: 'Early Years & Nursery', short: 'Early Years (EY)' },
  primary: { label: 'Primary Education (Basic 1–6)', short: 'Primary Basic 1-6' },
  jss: { label: 'Junior Secondary (JSS 1–3)', short: 'Junior Secondary (JSS)' },
  sss: { label: 'Senior Secondary (SSS 1–3)', short: 'Senior Secondary (SSS)' },
}

const TYPES: Record<SubjectType, { label: string; badge: string; cls: string }> = {
  core: { label: 'Core (Compulsory)', badge: 'Core Compulsory', cls: 'bg-blue-50 text-blue-700' },
  elective: { label: 'Elective', badge: 'Elective', cls: 'bg-slate-100 text-slate-600' },
  'elective-mandatory': {
    label: 'Elective (Mandatory 1)',
    badge: 'Elective (Mandatory 1)',
    cls: 'bg-teal-100 text-teal-800',
  },
  'pre-voc': { label: 'Pre-Vocational', badge: 'Pre-Voc', cls: 'bg-teal-100 text-teal-800' },
  trade: { label: 'Trade / Vocational', badge: 'Trade Req', cls: 'bg-amber-100 text-amber-800' },
}

const TRACKS: Record<Track, string> = {
  stem: 'Science & STEM',
  arts: 'Arts & Humanities',
  commercial: 'Commercial / Business',
  languages: 'Languages',
  general: 'General Education',
}

const GRADINGS: Record<Grading, string> = {
  ubec: 'UBEC 1-9 Standard',
  waec: 'WAEC / NECO (A1-F9)',
  narrative: 'Early Years Narrative',
}

// ----------------------------------------------------------------------------
// Dummy data
// ----------------------------------------------------------------------------

let seq = 0
const s = (p: Omit<Subject, 'id' | 'active'> & { active?: boolean }): Subject => ({
  id: `subj-${++seq}`,
  active: true,
  ...p,
})

const EY = { tier: 'ey' as const, grading: 'narrative' as const, assessment: 'Narrative observation' }
const PRI = { tier: 'primary' as const, grading: 'ubec' as const, assessment: '40% CA + 60% Exam' }
const JSS = { tier: 'jss' as const, grading: 'ubec' as const, assessment: '40% CA + 60% BECE' }
const SSS = { tier: 'sss' as const, grading: 'waec' as const, assessment: '30% CA + 70% WAEC' }

const INITIAL_SUBJECTS: Subject[] = [
  // Early Years
  s({ ...EY, code: 'EY_ARTS', name: 'Creative Arts & Sensory Play', description: 'Motor dexterity, clay sculpting, color recognition', icon: 'palette', type: 'core', track: 'arts', periods: 5, adoption: 15 }),
  s({ ...EY, code: 'EY_PHON', name: 'Phonics & Early Literacy', description: 'Jolly Phonics blending, letter sounds, oral rhymes', icon: 'record_voice_over', type: 'core', track: 'languages', periods: 6, adoption: 15 }),
  s({ ...EY, code: 'EY_NUM', name: 'Numeracy & Quantitative Reasoning', description: 'Number patterns 1-100, shape sorting, simple measurement', icon: 'calculate', type: 'core', track: 'stem', periods: 5, adoption: 15 }),
  s({ ...EY, code: 'EY_FRN', name: 'French for Tots', description: 'Bilingual nursery immersion, basic conversation', icon: 'translate', type: 'elective', track: 'languages', periods: 2, adoption: 11 }),
  s({ ...EY, code: 'EY_ICT', name: 'ICT & Digital Play', description: 'Tablet interaction, interactive phonics apps, mouse control', icon: 'devices', type: 'elective', track: 'stem', periods: 2, adoption: 13 }),
  s({ ...EY, code: 'EY_RHY', name: 'Rhymes & Storytelling', description: 'Nursery rhymes, oral storytelling, listening skills', icon: 'music_note', type: 'core', track: 'languages', periods: 3, adoption: 15 }),
  s({ ...EY, code: 'EY_MOTOR', name: 'Motor Development', description: 'Gross motor play, balance, coordination games', icon: 'directions_run', type: 'core', track: 'general', periods: 3, adoption: 15 }),
  s({ ...EY, code: 'EY_HAND', name: 'Handwriting & Pre-Writing', description: 'Pencil grip, tracing, letter formation', icon: 'draw', type: 'core', track: 'languages', periods: 3, adoption: 15 }),

  // Primary
  s({ ...PRI, code: 'SUBJ_PRI_MATH', name: 'Mathematics', description: 'Arithmetic, Algebra basics, Practical geometry', icon: 'functions', type: 'core', track: 'stem', periods: 6, adoption: 15 }),
  s({ ...PRI, code: 'SUBJ_PRI_ENG', name: 'English Studies & Phonics', description: 'Grammar, Composition, Reading comprehension', icon: 'auto_stories', type: 'core', track: 'languages', periods: 6, adoption: 15 }),
  s({ ...PRI, code: 'SUBJ_PRI_BST', name: 'Basic Science & Technology', description: 'Living things, energy, materials, basic tools', icon: 'biotech', type: 'core', track: 'stem', periods: 4, adoption: 15, lab: true }),
  s({ ...PRI, code: 'SUBJ_PRI_LANG', name: 'Nigerian Languages (Yoruba / Igbo / Hausa)', description: 'Regional mother-tongue selection per school geography', icon: 'forum', type: 'elective-mandatory', track: 'languages', periods: 3, adoption: 15, assessment: '30% Oral + 30% CA + 40% Exam' }),
  s({ ...PRI, code: 'SUBJ_PRI_SOS', name: 'Social Studies', description: 'Family, community, Nigerian society and values', icon: 'groups', type: 'core', track: 'arts', periods: 3, adoption: 15 }),
  s({ ...PRI, code: 'SUBJ_PRI_CIV', name: 'Civic Education', description: 'Citizenship, rights and responsibilities', icon: 'gavel', type: 'core', track: 'general', periods: 2, adoption: 15 }),
  s({ ...PRI, code: 'SUBJ_PRI_CRS', name: 'Christian Religious Studies', description: 'Bible stories, moral instruction', icon: 'church', type: 'elective', track: 'arts', periods: 2, adoption: 14 }),
  s({ ...PRI, code: 'SUBJ_PRI_IRS', name: 'Islamic Religious Studies', description: 'Quranic studies, moral instruction', icon: 'mosque', type: 'elective', track: 'arts', periods: 2, adoption: 9 }),
  s({ ...PRI, code: 'SUBJ_PRI_CCA', name: 'Cultural & Creative Arts', description: 'Drawing, music, drama, crafts', icon: 'theater_comedy', type: 'core', track: 'arts', periods: 2, adoption: 15 }),
  s({ ...PRI, code: 'SUBJ_PRI_CMP', name: 'Computer Studies', description: 'Keyboarding, basic computing, digital safety', icon: 'computer', type: 'core', track: 'stem', periods: 2, adoption: 15, lab: true }),
  s({ ...PRI, code: 'SUBJ_PRI_PHE', name: 'Physical & Health Education', description: 'Athletics, hygiene, health habits', icon: 'sports_soccer', type: 'core', track: 'general', periods: 2, adoption: 15 }),
  s({ ...PRI, code: 'SUBJ_PRI_FRN', name: 'French Language', description: 'Basic French vocabulary and conversation', icon: 'translate', type: 'elective', track: 'languages', periods: 2, adoption: 12 }),

  // JSS
  s({ ...JSS, code: 'JSS_MATH', name: 'General Mathematics', description: 'Number, algebra, geometry, statistics', icon: 'functions', type: 'core', track: 'stem', periods: 5, adoption: 15 }),
  s({ ...JSS, code: 'JSS_ENG', name: 'English Language', description: 'Grammar, comprehension, essay writing', icon: 'auto_stories', type: 'core', track: 'languages', periods: 5, adoption: 15 }),
  s({ ...JSS, code: 'JSS_BTECH', name: 'Basic Technology (Woodwork, Metal & Tech Draw)', description: 'Workshop Practical', icon: 'construction', type: 'pre-voc', track: 'stem', periods: 3, adoption: 15, lab: true }),
  s({ ...JSS, code: 'JSS_AGR', name: 'Agricultural Science (Crops, Poultry & Livestock)', description: 'School Farm Practicum', icon: 'agriculture', type: 'pre-voc', track: 'stem', periods: 3, adoption: 13, lab: true }),
  s({ ...JSS, code: 'JSS_BST', name: 'Business Studies (Bookkeeping & Commerce)', description: 'Pre-Commercial Track', icon: 'storefront', type: 'pre-voc', track: 'commercial', periods: 3, adoption: 15 }),
  s({ ...JSS, code: 'JSS_FRN', name: 'French Language', description: 'Conversational and written French', icon: 'translate', type: 'elective', track: 'languages', periods: 2, adoption: 12 }),
  s({ ...JSS, code: 'JSS_BSC', name: 'Basic Science', description: 'Integrated science concepts', icon: 'science', type: 'core', track: 'stem', periods: 4, adoption: 15, lab: true }),
  s({ ...JSS, code: 'JSS_CIV', name: 'Civic Studies', description: 'Citizenship and national values', icon: 'gavel', type: 'core', track: 'general', periods: 2, adoption: 15 }),
  s({ ...JSS, code: 'JSS_HEC', name: 'Home Economics', description: 'Food, nutrition, home management', icon: 'soup_kitchen', type: 'pre-voc', track: 'general', periods: 2, adoption: 14, lab: true }),
  s({ ...JSS, code: 'JSS_CMP', name: 'Computer Science', description: 'Computing fundamentals, intro to programming', icon: 'computer', type: 'core', track: 'stem', periods: 2, adoption: 15, lab: true }),
  s({ ...JSS, code: 'JSS_CRS', name: 'Christian Religious Studies', description: 'Biblical studies and ethics', icon: 'church', type: 'elective', track: 'arts', periods: 2, adoption: 14 }),
  s({ ...JSS, code: 'JSS_IRS', name: 'Islamic Religious Studies', description: 'Islamic studies and ethics', icon: 'mosque', type: 'elective', track: 'arts', periods: 2, adoption: 9 }),
  s({ ...JSS, code: 'JSS_CCA', name: 'Cultural & Creative Arts', description: 'Fine art, music, drama', icon: 'theater_comedy', type: 'core', track: 'arts', periods: 2, adoption: 15 }),
  s({ ...JSS, code: 'JSS_LANG', name: 'Nigerian Language', description: 'Yoruba / Igbo / Hausa', icon: 'forum', type: 'elective-mandatory', track: 'languages', periods: 2, adoption: 15 }),

  // SSS — Science
  s({ ...SSS, code: 'SSS_PHY', name: 'Physics', description: 'Mechanics, Waves, Thermodynamics • Mandatory 2-hr Lab Session', icon: 'bolt', type: 'core', track: 'stem', periods: 5, adoption: 15, lab: true }),
  s({ ...SSS, code: 'SSS_CHM', name: 'Chemistry', description: 'Organic Chemistry, Stoichiometry • Mandatory 2-hr Lab Session', icon: 'science', type: 'core', track: 'stem', periods: 5, adoption: 15, lab: true }),
  s({ ...SSS, code: 'SSS_BIO', name: 'Biology', description: 'Ecology, Genetics, Anatomy • Dissection & Specimen Practical', icon: 'biotech', type: 'core', track: 'stem', periods: 5, adoption: 15, lab: true }),
  s({ ...SSS, code: 'SSS_FMATH', name: 'Further Mathematics', description: 'Calculus, Vectors, Matrices • For Advanced Engineering Candidates', icon: 'functions', type: 'elective', track: 'stem', periods: 4, adoption: 10 }),
  s({ ...SSS, code: 'SSS_AGR', name: 'Agricultural Science', description: 'Crop and animal production, soil science', icon: 'agriculture', type: 'elective', track: 'stem', periods: 3, adoption: 12, lab: true }),
  s({ ...SSS, code: 'SSS_GEO', name: 'Geography', description: 'Physical and human geography, map reading', icon: 'public', type: 'elective', track: 'stem', periods: 3, adoption: 15 }),
  s({ ...SSS, code: 'SSS_TD', name: 'Technical Drawing', description: 'Orthographic projection, engineering drawing', icon: 'architecture', type: 'elective', track: 'stem', periods: 3, adoption: 8, lab: true }),
  // SSS — Commercial
  s({ ...SSS, code: 'SSS_ACC', name: 'Financial Accounting', description: 'Ledgers, trial balance, final accounts', icon: 'account_balance', type: 'core', track: 'commercial', periods: 4, adoption: 15 }),
  s({ ...SSS, code: 'SSS_COM', name: 'Commerce', description: 'Trade, banking, insurance, transport', icon: 'storefront', type: 'core', track: 'commercial', periods: 4, adoption: 15 }),
  s({ ...SSS, code: 'SSS_ECO', name: 'Economics', description: 'Micro & macroeconomics, Nigerian economy', icon: 'trending_up', type: 'core', track: 'commercial', periods: 4, adoption: 15 }),
  s({ ...SSS, code: 'SSS_OFP', name: 'Office Practice', description: 'Office procedures, records management', icon: 'business_center', type: 'elective', track: 'commercial', periods: 2, adoption: 9 }),
  s({ ...SSS, code: 'SSS_MKT', name: 'Marketing', description: 'Marketing concepts, salesmanship', icon: 'campaign', type: 'elective', track: 'commercial', periods: 2, adoption: 7 }),
  // SSS — Arts
  s({ ...SSS, code: 'SSS_LIT', name: 'Literature in English', description: 'Prose, drama, poetry (WAEC set texts)', icon: 'menu_book', type: 'core', track: 'arts', periods: 4, adoption: 15 }),
  s({ ...SSS, code: 'SSS_GOV', name: 'Government', description: 'Political systems, Nigerian constitution', icon: 'account_balance', type: 'core', track: 'arts', periods: 4, adoption: 15 }),
  s({ ...SSS, code: 'SSS_HIS', name: 'History', description: 'Nigerian and West African history', icon: 'history_edu', type: 'elective', track: 'arts', periods: 3, adoption: 11 }),
  s({ ...SSS, code: 'SSS_CRS', name: 'Christian Religious Studies', description: 'Biblical texts and themes', icon: 'church', type: 'elective', track: 'arts', periods: 3, adoption: 14 }),
  s({ ...SSS, code: 'SSS_IRS', name: 'Islamic Religious Studies', description: 'Quran, Hadith, Islamic history', icon: 'mosque', type: 'elective', track: 'arts', periods: 3, adoption: 9 }),
  s({ ...SSS, code: 'SSS_VA', name: 'Visual Arts', description: 'Drawing, painting, art history', icon: 'palette', type: 'elective', track: 'arts', periods: 3, adoption: 10, lab: true }),
  // SSS — Trade
  s({ ...SSS, code: 'SSS_DPR', name: 'Data Processing & Web Skills', description: 'Federal Trade/Vocational Requirement for WAEC candidates', icon: 'dns', type: 'trade', track: 'general', periods: 2, adoption: 15, lab: true }),
  s({ ...SSS, code: 'SSS_CAT', name: 'Catering Craft Practice', description: 'Food preparation, kitchen hygiene', icon: 'restaurant', type: 'trade', track: 'general', periods: 2, adoption: 8, lab: true }),
  s({ ...SSS, code: 'SSS_GSM', name: 'GSM Maintenance', description: 'Phone repair and electronics basics', icon: 'smartphone', type: 'trade', track: 'general', periods: 2, adoption: 6, lab: true }),
]

// SSS tab grouping: trade subjects get their own tab regardless of track
type SssTab = 'stem' | 'commercial' | 'arts' | 'trade'
const SSS_TABS: { id: SssTab; label: string }[] = [
  { id: 'stem', label: 'Science & STEM' },
  { id: 'commercial', label: 'Commercial' },
  { id: 'arts', label: 'Arts & Hum' },
  { id: 'trade', label: 'Trade / Voc' },
]
const sssTabOf = (x: Subject): SssTab =>
  x.type === 'trade' ? 'trade' : x.track === 'commercial' ? 'commercial' : x.track === 'arts' ? 'arts' : 'stem'

// ----------------------------------------------------------------------------
// Helpers
// ----------------------------------------------------------------------------

function Icon({ name, className = '' }: { name: string; className?: string }) {
  return (
    <span className={`material-symbols-outlined leading-none ${className}`} aria-hidden="true">
      {name}
    </span>
  )
}

const pill = 'text-[11px] font-bold tracking-wide'
const load = (p: number) => `${p} periods / wk (${p * 30} min)`

function TypeBadge({ type, short = false }: { type: SubjectType; short?: boolean }) {
  const t = TYPES[type]
  const label = short && type === 'core' ? 'Core' : t.badge
  return <span className={`${pill} uppercase px-2.5 py-0.5 rounded-full whitespace-nowrap ${t.cls}`}>{label}</span>
}

function CodeChip({ code }: { code: string }) {
  return (
    <span className="px-2 py-0.5 rounded text-[11px] bg-slate-100 font-mono text-slate-600 whitespace-nowrap">{code}</span>
  )
}

type QuickFilter = 'core' | 'trade' | 'nigerian-lang' | 'lab'

const QUICK_FILTERS: { id: QuickFilter; label: string; test: (x: Subject) => boolean }[] = [
  { id: 'core', label: 'Only Core', test: (x) => x.type === 'core' },
  { id: 'trade', label: 'Trade Subjects', test: (x) => x.type === 'trade' || x.type === 'pre-voc' },
  { id: 'nigerian-lang', label: 'Nigerian Languages', test: (x) => /nigerian|yoruba|igbo|hausa/i.test(x.name) },
  { id: 'lab', label: 'Lab / Practical Required', test: (x) => !!x.lab },
]

// ----------------------------------------------------------------------------
// Page
// ----------------------------------------------------------------------------

export default function TenantConfigSubjectsPage() {
  const [subjects, setSubjects] = useState<Subject[]>(INITIAL_SUBJECTS)
  const [search, setSearch] = useState('')
  const [tierFilter, setTierFilter] = useState<Tier | ''>('')
  const [typeFilter, setTypeFilter] = useState<SubjectType | ''>('')
  const [trackFilter, setTrackFilter] = useState<Track | ''>('')
  const [gradingFilter, setGradingFilter] = useState<Grading | ''>('')
  const [quick, setQuick] = useState<QuickFilter | null>(null)
  const [showInactive, setShowInactive] = useState(false)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [syncing, setSyncing] = useState(false)
  const [editing, setEditing] = useState<Subject | 'new' | null>(null)
  const [viewing, setViewing] = useState<Subject | null>(null)
  const [assignOpen, setAssignOpen] = useState(false)

  // ── Derived ──────────────────────────────────────────────────────────────
  const active = subjects.filter((x) => x.active)
  const counts = {
    core: active.filter((x) => x.type === 'core').length,
    elective: active.filter((x) => x.type === 'elective' || x.type === 'elective-mandatory').length,
    voc: active.filter((x) => x.type === 'pre-voc' || x.type === 'trade').length,
  }

  const filtered = useMemo(() => {
    const term = search.toLowerCase().trim()
    const q = QUICK_FILTERS.find((f) => f.id === quick)
    return subjects.filter(
      (x) =>
        (showInactive || x.active) &&
        (!tierFilter || x.tier === tierFilter) &&
        (!typeFilter || x.type === typeFilter) &&
        (!trackFilter || x.track === trackFilter) &&
        (!gradingFilter || x.grading === gradingFilter) &&
        (!q || q.test(x)) &&
        (!term || `${x.name} ${x.code} ${x.description}`.toLowerCase().includes(term))
    )
  }, [subjects, search, tierFilter, typeFilter, trackFilter, gradingFilter, quick, showInactive])

  const byTier = (t: Tier) => filtered.filter((x) => x.tier === t)
  const filtersActive = !!(search || tierFilter || typeFilter || trackFilter || gradingFilter || quick)

  // ── Actions ──────────────────────────────────────────────────────────────
  const toggleSelect = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const clearFilters = () => {
    setSearch('')
    setTierFilter('')
    setTypeFilter('')
    setTrackFilter('')
    setGradingFilter('')
    setQuick(null)
  }

  const handleSync = () => {
    setSyncing(true)
    setTimeout(() => {
      setSyncing(false)
      toast.success(`Subjects catalogue synced to all ${CAMPUS_COUNT} campuses`)
    }, 1200)
  }

  const bulkDeactivate = () => {
    if (!selected.size) return toast.error('Select subjects first')
    const coreLocked = subjects.filter((x) => selected.has(x.id) && x.type === 'core').length
    setSubjects((prev) => prev.map((x) => (selected.has(x.id) && x.type !== 'core' ? { ...x, active: false } : x)))
    const done = selected.size - coreLocked
    toast.success(
      `${done} subject${done === 1 ? '' : 's'} deactivated` +
        (coreLocked ? ` • ${coreLocked} core subject${coreLocked === 1 ? '' : 's'} skipped (trust-locked)` : '')
    )
    setSelected(new Set())
  }

  const assignToTier = (tier: Tier) => {
    setSubjects((prev) => prev.map((x) => (selected.has(x.id) ? { ...x, tier } : x)))
    toast.success(`${selected.size} subject${selected.size === 1 ? '' : 's'} moved to ${TIERS[tier].short}`)
    setSelected(new Set())
    setAssignOpen(false)
  }

  const saveSubject = (subject: Subject) => {
    setSubjects((prev) => {
      const exists = prev.some((x) => x.id === subject.id)
      return exists ? prev.map((x) => (x.id === subject.id ? subject : x)) : [...prev, subject]
    })
    toast.success(`${subject.name} ${editing === 'new' ? 'added to' : 'updated in'} the catalogue`)
    setEditing(null)
  }

  const toggleActive = (subject: Subject) => {
    if (subject.type === 'core' && subject.active)
      return toast.error('Core subjects are trust-locked and cannot be deactivated')
    setSubjects((prev) => prev.map((x) => (x.id === subject.id ? { ...x, active: !x.active } : x)))
    toast.success(`${subject.name} ${subject.active ? 'deactivated' : 'reactivated'}`)
  }

  const comingSoon = (label: string) => toast(`${label} is coming soon`, { icon: '🛠️' })

  const rowProps = {
    selected,
    onToggleSelect: toggleSelect,
    onEdit: (x: Subject) => setEditing(x),
    onView: (x: Subject) => setViewing(x),
  }

  const select =
    'w-full appearance-none pl-3 pr-8 py-2 rounded-lg bg-slate-50 text-slate-900 text-xs font-semibold cursor-pointer focus:outline-none focus:bg-slate-100'

  return (
    <div className="min-h-screen bg-slate-50">
      <TenantAdminSidebar />
      <div className="pl-72 pt-16">
        <PageHeader />
        <main className="relative min-h-screen px-8 py-8 w-full">
          <div className="flex flex-col w-full max-w-7xl mx-auto">
            {/* ── Header ──────────────────────────────────────────────── */}
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-6">
              <div className="flex flex-col gap-1.5 min-w-0">
                <div className="flex items-center gap-2">
                  <span className={`${pill} uppercase text-blue-700`}>Tenant Settings</span>
                  <span className="text-slate-400 text-xs">/</span>
                  <span className={`${pill} uppercase text-slate-500`}>Code Sets</span>
                  <span className="text-slate-400 text-xs">/</span>
                  <span className={`${pill} uppercase text-slate-500`}>Subjects Catalogue</span>
                </div>
                <h1 className="text-3xl font-bold tracking-tight text-slate-900 flex flex-wrap items-center gap-3">
                  Subjects Catalogue Management
                  <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-teal-100 text-teal-800 text-xs font-semibold">
                    <Icon name="verified" className="text-[14px] text-teal-600" /> NERDC 2024.3 Core
                  </span>
                </h1>
                <p className="text-sm text-slate-600 max-w-3xl">
                  Standardized K-12 subject directory and curriculum taxonomy inherited across all {CAMPUS_COUNT}{' '}
                  schools in the trust.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  onClick={() => comingSoon('CSV / Excel import')}
                  className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-white hover:bg-slate-100 text-slate-900 text-sm font-semibold shadow-sm"
                >
                  <Icon name="upload_file" className="text-[18px]" /> Import via CSV / Excel
                </button>
                <button
                  onClick={handleSync}
                  disabled={syncing}
                  className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-white hover:bg-slate-100 text-slate-900 text-sm font-semibold shadow-sm disabled:opacity-70"
                >
                  <Icon name="sync" className={`text-[18px] text-teal-600 ${syncing ? 'animate-spin' : ''}`} />
                  {syncing ? 'Syncing…' : 'Sync Catalogue to All Campuses'}
                </button>
                <button
                  onClick={() => setEditing('new')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-600 text-white text-sm font-semibold shadow-md"
                >
                  <Icon name="add" className="text-[20px]" /> Add New Subject
                </button>
              </div>
            </div>

            {/* ── School adoption & override policy ─────────────────── */}
            <div className="mb-8">
              <InheritancePanel moduleKey="subjects" />
            </div>

            {/* ── KPIs ────────────────────────────────────────────────── */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
              <Kpi label="Master Directory" icon="library_books" iconCls="bg-blue-100 text-blue-700" value={`${active.length} Master Subjects`}>
                <span className="inline-block w-2 h-2 rounded-full bg-blue-700" />
                <span>{counts.core} Core</span>
                <span className="text-slate-300">•</span>
                <span>{counts.elective} Electives</span>
                <span className="text-slate-300">•</span>
                <span>{counts.voc} Voc</span>
              </Kpi>
              <Kpi label="Educational Tiers" icon="layers" iconCls="bg-teal-100 text-teal-700" value={`${Object.keys(TIERS).length} Tiers Covered`}>
                <span className="truncate">Early Years, Basic 1–6, JSS 1–3, SSS 1–3</span>
              </Kpi>
              <Kpi label="Curriculum Standard" icon="policy" iconCls="bg-amber-100 text-amber-800" value="NERDC & Cambridge">
                <Icon name="check_circle" className="text-teal-600 text-[14px]" />
                <span>Federal Ministry Aligned</span>
              </Kpi>
              <Kpi label="Campus Sync Status" icon="dns" iconCls="bg-teal-100 text-teal-800" value={`${CAMPUS_COUNT}/${CAMPUS_COUNT} Campuses Synced`}>
                <span className="w-2 h-2 rounded-full bg-teal-600" />
                <span>Zero schema drift</span>
              </Kpi>
            </div>

            {/* ── Search & filters ────────────────────────────────────── */}
            <div className="bg-white p-4 rounded-xl shadow-sm mb-6 flex flex-col gap-4">
              <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
                <div className="relative flex-1 min-w-[260px]">
                  <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[20px]" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 bg-slate-50 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-slate-100"
                    placeholder="Search subject name or code (e.g., SSS_PHY, EY_NUM)..."
                  />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <SelectWrap>
                    <select className={select} value={tierFilter} onChange={(e) => setTierFilter(e.target.value as Tier | '')}>
                      <option value="">All Tiers ({Object.keys(TIERS).length})</option>
                      {Object.entries(TIERS).map(([k, v]) => (
                        <option key={k} value={k}>{v.short}</option>
                      ))}
                    </select>
                  </SelectWrap>
                  <SelectWrap>
                    <select className={select} value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as SubjectType | '')}>
                      <option value="">Subject Type (All)</option>
                      {Object.entries(TYPES).map(([k, v]) => (
                        <option key={k} value={k}>{v.label}</option>
                      ))}
                    </select>
                  </SelectWrap>
                  <SelectWrap>
                    <select className={select} value={trackFilter} onChange={(e) => setTrackFilter(e.target.value as Track | '')}>
                      <option value="">Department / Track (All)</option>
                      {Object.entries(TRACKS).map(([k, v]) => (
                        <option key={k} value={k}>{v}</option>
                      ))}
                    </select>
                  </SelectWrap>
                  <SelectWrap>
                    <select className={select} value={gradingFilter} onChange={(e) => setGradingFilter(e.target.value as Grading | '')}>
                      <option value="">Grading Scheme (All)</option>
                      {Object.entries(GRADINGS).map(([k, v]) => (
                        <option key={k} value={k}>{v}</option>
                      ))}
                    </select>
                  </SelectWrap>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`${pill} uppercase text-slate-400`}>Quick Filters:</span>
                  {QUICK_FILTERS.map((f) => (
                    <button
                      key={f.id}
                      onClick={() => setQuick(quick === f.id ? null : f.id)}
                      className={`px-2.5 py-1 rounded-full ${pill} transition-colors ${
                        quick === f.id ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                  <label className={`flex items-center gap-1.5 ml-1 ${pill} text-slate-500 cursor-pointer select-none`}>
                    <input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} className="w-3.5 h-3.5 rounded" />
                    Show inactive
                  </label>
                  {filtersActive && (
                    <button onClick={clearFilters} className={`${pill} text-blue-700 hover:underline ml-1`}>
                      Clear all
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {selected.size > 0 && (
                    <span className="text-xs text-slate-600 flex items-center gap-1">
                      {selected.size} selected
                      <button onClick={() => setSelected(new Set())} className="text-blue-700 font-semibold hover:underline">
                        Clear
                      </button>
                    </span>
                  )}
                  <div className="relative">
                    <button
                      onClick={() => (selected.size ? setAssignOpen((o) => !o) : toast.error('Select subjects first'))}
                      className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-900 text-xs font-semibold flex items-center gap-1.5"
                    >
                      <Icon name="rule_folder" className="text-[16px]" /> Assign to Tier
                    </button>
                    {assignOpen && (
                      <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-xl p-2 z-30 flex flex-col gap-1">
                        {Object.entries(TIERS).map(([k, v]) => (
                          <button
                            key={k}
                            onClick={() => assignToTier(k as Tier)}
                            className="text-left px-3 py-2 rounded-lg text-sm hover:bg-slate-100"
                          >
                            {v.short}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <button
                    onClick={bulkDeactivate}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-red-50 hover:text-red-600 text-slate-600 text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Icon name="block" className="text-[16px]" /> Bulk Deactivate
                  </button>
                </div>
              </div>
            </div>

            {filtered.length === 0 && (
              <div className="bg-white rounded-xl p-12 text-center shadow-sm mb-6">
                <Icon name="search_off" className="text-[40px] text-slate-300" />
                <p className="mt-3 text-sm text-slate-600">
                  No subjects match these filters.{' '}
                  <button onClick={clearFilters} className="text-blue-700 font-semibold hover:underline">Clear filters</button>
                </p>
              </div>
            )}

            {/* ── Early Years ─────────────────────────────────────────── */}
            {byTier('ey').length > 0 && (
              <TableSection
                icon="child_care"
                iconCls="bg-teal-100 text-teal-800"
                title="Early Years & Nursery Catalogue"
                badge={`${byTier('ey').filter((x) => x.active).length} Subjects Active`}
                subtitle="Foundational play-based sensory and developmental tracking (Creche, Pre-Nursery, Nursery 1–2)"
                status={`${CAMPUS_COUNT}/${CAMPUS_COUNT} Campuses Offering`}
                columns={['Subject Details & Code', 'Curriculum Type', 'Weekly Load', 'Campus Adoption']}
                rows={byTier('ey')}
                collapseAfter={filtersActive ? undefined : 5}
                renderCells={(x) => [
                  <TypeBadge key="t" type={x.type} />,
                  <span key="l" className="text-xs text-slate-900">{load(x.periods)}</span>,
                  <Adoption key="a" n={x.adoption} />,
                ]}
                {...rowProps}
              />
            )}

            {/* ── Primary ─────────────────────────────────────────────── */}
            {byTier('primary').length > 0 && (
              <TableSection
                icon="school"
                iconCls="bg-blue-100 text-blue-800"
                title="Primary Education (Basic 1–6)"
                badge={`${byTier('primary').filter((x) => x.active).length} Subjects Standardized`}
                subtitle="NERDC Universal Basic Education (UBE) primary framework + Trust STEM enrichment"
                status={`All ${CAMPUS_COUNT} Campuses Synced`}
                columns={['Subject Name & Code', 'Department / Track', 'Subject Type', 'Continuous Assessment']}
                rows={byTier('primary')}
                collapseAfter={filtersActive ? undefined : 6}
                renderCells={(x) => [
                  <span key="tr" className="text-xs text-slate-900">{TRACKS[x.track]}</span>,
                  <TypeBadge key="t" type={x.type} />,
                  <span key="ca" className="text-xs text-slate-900">{x.assessment}</span>,
                ]}
                {...rowProps}
              />
            )}

            {/* ── JSS & SSS ───────────────────────────────────────────── */}
            {(byTier('jss').length > 0 || byTier('sss').length > 0) && (
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 mb-6">
                {byTier('jss').length > 0 && (
                  <JssSection
                    rows={byTier('jss')}
                    collapseAfter={filtersActive ? undefined : 6}
                    onManageScheme={() => comingSoon('BECE scheme management')}
                    {...rowProps}
                  />
                )}
                {byTier('sss').length > 0 && <SssSection rows={byTier('sss')} {...rowProps} />}
              </div>
            )}

            {/* ── Governance banner ───────────────────────────────────── */}
            <div className="p-5 rounded-xl bg-slate-200/60 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-sm mb-6">
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-blue-700 flex items-center justify-center shrink-0 shadow-sm">
                  <Icon name="lock" className="text-white text-[22px]" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-slate-900">Trust-Level Curriculum Lock</h3>
                  <p className="text-xs text-slate-600 max-w-3xl mt-0.5">
                    Subjects tagged as <span className="font-bold text-slate-900">CORE</span> are locked and enforced
                    uniformly across all {CAMPUS_COUNT} member campuses. Campus principals may only toggle school-level
                    electives or add custom extracurricular clubs for their local timetable.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
                <button onClick={() => comingSoon('Audit exceptions')} className="px-4 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-900 text-xs font-semibold shadow-sm">
                  Audit Exceptions
                </button>
                <button onClick={() => comingSoon('Governance policy')} className="px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold shadow-sm hover:bg-blue-600">
                  Governance Policy
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-slate-400 text-xs pt-2 pb-8">
              <div className="flex items-center gap-2">
                <Icon name="verified_user" className="text-[16px]" />
                <span>Compliant with NDPA 2023 & NERDC Universal Basic Education Scheme</span>
              </div>
              <span>Catalogue: {subjects.length} subjects ({subjects.length - active.length} inactive)</span>
            </div>
          </div>
        </main>
        <PageFooter />
      </div>

      {editing && (
        <SubjectModal
          subject={editing === 'new' ? null : editing}
          existingCodes={subjects.filter((x) => editing === 'new' || x.id !== editing.id).map((x) => x.code)}
          onClose={() => setEditing(null)}
          onSave={saveSubject}
        />
      )}
      {viewing && (
        <SubjectDrawer
          subject={subjects.find((x) => x.id === viewing.id) ?? viewing}
          onClose={() => setViewing(null)}
          onEdit={() => {
            setEditing(viewing)
            setViewing(null)
          }}
          onToggleActive={() => toggleActive(subjects.find((x) => x.id === viewing.id) ?? viewing)}
        />
      )}
    </div>
  )
}

// ----------------------------------------------------------------------------
// Building blocks
// ----------------------------------------------------------------------------

function SelectWrap({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative">
      {children}
      <Icon name="arrow_drop_down" className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-[18px]" />
    </div>
  )
}

function Kpi(props: { label: string; icon: string; iconCls: string; value: string; children: React.ReactNode }) {
  return (
    <div className="p-5 rounded-xl bg-white shadow-sm flex flex-col justify-between relative overflow-hidden group hover:shadow-md transition-all">
      <div className="absolute -right-6 -top-6 w-24 h-24 rounded-full bg-blue-600/5 group-hover:bg-blue-600/10 transition-colors pointer-events-none" />
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">{props.label}</span>
        <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${props.iconCls}`}>
          <Icon name={props.icon} className="text-[20px]" />
        </div>
      </div>
      <div>
        <div className="text-xl font-semibold text-slate-900">{props.value}</div>
        <div className="flex items-center gap-2 mt-1.5 text-xs text-slate-600 min-w-0">{props.children}</div>
      </div>
    </div>
  )
}

function Adoption({ n }: { n: number }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-slate-900 font-medium">{n}/{CAMPUS_COUNT}</span>
      <div className="w-16 h-1.5 rounded-full bg-slate-100 overflow-hidden">
        <div className="h-full bg-teal-600" style={{ width: `${(n / CAMPUS_COUNT) * 100}%` }} />
      </div>
    </div>
  )
}

interface RowHandlers {
  selected: Set<string>
  onToggleSelect: (id: string) => void
  onEdit: (x: Subject) => void
  onView: (x: Subject) => void
}

function SelectBox({ x, selected, onToggleSelect }: { x: Subject } & Pick<RowHandlers, 'selected' | 'onToggleSelect'>) {
  return (
    <input
      type="checkbox"
      aria-label={`Select ${x.name}`}
      checked={selected.has(x.id)}
      onChange={() => onToggleSelect(x.id)}
      className="w-4 h-4 rounded shrink-0 cursor-pointer"
    />
  )
}

function InactiveTag({ x }: { x: Subject }) {
  return x.active ? null : (
    <span className={`${pill} uppercase px-2 py-0.5 rounded bg-red-50 text-red-600`}>Inactive</span>
  )
}

function useCollapse<T>(rows: T[], after?: number) {
  const [expanded, setExpanded] = useState(false)
  const collapsible = after !== undefined && rows.length > after
  return {
    visible: collapsible && !expanded ? rows.slice(0, after) : rows,
    hidden: collapsible ? rows.slice(after) : [],
    expanded,
    toggle: () => setExpanded((e) => !e),
  }
}

function TableSection(
  props: {
    icon: string
    iconCls: string
    title: string
    badge: string
    subtitle: string
    status: string
    columns: [string, string, string, string]
    rows: Subject[]
    collapseAfter?: number
    renderCells: (x: Subject) => React.ReactNode[]
  } & RowHandlers
) {
  const { visible, hidden, expanded, toggle } = useCollapse(props.rows, props.collapseAfter)

  return (
    <div className="bg-white rounded-xl shadow-sm mb-6 overflow-hidden">
      <div className="p-5 bg-slate-50 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${props.iconCls}`}>
            <Icon name={props.icon} className="text-[22px]" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold text-slate-900">{props.title}</h2>
              <span className={`px-2 py-0.5 rounded-full bg-slate-200 ${pill} text-slate-600`}>{props.badge}</span>
            </div>
            <p className="text-xs text-slate-600">{props.subtitle}</p>
          </div>
        </div>
        <span className={`${pill} uppercase text-teal-700`}>{props.status}</span>
      </div>

      <div className="overflow-x-auto">
        <div className="min-w-[760px]">
          <div className="grid grid-cols-12 px-5 py-2.5 bg-slate-100 text-xs font-semibold text-slate-600 uppercase tracking-wider">
            <div className="col-span-5 pl-7">{props.columns[0]}</div>
            <div className="col-span-2">{props.columns[1]}</div>
            <div className="col-span-2">{props.columns[2]}</div>
            <div className="col-span-2">{props.columns[3]}</div>
            <div className="col-span-1 text-right">Actions</div>
          </div>
          {visible.map((x) => {
            const cells = props.renderCells(x)
            const isCore = x.type === 'core'
            return (
              <div
                key={x.id}
                className={`grid grid-cols-12 items-center px-5 py-3.5 hover:bg-slate-50 transition-colors ${
                  x.active ? '' : 'opacity-60'
                } ${props.selected.has(x.id) ? 'bg-blue-50/50' : ''}`}
              >
                <div className="col-span-5 flex items-center gap-3 min-w-0">
                  <SelectBox x={x} selected={props.selected} onToggleSelect={props.onToggleSelect} />
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      isCore ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    <Icon name={x.icon} className="text-[18px]" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900">{x.name}</span>
                      <CodeChip code={x.code} />
                      <InactiveTag x={x} />
                    </div>
                    <span className="text-xs text-slate-600">{x.description}</span>
                  </div>
                </div>
                <div className="col-span-2">{cells[0]}</div>
                <div className="col-span-2">{cells[1]}</div>
                <div className="col-span-2">{cells[2]}</div>
                <div className="col-span-1 flex items-center justify-end gap-1">
                  <button onClick={() => props.onEdit(x)} title="Edit subject" className="p-1 rounded hover:bg-slate-100 text-slate-500 hover:text-blue-700">
                    <Icon name="edit" className="text-[18px]" />
                  </button>
                  <button onClick={() => props.onView(x)} title="View details" className="p-1 rounded hover:bg-slate-100 text-slate-500 hover:text-teal-700">
                    <Icon name="visibility" className="text-[18px]" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {hidden.length > 0 && (
        <div className="px-5 py-2.5 bg-slate-50 text-center">
          <button onClick={toggle} className="text-blue-700 text-xs font-semibold inline-flex items-center gap-1 hover:underline">
            {expanded
              ? 'Show fewer'
              : `View remaining ${hidden.length} subjects (${hidden.map((x) => x.name.split(' ')[0]).join(', ')})`}
            <Icon name={expanded ? 'expand_less' : 'expand_more'} className="text-[16px]" />
          </button>
        </div>
      )}
    </div>
  )
}

const dotColor = (t: SubjectType) =>
  t === 'core' ? 'bg-blue-700' : t === 'pre-voc' || t === 'trade' ? 'bg-teal-600' : 'bg-slate-400'

function CompactRow({ x, meta, ...h }: { x: Subject; meta: string } & RowHandlers) {
  return (
    <div
      className={`p-3 rounded-lg flex items-center justify-between gap-3 ${
        h.selected.has(x.id) ? 'bg-blue-50' : 'bg-slate-50'
      } ${x.active ? '' : 'opacity-60'}`}
    >
      <div className="flex items-center gap-3 min-w-0">
        <SelectBox x={x} selected={h.selected} onToggleSelect={h.onToggleSelect} />
        <span className={`w-2 h-2 rounded-full shrink-0 ${dotColor(x.type)}`} />
        <button onClick={() => h.onView(x)} className="text-left min-w-0">
          <p className="text-sm font-semibold text-slate-900 flex flex-wrap items-center gap-2">
            {x.name} <InactiveTag x={x} />
          </p>
          <p className="text-[11px] text-slate-600 font-mono truncate">{meta}</p>
        </button>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <TypeBadge type={x.type} short />
        <button onClick={() => h.onEdit(x)} title="Edit subject" className="p-1 rounded hover:bg-slate-200 text-slate-500">
          <Icon name="settings" className="text-[18px]" />
        </button>
      </div>
    </div>
  )
}

function JssSection({
  rows,
  collapseAfter,
  onManageScheme,
  ...h
}: { rows: Subject[]; collapseAfter?: number; onManageScheme: () => void } & RowHandlers) {
  const { visible, hidden, expanded, toggle } = useCollapse(rows, collapseAfter)
  return (
    <div className="bg-white rounded-xl shadow-sm flex flex-col justify-between overflow-hidden">
      <div>
        <div className="p-5 bg-slate-50 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-900 flex items-center justify-center">
              <Icon name="history_edu" className="text-[22px]" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold text-slate-900">Junior Secondary (JSS 1–3)</h2>
                <span className={`px-2 py-0.5 rounded-full bg-slate-200 ${pill} text-slate-600`}>{rows.length} Subjects</span>
              </div>
              <p className="text-xs text-slate-600">BECE / Junior WAEC Certification standard</p>
            </div>
          </div>
          <button onClick={onManageScheme} className="px-2.5 py-1.5 rounded-lg bg-slate-200 text-slate-900 text-xs font-semibold hover:bg-slate-300 shrink-0">
            Manage BECE Scheme
          </button>
        </div>
        <div className="p-4 flex flex-col gap-2">
          {visible.map((x) => (
            <CompactRow
              key={x.id}
              x={x}
              meta={`${x.code} • ${x.periods} periods/wk • ${x.lab ? 'Practical' : TYPES[x.type].label}`}
              {...h}
            />
          ))}
        </div>
      </div>
      {hidden.length > 0 && (
        <button onClick={toggle} className="p-3 bg-slate-50 text-center text-xs text-slate-600 hover:text-blue-700">
          {expanded
            ? 'Show fewer'
            : `${hidden.length} additional subjects active: ${hidden.map((x) => x.name.split(' (')[0]).join(', ')}`}
        </button>
      )}
    </div>
  )
}

function SssSection({ rows, ...h }: { rows: Subject[] } & RowHandlers) {
  const [tab, setTab] = useState<SssTab>('stem')
  const tabCounts = Object.fromEntries(SSS_TABS.map((t) => [t.id, rows.filter((x) => sssTabOf(x) === t.id).length]))
  // If the current tab is empty under filters, fall back to the first non-empty one
  const current = tabCounts[tab] ? tab : SSS_TABS.find((t) => tabCounts[t.id])?.id ?? tab
  const inTab = rows.filter((x) => sssTabOf(x) === current)

  return (
    <div className="bg-white rounded-xl shadow-sm flex flex-col justify-between overflow-hidden">
      <div>
        <div className="p-5 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-700 text-white flex items-center justify-center">
              <Icon name="workspace_premium" className="text-[22px]" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-semibold text-slate-900">Senior Secondary (SSS 1–3)</h2>
                <span className={`px-2 py-0.5 rounded-full bg-slate-200 ${pill} text-slate-600`}>Tracks & WAEC/NECO</span>
              </div>
              <p className="text-xs text-slate-600">Organized by Science, Arts & Humanities, Commercial, and Trade</p>
            </div>
          </div>
          <Icon name="account_tree" className="text-slate-400 text-[20px]" />
        </div>
        <div className="p-4">
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 pb-3 mb-3" role="tablist">
            {SSS_TABS.map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={current === t.id}
                disabled={!tabCounts[t.id]}
                onClick={() => setTab(t.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors disabled:opacity-40 ${
                  current === t.id ? 'bg-blue-700 text-white' : 'bg-slate-100 text-slate-900 hover:bg-slate-200'
                }`}
              >
                {t.label} ({tabCounts[t.id]})
              </button>
            ))}
          </div>
          <div className="flex flex-col gap-2.5">
            {inTab.map((x) => (
              <div
                key={x.id}
                className={`p-3 rounded-lg flex items-center justify-between gap-3 ${
                  h.selected.has(x.id) ? 'bg-blue-50' : 'bg-slate-50'
                } ${x.active ? '' : 'opacity-60'}`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <SelectBox x={x} selected={h.selected} onToggleSelect={h.onToggleSelect} />
                  <button onClick={() => h.onView(x)} className="text-left min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900">{x.name}</span>
                      <CodeChip code={x.code} />
                      <InactiveTag x={x} />
                    </div>
                    <p className="text-xs text-slate-600">{x.description}</p>
                  </button>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {x.type === 'core' ? (
                    <span className={`${pill} uppercase px-2 py-0.5 rounded bg-blue-50 text-blue-700 whitespace-nowrap`}>
                      {SSS_TABS.find((t) => t.id === sssTabOf(x))!.label.split(' ')[0]} Core
                    </span>
                  ) : (
                    <TypeBadge type={x.type} />
                  )}
                  <button onClick={() => h.onEdit(x)} title="Edit subject" className="p-1 rounded hover:bg-slate-200 text-slate-500">
                    <Icon name="settings" className="text-[18px]" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="p-3 bg-slate-50 text-center text-xs text-slate-600">WAEC Syllabus 2024–2027 Version 4.1 Loaded</div>
    </div>
  )
}

// ----------------------------------------------------------------------------
// Detail drawer
// ----------------------------------------------------------------------------

function SubjectDrawer(props: {
  subject: Subject
  onClose: () => void
  onEdit: () => void
  onToggleActive: () => void
}) {
  const x = props.subject
  useEscape(props.onClose)
  const rows: [string, React.ReactNode][] = [
    ['Code', <CodeChip key="c" code={x.code} />],
    ['Tier', TIERS[x.tier].short],
    ['Type', <TypeBadge key="t" type={x.type} />],
    ['Department / Track', TRACKS[x.track]],
    ['Grading Scheme', GRADINGS[x.grading]],
    ['Weekly Load', load(x.periods)],
    ['Assessment', x.assessment],
    ['Lab / Practical', x.lab ? 'Required' : 'Not required'],
    ['Campus Adoption', <Adoption key="a" n={x.adoption} />],
    ['Status', x.active ? 'Active' : 'Inactive'],
  ]
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/30" onMouseDown={(e) => e.target === e.currentTarget && props.onClose()}>
      <aside role="dialog" aria-modal="true" aria-label={x.name} className="w-full max-w-md h-full bg-white shadow-2xl p-6 flex flex-col gap-5 overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
              <Icon name={x.icon} className="text-[24px]" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-slate-900">{x.name}</h3>
              <p className="text-xs text-slate-600">{x.description}</p>
            </div>
          </div>
          <button onClick={props.onClose} aria-label="Close" className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:bg-slate-100">
            <Icon name="close" className="text-[20px]" />
          </button>
        </div>
        <dl className="divide-y divide-slate-100">
          {rows.map(([k, v]) => (
            <div key={k} className="py-2.5 flex items-center justify-between gap-4 text-sm">
              <dt className="text-slate-500">{k}</dt>
              <dd className="text-slate-900 font-medium text-right">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-auto flex items-center justify-between gap-3 pt-4">
          <button
            onClick={props.onToggleActive}
            className={`px-4 py-2 rounded-lg text-sm font-semibold ${
              x.active ? 'text-red-600 hover:bg-red-50' : 'text-teal-700 hover:bg-teal-50'
            }`}
          >
            {x.active ? 'Deactivate' : 'Reactivate'}
          </button>
          <button onClick={props.onEdit} className="px-4 py-2 rounded-lg bg-blue-700 text-white text-sm font-semibold hover:bg-blue-600">
            Edit Subject
          </button>
        </div>
      </aside>
    </div>
  )
}

// ----------------------------------------------------------------------------
// Add / edit modal
// ----------------------------------------------------------------------------

function useEscape(onClose: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
}

function SubjectModal(props: {
  subject: Subject | null
  existingCodes: string[]
  onClose: () => void
  onSave: (s: Subject) => void
}) {
  useEscape(props.onClose)
  const [form, setForm] = useState<Subject>(
    props.subject ?? {
      id: `subj-new-${Date.now()}`,
      code: '',
      name: '',
      description: '',
      icon: 'menu_book',
      tier: 'primary',
      type: 'core',
      track: 'general',
      grading: 'ubec',
      periods: 3,
      adoption: CAMPUS_COUNT,
      assessment: '40% CA + 60% Exam',
      lab: false,
      active: true,
    }
  )
  const [error, setError] = useState<string | null>(null)
  const set = <K extends keyof Subject>(k: K, v: Subject[K]) => setForm((f) => ({ ...f, [k]: v }))

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const code = form.code.trim().toUpperCase()
    if (!form.name.trim()) return setError('Subject name is required.')
    if (!/^[A-Z0-9_]+$/.test(code)) return setError('Code may only contain letters, numbers and underscores.')
    if (props.existingCodes.includes(code)) return setError(`Code ${code} is already in use.`)
    if (form.periods < 1 || form.periods > 15) return setError('Weekly load must be between 1 and 15 periods.')
    props.onSave({ ...form, code, name: form.name.trim(), description: form.description.trim() })
  }

  const field = 'w-full bg-slate-50 px-3 py-2 rounded-lg text-sm text-slate-900 focus:outline-none focus:bg-slate-100 focus:ring-2 focus:ring-blue-500/20'
  const label = 'block text-xs font-semibold text-slate-700 mb-1'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4" onMouseDown={(e) => e.target === e.currentTarget && props.onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby="subject-modal-title" className="bg-white w-full max-w-2xl rounded-3xl p-6 md:p-8 shadow-2xl flex flex-col gap-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center text-blue-700">
              <Icon name={props.subject ? 'edit' : 'add'} className="text-[20px]" />
            </div>
            <div>
              <h3 id="subject-modal-title" className="text-lg font-semibold text-slate-900">
                {props.subject ? `Edit ${props.subject.name}` : 'Add New Subject'}
              </h3>
              <span className="text-xs text-slate-600">Changes propagate to all {CAMPUS_COUNT} campuses on next sync</span>
            </div>
          </div>
          <button onClick={props.onClose} aria-label="Close" className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:bg-slate-100">
            <Icon name="close" className="text-[20px]" />
          </button>
        </div>

        <form onSubmit={submit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="sm-name" className={label}>Subject Name</label>
            <input id="sm-name" autoFocus value={form.name} onChange={(e) => set('name', e.target.value)} className={field} placeholder="e.g. Physics" />
          </div>
          <div>
            <label htmlFor="sm-code" className={label}>Subject Code</label>
            <input id="sm-code" value={form.code} onChange={(e) => set('code', e.target.value.toUpperCase())} className={`${field} font-mono`} placeholder="e.g. SSS_PHY" />
          </div>
          <div>
            <label htmlFor="sm-tier" className={label}>Educational Tier</label>
            <select id="sm-tier" value={form.tier} onChange={(e) => set('tier', e.target.value as Tier)} className={field}>
              {Object.entries(TIERS).map(([k, v]) => <option key={k} value={k}>{v.short}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="sm-desc" className={label}>Description / Syllabus Focus</label>
            <input id="sm-desc" value={form.description} onChange={(e) => set('description', e.target.value)} className={field} placeholder="Key topics covered" />
          </div>
          <div>
            <label htmlFor="sm-type" className={label}>Subject Type</label>
            <select id="sm-type" value={form.type} onChange={(e) => set('type', e.target.value as SubjectType)} className={field}>
              {Object.entries(TYPES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="sm-track" className={label}>Department / Track</label>
            <select id="sm-track" value={form.track} onChange={(e) => set('track', e.target.value as Track)} className={field}>
              {Object.entries(TRACKS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="sm-grading" className={label}>Grading Scheme</label>
            <select id="sm-grading" value={form.grading} onChange={(e) => set('grading', e.target.value as Grading)} className={field}>
              {Object.entries(GRADINGS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="sm-periods" className={label}>Weekly Load (30-min periods)</label>
            <input id="sm-periods" type="number" min={1} max={15} value={form.periods} onChange={(e) => set('periods', Number(e.target.value))} className={field} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="sm-assess" className={label}>Continuous Assessment Split</label>
            <input id="sm-assess" value={form.assessment} onChange={(e) => set('assessment', e.target.value)} className={field} placeholder="e.g. 40% CA + 60% Exam" />
          </div>
          <label className="sm:col-span-2 flex items-center gap-3 p-3 rounded-xl bg-slate-50 cursor-pointer select-none text-sm text-slate-900">
            <input type="checkbox" checked={!!form.lab} onChange={(e) => set('lab', e.target.checked)} className="w-4 h-4 rounded" />
            Requires lab / practical sessions
          </label>

          {error && (
            <p className="sm:col-span-2 text-sm text-red-700 bg-red-50 px-3 py-2 rounded-lg flex items-center gap-2">
              <Icon name="error" className="text-[18px]" /> {error}
            </p>
          )}

          <div className="sm:col-span-2 flex items-center justify-end gap-3 pt-2">
            <button type="button" onClick={props.onClose} className="px-5 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100">
              Cancel
            </button>
            <button type="submit" className="px-6 py-2.5 rounded-xl bg-blue-700 text-white text-sm font-semibold hover:bg-blue-600 shadow-md">
              {props.subject ? 'Save Changes' : 'Add Subject'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
