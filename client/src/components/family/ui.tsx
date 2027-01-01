// ============================================================================
// PARENT & GUARDIAN PAGES - SHARED UI PIECES
// ============================================================================
// The page shell with a child switcher, child avatars, and the small pieces the
// family pages share. The chosen child is remembered between pages.
// ============================================================================

import { useSyncExternalStore, type ReactNode } from 'react'
import { AttendanceShell, Card, Icon } from '@/components/attendance/ui'
import { CHILDREN, TERM, childById, type Child, type ChildId, type Tone } from '@/lib/family/dummy'

// ---------------------------------------------------------------- the chosen child

const KEY = 'family.child'
const listeners = new Set<() => void>()
let current: ChildId = ((typeof localStorage !== 'undefined' && localStorage.getItem(KEY)) as ChildId) || CHILDREN[0].id
if (!CHILDREN.some((c) => c.id === current)) current = CHILDREN[0].id

export function setChild(id: ChildId) {
  current = id
  try { localStorage.setItem(KEY, id) } catch { /* private mode */ }
  listeners.forEach((l) => l())
}

/** The child the parent is looking at, shared by every family page. */
export function useChild(): [Child, (id: ChildId) => void] {
  const id = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => current)
  return [childById(id), setChild]
}

// ---------------------------------------------------------------- tones

export const TONE: Record<Tone, { bg: string; soft: string; text: string; ring: string; hex: string; grad: string }> = {
  blue: { bg: 'bg-blue-600', soft: 'bg-blue-50', text: 'text-blue-700', ring: 'ring-blue-200', hex: '#2563eb', grad: 'from-blue-600 to-blue-500' },
  teal: { bg: 'bg-teal-600', soft: 'bg-teal-50', text: 'text-teal-700', ring: 'ring-teal-200', hex: '#0d9488', grad: 'from-teal-600 to-emerald-500' },
  violet: { bg: 'bg-violet-600', soft: 'bg-violet-50', text: 'text-violet-700', ring: 'ring-violet-200', hex: '#7c3aed', grad: 'from-violet-600 to-indigo-500' },
  amber: { bg: 'bg-amber-500', soft: 'bg-amber-50', text: 'text-amber-800', ring: 'ring-amber-200', hex: '#f59e0b', grad: 'from-amber-500 to-orange-400' },
  rose: { bg: 'bg-rose-500', soft: 'bg-rose-50', text: 'text-rose-700', ring: 'ring-rose-200', hex: '#f43f5e', grad: 'from-rose-500 to-pink-400' },
  sky: { bg: 'bg-sky-500', soft: 'bg-sky-50', text: 'text-sky-700', ring: 'ring-sky-200', hex: '#0ea5e9', grad: 'from-sky-500 to-cyan-400' },
}

export function ChildAvatar({ child, size = 'md', ring = false }: { child: Pick<Child, 'firstName' | 'lastName' | 'tone'>; size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl'; ring?: boolean }) {
  const s = { xs: 'w-6 h-6 text-[10px]', sm: 'w-8 h-8 text-xs', md: 'w-10 h-10 text-sm', lg: 'w-14 h-14 text-lg', xl: 'w-20 h-20 text-2xl' }[size]
  const t = TONE[child.tone]
  return (
    <span className={`${s} rounded-full bg-gradient-to-br ${t.grad} text-white font-bold flex items-center justify-center shrink-0 ${ring ? (size === 'xs' || size === 'sm' ? 'ring-2 ring-white' : 'ring-4 ring-white shadow-md') : ''}`} aria-hidden="true">
      {child.firstName[0]}{child.lastName[0]}
    </span>
  )
}

/** Child chips: pick whose page this is. */
export function ChildSwitcher({ value, onChange }: { value: ChildId; onChange: (id: ChildId) => void }) {
  return (
    <div className="flex items-center gap-1.5 rounded-full bg-white border border-slate-200 p-1 shadow-sm" role="tablist" aria-label="Choose a child">
      {CHILDREN.map((c) => {
        const sel = c.id === value
        return (
          <button key={c.id} role="tab" aria-selected={sel} onClick={() => onChange(c.id)}
            className={`flex items-center gap-2 rounded-full pl-1 pr-3 py-1 text-sm font-semibold transition-colors ${sel ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
            <ChildAvatar child={c} size="xs" />
            {c.firstName}
          </button>
        )
      })}
    </div>
  )
}

/** The same chips for the guardian's real children (pages on real data). */
export function LiveChildSwitcher({ list, value, onChange }: { list: { id: string; firstName: string; lastName: string }[]; value: string; onChange: (id: string) => void }) {
  if (list.length < 2) return null
  return (
    <div className="flex items-center gap-1.5 rounded-full bg-white border border-slate-200 p-1 shadow-sm" role="tablist" aria-label="Choose a child">
      {list.map((c, i) => {
        const sel = c.id === value
        return (
          <button key={c.id} role="tab" aria-selected={sel} onClick={() => onChange(c.id)}
            className={`flex items-center gap-2 rounded-full pl-1 pr-3 py-1 text-sm font-semibold transition-colors ${sel ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
            <ChildAvatar child={{ ...c, tone: LIVE_TONES[i % LIVE_TONES.length] }} size="xs" />
            {c.firstName}
          </button>
        )
      })}
    </div>
  )
}

/** Each real child keeps one colour, by their place in the family (oldest first), as on Child Profile. */
export const LIVE_TONES: Tone[] = ['violet', 'teal', 'rose', 'blue', 'amber', 'sky']

/** The page frame for family pages. perChild adds the child switcher; switcher replaces it (real children). */
export function FamilyShell({ title, subtitle, crumb, perChild = false, switcher, actions, children }: {
  title: string; subtitle?: string; crumb?: string; perChild?: boolean; switcher?: ReactNode; actions?: ReactNode; children: ReactNode
}) {
  const [child, set] = useChild()
  return (
    <AttendanceShell
      title={title}
      subtitle={subtitle}
      crumbs={[{ label: 'Home', to: '/family' }, ...(crumb ? [{ label: crumb }] : [{ label: title }])]}
      actions={<>{actions}{switcher !== undefined ? switcher : perChild && <ChildSwitcher value={child.id} onChange={set} />}</>}
    >
      {children}
    </AttendanceShell>
  )
}

// ---------------------------------------------------------------- small pieces

export function SectionTitle({ icon, title, right }: { icon: string; title: string; right?: ReactNode }) {
  return (
    <div className="flex items-center gap-2 mb-3">
      <Icon name={icon} className="text-[20px] text-slate-400" />
      <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">{title}</h2>
      {right && <div className="ml-auto">{right}</div>}
    </div>
  )
}

/** Hero banner for a child: gradient band with avatar and key facts. */
export function ChildBanner({ child, right, children }: { child: Pick<Child, 'firstName' | 'lastName' | 'otherName' | 'tone' | 'arm' | 'school' | 'admissionNumber'>; right?: ReactNode; children?: ReactNode }) {
  const t = TONE[child.tone]
  return (
    <Card className="overflow-hidden">
      <div className={`h-20 bg-gradient-to-r ${t.grad} relative`}>
        <div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'radial-gradient(circle at 20% 50%, white 1px, transparent 1px)', backgroundSize: '18px 18px' }} />
      </div>
      <div className="relative px-6 pb-5 -mt-10 flex flex-wrap items-start gap-5">
        <ChildAvatar child={child} size="xl" ring />
        <div className="flex-1 min-w-[220px] pt-12">
          <p className="text-xl font-bold text-slate-900">{child.firstName} {child.otherName ? `${child.otherName} ` : ''}{child.lastName}</p>
          <p className="text-sm text-slate-600">{child.arm} · {child.school} · {child.admissionNumber}</p>
          {children}
        </div>
        {right && <div className="pt-12">{right}</div>}
      </div>
    </Card>
  )
}

export const termLabel = `${TERM.name} ${TERM.session}`

const D = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' })
const DY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const DW = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
const DL = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
const at = (iso: string) => new Date(iso.length === 10 ? iso + 'T00:00:00' : iso)
export const fmt = {
  day: (iso: string) => D.format(at(iso)),
  dayYear: (iso: string) => DY.format(at(iso)),
  weekday: (iso: string) => DW.format(at(iso)),
  long: (iso: string) => DL.format(at(iso)),
  time: (iso: string) => at(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
}

/** Days from the sample "today" to a date (negative = past). */
export function daysFrom(today: string, iso: string) {
  return Math.round((at(iso).getTime() - at(today).getTime()) / 86_400_000)
}

/** A 1–5 dot rating. */
export function Dots({ value, max = 5, tone = 'bg-blue-600' }: { value: number; max?: number; tone?: string }) {
  return (
    <span className="inline-flex gap-1" role="img" aria-label={`${value} of ${max}`}>
      {Array.from({ length: max }, (_, i) => <span key={i} className={`w-2 h-2 rounded-full ${i < value ? tone : 'bg-slate-200'}`} />)}
    </span>
  )
}

/** A simple horizontal bar, 0–100. */
export function Bar({ value, tone = 'bg-blue-600', className = 'h-2' }: { value: number; tone?: string; className?: string }) {
  return (
    <span className={`block w-full rounded-full bg-slate-100 overflow-hidden ${className}`}>
      <span className={`block h-full rounded-full ${tone} transition-[width] duration-700`} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </span>
  )
}

export function Tag({ children, cls = 'bg-slate-100 text-slate-700' }: { children: ReactNode; cls?: string }) {
  return <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold whitespace-nowrap ${cls}`}>{children}</span>
}

/** "Sample data" notice shown while these pages run on dummy data. */
export function SampleNotice() {
  return (
    <p className="text-[11px] text-slate-400 flex items-center gap-1"><Icon name="science" className="text-[14px]" /> Sample data: this page is a design preview.</p>
  )
}
