// The academic calendar's "School Adoption" panel from real data: which schools follow the
// group calendar and which run their own (no sample store). Schools read the group calendar
// directly, so every school is always in sync.

import type { LiveInheritance } from '@/components/config-inheritance/ConfigInheritance'
import type { ConfigVersion, ModuleConfig, School, SchoolAdoption } from '@/components/config-inheritance/store'
import type { TenantCalendarOverview } from '@/hooks/use-academic-calendar'
import type { AcademicSession } from '@/types'

export function calendarAdoption(
  base: ModuleConfig,
  sessions: AcademicSession[],
  overview: TenantCalendarOverview,
  onPolicy: LiveInheritance['onPolicy'],
  syncedAt: string,
): LiveInheritance {
  const stats = new Map(overview.sessions.map((s) => [s.sessionId, s]))
  // Versions = the group's sessions that have been in effect (current and past), oldest first
  const inEffect = sessions
    .filter((s) => s.status !== 'UPCOMING')
    .sort((a, b) => (a.status === 'CURRENT' ? 1 : b.status === 'CURRENT' ? -1 : a.startDate.localeCompare(b.startDate)))
  const shown = inEffect.length ? inEffect : [...sessions].sort((a, b) => a.startDate.localeCompare(b.startDate))
  const versions: ConfigVersion[] = shown.map((s, i) => {
    const st = stats.get(s.id)
    return {
      version: i + 1,
      snapshot: {
        label: `${s.name} Academic Calendar`,
        rows: s.terms.map((t) => ({ label: t.name, value: `${t.startDate} – ${t.endDate}` })),
        terms: s.terms.map((t) => ({ name: t.name, start: t.startDate, end: t.endDate })),
      },
      publishedAt: s.activatedAt ?? s.createdAt ?? s.startDate,
      publishedBy: st?.createdBy ?? 'Tenant Admin',
      note: `${s.name} session · ${s.status === 'CURRENT' ? 'current' : s.status === 'ARCHIVED' ? 'archived' : 'upcoming'}${s.historical ? ' (past session)' : ''}`,
      reachedSchools: st?.schools ?? 0,
      skippedCustom: 0,
    }
  })
  if (versions.length === 0) {
    versions.push({
      version: 0,
      snapshot: { label: 'No session yet', rows: [] },
      publishedAt: syncedAt,
      publishedBy: '—',
      note: 'Add the first academic session',
      reachedSchools: 0,
      skippedCustom: 0,
    })
  }
  const latest = versions[versions.length - 1].version

  const schools: School[] = overview.schools.map((s) => ({ id: s.id, name: s.name, tier: s.tiers || '—', location: s.location || '—' }))
  const adoption: Record<string, SchoolAdoption> = {}
  for (const s of overview.schools) {
    adoption[s.id] = {
      state: s.ownCalendar ? 'custom' : 'inherited',
      baseVersion: latest,
      custom: s.ownCalendar
        ? {
            snapshot: { label: s.ownCurrent ? `${s.ownCurrent} (own calendar)` : 'Own calendar', rows: [] },
            createdAt: s.ownSince ?? syncedAt,
            createdBy: s.name,
            reason: `Runs its own calendar · ${s.learners} active learner${s.learners === 1 ? '' : 's'}`,
          }
        : undefined,
      history: [],
      sync: 'synced',
      lastSync: syncedAt,
    }
  }

  return {
    module: { ...base, policy: overview.policy === 'ENFORCE' ? 'enforce' : 'allow', versions, adoption },
    schools,
    onPolicy,
  }
}
