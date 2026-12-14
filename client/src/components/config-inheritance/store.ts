// ============================================================================
// CONFIGURATION INHERITANCE - DUMMY STORE
// ============================================================================
// Shared, in-memory state describing how each tenant configuration module is
// adopted by the schools under the tenant. Both the Tenant Admin pages
// (tenant-config-*) and the School Admin page (school-settings) read from
// here, so actions in one view are reflected in the other during a session.
//
// Frontend-only: replace with API calls once the backend exists.
// ============================================================================

import { useSyncExternalStore } from 'react'

// ----------------------------------------------------------------------------
// Types
// ----------------------------------------------------------------------------

export type ModuleKey =
  | 'academic-calendar'
  | 'code-sets'
  | 'subjects'
  | 'sports-houses'
  | 'fee-templates'
  | 'general-defaults'
  | 'admission-pipeline'

/** allow: schools may create their own configuration. enforce: they may not. */
export type OverridePolicy = 'allow' | 'enforce'

/** What a school is actually using. "enforced" is derived from the policy. */
export type AdoptionState = 'inherited' | 'custom'

/** Visual states shown across the app. */
export type ConfigState = 'default' | 'inherited' | 'custom' | 'enforced'

export type SyncStatus = 'synced' | 'pending' | 'offline'

export interface TermSpan {
  name: string
  start: string // ISO date
  end: string
}

/** A read-only summary of a configuration, rendered the same way everywhere. */
export interface ConfigSnapshot {
  label: string
  rows: { label: string; value: string }[]
  /** Only set for the academic calendar; used by the school custom editor. */
  terms?: TermSpan[]
}

export interface ConfigVersion {
  version: number
  snapshot: ConfigSnapshot
  publishedAt: string // ISO datetime
  publishedBy: string
  note: string
  /** Inheriting schools at publish time; custom schools are never touched. */
  reachedSchools: number
  skippedCustom: number
}

export interface ArchivedCustom {
  snapshot: ConfigSnapshot
  createdAt: string
  retiredAt: string
  reason: string
}

export interface SchoolAdoption {
  state: AdoptionState
  /** Tenant version the school last received (inherited) or forked from (custom). */
  baseVersion: number
  custom?: { snapshot: ConfigSnapshot; createdAt: string; createdBy: string; reason: string }
  history: ArchivedCustom[]
  sync: SyncStatus
  lastSync: string // ISO datetime
}

export interface ModuleConfig {
  key: ModuleKey
  label: string
  icon: string
  tenantRoute: string
  schoolRoute: string
  /** Tenant Admin wording, e.g. "Set default calendar". */
  tenantRole: string
  /** School Admin wording for the customize action. */
  customizeLabel: string
  /** What schools may do when customization is permitted. */
  customizeScope: string
  policy: OverridePolicy
  versions: ConfigVersion[] // newest last
  adoption: Record<string, SchoolAdoption>
}

export interface School {
  id: string
  name: string
  tier: string
  location: string
}

// ----------------------------------------------------------------------------
// Dummy data
// ----------------------------------------------------------------------------

export const TENANT_NAME = 'Covenant Educational Trust'
export const TENANT_ADMIN = 'Dr. Olumide Adeleke'

export const SCHOOLS: School[] = [
  { id: 'nursery', name: 'Covenant Nursery', tier: 'Nursery', location: 'Lekki, Lagos' },
  { id: 'primary', name: 'Covenant Primary', tier: 'Primary', location: 'Lekki, Lagos' },
  { id: 'primary-abuja', name: 'Covenant Primary Abuja', tier: 'Primary', location: 'Gwarinpa, FCT' },
  { id: 'junior', name: 'Covenant Junior Secondary', tier: 'JSS', location: 'Ikeja, Lagos' },
  { id: 'secondary', name: 'Covenant Secondary', tier: 'SSS', location: 'Ikeja, Lagos' },
  { id: 'college', name: 'Covenant College', tier: 'SSS', location: 'Abeokuta, Ogun' },
]

export const fmtDate = (iso: string) =>
  new Date(iso.length === 10 ? iso + 'T00:00:00' : iso).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

export const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

/** Builds the generic snapshot for an academic calendar. */
export function calendarSnapshot(label: string, terms: TermSpan[]): ConfigSnapshot {
  return {
    label,
    terms,
    rows: terms.map((t) => ({ label: t.name, value: `${fmtDate(t.start)} – ${fmtDate(t.end)}` })),
  }
}

const CAL_V2 = calendarSnapshot('2024/2025 Academic Calendar', [
  { name: 'First Term', start: '2024-09-09', end: '2024-12-13' },
  { name: 'Second Term', start: '2025-01-13', end: '2025-04-11' },
  { name: 'Third Term', start: '2025-04-28', end: '2025-07-25' },
])
const CAL_V3 = calendarSnapshot('2024/2025 Academic Calendar', [
  { name: 'First Term', start: '2024-09-02', end: '2024-12-13' },
  { name: 'Second Term', start: '2025-01-06', end: '2025-04-11' },
  { name: 'Third Term', start: '2025-04-28', end: '2025-07-25' },
])
const CAL_SECONDARY = calendarSnapshot('2024/2025 Covenant Secondary Calendar', [
  { name: 'First Term', start: '2024-09-02', end: '2024-12-06' },
  { name: 'Second Term', start: '2025-01-06', end: '2025-03-28' },
  { name: 'Third Term', start: '2025-04-22', end: '2025-07-18' },
])

const rows = (pairs: [string, string][]) => pairs.map(([label, value]) => ({ label, value }))

const v = (
  version: number,
  snapshot: ConfigSnapshot,
  publishedAt: string,
  note: string,
  reachedSchools: number,
  skippedCustom = 0
): ConfigVersion => ({ version, snapshot, publishedAt, publishedBy: TENANT_ADMIN, note, reachedSchools, skippedCustom })

const inherited = (baseVersion: number, sync: SyncStatus = 'synced', lastSync = '2025-02-11T08:42:00'): SchoolAdoption => ({
  state: 'inherited',
  baseVersion,
  history: [],
  sync,
  lastSync,
})

const custom = (
  baseVersion: number,
  snapshot: ConfigSnapshot,
  createdAt: string,
  reason: string,
  createdBy = 'School Administrator'
): SchoolAdoption => ({
  state: 'custom',
  baseVersion,
  custom: { snapshot, createdAt, createdBy, reason },
  history: [],
  sync: 'synced',
  lastSync: '2025-02-11T08:40:00',
})

/** Read-only summary of an admission pipeline, shown in inheritance views. */
export function admissionPipelineSnapshot(stageNames: string[], label = 'Tenant admission pipeline'): ConfigSnapshot {
  return { label, rows: stageNames.map((n, i) => ({ label: `Stage ${i + 1}`, value: n })).concat([{ label: 'Final', value: 'Enrolled' }]) }
}

const INITIAL: Record<ModuleKey, ModuleConfig> = {
  'academic-calendar': {
    key: 'academic-calendar',
    label: 'Academic Calendar',
    icon: 'calendar_month',
    tenantRoute: '/tenant-config/academic-calendar',
    schoolRoute: '/school-settings/academic-calendar',
    tenantRole: 'Set default calendar',
    customizeLabel: 'Create School-Specific Calendar',
    customizeScope: 'Schools can create their own academic calendar if their academic schedule differs.',
    policy: 'allow',
    versions: [
      v(1, { ...CAL_V2, label: '2024/2025 Academic Calendar (draft dates)' }, '2024-06-14T10:00:00', 'Initial calendar for the 2024/2025 session', 6),
      v(2, CAL_V2, '2024-07-02T09:15:00', 'Aligned term dates with Lagos State calendar', 6),
      v(3, CAL_V3, '2024-08-20T14:30:00', 'First Term resumes a week earlier (Sept 2)', 5, 1),
    ],
    adoption: {
      nursery: inherited(3),
      primary: inherited(3),
      'primary-abuja': inherited(3, 'pending', '2025-02-10T17:05:00'),
      junior: inherited(3),
      secondary: custom(2, CAL_SECONDARY, '2024-08-05T11:20:00', 'Earlier Third Term exit for WAEC/NECO candidates'),
      college: inherited(3, 'synced', '2025-02-11T07:58:00'),
    },
  },
  'code-sets': {
    key: 'code-sets',
    label: 'Code Sets',
    icon: 'data_object',
    tenantRoute: '/tenant-config/code-sets',
    schoolRoute: '/school-settings/code-sets',
    tenantRole: 'Define default values',
    customizeLabel: 'Create School Code Set Overrides',
    customizeScope: 'Schools can append or override values where permitted. Tenant codes remain the source.',
    policy: 'allow',
    versions: [
      v(1, { label: 'Trust Code Sets', rows: rows([['Code sets', '8'], ['Total values', '96']]) }, '2024-05-30T12:00:00', 'Initial code sets', 6),
      v(2, { label: 'Trust Code Sets', rows: rows([['Code sets', '10'], ['Total values', '118'], ['Latest addition', 'Medical conditions, Transport routes']]) }, '2024-09-12T08:10:00', 'Added medical & transport code sets', 5, 1),
    ],
    adoption: {
      nursery: inherited(2),
      primary: inherited(2),
      'primary-abuja': inherited(2, 'offline', '2025-02-08T16:22:00'),
      junior: inherited(2),
      secondary: inherited(2),
      college: custom(1, { label: 'Covenant College Code Sets', rows: rows([['Code sets', '10'], ['Total values', '131'], ['School additions', '13 Ogun State LGA codes']]) }, '2024-07-18T10:00:00', 'Ogun State LGA codes for admissions'),
    },
  },
  subjects: {
    key: 'subjects',
    label: 'Subjects Catalogue',
    icon: 'menu_book',
    tenantRoute: '/tenant-config/subjects',
    schoolRoute: '/school-settings/subjects',
    tenantRole: 'Define standard subjects',
    customizeLabel: 'Customize School Subject List',
    customizeScope: 'Schools can add electives or retire subjects locally. Core subjects stay mandatory.',
    policy: 'allow',
    versions: [
      v(1, { label: 'Trust Subjects Catalogue', rows: rows([['Subjects', '48'], ['Core', '14'], ['Electives', '34']]) }, '2024-05-20T09:00:00', 'Initial NERDC-aligned catalogue', 6),
      v(2, { label: 'Trust Subjects Catalogue', rows: rows([['Subjects', '55'], ['Core', '15'], ['Electives', '40'], ['Latest addition', 'Data Processing, Marketing']]) }, '2024-09-01T13:45:00', 'Added SSS trade subjects', 4, 2),
    ],
    adoption: {
      nursery: inherited(2),
      primary: inherited(2),
      'primary-abuja': inherited(2),
      junior: inherited(2),
      secondary: custom(1, { label: 'Covenant Secondary Subjects', rows: rows([['Subjects', '58'], ['School electives', 'French, Music, Visual Arts']]) }, '2024-08-12T09:30:00', 'Additional arts electives'),
      college: custom(1, { label: 'Covenant College Subjects', rows: rows([['Subjects', '52'], ['Retired locally', 'Fisheries, Animal Husbandry, Catering']]) }, '2024-08-15T15:00:00', 'No agric facilities on campus'),
    },
  },
  'sports-houses': {
    key: 'sports-houses',
    label: 'Sports Houses',
    icon: 'shield',
    tenantRoute: '/tenant-config/sports-houses',
    schoolRoute: '/school-settings/sports-houses',
    tenantRole: 'Define standard houses',
    customizeLabel: 'Create School Houses',
    customizeScope: 'Schools can use their own house names and colours for inter-house events.',
    policy: 'allow',
    versions: [
      v(1, { label: 'Trust Sports Houses', rows: rows([['Houses', 'Red, Blue, Green, Yellow'], ['Allocation', 'Auto-balanced per campus']]) }, '2024-06-01T10:00:00', 'Initial four houses', 6),
    ],
    adoption: Object.fromEntries(SCHOOLS.map((s) => [s.id, inherited(1)])),
  },
  'fee-templates': {
    key: 'fee-templates',
    label: 'Fee Templates',
    icon: 'payments',
    tenantRoute: '/tenant-config/fee-templates',
    schoolRoute: '/school-settings/fee-templates',
    tenantRole: 'Define standard fee templates',
    customizeLabel: 'Create School Fee Template',
    customizeScope: 'Schools can adjust fee items and amounts, subject to bursary approval.',
    policy: 'enforce',
    versions: [
      v(1, { label: '2024/2025 Fee Schedule', rows: rows([['Templates', 'Nursery, Primary, JSS, SSS'], ['Instalments', '3 per session'], ['Late fee', '5% after 14 days']]) }, '2024-08-01T09:00:00', 'Trust-wide fee schedule', 6),
    ],
    adoption: Object.fromEntries(SCHOOLS.map((s) => [s.id, inherited(1)])),
  },
  'general-defaults': {
    key: 'general-defaults',
    label: 'General Defaults',
    icon: 'tune',
    tenantRoute: '/tenant-config/general-defaults',
    schoolRoute: '/school-settings/general-defaults',
    tenantRole: 'Define tenant defaults',
    customizeLabel: 'Customize School Defaults',
    customizeScope: 'Schools can change locale, grading display and attendance cut-off times.',
    policy: 'allow',
    versions: [
      v(1, { label: 'Trust Defaults', rows: rows([['Timezone', 'Africa/Lagos (WAT)'], ['Currency', 'NGN (₦)'], ['Attendance cut-off', '08:00'], ['Grading', 'A1–F9 (WAEC)']]) }, '2024-05-15T09:00:00', 'Initial defaults', 6),
    ],
    adoption: {
      ...Object.fromEntries(SCHOOLS.map((s) => [s.id, inherited(1)])),
      nursery: custom(1, { label: 'Covenant Nursery Defaults', rows: rows([['Timezone', 'Africa/Lagos (WAT)'], ['Currency', 'NGN (₦)'], ['Attendance cut-off', '08:30'], ['Grading', 'Descriptive (Emerging → Exceeding)']]) }, '2024-06-03T08:00:00', 'Early-years grading & later drop-off'),
    },
  },
  'admission-pipeline': {
    key: 'admission-pipeline',
    label: 'Admission Pipeline',
    icon: 'conversion_path',
    tenantRoute: '/tenant-config/admission-pipeline',
    schoolRoute: '/school-settings/admission-pipeline',
    tenantRole: 'Set default admission pipeline',
    customizeLabel: 'Customize Admission Pipeline',
    customizeScope: 'Schools can rename, reorder or switch off optional stages. Entrance test, offer and placement always stay on.',
    policy: 'allow',
    versions: [
      v(1, admissionPipelineSnapshot(['Document review', 'Entrance test', 'Admission offer', 'Acceptance fee', 'Placement & enrolment']), '2026-10-01T09:00:00', 'Initial admission pipeline for all schools', 6),
    ],
    adoption: Object.fromEntries(SCHOOLS.map((sc) => [sc.id, inherited(1)])),
  },
}

// ----------------------------------------------------------------------------
// Store
// ----------------------------------------------------------------------------

let state: Record<ModuleKey, ModuleConfig> = INITIAL
const listeners = new Set<() => void>()

const emit = () => listeners.forEach((l) => l())
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

function patchModule(key: ModuleKey, fn: (m: ModuleConfig) => ModuleConfig) {
  state = { ...state, [key]: fn(state[key]) }
  emit()
}

function patchSchool(key: ModuleKey, schoolId: string, fn: (a: SchoolAdoption) => SchoolAdoption) {
  patchModule(key, (m) => ({ ...m, adoption: { ...m.adoption, [schoolId]: fn(m.adoption[schoolId]) } }))
}

const now = () => new Date().toISOString()

/** Simulates replicas picking up a change a moment later. */
function settleSync(key: ModuleKey, schoolIds: string[]) {
  setTimeout(() => {
    patchModule(key, (m) => ({
      ...m,
      adoption: Object.fromEntries(
        Object.entries(m.adoption).map(([id, a]) =>
          schoolIds.includes(id) && a.sync === 'pending' ? [id, { ...a, sync: 'synced', lastSync: now() }] : [id, a]
        )
      ),
    }))
  }, 2500)
}

function archiveCustom(a: SchoolAdoption, reason: string): ArchivedCustom[] {
  if (!a.custom) return a.history
  return [{ snapshot: a.custom.snapshot, createdAt: a.custom.createdAt, retiredAt: now(), reason }, ...a.history]
}

export const inheritanceActions = {
  /**
   * Journey 4: publish a new default. Only inheriting schools receive it;
   * custom schools keep their own configuration.
   */
  publish(key: ModuleKey, snapshot: ConfigSnapshot, note: string) {
    const m = state[key]
    const nextVersion = (m.versions[m.versions.length - 1]?.version ?? 0) + 1
    const inheritingIds = Object.entries(m.adoption)
      .filter(([, a]) => a.state === 'inherited')
      .map(([id]) => id)
    patchModule(key, (mod) => ({
      ...mod,
      versions: [
        ...mod.versions,
        {
          version: nextVersion,
          snapshot,
          publishedAt: now(),
          publishedBy: TENANT_ADMIN,
          note,
          reachedSchools: inheritingIds.length,
          skippedCustom: Object.keys(mod.adoption).length - inheritingIds.length,
        },
      ],
      adoption: Object.fromEntries(
        Object.entries(mod.adoption).map(([id, a]) =>
          a.state === 'inherited' ? [id, { ...a, baseVersion: nextVersion, sync: 'pending' as const }] : [id, a]
        )
      ),
    }))
    settleSync(key, inheritingIds)
    return { version: nextVersion, reached: inheritingIds.length, skipped: SCHOOLS.length - inheritingIds.length }
  },

  /**
   * Enforcing returns every custom school to the default. Their custom
   * configurations are archived, never deleted.
   */
  setPolicy(key: ModuleKey, policy: OverridePolicy) {
    const m = state[key]
    const latest = m.versions[m.versions.length - 1].version
    const reverted: string[] = []
    patchModule(key, (mod) => ({
      ...mod,
      policy,
      adoption:
        policy === 'allow'
          ? mod.adoption
          : Object.fromEntries(
              Object.entries(mod.adoption).map(([id, a]) => {
                if (a.state !== 'custom') return [id, a]
                reverted.push(id)
                return [
                  id,
                  {
                    ...a,
                    state: 'inherited' as const,
                    baseVersion: latest,
                    custom: undefined,
                    history: archiveCustom(a, 'Tenant enforced the default configuration'),
                    sync: 'pending' as const,
                  },
                ]
              })
            ),
    }))
    if (reverted.length) settleSync(key, reverted)
    return reverted.length
  },

  /** Journey 3: a school forks the tenant default into its own configuration. */
  createCustom(key: ModuleKey, schoolId: string, snapshot: ConfigSnapshot, reason: string) {
    if (state[key].policy === 'enforce') return
    patchSchool(key, schoolId, (a) => ({
      ...a,
      state: 'custom',
      custom: { snapshot, createdAt: now(), createdBy: 'School Administrator', reason },
      // Replacing an existing custom config keeps the old one in history
      history: a.custom ? archiveCustom(a, 'Replaced by a newer school configuration') : a.history,
      sync: 'pending',
    }))
    settleSync(key, [schoolId])
  },

  /** A school returns to the tenant default; its custom config is archived. */
  revertToDefault(key: ModuleKey, schoolId: string) {
    const latest = state[key].versions[state[key].versions.length - 1].version
    patchSchool(key, schoolId, (a) => ({
      ...a,
      state: 'inherited',
      baseVersion: latest,
      custom: undefined,
      history: archiveCustom(a, 'School switched back to the tenant default'),
      sync: 'pending',
    }))
    settleSync(key, [schoolId])
  },

  /** Re-push the latest version to replicas that are pending or offline. */
  retrySync(key: ModuleKey) {
    const ids = Object.entries(state[key].adoption)
      .filter(([, a]) => a.sync !== 'synced')
      .map(([id]) => id)
    patchModule(key, (m) => ({
      ...m,
      adoption: Object.fromEntries(
        Object.entries(m.adoption).map(([id, a]) => [id, ids.includes(id) ? { ...a, sync: 'pending' as const } : a])
      ),
    }))
    settleSync(key, ids)
    return ids.length
  },
}

// ----------------------------------------------------------------------------
// Hooks & selectors
// ----------------------------------------------------------------------------

export function useModuleConfig(key: ModuleKey): ModuleConfig {
  return useSyncExternalStore(subscribe, () => state[key])
}

export function useAllModules(): Record<ModuleKey, ModuleConfig> {
  return useSyncExternalStore(subscribe, () => state)
}

export const latestVersion = (m: ModuleConfig) => m.versions[m.versions.length - 1]

export function moduleStats(m: ModuleConfig) {
  const list = Object.values(m.adoption)
  return {
    inheriting: list.filter((a) => a.state === 'inherited').length,
    custom: list.filter((a) => a.state === 'custom').length,
    pendingSync: list.filter((a) => a.sync !== 'synced').length,
    behind: list.filter((a) => a.state === 'inherited' && a.baseVersion < latestVersion(m).version).length,
  }
}

/** The state a given school should display for a module. */
export function schoolState(m: ModuleConfig, schoolId: string): ConfigState {
  if (m.policy === 'enforce') return 'enforced'
  return m.adoption[schoolId]?.state ?? 'inherited'
}
