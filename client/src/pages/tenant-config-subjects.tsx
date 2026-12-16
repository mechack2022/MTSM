// ============================================================================
// TENANT CONFIGURATION - SUBJECTS CATALOGUE
// ============================================================================
// The tenant's subject list, inherited by every school. It starts from the
// standard Nigerian list (NERDC Basic Education and Senior Secondary subjects).
// Locked subjects: every school offers them as set. The rest: each school may
// stop offering them or change their periods, and may add its own subjects.
// ============================================================================

import { useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { TenantAdminSidebar } from '@/components/layout/TenantAdminSidebar'
import { PageHeader } from '@/components/layout/PageHeader'
import { PageFooter } from '@/components/layout/PageFooter'
import { Card, EmptyState, Pill, Stat, btn } from '@/components/admissions/ui'
import {
  ConfirmDialog,
  FilterBar,
  Icon,
  NO_FILTERS,
  SectionTable,
  SubjectFormDialog,
  SubjectName,
  TypePill,
  bySection,
  emptyForm,
  matches,
  periodsText,
  type Column,
  type Filters,
  type SubjectFormValue,
} from '@/components/subjects/ui'
import { useSubjectOptions, useTenantSubjectAction, useTenantSubjects } from '@/hooks/use-subjects'
import { errorText } from '@/lib/admissions/meta'
import type { SubjectRequest, TenantSubject } from '@/lib/subjects/types'

const toForm = (s: TenantSubject): SubjectFormValue => ({
  code: s.code,
  name: s.name,
  description: s.description ?? '',
  icon: s.icon ?? 'menu_book',
  section: s.section,
  type: s.type,
  track: s.track,
  periodsPerWeek: String(s.periodsPerWeek),
  practical: s.practical,
  locked: s.locked,
})

export default function TenantConfigSubjectsPage() {
  const list = useTenantSubjects()
  const options = useSubjectOptions()
  const action = useTenantSubjectAction()
  const [filters, setFilters] = useState<Filters>(NO_FILTERS)
  const [showRetired, setShowRetired] = useState(false)
  const [lockedOnly, setLockedOnly] = useState(false)
  const [editing, setEditing] = useState<TenantSubject | 'new' | null>(null)
  const [retiring, setRetiring] = useState<TenantSubject | null>(null)

  const all = list.data ?? []
  const active = all.filter((s) => s.active)
  const rows = useMemo(
    () => all.filter((s) => (showRetired || s.active) && (!lockedOnly || s.locked) && matches(s, filters)),
    [all, showRetired, lockedOnly, filters],
  )
  const changedBySchools = active.filter((s) => s.schoolsNotOffering + s.schoolsChanged > 0).length
  const resetOn = [filters, showRetired, lockedOnly]

  const onSave = (body: SubjectRequest) => {
    const isNew = editing === 'new'
    action.mutate(isNew ? { kind: 'create', body } : { kind: 'update', id: (editing as TenantSubject).id, body }, {
      onSuccess: (s) => {
        toast.success(isNew ? `${s.name} added (${s.code})` : `${s.name} saved`)
        setEditing(null)
      },
    })
  }

  const setActive = (s: TenantSubject, value: boolean) =>
    action.mutate({ kind: 'active', id: s.id, active: value }, {
      onSuccess: () => {
        toast.success(value ? `${s.name} restored` : `${s.name} retired`)
        setRetiring(null)
      },
    })

  const columns: Column<TenantSubject>[] = [
    { label: 'Subject', cell: (s) => <SubjectName s={s} muted={!s.active} /> },
    { label: 'Type', cell: (s) => <TypePill type={s.type} label={s.typeLabel} /> },
    { label: 'Track', className: 'hidden lg:table-cell', cell: (s) => <span className="text-xs text-slate-700">{s.trackLabel}</span> },
    { label: 'Load', cell: (s) => <span className="text-xs text-slate-700 whitespace-nowrap">{periodsText(s.periodsPerWeek)}</span> },
    {
      label: 'Schools',
      cell: (s) =>
        !s.active ? (
          <Pill cls="bg-slate-100 text-slate-600"><Icon name="inventory_2" className="text-[13px]" /> Retired</Pill>
        ) : s.locked ? (
          <Pill cls="bg-violet-50 text-violet-800"><Icon name="lock" className="text-[13px]" /> All must offer</Pill>
        ) : s.schoolsNotOffering + s.schoolsChanged === 0 ? (
          <span className="text-xs text-slate-500">All use as set</span>
        ) : (
          <span className="text-xs text-amber-800">
            {s.schoolsNotOffering > 0 && <>{s.schoolsNotOffering} not offering</>}
            {s.schoolsNotOffering > 0 && s.schoolsChanged > 0 && ' · '}
            {s.schoolsChanged > 0 && <>{s.schoolsChanged} changed periods</>}
          </span>
        ),
    },
    {
      label: 'Actions',
      className: 'text-right',
      cell: (s) => (
        <div className="flex items-center justify-end gap-1">
          {s.active ? (
            <>
              <button type="button" className={btn.ghost} onClick={() => setEditing(s)}>
                <Icon name="edit" className="text-[16px]" /> Edit
              </button>
              <button type="button" className={btn.ghost} onClick={() => setRetiring(s)} aria-label={`Retire ${s.name}`}>
                <Icon name="inventory_2" className="text-[16px]" />
              </button>
            </>
          ) : (
            <button type="button" className={btn.ghost} onClick={() => setActive(s, true)} disabled={action.isPending}>
              <Icon name="restore" className="text-[16px]" /> Restore
            </button>
          )}
        </div>
      ),
    },
  ]

  return (
    <div className="min-h-screen bg-slate-50">
      <TenantAdminSidebar />
      <div className="pl-72 pt-16">
        <PageHeader />
        <main className="px-8 py-6">
          <div className="max-w-7xl mx-auto flex flex-col gap-6">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div>
                <p className="text-xs text-slate-500 mb-2">Tenant Settings › Subjects Catalogue</p>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900">Subjects Catalogue</h1>
                <p className="text-sm text-slate-600 mt-1 max-w-3xl">
                  The subjects every school in your group starts with. It began from the standard Nigerian list (NERDC); change it to suit your schools.
                </p>
              </div>
              <button type="button" className={btn.primary} onClick={() => setEditing('new')} disabled={!options.data}>
                <Icon name="add" className="text-[20px]" /> Add subject
              </button>
            </div>

            <Card className="p-4 flex items-start gap-3 bg-blue-50/50">
              <Icon name="account_tree" className="text-[22px] text-blue-700 mt-0.5" />
              <div className="text-sm text-slate-700">
                <p className="font-semibold text-slate-900">How schools use this list</p>
                <p className="mt-0.5">
                  Every school gets these subjects. For a <b>locked</b> subject, every school offers it with the periods set here.
                  For the rest, each school may stop offering it or change its periods, and can add subjects of its own. Retiring a subject removes it from every school; it is kept for past records.
                </p>
              </div>
            </Card>

            {list.isError ? (
              <Card>
                <EmptyState icon="cloud_off" title="Could not load the subjects" body={errorText(list.error)} action={<button className={btn.primary} onClick={() => list.refetch()}>Try again</button>} />
              </Card>
            ) : list.isLoading ? (
              <Card className="p-10 text-center text-sm text-slate-500">Loading subjects…</Card>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                  <Stat icon="library_books" label="Subjects" value={active.length} hint={`${all.length - active.length} retired`} />
                  <Stat icon="verified" label="Core" tone="teal" value={active.filter((s) => s.type === 'CORE').length} hint="Compulsory subjects" />
                  <Stat icon="lock" label="Locked" tone="slate" value={active.filter((s) => s.locked).length} hint="Every school must offer" />
                  <Stat icon="tune" label="Changed by schools" tone="amber" value={changedBySchools} hint="Not offered or re-timed somewhere" />
                </div>

                <FilterBar
                  value={filters}
                  onChange={setFilters}
                  options={options.data}
                  extra={
                    <>
                      <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                        <input type="checkbox" checked={lockedOnly} onChange={(e) => setLockedOnly(e.target.checked)} className="w-4 h-4 rounded" /> Locked only
                      </label>
                      <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                        <input type="checkbox" checked={showRetired} onChange={(e) => setShowRetired(e.target.checked)} className="w-4 h-4 rounded" /> Show retired
                      </label>
                    </>
                  }
                />

                {rows.length === 0 ? (
                  <Card>
                    <EmptyState icon="search_off" title="No subjects match" action={<button className={btn.secondary} onClick={() => { setFilters(NO_FILTERS); setLockedOnly(false) }}>Clear filters</button>} />
                  </Card>
                ) : (
                  bySection(rows).map((g) => (
                    <SectionTable
                      key={g.section}
                      section={g.section}
                      rows={g.rows}
                      columns={columns}
                      resetOn={resetOn}
                      badge={<Pill cls="bg-slate-100 text-slate-700">{g.rows.filter((s) => s.active).length} subjects</Pill>}
                    />
                  ))
                )}
              </>
            )}
          </div>
        </main>
        <PageFooter />
      </div>

      {editing && (
        <SubjectFormDialog
          title={editing === 'new' ? 'Add a subject' : `Edit ${editing.name}`}
          initial={editing === 'new' ? emptyForm(filters.section) : toForm(editing)}
          editing={editing !== 'new'}
          tenant
          options={options.data}
          busy={action.isPending}
          onClose={() => setEditing(null)}
          onSave={onSave}
        />
      )}
      {retiring && (
        <ConfirmDialog
          title={`Retire ${retiring.name}?`}
          body={
            <p>
              {retiring.name} ({retiring.sectionLabel}) will no longer be offered at <b>any</b> school, and can't be given to classes or teachers. It is kept for past records, and you can restore it later.
            </p>
          }
          confirm="Retire subject"
          busy={action.isPending}
          onClose={() => setRetiring(null)}
          onConfirm={() => setActive(retiring, false)}
        />
      )}
    </div>
  )
}
