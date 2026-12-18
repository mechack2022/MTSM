// ============================================================================
// TENANT CONFIG: ASSESSMENT & GRADING
// ============================================================================
// The group's rules for each section: CA and exam marks (adding up to 100),
// the grades, the pass mark, and Early Years ratings. Schools use these, or
// their own version unless the section is locked here.
// ============================================================================

import { useState } from 'react'
import toast from 'react-hot-toast'
import { TenantAdminSidebar } from '@/components/layout/TenantAdminSidebar'
import { PageHeader } from '@/components/layout/PageHeader'
import { PageFooter } from '@/components/layout/PageFooter'
import { Card, EmptyState, btn } from '@/components/admissions/ui'
import { Icon } from '@/components/subjects/ui'
import { SchemeEditor } from '@/components/assessment/SchemeEditor'
import { SectionTabs } from '@/components/assessment/SectionTabs'
import { useSaveTenantScheme, useTenantSchemes } from '@/hooks/use-assessment'
import { errorText } from '@/lib/admissions/meta'
import { componentsText } from '@/lib/assessment/types'
import type { Section } from '@/lib/subjects/types'

export default function TenantConfigAssessmentPage() {
  const list = useTenantSchemes()
  const save = useSaveTenantScheme()
  const [section, setSection] = useState<Section>('PRIMARY')
  const current = list.data?.find((t) => t.scheme.section === section)

  return (
    <div className="min-h-screen bg-slate-50">
      <TenantAdminSidebar />
      <div className="pl-72 pt-16">
        <PageHeader />
        <main className="px-8 py-6">
          <div className="max-w-7xl mx-auto flex flex-col gap-6">
            <div>
              <p className="text-xs text-slate-500 mb-2">Tenant Settings › Assessment & Grading</p>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">Assessment & Grading</h1>
              <p className="text-sm text-slate-600 mt-1 max-w-3xl">
                How learners are assessed in each section: the CA and exam marks, the grades and the pass mark. It started from common Nigerian practice (two CAs of 20 and an exam of 60; WAEC grades for Senior Secondary).
              </p>
            </div>

            <Card className="p-4 flex items-start gap-3 bg-blue-50/50">
              <Icon name="account_tree" className="text-[22px] text-blue-700 mt-0.5" />
              <p className="text-sm text-slate-700">
                Every school uses these rules. A school may make its own version of a section unless you <b>lock</b> it here.
                For Early Years, each school can choose scores or descriptive ratings. Report cards show totals, averages and grades; they never rank learners.
              </p>
            </Card>

            {list.isError ? (
              <Card><EmptyState icon="cloud_off" title="Could not load the assessment rules" body={errorText(list.error)} action={<button className={btn.primary} onClick={() => list.refetch()}>Try again</button>} /></Card>
            ) : !list.data || !current ? (
              <Card className="p-10 text-center text-sm text-slate-500">Loading…</Card>
            ) : (
              <>
                <SectionTabs
                  value={section}
                  onChange={setSection}
                  tabs={list.data.map((t) => ({
                    section: t.scheme.section,
                    note: `${t.scheme.mode === 'RATINGS' ? 'Ratings' : componentsText(t.scheme)}${t.locked ? ' · locked' : ''}`,
                  }))}
                />
                <SchemeEditor
                  key={section}
                  scheme={current.scheme}
                  editable
                  busy={save.isPending}
                  onSave={(body) => save.mutate({ section, body }, { onSuccess: () => toast.success(`${current.scheme.sectionLabel} saved`) })}
                  extra={
                    <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                      <label className="flex items-center gap-2 text-sm text-slate-800 cursor-pointer">
                        <input type="checkbox" className="w-4 h-4 rounded" checked={current.locked} disabled={save.isPending}
                          onChange={(e) =>
                            save.mutate({ section, body: { locked: e.target.checked } }, {
                              onSuccess: () => toast.success(e.target.checked ? `${current.scheme.sectionLabel} locked: every school uses it as set` : `${current.scheme.sectionLabel} unlocked`),
                            })
                          } />
                        <span><b>Lock</b>: every school uses {current.scheme.sectionLabel} as set here</span>
                      </label>
                      <span className="text-xs text-slate-500">
                        {current.schoolsCustom === 0 ? 'No school has its own version' : `${current.schoolsCustom} school${current.schoolsCustom === 1 ? ' has its' : 's have their'} own version${current.locked ? ' (not used while locked)' : ''}`}
                      </span>
                    </div>
                  }
                />
              </>
            )}
          </div>
        </main>
        <PageFooter />
      </div>
    </div>
  )
}
