// ============================================================================
// TENANT CONFIGURATION - SPORTS HOUSES
// ============================================================================
// Inter-house sports teams, colors and learner allocations standardized
// across every campus. Frontend-only for now: all data is dummy data held in
// local state until the sports houses API is implemented.
// ============================================================================

import { useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { TenantAdminSidebar } from '@/components/layout/TenantAdminSidebar'
import { InheritancePanel } from '@/components/config-inheritance/ConfigInheritance'

import { PageHeader } from '@/components/layout/PageHeader'
import { PageFooter } from '@/components/layout/PageFooter'
import { TablePager, usePagination } from '@/components/table/TablePager'
// ----------------------------------------------------------------------------
// Types & dummy data
// ----------------------------------------------------------------------------

interface House {
  id: string
  name: string
  alias: string
  motto: string
  patron: string
  captains: string
  color: string // hex
  icon: string
  award?: string
}

type CampusStatus = 'live' | 'auto-balanced' | 'syncing'

interface Campus {
  id: string
  name: string
  level: string
  icon: string
  counts: Record<string, number> // houseId -> learners
  status: CampusStatus
}

const TOTAL_LEARNERS = 1428
const PARITY_THRESHOLD = 5 // % deviation from an even split before flagging

const INITIAL_HOUSES: House[] = [
  {
    id: 'blue',
    name: 'Blue House',
    alias: 'Lord Lugard House',
    motto: 'Leadership & Excellence',
    patron: 'Dr. Adebayo Ogunleye',
    captains: 'David Adeleke & Amina Bello (SSS 3)',
    color: '#2563EB',
    icon: 'tsunami',
    award: '🏆 Defending Champions (2024 Gala)',
  },
  {
    id: 'red',
    name: 'Red House',
    alias: 'Queen Amina House',
    motto: 'Courage & Valor',
    patron: 'Mrs. Folashade Aina',
    captains: 'Emeka Okafor & Zainab Aliyu',
    color: '#EF4444',
    icon: 'local_fire_department',
    award: '🥈 1st Runner-Up (2024 Relay)',
  },
  {
    id: 'green',
    name: 'Green House',
    alias: 'Usman Dan Fodio House',
    motto: 'Honor & Integrity',
    patron: 'Alhaji Musa Danjuma',
    captains: 'Chidiebere Eze & Fatima Sanusi',
    color: '#0D9488',
    icon: 'forest',
    award: '🥉 Best March Past & Spirit',
  },
  {
    id: 'yellow',
    name: 'Yellow House',
    alias: 'Queen Moremi House',
    motto: 'Victory & Wisdom',
    patron: 'Chief Olumide Bankole',
    captains: 'Tolu Ajayi & Joshua King',
    color: '#F59E0B',
    icon: 'wb_sunny',
    award: '🏅 Field & High Jump Record',
  },
]

const c = (
  id: string,
  name: string,
  level: string,
  icon: string,
  [blue, red, green, yellow]: number[],
  status: CampusStatus = 'live'
): Campus => ({ id, name, level, icon, counts: { blue, red, green, yellow }, status })

const INITIAL_CAMPUSES: Campus[] = [
  c('epe', 'Corona Secondary Epe', 'Secondary (JSS1-SSS3)', 'school', [54, 48, 50, 49]),
  c('lekki', 'Lekki Primary & Nursery', 'Primary (Basic 1-6)', 'child_care', [42, 28, 31, 27]),
  c('abuja', 'Crescent Heights Abuja', 'All-Through (K-12)', 'apartment', [36, 35, 38, 34], 'auto-balanced'),
  c('vi', 'Victoria Island Academy', 'Senior College (SSS1-3)', 'school', [28, 27, 26, 29]),
  c('ikeja', 'Ikeja GRA Junior High', 'Junior Secondary', 'school', [22, 20, 24, 19]),
  c('ph', 'Port Harcourt Heritage Campus', 'Secondary (JSS1-SSS3)', 'school', [26, 21, 23, 22]),
  c('ibadan', 'Ibadan Bodija Campus', 'Primary (Basic 1-6)', 'child_care', [4, 3, 3, 1], 'syncing'),
  c('kano', 'Kano Nassarawa Campus', 'Secondary (JSS1-SSS3)', 'school', [3, 2, 3, 1], 'syncing'),
  c('asaba', 'Asaba Riverside Campus', 'All-Through (K-12)', 'apartment', [3, 2, 2, 1], 'syncing'),
  c('enugu', 'Enugu Independence Layout', 'Secondary (JSS1-SSS3)', 'school', [3, 2, 2, 1], 'syncing'),
  c('abk', 'Abeokuta Oke-Ilewo Campus', 'Primary (Basic 1-6)', 'child_care', [3, 2, 2, 1], 'syncing'),
  c('jos', 'Jos Rayfield Campus', 'Junior Secondary', 'school', [3, 2, 2, 1], 'syncing'),
  c('ilorin', 'Ilorin GRA Campus', 'Primary (Basic 1-6)', 'child_care', [3, 2, 2, 1], 'syncing'),
  c('calabar', 'Calabar Marina Campus', 'Secondary (JSS1-SSS3)', 'school', [2, 2, 2, 1], 'syncing'),
  c('benin', 'Benin GRA Campus', 'All-Through (K-12)', 'apartment', [2, 2, 2, 1], 'syncing'),
]

const ICON_CHOICES = ['tsunami', 'local_fire_department', 'forest', 'wb_sunny', 'bolt', 'diamond', 'pets', 'star', 'rocket_launch', 'shield']

// ----------------------------------------------------------------------------
// Helpers
// ----------------------------------------------------------------------------

function Icon({ name, className = '', style }: { name: string; className?: string; style?: React.CSSProperties }) {
  return (
    <span className={`material-symbols-outlined leading-none ${className}`} style={style} aria-hidden="true">
      {name}
    </span>
  )
}

const pill = 'text-[11px] font-bold tracking-wide'

/** Hex -> rgba() string, for tinted backgrounds of arbitrary house colors */
const tint = (hex: string, alpha: number) => {
  const n = parseInt(hex.replace('#', ''), 16)
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`
}

const campusTotal = (campus: Campus, houses: House[]) =>
  houses.reduce((sum, h) => sum + (campus.counts[h.id] ?? 0), 0)

/** Largest deviation from an even split, as a % of the campus total */
function parityOf(campus: Campus, houses: House[]) {
  const total = campusTotal(campus, houses)
  if (!total || !houses.length) return { pct: 0, worst: null as House | null, over: 0 }
  const mean = total / houses.length
  let worst: House | null = null
  let worstDev = 0
  for (const h of houses) {
    const dev = (campus.counts[h.id] ?? 0) - mean
    if (Math.abs(dev) > Math.abs(worstDev)) {
      worstDev = dev
      worst = h
    }
  }
  return { pct: (Math.abs(worstDev) / total) * 100, worst, over: Math.round(worstDev) }
}

/** Evenly redistribute a campus total across houses (remainder to the first houses) */
function balanceCounts(total: number, houses: House[]) {
  const base = Math.floor(total / houses.length)
  const rem = total % houses.length
  return Object.fromEntries(houses.map((h, i) => [h.id, base + (i < rem ? 1 : 0)]))
}

function useEscape(onClose: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
}

// ----------------------------------------------------------------------------
// Page
// ----------------------------------------------------------------------------

export default function TenantConfigSportsHousesPage() {
  const [houses, setHouses] = useState<House[]>(INITIAL_HOUSES)
  const [campuses, setCampuses] = useState<Campus[]>(INITIAL_CAMPUSES)
  const [expanded, setExpanded] = useState(false)
  const [editing, setEditing] = useState<House | 'new' | null>(null)
  const [deleting, setDeleting] = useState<House | null>(null)
  const [balancing, setBalancing] = useState(false)
  const [policies, setPolicies] = useState({ gender: true, siblings: true, mascots: false })

  // ── Derived ──────────────────────────────────────────────────────────────
  const houseTotals = useMemo(
    () => Object.fromEntries(houses.map((h) => [h.id, campuses.reduce((s, c) => s + (c.counts[h.id] ?? 0), 0)])),
    [houses, campuses]
  )
  const allocated = Object.values(houseTotals).reduce((a, b) => a + b, 0)
  const allocatedPct = (allocated / TOTAL_LEARNERS) * 100
  const unbalanced = campuses.filter(
    (c) => c.status !== 'syncing' && parityOf(c, houses).pct > PARITY_THRESHOLD
  ).length

  const liveRows = campuses.filter((c) => c.status !== 'syncing')
  const syncingRows = campuses.filter((c) => c.status === 'syncing')
  const syncingTotals = Object.fromEntries(
    houses.map((h) => [h.id, syncingRows.reduce((s, c) => s + (c.counts[h.id] ?? 0), 0)])
  )

  // ── Actions ──────────────────────────────────────────────────────────────
  const move = (index: number, dir: -1 | 1) => {
    const target = index + dir
    if (target < 0 || target >= houses.length) return
    setHouses((prev) => {
      const next = [...prev]
      ;[next[index], next[target]] = [next[target], next[index]]
      return next
    })
  }

  const copyHex = async (hex: string) => {
    try {
      await navigator.clipboard.writeText(hex)
      toast.success(`${hex} copied`)
    } catch {
      toast.error('Could not copy to clipboard')
    }
  }

  const runAutoBalancer = () => {
    setBalancing(true)
    const needsBalance = (c: Campus) =>
      c.status !== 'syncing' && parityOf(c, houses).pct > PARITY_THRESHOLD
    const changed = campuses.filter(needsBalance).length
    // Simulated server round-trip
    setTimeout(() => {
      setCampuses((prev) =>
        prev.map((c) =>
          needsBalance(c)
            ? { ...c, counts: balanceCounts(campusTotal(c, houses), houses), status: 'auto-balanced' }
            : c
        )
      )
      setBalancing(false)
      toast.success(
        changed
          ? `Rebalanced ${changed} campus${changed === 1 ? '' : 'es'} (sibling alignment preserved)`
          : 'All live campuses are already within parity'
      )
    }, 900)
  }

  const saveHouse = (house: House) => {
    const isNew = !houses.some((h) => h.id === house.id)
    setHouses((prev) => (isNew ? [...prev, house] : prev.map((h) => (h.id === house.id ? house : h))))
    if (isNew) setCampuses((prev) => prev.map((c) => ({ ...c, counts: { ...c.counts, [house.id]: 0 } })))
    toast.success(`${house.name} ${isNew ? 'added' : 'updated'}`)
    setEditing(null)
  }

  const deleteHouse = (house: House, reassignTo: string) => {
    const target = houses.find((h) => h.id === reassignTo)!
    const moved = houseTotals[house.id]
    setCampuses((prev) =>
      prev.map((c) => {
        const counts = { ...c.counts }
        counts[reassignTo] = (counts[reassignTo] ?? 0) + (counts[house.id] ?? 0)
        delete counts[house.id]
        return { ...c, counts }
      })
    )
    setHouses((prev) => prev.filter((h) => h.id !== house.id))
    setDeleting(null)
    toast.success(`${house.name} deactivated • ${moved} learners moved to ${target.name}`)
  }

  const togglePolicy = (key: keyof typeof policies, label: string) => {
    setPolicies((p) => ({ ...p, [key]: !p[key] }))
    toast.success(`${label} ${policies[key] ? 'disabled' : 'enabled'}`)
  }

  const comingSoon = (label: string) => toast(`${label} is coming soon`, { icon: '🛠️' })

  const visibleRows = expanded ? campuses : liveRows

  const pager = usePagination(visibleRows, { pageSize: 10, resetOn: [expanded] })
  return (
    <div className="min-h-screen bg-slate-50">
      <TenantAdminSidebar />
      <div className="pl-72 pt-16">
        <PageHeader />
        <main className="relative min-h-screen px-8 py-8 w-full">
          <div className="flex flex-col w-full max-w-7xl mx-auto">
            {/* ── Header ──────────────────────────────────────────────── */}
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-6">
              <div className="flex flex-col gap-1.5">
                <nav aria-label="Breadcrumbs" className="flex items-center gap-2">
                  <span className={`${pill} text-slate-400 uppercase`}>Tenant Settings</span>
                  <Icon name="chevron_right" className="text-[14px] text-slate-400" />
                  <span className={`${pill} text-slate-400 uppercase`}>Code Sets</span>
                  <Icon name="chevron_right" className="text-[14px] text-slate-400" />
                  <span className={`${pill} text-blue-700 uppercase`}>Sports Houses Configuration</span>
                </nav>
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="text-3xl font-bold tracking-tight text-slate-900">Sports Houses Management</h1>
                  <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-teal-100 text-teal-800 ${pill}`}>
                    <Icon name="shield" className="text-[13px]" /> Trust Standardized
                  </span>
                </div>
                <p className="text-sm text-slate-600 max-w-3xl">
                  Configure inter-house sports teams, athletic houses, colors, and pastoral allocations standardized
                  across all {campuses.length} schools in the trust.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  onClick={runAutoBalancer}
                  disabled={balancing}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white hover:bg-slate-100 text-slate-900 text-sm font-semibold shadow-sm disabled:opacity-70"
                >
                  <Icon name="balance" className="text-[18px] text-teal-600" /> Rebalance Learner Allocations
                </button>
                <button
                  onClick={() => comingSoon('Inter-house sports schedule')}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white hover:bg-slate-100 text-slate-900 text-sm font-semibold shadow-sm"
                >
                  <Icon name="emoji_events" className="text-[18px] text-amber-600" /> Inter-House Sports Schedule
                </button>
                <button
                  onClick={() => setEditing('new')}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-600 text-white text-sm font-semibold shadow-md transition-all hover:-translate-y-px"
                >
                  <Icon name="add" className="text-[18px]" /> Add Sports House
                </button>
              </div>
            </div>

            {/* ── School adoption & override policy ─────────────────── */}
            <div className="mb-8">
              <InheritancePanel moduleKey="sports-houses" />
            </div>

            {/* ── KPIs ────────────────────────────────────────────────── */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
              <Metric label="Configured Houses" icon="groups_3" iconCls="bg-blue-100 text-blue-700">
                <div className="flex items-baseline gap-2">
                  <span className="text-4xl font-bold text-slate-900">{houses.length}</span>
                  <span className="text-sm font-semibold text-slate-600">Active Houses</span>
                </div>
                <div className="flex items-center justify-between mt-2">
                  <span className="flex items-center gap-1">
                    {houses.map((h) => (
                      <span key={h.id} className="w-3 h-3 rounded-full" style={{ background: h.color }} title={h.name} />
                    ))}
                  </span>
                  <span className={`px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 ${pill}`}>Enforced</span>
                </div>
              </Metric>
              <Metric label="Learners Allocated" icon="how_to_reg" iconCls="bg-teal-100 text-teal-700">
                <div className="flex items-baseline gap-2">
                  <span className="text-4xl font-bold text-slate-900">{allocated.toLocaleString()}</span>
                  <span className="text-sm text-slate-600">/ {TOTAL_LEARNERS.toLocaleString()}</span>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-1.5 mt-2 overflow-hidden">
                  <div className="bg-blue-700 h-full rounded-full" style={{ width: `${Math.min(allocatedPct, 100)}%` }} />
                </div>
                <div className="flex items-center justify-between mt-2">
                  <span className="text-xs text-teal-700 font-medium">{allocatedPct.toFixed(1)}% Assigned</span>
                  <span className={`${pill} text-slate-500`}>Parity ±{PARITY_THRESHOLD}%</span>
                </div>
              </Metric>
              <Metric label="Next Major Championship" icon="military_tech" iconCls="bg-amber-100 text-amber-700">
                <p className="text-lg font-semibold text-slate-900 truncate">Inter-House Sports 2025</p>
                <div className="flex items-center gap-1.5 text-slate-600 mt-1 text-xs">
                  <Icon name="calendar_today" className="text-[15px] text-amber-600" /> March 22, 2025
                </div>
                <p className={`${pill} text-slate-400 mt-1.5 truncate`}>National Stadium, Surulere</p>
              </Metric>
              <Metric label="Campus Balance" icon="wifi_tethering" iconCls="bg-teal-100 text-teal-800">
                <div className="flex items-baseline gap-2">
                  <span className={`text-4xl font-bold ${unbalanced ? 'text-amber-600' : 'text-teal-700'}`}>
                    {liveRows.length - unbalanced} / {liveRows.length}
                  </span>
                  <span className="text-sm text-slate-600">Live campuses balanced</span>
                </div>
                <div className="flex items-center gap-1.5 mt-2 text-xs text-slate-600">
                  <span className="w-2 h-2 rounded-full bg-amber-400" />
                  {syncingRows.length} campuses still syncing registrations
                </div>
              </Metric>
            </div>

            {/* ── House registry ──────────────────────────────────────── */}
            <section className="flex flex-col gap-4 mb-10">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <h2 className="text-2xl font-semibold text-slate-900">Standardized Trust Houses</h2>
                  <span className="px-2.5 py-0.5 rounded-full bg-slate-200 text-slate-600 text-xs font-semibold">
                    {houses.length} Houses Defined
                  </span>
                </div>
                <span className="text-xs text-slate-600 hidden md:inline">
                  Use the arrows to set scorebook precedence order
                </span>
              </div>

              {houses.length === 0 && (
                <div className="p-10 rounded-2xl bg-white shadow-sm text-center text-sm text-slate-600">
                  No houses defined.{' '}
                  <button onClick={() => setEditing('new')} className="text-blue-700 font-semibold hover:underline">
                    Add the first house
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4">
                {houses.map((h, i) => {
                  const total = houseTotals[h.id] ?? 0
                  return (
                    <div key={h.id} className="p-6 rounded-2xl bg-white shadow-sm hover:shadow-md transition-shadow relative overflow-hidden">
                      <div className="absolute left-0 top-0 bottom-0 w-2.5" style={{ background: h.color }} />
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pl-2">
                        <div className="flex items-start gap-4 min-w-0">
                          <div
                            className="w-14 h-14 rounded-2xl text-white flex items-center justify-center shadow-md shrink-0"
                            style={{ background: h.color }}
                          >
                            <Icon name={h.icon} className="text-[30px]" />
                          </div>
                          <div className="flex flex-col gap-1 min-w-0">
                            <div className="flex items-center gap-3 flex-wrap">
                              <h3 className="text-xl font-semibold text-slate-900">{h.name}</h3>
                              <span
                                className={`px-2.5 py-0.5 rounded-full ${pill}`}
                                style={{ background: tint(h.color, 0.12), color: h.color }}
                              >
                                {h.alias}
                              </span>
                              {h.award && (
                                <span className={`px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 ${pill}`}>{h.award}</span>
                              )}
                            </div>
                            <p className="text-sm text-slate-600 italic">“{h.motto}”</p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-slate-600 text-xs mt-1">
                              <span className="flex items-center gap-1.5">
                                <Icon name="person" className="text-[16px]" style={{ color: h.color }} />
                                Patron: <strong className="text-slate-900">{h.patron}</strong>
                              </span>
                              <span className="flex items-center gap-1.5">
                                <Icon name="sports_handball" className="text-[16px]" style={{ color: h.color }} />
                                Captains: <strong className="text-slate-900">{h.captains}</strong>
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap lg:flex-nowrap items-center gap-6 self-start lg:self-center">
                          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100">
                            <span className="w-5 h-5 rounded-md shadow-inner" style={{ background: h.color }} />
                            <code className="text-xs font-semibold text-slate-900 font-mono">{h.color.toUpperCase()}</code>
                            <button onClick={() => copyHex(h.color.toUpperCase())} title="Copy hex code" className="text-slate-400 hover:text-slate-900">
                              <Icon name="content_copy" className="text-[16px]" />
                            </button>
                          </div>
                          <div className="flex flex-col">
                            <span className="text-xs font-bold text-slate-900">{total.toLocaleString()} Learners</span>
                            <span className={`${pill} text-slate-500`}>
                              {allocated ? ((total / allocated) * 100).toFixed(1) : '0.0'}% of allocated
                            </span>
                          </div>
                          <div className="flex items-center gap-1 bg-slate-50 p-1 rounded-xl">
                            <IconBtn icon="arrow_upward" title="Move up" disabled={i === 0} onClick={() => move(i, -1)} />
                            <IconBtn icon="arrow_downward" title="Move down" disabled={i === houses.length - 1} onClick={() => move(i, 1)} />
                            <IconBtn icon="tune" title="Edit house settings" className="text-blue-700" onClick={() => setEditing(h)} />
                            <button
                              onClick={() => comingSoon(`${h.name} roster`)}
                              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-blue-700 text-xs font-semibold flex items-center gap-1"
                            >
                              <Icon name="badge" className="text-[16px]" /> Roster ({total})
                            </button>
                            <IconBtn
                              icon="delete"
                              title={houses.length < 2 ? 'At least one house is required' : 'Deactivate house'}
                              disabled={houses.length < 2}
                              className="hover:bg-red-50 hover:text-red-600"
                              onClick={() => setDeleting(h)}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </section>

            {/* ── Campus matrix ───────────────────────────────────────── */}
            <section className="flex flex-col gap-4 mb-10">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-semibold text-slate-900">Campus Distribution & Balance Matrix</h2>
                  <p className="text-sm text-slate-600">
                    Proportional representation of each house across all {campuses.length} trust campuses
                  </p>
                </div>
                <button
                  onClick={runAutoBalancer}
                  disabled={balancing || !unbalanced}
                  title={unbalanced ? undefined : 'All live campuses are within parity'}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-700 text-white text-sm font-semibold shadow-sm hover:bg-blue-600 self-start md:self-auto disabled:bg-slate-300 disabled:cursor-not-allowed"
                >
                  <Icon name="auto_fix_high" className={`text-[18px] ${balancing ? 'animate-spin' : ''}`} />
                  {balancing ? 'Balancing…' : 'Run Auto-Balancer (Preserve Sibling Alignment)'}
                </button>
              </div>

              <div className="w-full overflow-hidden rounded-2xl bg-white shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[820px]">
                    <thead>
                      <tr className="bg-slate-100 text-slate-600 text-xs font-semibold uppercase tracking-wider">
                        <th className="py-3.5 px-6">Campus / Branch</th>
                        <th className="py-3.5 px-4">Level Type</th>
                        {houses.map((h) => (
                          <th key={h.id} className="py-3.5 px-4 text-center">
                            <span className="inline-flex items-center gap-1" style={{ color: h.color }}>
                              <span className="w-2.5 h-2.5 rounded-full" style={{ background: h.color }} />
                              {h.name.replace(/ House$/, '')}
                            </span>
                          </th>
                        ))}
                        <th className="py-3.5 px-4 text-center">Total</th>
                        <th className="py-3.5 px-6 text-right">Balance Parity</th>
                      </tr>
                    </thead>
                    <tbody className="text-sm text-slate-900">
                      {pager.pageRows.map((cmp) => {
                        const p = parityOf(cmp, houses)
                        const flagged = cmp.status !== 'syncing' && p.pct > PARITY_THRESHOLD
                        return (
                          <tr key={cmp.id} className="hover:bg-slate-50 transition-colors border-t border-slate-50">
                            <td className="py-3 px-6 font-semibold">
                              <span className="flex items-center gap-2">
                                <Icon name={cmp.icon} className="text-[18px] text-blue-700" /> {cmp.name}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-slate-600 text-xs">{cmp.level}</td>
                            {houses.map((h) => (
                              <td
                                key={h.id}
                                className={`py-3 px-4 text-center font-mono ${flagged && p.worst?.id === h.id ? 'font-bold' : ''}`}
                                style={flagged && p.worst?.id === h.id ? { color: h.color } : undefined}
                              >
                                {cmp.counts[h.id] ?? 0}
                              </td>
                            ))}
                            <td className="py-3 px-4 text-center font-semibold">{campusTotal(cmp, houses)}</td>
                            <td className="py-3 px-6 text-right">
                              <ParityBadge campus={cmp} parity={p} flagged={flagged} />
                            </td>
                          </tr>
                        )
                      })}
                      {!expanded && syncingRows.length > 0 && (
                        <tr className="bg-slate-100/60">
                          <td className="py-3 px-6 font-medium text-slate-600" colSpan={2}>
                            + {syncingRows.length} Other Trust Campuses (
                            {syncingRows.slice(0, 4).map((r) => r.name.split(' ')[0]).join(', ')}, etc.)
                          </td>
                          {houses.map((h) => (
                            <td key={h.id} className="py-3 px-4 text-center font-mono text-slate-600">
                              {syncingTotals[h.id]}
                            </td>
                          ))}
                          <td className="py-3 px-4 text-center font-semibold text-slate-600">
                            {Object.values(syncingTotals).reduce((a, b) => a + b, 0)}
                          </td>
                          <td className="py-3 px-6 text-right">
                            <span className={`px-2 py-0.5 rounded-full bg-slate-200 text-slate-600 ${pill}`}>Syncing Registrations</span>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
                <TablePager pager={pager} noun="campuses" />
                <div className="px-6 py-3 bg-slate-50 flex items-center justify-between text-slate-600 text-xs">
                  <span>
                    Showing {expanded ? campuses.length : liveRows.length} of {campuses.length} campus allocations
                  </span>
                  <button onClick={() => setExpanded((e) => !e)} className="text-blue-700 font-semibold flex items-center gap-1 hover:underline">
                    {expanded ? 'Collapse matrix' : `Expand full ${campuses.length}-campus matrix`}
                    <Icon name={expanded ? 'expand_less' : 'expand_more'} className="text-[16px]" />
                  </button>
                </div>
              </div>
            </section>

            {/* ── Safeguard & policies ────────────────────────────────── */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-12">
              <div className="lg:col-span-2 p-6 rounded-2xl bg-amber-50 flex flex-col sm:flex-row items-start gap-4">
                <div className="w-12 h-12 rounded-xl bg-amber-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                  <Icon name="warning" className="text-[24px]" />
                </div>
                <div className="flex flex-col gap-2">
                  <h3 className="text-lg font-bold text-amber-950">Delete & Modification Safeguard</h3>
                  <p className="text-sm text-slate-800">
                    Deactivating a sports house prompts you to reassign all affected learners and updates historical
                    athletics scorecards. Changing a house color re-renders learner ID cards, jersey mockups and
                    printable track day bibs across every campus.
                  </p>
                  <div className="flex items-center gap-2 mt-2">
                    <Icon name="lock" className="text-[16px] text-amber-700" />
                    <span className={`${pill} text-slate-600 uppercase`}>Requires Proprietor PIN</span>
                  </div>
                </div>
              </div>

              <div className="p-6 rounded-2xl bg-white shadow-sm flex flex-col justify-between gap-4">
                <div>
                  <h3 className="text-lg font-semibold text-slate-900 mb-3">Policy Automation</h3>
                  <div className="flex flex-col gap-3.5">
                    <Toggle label="Gender Parity Rule" hint="50:50 M/F split per house" on={policies.gender} onChange={() => togglePolicy('gender', 'Gender parity rule')} />
                    <Toggle label="Sibling Co-Assignment" hint="Siblings placed in same house" on={policies.siblings} onChange={() => togglePolicy('siblings', 'Sibling co-assignment')} />
                    <Toggle label="Local Mascot Customization" hint="Allow principals to rename mascots" on={policies.mascots} onChange={() => togglePolicy('mascots', 'Local mascot customization')} />
                  </div>
                </div>
                <div className="pt-3 flex items-center justify-between text-slate-600 text-xs font-semibold">
                  <span>Trust Preset v2.4</span>
                  <button onClick={() => comingSoon('Policy editor')} className="text-blue-700 hover:underline">Edit Policies</button>
                </div>
              </div>
            </div>

            {/* ── Footer ──────────────────────────────────────────────── */}
            <div className="py-6 px-4 rounded-xl bg-slate-100 flex flex-col md:flex-row items-center justify-between gap-4 text-slate-600 mb-8">
              <div className="flex items-center gap-3 text-xs">
                <Icon name="verified_user" className="text-[20px] text-teal-600" />
                <span>
                  Aligned with <strong>National School Sports Federation (NSSF)</strong> K-12 guidelines • NDPA 2023
                  compliant data handling
                </span>
              </div>
              <span className="flex items-center gap-2 text-xs font-semibold">
                <span className="w-2 h-2 rounded-full bg-teal-600" />
                {liveRows.length}/{campuses.length} campuses reporting
              </span>
            </div>
          </div>
        </main>
        <PageFooter />
      </div>

      {editing && (
        <HouseModal
          house={editing === 'new' ? null : editing}
          takenNames={houses.filter((h) => editing === 'new' || h.id !== editing.id).map((h) => h.name.toLowerCase())}
          onClose={() => setEditing(null)}
          onSave={saveHouse}
        />
      )}
      {deleting && (
        <DeleteHouseModal
          house={deleting}
          learners={houseTotals[deleting.id] ?? 0}
          others={houses.filter((h) => h.id !== deleting.id)}
          onClose={() => setDeleting(null)}
          onConfirm={(target) => deleteHouse(deleting, target)}
        />
      )}
    </div>
  )
}

// ----------------------------------------------------------------------------
// Small components
// ----------------------------------------------------------------------------

function Metric(props: { label: string; icon: string; iconCls: string; children: React.ReactNode }) {
  return (
    <div className="p-5 rounded-xl bg-white shadow-sm flex flex-col justify-between">
      <div className="flex items-start justify-between">
        <span className="text-xs font-semibold text-slate-600 uppercase tracking-wider">{props.label}</span>
        <span className={`p-2 rounded-lg flex items-center justify-center ${props.iconCls}`}>
          <Icon name={props.icon} className="text-[20px]" />
        </span>
      </div>
      <div className="mt-3">{props.children}</div>
    </div>
  )
}

function IconBtn(props: { icon: string; title: string; onClick: () => void; disabled?: boolean; className?: string }) {
  return (
    <button
      onClick={props.onClick}
      disabled={props.disabled}
      title={props.title}
      aria-label={props.title}
      className={`w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-900 transition-colors disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent ${props.className ?? ''}`}
    >
      <Icon name={props.icon} className="text-[18px]" />
    </button>
  )
}

function ParityBadge({
  campus,
  parity,
  flagged,
}: {
  campus: Campus
  parity: ReturnType<typeof parityOf>
  flagged: boolean
}) {
  const base = `inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full ${pill}`
  if (campus.status === 'syncing')
    return <span className={`${base} bg-slate-100 text-slate-600`}>Syncing Registrations</span>
  if (flagged && parity.worst)
    return (
      <span className={`${base} bg-amber-100 text-amber-900`}>
        <Icon name="warning" className="text-[12px]" />
        {parity.over > 0 ? 'Over' : 'Under'}-allocated {parity.worst.name.replace(/ House$/, '')} (
        {parity.over > 0 ? '+' : ''}
        {parity.over})
      </span>
    )
  if (campus.status === 'auto-balanced')
    return (
      <span className={`${base} bg-teal-100 text-teal-800`}>
        <Icon name="verified" className="text-[12px]" /> Auto-balanced
      </span>
    )
  return (
    <span className={`${base} bg-teal-100 text-teal-800`}>
      <Icon name="check_circle" className="text-[12px]" /> Balanced ±{parity.pct.toFixed(1)}%
    </span>
  )
}

function Toggle(props: { label: string; hint: string; on: boolean; onChange: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex flex-col">
        <span className="text-sm font-semibold text-slate-900">{props.label}</span>
        <span className="text-xs text-slate-600">{props.hint}</span>
      </div>
      <button
        role="switch"
        aria-checked={props.on}
        aria-label={props.label}
        onClick={props.onChange}
        className={`w-11 h-6 rounded-full relative p-0.5 transition-colors shrink-0 ${props.on ? 'bg-blue-700' : 'bg-slate-200'}`}
      >
        <span
          className={`block w-5 h-5 rounded-full shadow-sm transition-transform ${
            props.on ? 'translate-x-5 bg-white' : 'translate-x-0 bg-slate-500'
          }`}
        />
      </button>
    </div>
  )
}

// ----------------------------------------------------------------------------
// Modals
// ----------------------------------------------------------------------------

const field =
  'w-full bg-slate-50 px-3 py-2 rounded-lg text-sm text-slate-900 focus:outline-none focus:bg-slate-100 focus:ring-2 focus:ring-blue-500/20'
const labelCls = 'block text-xs font-semibold text-slate-700 mb-1'

function ModalShell(props: { title: string; subtitle: string; icon: string; iconCls?: string; onClose: () => void; children: React.ReactNode }) {
  useEscape(props.onClose)
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4"
      onMouseDown={(e) => e.target === e.currentTarget && props.onClose()}
    >
      <div role="dialog" aria-modal="true" aria-label={props.title} className="bg-white w-full max-w-xl rounded-3xl p-6 md:p-8 shadow-2xl flex flex-col gap-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${props.iconCls ?? 'bg-blue-100 text-blue-700'}`}>
              <Icon name={props.icon} className="text-[20px]" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-slate-900">{props.title}</h3>
              <span className="text-xs text-slate-600">{props.subtitle}</span>
            </div>
          </div>
          <button onClick={props.onClose} aria-label="Close" className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:bg-slate-100">
            <Icon name="close" className="text-[20px]" />
          </button>
        </div>
        {props.children}
      </div>
    </div>
  )
}

function HouseModal(props: { house: House | null; takenNames: string[]; onClose: () => void; onSave: (h: House) => void }) {
  const [form, setForm] = useState<House>(
    props.house ?? {
      id: `house-${Date.now()}`,
      name: '',
      alias: '',
      motto: '',
      patron: '',
      captains: '',
      color: '#7C3AED',
      icon: 'star',
    }
  )
  const [error, setError] = useState<string | null>(null)
  const set = <K extends keyof House>(k: K, v: House[K]) => setForm((f) => ({ ...f, [k]: v }))

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const name = form.name.trim()
    if (!name) return setError('House name is required.')
    if (props.takenNames.includes(name.toLowerCase())) return setError(`${name} already exists.`)
    if (!/^#[0-9a-fA-F]{6}$/.test(form.color)) return setError('Color must be a 6-digit hex code, e.g. #2563EB.')
    props.onSave({ ...form, name, alias: form.alias.trim(), motto: form.motto.trim() })
  }

  return (
    <ModalShell
      title={props.house ? `Edit ${props.house.name}` : 'Add Sports House'}
      subtitle="Applied to every campus on next sync"
      icon={props.house ? 'tune' : 'add'}
      onClose={props.onClose}
    >
      <form onSubmit={submit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="h-name" className={labelCls}>House Name</label>
          <input id="h-name" autoFocus value={form.name} onChange={(e) => set('name', e.target.value)} className={field} placeholder="e.g. Purple House" />
        </div>
        <div>
          <label htmlFor="h-alias" className={labelCls}>Honorific Name</label>
          <input id="h-alias" value={form.alias} onChange={(e) => set('alias', e.target.value)} className={field} placeholder="e.g. Funmilayo Ransome-Kuti House" />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="h-motto" className={labelCls}>Motto</label>
          <input id="h-motto" value={form.motto} onChange={(e) => set('motto', e.target.value)} className={field} placeholder="e.g. Unity & Strength" />
        </div>
        <div>
          <label htmlFor="h-patron" className={labelCls}>Patron</label>
          <input id="h-patron" value={form.patron} onChange={(e) => set('patron', e.target.value)} className={field} />
        </div>
        <div>
          <label htmlFor="h-captains" className={labelCls}>Captains</label>
          <input id="h-captains" value={form.captains} onChange={(e) => set('captains', e.target.value)} className={field} />
        </div>
        <div>
          <label htmlFor="h-color" className={labelCls}>House Color</label>
          <div className="flex items-center gap-2">
            <input
              type="color"
              aria-label="Pick color"
              value={/^#[0-9a-fA-F]{6}$/.test(form.color) ? form.color : '#000000'}
              onChange={(e) => set('color', e.target.value.toUpperCase())}
              className="w-10 h-9 rounded-lg cursor-pointer bg-transparent"
            />
            <input id="h-color" value={form.color} onChange={(e) => set('color', e.target.value)} className={`${field} font-mono`} />
          </div>
        </div>
        <div>
          <span className={labelCls}>Emblem</span>
          <div className="flex flex-wrap gap-1.5">
            {ICON_CHOICES.map((ic) => (
              <button
                key={ic}
                type="button"
                onClick={() => set('icon', ic)}
                aria-label={ic}
                aria-pressed={form.icon === ic}
                className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                  form.icon === ic ? 'text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
                style={form.icon === ic ? { background: form.color } : undefined}
              >
                <Icon name={ic} className="text-[18px]" />
              </button>
            ))}
          </div>
        </div>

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
            {props.house ? 'Save Changes' : 'Add House'}
          </button>
        </div>
      </form>
    </ModalShell>
  )
}

function DeleteHouseModal(props: {
  house: House
  learners: number
  others: House[]
  onClose: () => void
  onConfirm: (reassignTo: string) => void
}) {
  const [target, setTarget] = useState(props.others[0]?.id ?? '')
  const [pin, setPin] = useState('')
  const [error, setError] = useState<string | null>(null)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    // Dummy PIN check until auth is wired: any 4 digits
    if (!/^\d{4}$/.test(pin)) return setError('Enter your 4-digit proprietor PIN.')
    props.onConfirm(target)
  }

  return (
    <ModalShell
      title={`Deactivate ${props.house.name}?`}
      subtitle="Learners must be reassigned before the house is removed"
      icon="warning"
      iconCls="bg-red-100 text-red-600"
      onClose={props.onClose}
    >
      <form onSubmit={submit} className="flex flex-col gap-4">
        <p className="text-sm text-slate-700">
          <strong>{props.learners.toLocaleString()} learners</strong> across all campuses are currently in{' '}
          {props.house.name}. Choose where to move them. Historical scorecards keep the original house name.
        </p>
        <div>
          <label htmlFor="d-target" className={labelCls}>Reassign learners to</label>
          <select id="d-target" value={target} onChange={(e) => setTarget(e.target.value)} className={field}>
            {props.others.map((h) => (
              <option key={h.id} value={h.id}>{h.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="d-pin" className={labelCls}>Proprietor PIN</label>
          <input
            id="d-pin"
            type="password"
            inputMode="numeric"
            maxLength={4}
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
            className={`${field} font-mono tracking-[0.5em] w-32`}
            placeholder="••••"
          />
        </div>
        {error && (
          <p className="text-sm text-red-700 bg-red-50 px-3 py-2 rounded-lg flex items-center gap-2">
            <Icon name="error" className="text-[18px]" /> {error}
          </p>
        )}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button type="button" onClick={props.onClose} className="px-5 py-2.5 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100">
            Cancel
          </button>
          <button type="submit" className="px-6 py-2.5 rounded-xl bg-red-600 text-white text-sm font-semibold hover:bg-red-700 shadow-md">
            Reassign & Deactivate
          </button>
        </div>
      </form>
    </ModalShell>
  )
}
