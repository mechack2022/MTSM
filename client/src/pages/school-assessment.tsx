// ============================================================================
// ASSESSMENT SET-UP (SCHOOL)
// ============================================================================
// How this school assesses each section. It uses the group's rules, or its own
// version when the group hasn't locked the section; going back to the group's
// keeps the school's version, archived. Only the School Admin changes it.
// ============================================================================

import { useState } from 'react'
import toast from 'react-hot-toast'
import { AdmissionsShell, Card, EmptyState, Pill, btn } from '@/components/admissions/ui'
import { useResultSettings, useSaveResultSettings } from '@/hooks/use-outside-results'
import { ConfirmDialog, Icon } from '@/components/subjects/ui'
import { SchemeEditor } from '@/components/assessment/SchemeEditor'
import { SectionTabs } from '@/components/assessment/SectionTabs'
import { useSchoolSchemeAction, useSchoolSchemes } from '@/hooks/use-assessment'
import { errorText } from '@/lib/admissions/meta'
import { componentsText, type SchoolScheme } from '@/lib/assessment/types'
import type { Section } from '@/lib/subjects/types'
import { useAuth } from '@/store'

const SOURCE = {
  INHERITED: { label: 'From group', cls: 'bg-blue-50 text-blue-700', icon: 'account_tree' },
  CUSTOM: { label: "This school's own", cls: 'bg-amber-50 text-amber-800', icon: 'tune' },
  LOCKED: { label: 'Set by your group', cls: 'bg-violet-50 text-violet-800', icon: 'lock' },
} as const

export default function SchoolAssessmentPage() {
  const { user } = useAuth()
  const isAdmin = (user?.roleName ?? '').toUpperCase() === 'SCHOOL_ADMIN'
  const list = useSchoolSchemes()
  const action = useSchoolSchemeAction()
  const [chosen, setSection] = useState<Section | null>(null)
  const [reverting, setReverting] = useState<SchoolScheme | null>(null)
  // The list holds only the tiers this school offers: open on the first one unless a tab was picked
  const current = list.data?.find((s) => s.scheme.section === chosen) ?? list.data?.[0]
  const section = (current?.scheme.section ?? chosen ?? 'PRIMARY') as Section
  const editable = isAdmin && current?.source !== 'LOCKED'

  return (
    <AdmissionsShell
      title="Assessment set-up"
      subtitle={isAdmin
        ? 'How learners are assessed in each section: the CA and exam marks, the grades and the pass mark.'
        : 'How learners are assessed in each section. Only the School Admin can change it.'}
      crumbs={[{ label: 'Assessments & Results' }, { label: 'Assessment set-up' }]}
    >
      {list.isError ? (
        <Card><EmptyState icon="cloud_off" title="Could not load the assessment rules" body={errorText(list.error)} action={<button className={btn.primary} onClick={() => list.refetch()}>Try again</button>} /></Card>
      ) : !list.data ? (
        <Card className="p-10 text-center text-sm text-slate-500">Loading…</Card>
      ) : !current ? (
        <Card><EmptyState icon="school" title="No tiers set for your school" body="Your school's profile lists no tiers, so there is nothing to set up. Ask your tenant admin to add them." /></Card>
      ) : (
        <div className="flex flex-col gap-6">
          <SectionTabs
            value={section}
            onChange={setSection}
            tabs={list.data.map((s) => ({
              section: s.scheme.section,
              note: `${s.scheme.mode === 'RATINGS' ? 'Ratings' : componentsText(s.scheme)} · ${SOURCE[s.source].label.toLowerCase()}`,
            }))}
          />

          <Card className="p-4 flex flex-wrap items-center gap-3">
            <Pill cls={SOURCE[current.source].cls}><Icon name={SOURCE[current.source].icon} className="text-[13px]" /> {SOURCE[current.source].label}</Pill>
            <p className="text-sm text-slate-700 flex-1 min-w-[240px]">
              {current.source === 'LOCKED'
                ? `Your group has locked ${current.scheme.sectionLabel}: every school uses it as set.`
                : current.source === 'CUSTOM'
                  ? `Your school uses its own ${current.scheme.sectionLabel} rules. Your group's: ${current.tenant.mode === 'RATINGS' ? 'descriptive ratings' : componentsText(current.tenant)}, pass mark ${current.tenant.passMark}.`
                  : `Your school uses your group's ${current.scheme.sectionLabel} rules.${isAdmin ? ' Change anything below to make your own version.' : ''}`}
            </p>
            {isAdmin && current.source === 'CUSTOM' && (
              <button type="button" className={btn.secondary} onClick={() => setReverting(current)} disabled={action.isPending}>
                <Icon name="undo" className="text-[16px]" /> Use the group's
              </button>
            )}
          </Card>

          <SchemeEditor
            key={section + current.source}
            scheme={current.scheme}
            editable={editable}
            busy={action.isPending}
            saveLabel={current.source === 'INHERITED' ? "Save as this school's version" : 'Save'}
            onSave={(body) =>
              action.mutate({ kind: 'save', section, body }, { onSuccess: () => toast.success(`${current.scheme.sectionLabel}: this school's version saved`) })
            }
          />
          <p className="text-xs text-slate-500 flex items-center gap-1">
            <Icon name="info" className="text-[14px]" />
            Results show totals, averages and grades. Learners are never ranked.
          </p>
          <PromotionSetting />
        </div>
      )}

      {reverting && (
        <ConfirmDialog
          title={`Use the group's ${reverting.scheme.sectionLabel} rules?`}
          body={<p>Your school's version is kept, archived. If you change these rules again later, you start from it.</p>}
          confirm="Use the group's"
          busy={action.isPending}
          onClose={() => setReverting(null)}
          onConfirm={() =>
            action.mutate({ kind: 'use-group', section: reverting.scheme.section }, {
              onSuccess: () => { toast.success(`${reverting.scheme.sectionLabel} now uses your group's rules`); setReverting(null) },
            })
          }
        />
      )}
    </AdmissionsShell>
  )
}

/** How many terms of results a learner needs in a session before promotion is suggested. */
function PromotionSetting() {
  const q = useResultSettings()
  const save = useSaveResultSettings()
  const s = q.data
  if (!s) return null
  return (
    <Card className="p-5 flex flex-wrap items-center gap-4">
      <div className="flex-1 min-w-[280px]">
        <p className="text-sm font-semibold text-slate-900">Promotion: terms needed before a suggestion</p>
        <p className="text-xs text-slate-600 mt-0.5">
          The annual average uses the terms a learner has results for: this school's, or entered from a previous school or the old system.
          With fewer terms than this, the system makes no suggestion and the Head Teacher or Principal decides.
        </p>
        {s.updatedBy && <p className="text-[11px] text-slate-400 mt-1">Changed by {s.updatedBy}</p>}
      </div>
      <div className="flex rounded-lg ring-1 ring-slate-200 overflow-hidden" role="radiogroup" aria-label="Terms needed">
        {[1, 2, 3].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={s.minTermsForSuggestion === n} disabled={!s.canEdit || save.isPending}
            onClick={() => n !== s.minTermsForSuggestion && save.mutate(n)}
            className={`px-4 py-2 text-sm font-semibold ${s.minTermsForSuggestion === n ? 'bg-blue-600 text-white' : 'bg-white text-slate-700 hover:bg-slate-50'} disabled:cursor-default`}>
            {n} term{n === 1 ? '' : 's'}{n === s.defaultMinTerms ? ' (default)' : ''}
          </button>
        ))}
      </div>
    </Card>
  )
}
