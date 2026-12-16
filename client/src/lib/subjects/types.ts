// Subjects: the tenant catalogue and one school's subjects (see backend SubjectController)

export type Section = 'EARLY_YEARS' | 'PRIMARY' | 'JUNIOR_SECONDARY' | 'SENIOR_SECONDARY'
export type SubjectTypeCode = 'CORE' | 'ELECTIVE' | 'ELECTIVE_MANDATORY' | 'PRE_VOCATIONAL' | 'TRADE'
export type TrackCode = 'STEM' | 'ARTS' | 'COMMERCIAL' | 'LANGUAGES' | 'GENERAL'

interface SubjectBase {
  id: string
  code: string
  name: string
  description: string | null
  icon: string | null
  section: Section
  sectionLabel: string
  type: SubjectTypeCode
  typeLabel: string
  track: TrackCode
  trackLabel: string
  practical: boolean
  active: boolean
}

export interface TenantSubject extends SubjectBase {
  periodsPerWeek: number
  locked: boolean
  schoolsNotOffering: number
  schoolsChanged: number
}

/** INHERITED: as the tenant set it; CHANGED: this school changed it; LOCKED: the tenant decides; SCHOOL: this school's own */
export type SubjectSource = 'INHERITED' | 'CHANGED' | 'LOCKED' | 'SCHOOL'

export interface SchoolSubject extends SubjectBase {
  source: SubjectSource
  offered: boolean
  periodsPerWeek: number
  tenantPeriods: number | null
}

export interface SubjectOptions {
  sections: { code: Section; label: string }[]
  types: { code: SubjectTypeCode; label: string }[]
  tracks: { code: TrackCode; label: string }[]
}

export interface SubjectRequest {
  code?: string
  name?: string
  description?: string
  icon?: string
  section?: Section
  type?: SubjectTypeCode
  track?: TrackCode
  periodsPerWeek?: number
  practical?: boolean
  locked?: boolean
}

export const SECTION_ORDER: Section[] = ['EARLY_YEARS', 'PRIMARY', 'JUNIOR_SECONDARY', 'SENIOR_SECONDARY']

export const SECTION_META: Record<Section, { title: string; icon: string; classes: string }> = {
  EARLY_YEARS: { title: 'Early Years', icon: 'child_care', classes: 'Crèche, Pre-Nursery, Nursery 1–2, Reception' },
  PRIMARY: { title: 'Primary', icon: 'school', classes: 'Primary 1–6 (Basic 1–6)' },
  JUNIOR_SECONDARY: { title: 'Junior Secondary', icon: 'menu_book', classes: 'JSS 1–3 (Basic 7–9)' },
  SENIOR_SECONDARY: { title: 'Senior Secondary', icon: 'workspace_premium', classes: 'SSS 1–3' },
}

export const TYPE_CLS: Record<SubjectTypeCode, string> = {
  CORE: 'bg-blue-50 text-blue-700',
  ELECTIVE: 'bg-slate-100 text-slate-700',
  ELECTIVE_MANDATORY: 'bg-teal-50 text-teal-800',
  PRE_VOCATIONAL: 'bg-teal-50 text-teal-800',
  TRADE: 'bg-amber-50 text-amber-800',
}

/** Icons offered in the subject form (Material Symbols). */
export const SUBJECT_ICONS = [
  'menu_book', 'functions', 'calculate', 'auto_stories', 'translate', 'forum', 'science', 'biotech', 'bolt',
  'computer', 'public', 'history_edu', 'gavel', 'groups', 'account_balance', 'storefront', 'trending_up',
  'palette', 'theater_comedy', 'music_note', 'sports_soccer', 'agriculture', 'construction', 'architecture',
  'church', 'mosque', 'restaurant', 'smart_toy', 'draw', 'record_voice_over', 'child_care', 'devices',
]
