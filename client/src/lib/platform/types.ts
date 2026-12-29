// The platform admin's dashboard and activity log (/platform/overview, /platform/activity).

export type Outcome = 'DONE' | 'REFUSED' | 'REJECTED' | 'ERROR'
export type Show = 'all' | 'attention' | 'refused' | 'errors'

export interface ActivityDetail { title: string; description: string | null; from: string | null; to: string | null; reason: string | null }

export interface Activity {
  id: string
  at: string
  tenantId: string | null
  tenant: string | null
  schoolId: string | null
  school: string | null
  userName: string
  userRole: string
  area: string
  areaLabel: string
  action: string
  target: string | null
  outcome: Outcome
  /** Worth a second look: something deleted, unpublished, or someone's access changed */
  important: boolean
  note: string | null
  details: ActivityDetail[]
  ip: string | null
  device: string | null
  durationMs: number | null
  source: 'REQUEST' | 'SYSTEM' | 'HISTORY'
}

export interface ActivityPage { rows: Activity[]; total: number; page: number; size: number }

export interface ActivityFilters {
  tenants: { id: string; label: string }[]
  schools: { id: string; name: string; tenantId: string }[]
  areas: { id: string; label: string }[]
}

export interface ActivityQuery { q?: string; tenantId?: string; schoolId?: string; area?: string; show?: Show; from?: string; to?: string; page: number; size: number }

export interface SchoolPulse {
  id: string; name: string; tenantId: string; tenant: string | null; status: string | null
  learners: number; staff: number
  /** In the last 7 days, today included */
  actions: number
  lastAt: string | null
}

export interface PlatformOverview {
  totals: { tenants: number; schools: number; learners: number; staff: number; guardians: number }
  today: { actions: number; yesterday: number; people: number; schools: number; refused: number; errors: number }
  trend: { date: string; actions: number }[]
  areas: { area: string; label: string; actions: number }[]
  schools: SchoolPulse[]
  attention: Activity[]
  latest: Activity[]
  /** When automatic recording began; null while nothing has been recorded */
  recordingSince: string | null
}

export interface PlatformCharts {
  /** Hours, roles and outcomes cover this many days, today included */
  days: number
  growth: { date: string; learners: number; staff: number; guardians: number }[]
  attendance: { date: string; marked: number; attended: number }[]
  hours: { hour: number; actions: number }[]
  roles: { key: string; actions: number }[]
  outcomes: { key: Outcome; actions: number }[]
  sizes: { id: string; name: string; learners: number; staff: number }[]
}
