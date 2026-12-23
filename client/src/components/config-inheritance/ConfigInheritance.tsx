// ============================================================================
// CONFIGURATION INHERITANCE - REUSABLE UI
// ============================================================================
// One visual language for "where does this configuration come from, who
// controls it, and can it be changed?" — used by every tenant-config module
// (Tenant Admin) and by the school-settings page (School Admin).
//
//   Default   – created and managed by the Tenant Admin      (blue)
//   Inherited – school is using the tenant's configuration   (teal)
//   Custom    – school has its own configuration             (amber)
//   Enforced  – tenant requires the default; no overrides    (violet, lock)
// ============================================================================

import { useEffect, useState, type ReactNode } from 'react'
import toast from 'react-hot-toast'
import {
  SCHOOLS,
  TENANT_NAME,
  fmtDate,
  fmtDateTime,
  inheritanceActions,
  latestVersion,
  moduleStats,
  schoolState,
  useModuleConfig,
  type ConfigSnapshot,
  type ConfigState,
  type ModuleConfig,
  type ModuleKey,
  type School,
  type OverridePolicy,
  type SyncStatus,
} from './store'
import { TablePager, usePagination } from '@/components/table/TablePager'

// ----------------------------------------------------------------------------
// Primitives
// ----------------------------------------------------------------------------

export function Icon({ name, className = '' }: { name: string; className?: string }) {
  return (
    <span className={`material-symbols-outlined leading-none ${className}`} aria-hidden="true">
      {name}
    </span>
  )
}

const pill = 'text-[11px] font-bold tracking-wide'

export const STATE_META: Record<ConfigState, { label: string; icon: string; badge: string; soft: string; text: string }> = {
  default: {
    label: 'Default',
    icon: 'verified',
    badge: 'bg-blue-100 text-blue-800 ring-blue-200',
    soft: 'bg-blue-50',
    text: 'text-blue-700',
  },
  inherited: {
    label: 'Inherited',
    icon: 'account_tree',
    badge: 'bg-teal-100 text-teal-800 ring-teal-200',
    soft: 'bg-teal-50',
    text: 'text-teal-700',
  },
  custom: {
    label: 'Custom',
    icon: 'edit_note',
    badge: 'bg-amber-100 text-amber-900 ring-amber-200',
    soft: 'bg-amber-50',
    text: 'text-amber-700',
  },
  enforced: {
    label: 'Tenant Enforced',
    icon: 'lock',
    badge: 'bg-violet-100 text-violet-800 ring-violet-200',
    soft: 'bg-violet-50',
    text: 'text-violet-700',
  },
}

export function ConfigStateBadge({ state, label }: { state: ConfigState; label?: string }) {
  const m = STATE_META[state]
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full ring-1 ${m.badge} ${pill} uppercase`}>
      <Icon name={m.icon} className="text-[14px]" />
      {label ?? m.label}
    </span>
  )
}

const SYNC_META: Record<SyncStatus, { label: string; dot: string; text: string; icon: string }> = {
  synced: { label: 'Synced', dot: 'bg-teal-500', text: 'text-teal-700', icon: 'cloud_done' },
  pending: { label: 'Sync pending', dot: 'bg-amber-500 animate-pulse', text: 'text-amber-700', icon: 'sync' },
  offline: { label: 'Replica offline', dot: 'bg-red-500', text: 'text-red-700', icon: 'cloud_off' },
}

export function SyncPill({ status, lastSync }: { status: SyncStatus; lastSync?: string }) {
  const m = SYNC_META[status]
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${m.text}`} title={lastSync ? `Last sync ${fmtDateTime(lastSync)}` : undefined}>
      <span className={`w-2 h-2 rounded-full ${m.dot}`} />
      {m.label}
    </span>
  )
}

/** Read-only rendering of any configuration snapshot. */
export function SnapshotView({ snapshot, tone = 'slate' }: { snapshot: ConfigSnapshot; tone?: 'slate' | 'amber' }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-semibold text-slate-900">{snapshot.label}</p>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {snapshot.rows.map((r) => (
          <div key={r.label} className={`px-3 py-2.5 rounded-lg ${tone === 'amber' ? 'bg-amber-50/70' : 'bg-slate-50'}`}>
            <p className="text-xs font-semibold text-slate-900">{r.label}</p>
            <p className="text-xs text-slate-600 mt-0.5">{r.value}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

/** Accessible modal shell: Escape / backdrop close, labelled dialog. */
export function Dialog(props: {
  title: string
  icon: string
  tone?: 'blue' | 'amber' | 'violet' | 'teal'
  onClose: () => void
  children: ReactNode
  footer: ReactNode
  wide?: boolean
}) {
  const { onClose } = props
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const tone = {
    blue: 'bg-blue-100 text-blue-700',
    amber: 'bg-amber-100 text-amber-700',
    violet: 'bg-violet-100 text-violet-700',
    teal: 'bg-teal-100 text-teal-700',
  }[props.tone ?? 'blue']

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={props.title}
        className={`w-full ${props.wide ? 'max-w-[680px]' : 'max-w-[520px]'} bg-white rounded-xl shadow-2xl overflow-hidden flex flex-col my-auto`}
      >
        <div className="px-6 pt-6 pb-4 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${tone}`}>
              <Icon name={props.icon} className="text-[22px]" />
            </div>
            <h2 className="text-lg font-semibold text-slate-900 pt-1.5">{props.title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 shrink-0"
          >
            <Icon name="close" className="text-[20px]" />
          </button>
        </div>
        <div className="px-6 pb-6 flex flex-col gap-4 max-h-[70vh] overflow-y-auto text-sm text-slate-700">{props.children}</div>
        <div className="px-6 py-4 bg-slate-50 flex items-center justify-end gap-3 flex-wrap">{props.footer}</div>
      </div>
    </div>
  )
}

export const btn = {
  primary:
    'px-4 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 shadow-sm flex items-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed',
  secondary: 'px-4 py-2.5 rounded-lg bg-slate-200 text-slate-900 text-sm font-semibold hover:bg-slate-300 transition-colors',
  ghost:
    'px-3 py-2 rounded-lg text-sm font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900 flex items-center gap-1.5 transition-colors',
  warn: 'px-4 py-2.5 rounded-lg bg-amber-600 text-white text-sm font-semibold hover:bg-amber-700 shadow-sm flex items-center gap-2 transition-colors',
  danger: 'px-4 py-2.5 rounded-lg bg-violet-700 text-white text-sm font-semibold hover:bg-violet-800 shadow-sm flex items-center gap-2 transition-colors',
}

// ----------------------------------------------------------------------------
// Override policy (Tenant Admin)
// ----------------------------------------------------------------------------

export const POLICY_OPTIONS: { id: OverridePolicy; title: string; icon: string; body: (m: ModuleConfig) => string }[] = [
  {
    id: 'allow',
    title: 'Allow school administrators to customize',
    icon: 'lock_open',
    body: (m) => m.customizeScope,
  },
  {
    id: 'enforce',
    title: 'Enforce tenant configuration',
    icon: 'lock',
    body: (m) => `All schools must follow this ${m.label.toLowerCase()}. School-level changes are not permitted.`,
  },
]

/** Radio cards for choosing a policy. Controlled; used in forms and panels. */
export function PolicyPicker(props: { module: ModuleConfig; value: OverridePolicy; onChange: (p: OverridePolicy) => void }) {
  return (
    <div role="radiogroup" aria-label="School-level customization policy" className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
      {POLICY_OPTIONS.map((o) => {
        const on = props.value === o.id
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => props.onChange(o.id)}
            className={`text-left p-3.5 rounded-xl ring-1 transition-all flex gap-3 ${
              on
                ? o.id === 'enforce'
                  ? 'bg-violet-50 ring-violet-300'
                  : 'bg-blue-50 ring-blue-300'
                : 'bg-white ring-slate-200 hover:ring-slate-300'
            }`}
          >
            <span
              className={`mt-0.5 w-4 h-4 rounded-full ring-2 shrink-0 flex items-center justify-center ${
                on ? (o.id === 'enforce' ? 'ring-violet-600' : 'ring-blue-600') : 'ring-slate-300'
              }`}
            >
              {on && <span className={`w-2 h-2 rounded-full ${o.id === 'enforce' ? 'bg-violet-600' : 'bg-blue-600'}`} />}
            </span>
            <span>
              <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                <Icon name={o.icon} className="text-[16px] text-slate-500" />
                {o.title}
              </span>
              <span className="block text-xs text-slate-600 mt-1">{o.body(props.module)}</span>
            </span>
          </button>
        )
      })}
    </div>
  )
}

// ----------------------------------------------------------------------------
// Version history & sync status (both roles)
// ----------------------------------------------------------------------------

export function VersionHistory({ module, highlight }: { module: ModuleConfig; highlight?: number }) {
  const versions = [...module.versions].reverse()
  return (
    <ol className="flex flex-col gap-2">
      {versions.map((ver, i) => (
        <li key={ver.version} className="flex items-start gap-3 p-3 rounded-lg bg-slate-50">
          <span
            className={`shrink-0 px-2 py-0.5 rounded-md ${pill} ${
              i === 0 ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-700'
            }`}
          >
            v{ver.version}
          </span>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-slate-900 flex items-center gap-2 flex-wrap">
              {ver.note}
              {i === 0 && <span className={`${pill} text-blue-700 uppercase`}>Current default</span>}
              {highlight === ver.version && i !== 0 && (
                <span className={`${pill} text-amber-700 uppercase`}>Your school forked from this</span>
              )}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              {fmtDateTime(ver.publishedAt)} · {ver.publishedBy} · reached {ver.reachedSchools} school
              {ver.reachedSchools === 1 ? '' : 's'}
              {ver.skippedCustom > 0 && ` · ${ver.skippedCustom} custom unaffected`}
            </p>
          </div>
        </li>
      ))}
    </ol>
  )
}

// ----------------------------------------------------------------------------
// Publish dialog (Journey 4)
// ----------------------------------------------------------------------------

export function PublishDialog(props: {
  module: ModuleConfig
  snapshot?: ConfigSnapshot
  defaultNote?: string
  onClose: () => void
  onPublished?: () => void
}) {
  const { module: m } = props
  const [note, setNote] = useState(props.defaultNote ?? '')
  const inheriting = SCHOOLS.filter((s) => m.adoption[s.id]?.state === 'inherited')
  const customs = SCHOOLS.filter((s) => m.adoption[s.id]?.state === 'custom')
  const next = latestVersion(m).version + 1

  const publish = () => {
    if (!note.trim()) {
      toast.error('Add a short change note so schools know what changed.')
      return
    }
    const res = inheritanceActions.publish(m.key, props.snapshot ?? latestVersion(m).snapshot, note.trim())
    toast.success(
      `v${res.version} published to ${res.reached} inheriting school${res.reached === 1 ? '' : 's'}` +
        (res.skipped ? ` · ${res.skipped} custom unaffected` : '')
    )
    props.onPublished?.()
    props.onClose()
  }

  return (
    <Dialog
      title={`Publish ${m.label} v${next} to schools`}
      icon="publish"
      onClose={props.onClose}
      footer={
        <>
          <button type="button" onClick={props.onClose} className={btn.secondary}>
            Cancel
          </button>
          <button type="button" onClick={publish} className={btn.primary}>
            <Icon name="publish" className="text-[18px]" /> Publish v{next}
          </button>
        </>
      }
    >
      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-semibold text-slate-900">
          Change note <span className="text-red-600">*</span>
        </span>
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="e.g. Second Term resumes Jan 13"
          className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          autoFocus
        />
      </label>

      <div className="p-3.5 rounded-xl bg-teal-50 flex flex-col gap-2">
        <p className="flex items-center gap-2 font-semibold text-teal-900">
          <Icon name="account_tree" className="text-[18px]" />
          {inheriting.length} inheriting school{inheriting.length === 1 ? '' : 's'} will receive v{next}
        </p>
        <p className="text-xs text-teal-800">{inheriting.map((s) => s.name).join(', ') || 'None'}</p>
      </div>

      {customs.length > 0 && (
        <div className="p-3.5 rounded-xl bg-amber-50 flex flex-col gap-2">
          <p className="flex items-center gap-2 font-semibold text-amber-900">
            <Icon name="edit_note" className="text-[18px]" />
            {customs.length} school{customs.length === 1 ? '' : 's'} with custom configurations will not be affected
          </p>
          <p className="text-xs text-amber-800">{customs.map((s) => s.name).join(', ')}</p>
        </div>
      )}

      <p className="text-xs text-slate-500 flex items-center gap-1.5">
        <Icon name="sync_saved_locally" className="text-[16px]" />
        Changes are queued for each school's SQLite replica and applied on its next sync. Previous versions stay in
        history.
      </p>
    </Dialog>
  )
}

// ----------------------------------------------------------------------------
// Tenant Admin panel: default + policy + school adoption + history
// ----------------------------------------------------------------------------

/**
 * Real data for a module that has a backend (the academic calendar): the panel shows it and
 * its policy change calls the server, instead of the sample store.
 */
export interface LiveInheritance {
  module: ModuleConfig
  schools: School[]
  /** Resolves with the number of schools moved back to the default when enforcing. */
  onPolicy: (p: OverridePolicy) => Promise<number>
}

export function InheritancePanel(props: { moduleKey: ModuleKey; defaultOpen?: boolean; onPublish?: () => void; live?: LiveInheritance }) {
  const sample = useModuleConfig(props.moduleKey)
  const m = props.live?.module ?? sample
  const schoolList = props.live?.schools ?? SCHOOLS
  const stats = moduleStats(m)
  const latest = latestVersion(m)
  const [open, setOpen] = useState(props.defaultOpen ?? false)
  const [tab, setTab] = useState<'schools' | 'history'>('schools')
  const [publishing, setPublishing] = useState(false)
  const [pendingPolicy, setPendingPolicy] = useState<OverridePolicy | null>(null)

  const customSchools = schoolList.filter((s) => m.adoption[s.id]?.state === 'custom')

  const applyPolicy = async (p: OverridePolicy) =>
    props.live ? props.live.onPolicy(p) : inheritanceActions.setPolicy(m.key, p)

  const changePolicy = async (p: OverridePolicy) => {
    if (p === m.policy) return
    // Enforcing affects schools with custom configs: confirm first
    if (p === 'enforce' && customSchools.length) return setPendingPolicy(p)
    try {
      await applyPolicy(p)
      toast.success(p === 'enforce' ? `${m.label} is now enforced for all schools` : `Schools may now customize ${m.label}`)
    } catch {
      /* the server's reason is shown by the global error toast */
    }
  }

  const confirmEnforce = async () => {
    try {
      const n = await applyPolicy('enforce')
      setPendingPolicy(null)
      toast.success(`${m.label} enforced · ${n} custom configuration${n === 1 ? '' : 's'} archived`)
    } catch {
      setPendingPolicy(null)
    }
  }

  return (
    <section className="bg-white rounded-2xl ring-1 ring-slate-200 shadow-sm overflow-hidden">
      {/* Summary strip */}
      <div className="p-5 flex flex-col lg:flex-row lg:items-center gap-4 justify-between">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
            <Icon name="account_tree" className="text-[22px]" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-semibold text-slate-900">School Adoption</h2>
              <ConfigStateBadge state="default" />
              {m.policy === 'enforce' ? (
                <ConfigStateBadge state="enforced" label="Enforced" />
              ) : (
                <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 ${pill} uppercase`}>
                  <Icon name="lock_open" className="text-[14px]" /> Overrides permitted
                </span>
              )}
            </div>
            <p className="text-xs text-slate-600 mt-1 truncate">
              v{latest.version} · {latest.snapshot.label} · published {fmtDate(latest.publishedAt)} by {latest.publishedBy}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Stat value={stats.inheriting} label="Inheriting" className="text-teal-700" />
          <Stat value={stats.custom} label="Custom" className="text-amber-700" />
          <Stat value={stats.pendingSync} label="Pending sync" className={stats.pendingSync ? 'text-amber-700' : 'text-slate-400'} />
          <button
            type="button"
            onClick={() => (props.onPublish ? props.onPublish() : setPublishing(true))}
            className={btn.primary}
          >
            <Icon name="publish" className="text-[18px]" /> Publish to Schools
          </button>
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            className="w-10 h-10 rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-100"
            aria-label={open ? 'Hide school adoption details' : 'Show school adoption details'}
          >
            <Icon name={open ? 'expand_less' : 'expand_more'} className="text-[22px]" />
          </button>
        </div>
      </div>

      {open && (
        <div className="px-5 pb-5 flex flex-col gap-5 border-t border-slate-100 pt-5">
          {/* Policy */}
          <div className="flex flex-col gap-2">
            <p className={`${pill} uppercase text-slate-500`}>School-level customization policy</p>
            <PolicyPicker module={m} value={m.policy} onChange={changePolicy} />
          </div>

          {/* Tabs */}
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="inline-flex p-1 rounded-lg bg-slate-100">
              {(
                [
                  ['schools', `Schools (${schoolList.length})`],
                  ['history', `Version History (${m.versions.length})`],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold ${
                    tab === id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            {stats.pendingSync > 0 && (
              <button
                type="button"
                onClick={() => {
                  const n = inheritanceActions.retrySync(m.key)
                  toast.success(`Re-queued sync for ${n} school replica${n === 1 ? '' : 's'}`)
                }}
                className={btn.ghost}
              >
                <Icon name="sync" className="text-[18px]" /> Retry pending sync
              </button>
            )}
          </div>

          {tab === 'schools' ? <AdoptionTable module={m} schools={schoolList} /> : <VersionHistory module={m} />}
        </div>
      )}

      {publishing && <PublishDialog module={m} onClose={() => setPublishing(false)} />}

      {pendingPolicy && (
        <Dialog
          title={`Enforce ${m.label} for all schools?`}
          icon="lock"
          tone="violet"
          onClose={() => setPendingPolicy(null)}
          footer={
            <>
              <button type="button" onClick={() => setPendingPolicy(null)} className={btn.secondary}>
                Keep overrides permitted
              </button>
              <button type="button" onClick={confirmEnforce} className={btn.danger}>
                <Icon name="lock" className="text-[18px]" /> Enforce default
              </button>
            </>
          }
        >
          <p>
            {customSchools.length} school{customSchools.length === 1 ? ' is' : 's are'} using a custom configuration. Enforcing
            will switch {customSchools.length === 1 ? 'it' : 'them'} back to v{latest.version} of the tenant default:
          </p>
          <ul className="flex flex-col gap-1.5">
            {customSchools.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-amber-50">
                <span className="font-medium text-slate-900">{s.name}</span>
                <span className="text-xs text-amber-800">{m.adoption[s.id].custom?.snapshot.label}</span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-slate-500 flex items-center gap-1.5">
            <Icon name="inventory_2" className="text-[16px]" />
            Their custom configurations are archived in each school's history, not deleted.
          </p>
        </Dialog>
      )}
    </section>
  )
}

function Stat({ value, label, className }: { value: number; label: string; className: string }) {
  return (
    <div className="px-3 py-1.5 rounded-lg bg-slate-50 text-center min-w-[78px]">
      <p className={`text-lg font-bold leading-tight ${className}`}>{value}</p>
      <p className="text-[11px] text-slate-500">{label}</p>
    </div>
  )
}

function AdoptionTable({ module: m, schools = SCHOOLS }: { module: ModuleConfig; schools?: School[] }) {
  const latest = latestVersion(m)
  const pager = usePagination(schools, { pageSize: 10 })
  return (
    <div className="overflow-x-auto rounded-xl ring-1 ring-slate-200">
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-left">
          <tr className={`${pill} uppercase text-slate-500`}>
            <th className="px-4 py-2.5">School</th>
            <th className="px-4 py-2.5">{m.label}</th>
            <th className="px-4 py-2.5">Configuration</th>
            <th className="px-4 py-2.5">Version</th>
            <th className="px-4 py-2.5">Sync</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {pager.pageRows.map((s) => {
            const a = m.adoption[s.id]
            if (!a) return null
            const state = schoolState(m, s.id)
            const label = a.state === 'custom' ? a.custom!.snapshot.label : latest.snapshot.label
            return (
              <tr key={s.id} className={a.state === 'custom' ? 'bg-amber-50/40' : ''}>
                <td className="px-4 py-3">
                  <p className="font-medium text-slate-900">{s.name}</p>
                  <p className="text-xs text-slate-500">
                    {s.tier} · {s.location}
                  </p>
                </td>
                <td className="px-4 py-3">
                  <p className="text-slate-900">{label}</p>
                  {a.state === 'custom' && <p className="text-xs text-amber-800 mt-0.5">{a.custom!.reason}</p>}
                </td>
                <td className="px-4 py-3">
                  <ConfigStateBadge state={state === 'enforced' ? 'inherited' : state} />
                </td>
                <td className="px-4 py-3 text-xs text-slate-600">
                  {a.state === 'custom' ? (
                    <>School copy · forked from v{a.baseVersion}</>
                  ) : a.baseVersion < latest.version ? (
                    <span className="text-amber-700">v{a.baseVersion} → v{latest.version}</span>
                  ) : (
                    <>v{a.baseVersion}</>
                  )}
                </td>
                <td className="px-4 py-3">
                  <SyncPill status={a.sync} lastSync={a.lastSync} />
                  <p className="text-[11px] text-slate-400 mt-0.5">{fmtDateTime(a.lastSync)}</p>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <TablePager pager={pager} noun="schools" />
    </div>
  )
}

/** Small "source" line used wherever an inherited configuration is shown. */
export function SourceLine({ state }: { state: ConfigState }) {
  const text =
    state === 'custom'
      ? 'Configuration source: School-specific'
      : state === 'enforced'
        ? `Managed by ${TENANT_NAME}`
        : `Provided by ${TENANT_NAME}`
  return (
    <p className={`text-xs font-medium flex items-center gap-1.5 ${STATE_META[state].text}`}>
      <Icon name={state === 'custom' ? 'school' : 'domain'} className="text-[16px]" />
      {text}
    </p>
  )
}
