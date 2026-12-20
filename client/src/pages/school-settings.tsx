// ============================================================================
// SCHOOL ADMIN - SCHOOL SETTINGS (configuration inheritance)
// ============================================================================
// What a School Admin sees for each tenant-governed module:
//   • Inherited  – read-only view of the tenant default + "create custom" CTA
//   • Custom     – the school's own configuration + "switch back" option
//   • Enforced   – read-only, customization unavailable
// The school never edits the tenant's original configuration.
//
// Frontend-only: the school is picked from a dummy "Previewing as" selector
// until the logged-in admin's school comes from the backend.
// ============================================================================

import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { UnifiedSidebar } from '@/components/layout/UnifiedSidebar'
import {
  ConfigStateBadge,
  Dialog,
  Icon,
  STATE_META,
  SnapshotView,
  SourceLine,
  SyncPill,
  VersionHistory,
  btn,
} from '@/components/config-inheritance/ConfigInheritance'
import {
  SCHOOLS,
  TENANT_NAME,
  calendarSnapshot,
  fmtDate,
  fmtDateTime,
  inheritanceActions,
  latestVersion,
  schoolState,
  useAllModules,
  type ConfigSnapshot,
  type ModuleConfig,
  type ModuleKey,
  type TermSpan,
} from '@/components/config-inheritance/store'

import { PageHeader } from '@/components/layout/PageHeader'
import { PageFooter } from '@/components/layout/PageFooter'
import { formatOrgName } from '@/lib/format-name'
const pill = 'text-[11px] font-bold tracking-wide'

const MODULE_ORDER: ModuleKey[] = [
  'academic-calendar',
  'code-sets',
  'subjects',
  'sports-houses',
  'fee-templates',
  'general-defaults',
  'admission-pipeline',
]

export default function SchoolSettingsPage() {
  const navigate = useNavigate()
  const params = useParams<{ module: string }>()
  const moduleKey = (MODULE_ORDER.includes(params.module as ModuleKey) ? params.module : 'academic-calendar') as ModuleKey

  const modules = useAllModules()
  const m = modules[moduleKey]
  const [schoolId, setSchoolId] = useState('secondary')
  const school = SCHOOLS.find((s) => s.id === schoolId)!

  const [customizing, setCustomizing] = useState(false)
  const [confirmRevert, setConfirmRevert] = useState(false)

  const state = schoolState(m, schoolId)
  const adoption = m.adoption[schoolId]
  const latest = latestVersion(m)

  const revert = () => {
    inheritanceActions.revertToDefault(m.key, schoolId)
    setConfirmRevert(false)
    toast.success(`${formatOrgName(school.name)} now uses the tenant default ${m.label} (v${latest.version})`)
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <UnifiedSidebar />
      <div className="pl-72 pt-16">
        <PageHeader />
        <main className="px-8 py-8">
          <div className="max-w-6xl mx-auto flex flex-col gap-6">
            {/* Header */}
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <div>
                <span className={`${pill} uppercase tracking-widest text-blue-700`}>School Settings</span>
                <h1 className="text-3xl font-bold tracking-tight text-slate-900 mt-1">{m.label}</h1>
                <p className="text-sm text-slate-600 mt-1">
                  {formatOrgName(school.name)} · {school.tier} · {school.location}
                </p>
              </div>
              <label className="flex flex-col gap-1">
                <span className={`${pill} uppercase text-slate-500`}>Previewing as (demo)</span>
                <select
                  value={schoolId}
                  onChange={(e) => setSchoolId(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-white ring-1 ring-slate-200 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                >
                  {SCHOOLS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* Module tabs, each with this school's state */}
            <nav className="flex gap-2 overflow-x-auto pb-1" aria-label="Configuration modules">
              {MODULE_ORDER.map((k) => {
                const mod = modules[k]
                const st = schoolState(mod, schoolId)
                const active = k === moduleKey
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => navigate(`/school-settings/${k}`)}
                    aria-current={active ? 'page' : undefined}
                    className={`shrink-0 flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-semibold transition-colors ${
                      active ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-200' : 'text-slate-600 hover:bg-white/60'
                    }`}
                  >
                    <Icon name={mod.icon} className="text-[18px]" />
                    {mod.label}
                    <span className={`w-2 h-2 rounded-full ${st === 'custom' ? 'bg-amber-500' : st === 'enforced' ? 'bg-violet-500' : 'bg-teal-500'}`} title={STATE_META[st].label} />
                  </button>
                )
              })}
            </nav>

            {/* Status card: answers "whose config, can I change it?" */}
            <StatusCard module={m} schoolName={formatOrgName(school.name)} state={state} />

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
              <div className="lg:col-span-2 flex flex-col gap-6">
                {state === 'custom' && adoption.custom ? (
                  <CustomView
                    module={m}
                    adoption={adoption}
                    onEdit={() => setCustomizing(true)}
                    onRevert={() => setConfirmRevert(true)}
                  />
                ) : (
                  <InheritedView module={m} state={state} onCustomize={() => setCustomizing(true)} />
                )}

                {adoption.history.length > 0 && (
                  <section className="bg-white rounded-2xl ring-1 ring-slate-200 p-5 flex flex-col gap-3">
                    <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                      <Icon name="inventory_2" className="text-[20px] text-slate-500" />
                      Previous School Configurations
                    </h2>
                    <p className="text-xs text-slate-500">Kept for historical records. These are no longer active.</p>
                    <ul className="flex flex-col gap-2">
                      {adoption.history.map((h, i) => (
                        <li key={i} className="p-3 rounded-lg bg-slate-50 flex items-start justify-between gap-3">
                          <div>
                            <p className="text-sm font-medium text-slate-900">{h.snapshot.label}</p>
                            <p className="text-xs text-slate-500 mt-0.5">
                              Active {fmtDate(h.createdAt)} – {fmtDate(h.retiredAt)} · {h.reason}
                            </p>
                          </div>
                          <span className={`${pill} uppercase text-slate-500 shrink-0`}>Archived</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </div>

              {/* Version & sync (screen 8) */}
              <aside className="flex flex-col gap-6">
                <section className="bg-white rounded-2xl ring-1 ring-slate-200 p-5 flex flex-col gap-3">
                  <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                    <Icon name="sync_saved_locally" className="text-[20px] text-slate-500" />
                    Sync Status
                  </h2>
                  <div className="flex items-center justify-between">
                    <SyncPill status={adoption.sync} />
                    <span className="text-xs text-slate-500">{fmtDateTime(adoption.lastSync)}</span>
                  </div>
                  <p className="text-xs text-slate-600">
                    {adoption.sync === 'synced'
                      ? "This school's SQLite replica has the configuration shown here."
                      : adoption.sync === 'pending'
                        ? 'A change is queued and will apply on the next replica sync.'
                        : 'The replica is offline. It keeps working with its last synced configuration.'}
                  </p>
                </section>

                <section className="bg-white rounded-2xl ring-1 ring-slate-200 p-5 flex flex-col gap-3">
                  <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                    <Icon name="history" className="text-[20px] text-slate-500" />
                    Tenant Version History
                  </h2>
                  <VersionHistory module={m} highlight={state === 'custom' ? adoption.baseVersion : undefined} />
                </section>
              </aside>
            </div>
          </div>
        </main>
        <PageFooter />
      </div>

      {customizing && (
        <CustomizeFlow
          key={`${m.key}-${schoolId}`}
          module={m}
          schoolName={formatOrgName(school.name)}
          existing={adoption.custom?.snapshot}
          existingReason={adoption.custom?.reason}
          onClose={() => setCustomizing(false)}
          onConfirm={(snapshot, reason) => {
            inheritanceActions.createCustom(m.key, schoolId, snapshot, reason)
            setCustomizing(false)
            toast.success(`${formatOrgName(school.name)} is now using a custom ${m.label.toLowerCase()}`)
          }}
        />
      )}

      {confirmRevert && adoption.custom && (
        <Dialog
          title="Switch back to Tenant Default?"
          icon="settings_backup_restore"
          tone="teal"
          onClose={() => setConfirmRevert(false)}
          footer={
            <>
              <button type="button" onClick={() => setConfirmRevert(false)} className={btn.secondary}>
                Keep Custom Configuration
              </button>
              <button type="button" onClick={revert} className={btn.primary}>
                <Icon name="settings_backup_restore" className="text-[18px]" /> Switch to Tenant Default
              </button>
            </>
          }
        >
          <p>
            <strong className="text-slate-900">{adoption.custom.snapshot.label}</strong> will no longer be {formatOrgName(school.name)}'s
            active {m.label.toLowerCase()}. The school will use <strong className="text-slate-900">{latest.snapshot.label}</strong>{' '}
            (v{latest.version}) from {TENANT_NAME} and receive future tenant updates automatically.
          </p>
          <div className="p-3.5 rounded-xl bg-slate-50 flex items-start gap-2 text-xs">
            <Icon name="inventory_2" className="text-[18px] text-slate-500" />
            <span>
              Your custom configuration is <strong>not deleted</strong>. It is archived under "Previous School
              Configurations" and records created under it are unchanged.
            </span>
          </div>
        </Dialog>
      )}
    </div>
  )
}

// ----------------------------------------------------------------------------
// Status card
// ----------------------------------------------------------------------------

function StatusCard({ module: m, schoolName, state }: { module: ModuleConfig; schoolName: string; state: ReturnType<typeof schoolState> }) {
  const meta = STATE_META[state]
  const copy = {
    inherited: `Your school currently uses the ${m.label.toLowerCase()} configured by your tenant administrator.`,
    custom: `${formatOrgName(schoolName)} is using its own ${m.label.toLowerCase()} instead of the tenant default. Tenant updates are not applied to it.`,
    enforced: `Your tenant administrator requires all schools to use the same ${m.label.toLowerCase()}. School-level customization is currently disabled.`,
    default: '',
  }[state]

  return (
    <section className={`rounded-2xl p-5 flex items-start gap-4 ring-1 ring-inset ${meta.soft} ${meta.badge.split(' ').find((c) => c.startsWith('ring-'))}`}>
      <div className={`w-11 h-11 rounded-xl bg-white flex items-center justify-center shrink-0 shadow-sm ${meta.text}`}>
        <Icon name={meta.icon} className="text-[24px]" />
      </div>
      <div className="flex flex-col gap-1.5 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <ConfigStateBadge state={state} label={state === 'custom' ? 'Custom School Configuration' : undefined} />
        </div>
        <SourceLine state={state} />
        <p className="text-sm text-slate-700">{copy}</p>
      </div>
    </section>
  )
}

// ----------------------------------------------------------------------------
// Inherited / enforced view
// ----------------------------------------------------------------------------

function InheritedView(props: { module: ModuleConfig; state: 'inherited' | 'enforced' | 'default' | 'custom'; onCustomize: () => void }) {
  const { module: m } = props
  const latest = latestVersion(m)
  const enforced = props.state === 'enforced'

  return (
    <section className="bg-white rounded-2xl ring-1 ring-slate-200 p-5 flex flex-col gap-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h2 className="text-base font-semibold text-slate-900">Assigned Configuration</h2>
        <span className="text-xs text-slate-500 flex items-center gap-1.5">
          <Icon name="visibility" className="text-[16px]" /> Read-only · tenant v{latest.version}
        </span>
      </div>

      <SnapshotView snapshot={latest.snapshot} />

      {enforced ? (
        <div className="p-4 rounded-xl bg-violet-50 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-start gap-2">
            <Icon name="lock" className="text-[20px] text-violet-700" />
            <div>
              <p className="text-sm font-semibold text-violet-900">Customization unavailable</p>
              <p className="text-xs text-violet-800 mt-0.5">Contact {TENANT_NAME} if your school needs a different configuration.</p>
            </div>
          </div>
          <button
            type="button"
            disabled
            className="px-4 py-2.5 rounded-lg bg-slate-200 text-slate-500 text-sm font-semibold flex items-center gap-2 cursor-not-allowed"
          >
            <Icon name="lock" className="text-[18px]" /> {m.customizeLabel}
          </button>
        </div>
      ) : (
        <div className="p-4 rounded-xl bg-teal-50 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-start gap-2">
            <Icon name="lock_open" className="text-[20px] text-teal-700" />
            <div>
              <p className="text-sm font-semibold text-teal-900">School customization permitted</p>
              <p className="text-xs text-teal-800 mt-0.5">
                {m.customizeScope} The tenant's original stays unchanged — you'd be working on a separate school copy.
              </p>
            </div>
          </div>
          <button type="button" onClick={props.onCustomize} className={btn.primary}>
            <Icon name="add" className="text-[18px]" /> {m.customizeLabel}
          </button>
        </div>
      )}
    </section>
  )
}

// ----------------------------------------------------------------------------
// Custom view
// ----------------------------------------------------------------------------

function CustomView(props: {
  module: ModuleConfig
  adoption: ModuleConfig['adoption'][string]
  onEdit: () => void
  onRevert: () => void
}) {
  const { module: m, adoption: a } = props
  const latest = latestVersion(m)
  const base = m.versions.find((v) => v.version === a.baseVersion) ?? latest
  const [compare, setCompare] = useState(false)
  const permitted = m.policy === 'allow'

  return (
    <section className="bg-white rounded-2xl ring-1 ring-amber-200 p-5 flex flex-col gap-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h2 className="text-base font-semibold text-slate-900">School Configuration</h2>
        <div className="flex items-center gap-2">
          {permitted && (
            <button type="button" onClick={props.onEdit} className={btn.ghost}>
              <Icon name="edit" className="text-[18px]" /> Edit
            </button>
          )}
          <button type="button" onClick={props.onRevert} className={btn.secondary}>
            Switch back to Tenant Default
          </button>
        </div>
      </div>

      <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div className="p-3 rounded-lg bg-amber-50">
          <dt className="text-amber-800 font-semibold">Configuration source</dt>
          <dd className="text-slate-900 mt-0.5">School-specific</dd>
        </div>
        <div className="p-3 rounded-lg bg-slate-50">
          <dt className="text-slate-500 font-semibold">Original configuration</dt>
          <dd className="text-slate-900 mt-0.5">
            Tenant default v{base.version} · {base.snapshot.label}
          </dd>
        </div>
        <div className="p-3 rounded-lg bg-slate-50">
          <dt className="text-slate-500 font-semibold">Created</dt>
          <dd className="text-slate-900 mt-0.5">
            {fmtDate(a.custom!.createdAt)} · {a.custom!.reason}
          </dd>
        </div>
      </dl>

      <SnapshotView snapshot={a.custom!.snapshot} tone="amber" />

      {latest.version > a.baseVersion && (
        <p className="p-3 rounded-lg bg-blue-50 text-xs text-blue-900 flex items-start gap-2">
          <Icon name="info" className="text-[18px] text-blue-700" />
          The tenant has published v{latest.version} ("{latest.note}") since your school customized. Because you use a
          custom configuration, it was not applied. Switch back to receive it.
        </p>
      )}

      <div>
        <button type="button" onClick={() => setCompare((c) => !c)} className={btn.ghost} aria-expanded={compare}>
          <Icon name={compare ? 'expand_less' : 'compare_arrows'} className="text-[18px]" />
          {compare ? 'Hide tenant default' : 'Compare with tenant default'}
        </button>
        {compare && (
          <div className="mt-3 p-4 rounded-xl bg-slate-50/60 ring-1 ring-slate-200 flex flex-col gap-2">
            <ConfigStateBadge state="default" label={`Tenant default · v${latest.version}`} />
            <SnapshotView snapshot={latest.snapshot} />
          </div>
        )}
      </div>
    </section>
  )
}

// ----------------------------------------------------------------------------
// Create / edit custom configuration (configure → review & confirm)
// ----------------------------------------------------------------------------

function CustomizeFlow(props: {
  module: ModuleConfig
  schoolName: string
  existing?: ConfigSnapshot
  existingReason?: string
  onClose: () => void
  onConfirm: (snapshot: ConfigSnapshot, reason: string) => void
}) {
  const { module: m } = props
  const tenant = latestVersion(m).snapshot
  const start = props.existing ?? tenant
  const isCalendar = m.key === 'academic-calendar'

  const [step, setStep] = useState<1 | 2>(1)
  const [label, setLabel] = useState(
    props.existing ? props.existing.label : `${tenant.label.replace(/^(Trust |Covenant Educational Trust )/, '')} — ${formatOrgName(props.schoolName)}`
  )
  const [reason, setReason] = useState(props.existingReason ?? '')
  const [terms, setTerms] = useState<TermSpan[]>(start.terms ?? [])
  const [rows, setRows] = useState(start.rows)
  const [error, setError] = useState<string | null>(null)

  const snapshot: ConfigSnapshot = isCalendar ? calendarSnapshot(label.trim(), terms) : { label: label.trim(), rows }

  const next = () => {
    if (!label.trim()) return setError('Give your school configuration a name.')
    if (!reason.trim()) return setError('Add a reason so the tenant admin knows why your school differs.')
    if (isCalendar) {
      for (let i = 0; i < terms.length; i++) {
        if (!terms[i].start || !terms[i].end || terms[i].end <= terms[i].start)
          return setError(`${terms[i].name}: end date must be after the start date.`)
        if (i > 0 && terms[i].start <= terms[i - 1].end)
          return setError(`${terms[i].name} must start after ${terms[i - 1].name} ends.`)
      }
    } else if (rows.some((r) => !r.value.trim())) {
      return setError('Every field needs a value.')
    }
    setError(null)
    setStep(2)
  }

  const field = 'w-full px-3 py-2 rounded-lg bg-slate-50 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20'

  return (
    <Dialog
      wide
      title={`${props.existing ? 'Edit' : 'Create'} School-Specific ${m.label} · Step ${step} of 2`}
      icon={step === 1 ? 'edit_note' : 'fact_check'}
      tone="amber"
      onClose={props.onClose}
      footer={
        step === 1 ? (
          <>
            <button type="button" onClick={props.onClose} className={btn.secondary}>
              Cancel
            </button>
            <button type="button" onClick={next} className={btn.primary}>
              Review Changes <Icon name="arrow_forward" className="text-[18px]" />
            </button>
          </>
        ) : (
          <>
            <button type="button" onClick={() => setStep(1)} className={btn.secondary}>
              Back
            </button>
            <button type="button" onClick={() => props.onConfirm(snapshot, reason.trim())} className={btn.warn}>
              <Icon name="check" className="text-[18px]" /> Confirm &amp; Use Custom Configuration
            </button>
          </>
        )
      }
    >
      {step === 1 ? (
        <>
          <p className="p-3 rounded-lg bg-amber-50 text-xs text-amber-900 flex items-start gap-2">
            <Icon name="info" className="text-[18px] text-amber-700" />
            You're creating a separate configuration for {formatOrgName(props.schoolName)}. It starts as a copy of{' '}
            {props.existing ? 'your current school configuration' : `the tenant default (${tenant.label})`}. The tenant's
            original is not modified.
          </p>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-slate-900">Configuration name</span>
            <input value={label} onChange={(e) => setLabel(e.target.value)} className={field} />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-slate-900">Why does your school need its own?</span>
            <input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Earlier Third Term exit for WAEC candidates"
              className={field}
            />
          </label>

          {isCalendar ? (
            <div className="flex flex-col gap-2.5">
              <span className={`${pill} uppercase text-amber-700`}>Academic periods</span>
              {terms.map((t, i) => (
                <div key={t.name} className="p-3 rounded-xl bg-slate-50 grid grid-cols-1 sm:grid-cols-[1fr_1fr_1fr] gap-2.5 items-end">
                  <p className="text-sm font-semibold text-slate-900 sm:pb-2">{t.name}</p>
                  {(['start', 'end'] as const).map((k) => (
                    <label key={k} className="flex flex-col gap-1 text-xs text-slate-600">
                      {k === 'start' ? 'Start Date' : 'End Date'}
                      <input
                        type="date"
                        value={t[k]}
                        onChange={(e) => setTerms((prev) => prev.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)))}
                        className="px-2.5 py-1.5 rounded-lg bg-white text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                      />
                    </label>
                  ))}
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              <span className={`${pill} uppercase text-amber-700`}>School values</span>
              {rows.map((r, i) => (
                <label key={r.label} className="grid grid-cols-1 sm:grid-cols-[180px_1fr] gap-2 items-center">
                  <span className="text-xs font-semibold text-slate-900">{r.label}</span>
                  <input
                    value={r.value}
                    onChange={(e) => setRows((prev) => prev.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))}
                    className={field}
                  />
                </label>
              ))}
            </div>
          )}

          {error && (
            <p role="alert" className="text-sm text-red-700 bg-red-50 px-3 py-2 rounded-lg flex items-center gap-2">
              <Icon name="error" className="text-[18px]" /> {error}
            </p>
          )}
        </>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl bg-slate-50 flex flex-col gap-2">
              <ConfigStateBadge state="default" label="Tenant default" />
              <ReviewRows snapshot={tenant} />
            </div>
            <div className="p-3.5 rounded-xl bg-amber-50 flex flex-col gap-2">
              <ConfigStateBadge state="custom" label="Your school" />
              <ReviewRows snapshot={snapshot} compareTo={tenant} />
            </div>
          </div>

          <ul className="flex flex-col gap-2 text-xs">
            {[
              ['edit_note', `${formatOrgName(props.schoolName)} will be marked as Custom for ${m.label}.`],
              ['block', 'Future tenant updates to this module will not be applied to your school.'],
              ['shield', `The tenant's original configuration stays unchanged for the other schools.`],
              ['settings_backup_restore', 'You can switch back to the tenant default at any time. Your custom version is kept in history.'],
              ['sync_saved_locally', "The change syncs to your school's SQLite replica on its next sync."],
            ].map(([icon, text]) => (
              <li key={text} className="flex items-start gap-2">
                <Icon name={icon} className="text-[16px] text-slate-500" />
                {text}
              </li>
            ))}
          </ul>
        </>
      )}
    </Dialog>
  )
}

function ReviewRows({ snapshot, compareTo }: { snapshot: ConfigSnapshot; compareTo?: ConfigSnapshot }) {
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-sm font-semibold text-slate-900">{snapshot.label}</p>
      {snapshot.rows.map((r) => {
        const changed = compareTo && compareTo.rows.find((x) => x.label === r.label)?.value !== r.value
        return (
          <div key={r.label} className="text-xs">
            <span className="font-semibold text-slate-900">{r.label}: </span>
            <span className={changed ? 'text-amber-800 font-semibold' : 'text-slate-600'}>{r.value}</span>
            {changed && <span className={`${pill} text-amber-700 ml-1.5 uppercase`}>Changed</span>}
          </div>
        )
      })}
    </div>
  )
}
