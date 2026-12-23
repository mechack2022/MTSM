// ============================================================================
// APPLICATION CODE SETS — types mirroring backend /api/v1/application-code-sets
// ============================================================================
// See docs/APPLICATION_CODE_SETS.md. Tenant and school always come from the
// session token; nothing here carries a tenant id.
// ============================================================================

export type CodeSetCategory = 'ACADEMIC' | 'HEALTH' | 'OPERATIONS' | 'PASTORAL' | 'STAFF' | 'GENERAL'
export type CodeSetKind = 'SYSTEM' | 'DEFAULT' | 'CUSTOM'
export type CodeSetPolicy = 'ENFORCED' | 'APPEND'
export type CodeSetStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'
export type CodeValueScope = 'TENANT' | 'SCHOOL'

export type CodeAttributes = Record<string, string | number | boolean | null>

export interface CodeValue {
  id: string
  code: string
  label: string
  description: string | null
  sortOrder: number
  parentCode: string | null
  attributes: CodeAttributes | null
  active: boolean
  scope: CodeValueScope
  schoolId: string | null
  retiredAt: string | null
  createdAt: string
  updatedAt: string
}

export interface ApplicationCodeSet {
  id: string
  code: string
  name: string
  description: string | null
  category: CodeSetCategory
  kind: CodeSetKind
  /** A general list: one copy kept by the platform admin for every tenant; read-only for tenants. */
  general: boolean
  policy: CodeSetPolicy
  status: CodeSetStatus
  revision: number
  valueCount: number
  activeValueCount: number
  publishedAt: string | null
  archivedAt: string | null
  createdAt: string
  updatedAt: string
  /** Only on the detail endpoint. */
  values: CodeValue[] | null
}

export interface CreateCodeValueInput {
  label: string
  /** Omit to let the server generate it. Immutable afterwards. */
  code?: string
  description?: string
  sortOrder?: number
  parentCode?: string
  attributes?: CodeAttributes
}

export interface UpdateCodeValueInput {
  label: string
  description?: string | null
  parentCode?: string | null
  attributes?: CodeAttributes | null
}

export interface CreateCodeSetInput {
  name: string
  code?: string
  description?: string
  category: CodeSetCategory
  policy: CodeSetPolicy
  publish: boolean
  values: CreateCodeValueInput[]
}

export interface UpdateCodeSetInput {
  name: string
  description?: string | null
  category: CodeSetCategory
  policy: CodeSetPolicy
}

/** What a form field receives: already resolved for the caller's tenant + school. */
export interface CodeSetOption {
  id: string
  code: string
  label: string
  parentCode: string | null
  attributes: CodeAttributes | null
  scope: CodeValueScope
  active: boolean
}

export interface CodeSetLookup {
  code: string
  name: string
  revision: number
  policy: CodeSetPolicy
  options: CodeSetOption[]
}

/**
 * Every published code set for the user's tenant/school in one payload.
 * Options include retired values (`active: false`) for displaying old records.
 */
export interface CodeSetBundle {
  version: string
  schoolId: string | null
  generatedAt: string
  codeSets: Record<string, CodeSetLookup>
}

export const CODE_SET_CATEGORY_LABELS: Record<CodeSetCategory, string> = {
  ACADEMIC: 'Academic & Curriculum Standards',
  HEALTH: 'Early Years & Child Health',
  OPERATIONS: 'Campus Operations & Logistics',
  PASTORAL: 'Pastoral Care & Discipline',
  STAFF: 'Staff & HR',
  GENERAL: 'Other Trust Defaults',
}

export const CODE_SET_STATUS_LABELS: Record<CodeSetStatus, string> = {
  DRAFT: 'Draft',
  PUBLISHED: 'Published',
  ARCHIVED: 'Archived',
}

export const CODE_SET_KIND_LABELS: Record<CodeSetKind, string> = {
  SYSTEM: 'System',
  DEFAULT: 'Default',
  CUSTOM: 'Custom',
}

export const CODE_SET_POLICY_LABELS: Record<CodeSetPolicy, string> = {
  ENFORCED: 'Enforced by tenant',
  APPEND: 'Schools may add values',
}

// ----------------------------------------------------------------------------
// Excel import
// ----------------------------------------------------------------------------

export type ImportSetAction = 'CREATED' | 'SEEDED' | 'EXISTING' | 'ERROR'
export type ImportRowAction = 'VALUE_CREATED' | 'SET_ONLY' | 'SKIPPED' | 'ERROR'

export interface CodeSetImportResult {
  /** true = preview only, nothing saved */
  dryRun: boolean
  rowsRead: number
  setsCreated: number
  setsSeeded: number
  setsExisting: number
  valuesCreated: number
  valuesSkipped: number
  errorCount: number
  sets: {
    code: string
    name: string
    action: ImportSetAction
    status: CodeSetStatus | null
    valuesAdded: number
    valuesSkipped: number
    message: string | null
  }[]
  rows: {
    row: number
    codeSet: string
    value: string | null
    valueCode: string | null
    action: ImportRowAction
    message: string | null
  }[]
}
