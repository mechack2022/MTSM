// ============================================================================
// SCHOOL SETTINGS - SUBJECTS
// ============================================================================
// This school's subjects: the tenant's catalogue as this school uses it, plus
// subjects the school added. The School Admin changes it; the Principal and
// Head Teacher can look.
// ============================================================================

import { useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { Link } from 'react-router-dom'
import { AdmissionsShell, Card, Dialog, EmptyState, Pill, Stat, btn, inputCls, labelCls } from '@/components/admissions/ui'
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
import { useSchoolSubjectAction, useSchoolSubjects, useSubjectOptions } from '@/hooks/use-subjects'
import { errorText } from '@/lib/admissions/meta'
import type { SchoolSubject, SubjectRequest } from '@/lib/subjects/types'
import { useAuth } from '@/store'

type Show = 'all' | 'offered' | 'not-offered' | 'own'

const toForm = (s: SchoolSubject): SubjectFormValue => ({
  code: s.code,
  name: s.name,
  description: s.description ?? '',
  icon: s.icon ?? 'menu_book',
  section: s.section,
  type: s.type,
  track: s.track,
  periodsPerWeek: String(s.periodsPerWeek),
  practical: s.practical,
  locked: false,
})

export default function SchoolSubjectsPage() {
  const { user } = useAuth()
  const canEdit = (user?.roleName ?? '').toUpperCase() === 'SCHOOL_ADMIN'
  const list = useSchoolSubjects()
  const options = useSubjectOptions()
  const action = useSchoolSubjectAction()
  const [filters, setFilters] = useState<Filters>(NO_FILTERS)
  const [show, setShow] = useState<Show>('all')
  const [editing, setEditing] = useState<SchoolSubject | 'new' | null>(null)
  const [retiming, setRetiming] = useState<SchoolSubject | null>(null)
  const [dropping, setDropping] = useState<SchoolSubject | null>(null)

  const all = list.data ?? []
  const current = all.filter((s) => s.source !== 'SCHOOL' || s.active)
  const rows = useMemo(
    () =>
      all.filter((s) => {
        if (!matches(s, filters)) return false
        if (show === 'offered') return s.offered
        if (show === 'not-offered') return !s.offered
        if (show === 'own') return s.source === 'SCHOOL'
        return s.source !== 'SCHOOL' || s.active || false
      }),
    [all, filters, show],
  )

  const setting = (s: SchoolSubject, offered: boolean, periodsPerWeek: number | null, done: string) =>
    action.mutate({ kind: 'setting', id: s.id, offered, periodsPerWeek }, {
      onSuccess: () => {
        toast.success(done)
        setRetiming(null)
        setDropping(null)
      },
    })

  const ownActive = (s: SchoolSubject, active: boolean) =>
    action.mutate({ kind: 'active', id: s.id, active }, {
      onSuccess: () => {
        toast.success(active ? `${s.name} restored` : `${s.name} retired`)
        setDropping(null)
      },
    })

  const onSave = (body: SubjectRequest) => {
    const isNew = editing === 'new'
    action.mutate(isNew ? { kind: 'create', body } : { kind: 'update', id: (editing as SchoolSubject).id, body }, {
      onSuccess: (s) => {
        toast.success(isNew ? `${s.name} added (${s.code})` : `${s.name} saved`)
        setEditing(null)
      },
    })
  }

  const columns: Column<SchoolSubject>[] = [
    { label: 'Subject', cell: (s) => <SubjectName s={s} muted={!s.offered} /> },
    { label: 'Type', cell: (s) => <TypePill type={s.type} label={s.typeLabel} /> },
    {
      label: 'Load',
      cell: (s) => (
        <div className="text-xs whitespace-nowrap">
          <span className={s.offered ? 'text-slate-700' : 'text-slate-400'}>{periodsText(s.periodsPerWeek)}</span>
          {s.tenantPeriods !== null && s.tenantPeriods !== s.periodsPerWeek && <p className="text-slate-500">Group: {s.tenantPeriods}</p>}
        </div>
      ),
    },
    { label: 'Status', cell: (s) => <SourcePill s={s} /> },
    {
      label: 'Actions',
      className: 'text-right',
      cell: (s) => {
        if (!canEdit) return null
        if (s.source === 'LOCKED') return <span className="text-xs text-slate-400">Set by your group</span>
        if (s.source === 'SCHOOL') {
          return s.active ? (
            <div className="flex justify-end gap-1">
              <button type="button" className={btn.ghost} onClick={() => setEditing(s)}><Icon name="edit" className="text-[16px]" /> Edit</button>
              <button type="button" className={btn.ghost} onClick={() => setDropping(s)} aria-label={`Retire ${s.name}`}><Icon name="inventory_2" className="text-[16px]" /></button>
            </div>
          ) : (
            <button type="button" className={btn.ghost} onClick={() => ownActive(s, true)} disabled={action.isPending}><Icon name="restore" className="text-[16px]" /> Restore</button>
          )
        }
        return (
          <div className="flex justify-end gap-1 flex-wrap">
            {s.offered ? (
              <>
                <button type="button" className={btn.ghost} onClick={() => setRetiming(s)}><Icon name="schedule" className="text-[16px]" /> Periods</button>
                <button type="button" className={btn.ghost} onClick={() => setDropping(s)}><Icon name="block" className="text-[16px]" /> Don't offer</button>
              </>
            ) : (
              <button type="button" className={btn.ghost} onClick={() => setting(s, true, null, `${s.name} offered again`)} disabled={action.isPending}>
                <Icon name="add_circle" className="text-[16px]" /> Offer
              </button>
            )}
            {s.source === 'CHANGED' && s.offered && (
              <button type="button" className={btn.ghost} onClick={() => setting(s, true, null, `${s.name} now uses your group's setting`)} disabled={action.isPending}>
                <Icon name="undo" className="text-[16px]" /> Use group's
              </button>
            )}
          </div>
        )
      },
    },
  ]

  const SHOW: { id: Show; label: string; n: number }[] = [
    { id: 'all', label: 'All', n: current.length },
    { id: 'offered', label: 'Offered', n: all.filter((s) => s.offered).length },
    { id: 'not-offered', label: 'Not offered', n: all.filter((s) => !s.offered).length },
    { id: 'own', label: "This school's own", n: all.filter((s) => s.source === 'SCHOOL').length },
  ]

  return (
    <AdmissionsShell
      title="Subjects"
      subtitle={canEdit
        ? 'The subjects your school offers. Most come from your group’s catalogue; you can stop offering some, change their periods, or add your own.'
        : 'The subjects your school offers. Only the School Admin can change them.'}
      crumbs={[{ label: 'School Settings' }, { label: 'Subjects' }]}
      actions={
        <>
          <Link to="/class-subjects" className={btn.secondary + ' flex items-center gap-2'}>
            <Icon name="table_view" className="text-[18px]" /> Subjects per class
          </Link>
          {canEdit && (
            <button type="button" className={btn.primary} onClick={() => setEditing('new')} disabled={!options.data}>
              <Icon name="add" className="text-[20px]" /> Add a school subject
            </button>
          )}
        </>
      }
    >
      {list.isError ? (
        <Card>
          <EmptyState icon="cloud_off" title="Could not load the subjects" body={errorText(list.error)} action={<button className={btn.primary} onClick={() => list.refetch()}>Try again</button>} />
        </Card>
      ) : list.isLoading ? (
        <Card className="p-10 text-center text-sm text-slate-500">Loading subjects…</Card>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <Stat icon="library_books" label="Offered" value={all.filter((s) => s.offered).length} hint="Subjects taught at this school" />
            <Stat icon="lock" label="Required by group" tone="slate" value={all.filter((s) => s.source === 'LOCKED').length} hint="You can't change these" />
            <Stat icon="tune" label="Changed here" tone="amber" value={all.filter((s) => s.source === 'CHANGED').length} hint="Not offered or re-timed" />
            <Stat icon="add_circle" label="Added here" tone="teal" value={all.filter((s) => s.source === 'SCHOOL' && s.active).length} hint="This school's own" />
          </div>

          <FilterBar
            value={filters}
            onChange={setFilters}
            options={options.data}
            extra={
              <div className="flex gap-1.5 flex-wrap" role="group" aria-label="Show">
                {SHOW.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => setShow(o.id)}
                    aria-pressed={show === o.id}
                    className={`px-3 py-1 rounded-full text-xs font-semibold ${show === o.id ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
                  >
                    {o.label} <span className="opacity-75">{o.n}</span>
                  </button>
                ))}
              </div>
            }
          />

          {rows.length === 0 ? (
            <Card>
              <EmptyState icon="search_off" title="No subjects here" action={<button className={btn.secondary} onClick={() => { setFilters(NO_FILTERS); setShow('all') }}>Show all subjects</button>} />
            </Card>
          ) : (
            bySection(rows).map((g) => (
              <SectionTable
                key={g.section}
                section={g.section}
                rows={g.rows}
                columns={columns}
                resetOn={[filters, show]}
                badge={<Pill cls="bg-slate-100 text-slate-700">{g.rows.filter((s) => s.offered).length} offered</Pill>}
              />
            ))
          )}
        </>
      )}

      {editing && (
        <SubjectFormDialog
          title={editing === 'new' ? 'Add a school subject' : `Edit ${editing.name}`}
          initial={editing === 'new' ? emptyForm(filters.section) : toForm(editing)}
          editing={editing !== 'new'}
          tenant={false}
          options={options.data}
          busy={action.isPending}
          onClose={() => setEditing(null)}
          onSave={onSave}
        />
      )}
      {retiming && (
        <PeriodsDialog
          s={retiming}
          busy={action.isPending}
          onClose={() => setRetiming(null)}
          onSave={(n) => setting(retiming, true, n, `${retiming.name}: ${periodsText(n)}`)}
        />
      )}
      {dropping && (
        <ConfirmDialog
          title={dropping.source === 'SCHOOL' ? `Retire ${dropping.name}?` : `Stop offering ${dropping.name}?`}
          body={
            <p>
              {dropping.name} ({dropping.sectionLabel}) won't be offered at this school, so it can't be given to classes or teachers here. Past records keep it, and you can offer it again any time.
            </p>
          }
          confirm={dropping.source === 'SCHOOL' ? 'Retire subject' : "Don't offer"}
          busy={action.isPending}
          onClose={() => setDropping(null)}
          onConfirm={() => (dropping.source === 'SCHOOL' ? ownActive(dropping, false) : setting(dropping, false, null, `${dropping.name} is no longer offered`))}
        />
      )}
    </AdmissionsShell>
  )
}

function SourcePill({ s }: { s: SchoolSubject }) {
  if (s.source === 'SCHOOL') {
    return s.active
      ? <Pill cls="bg-teal-50 text-teal-800"><Icon name="add_circle" className="text-[13px]" /> Added here</Pill>
      : <Pill cls="bg-slate-100 text-slate-600"><Icon name="inventory_2" className="text-[13px]" /> Retired</Pill>
  }
  if (s.source === 'LOCKED') return <Pill cls="bg-violet-50 text-violet-800"><Icon name="lock" className="text-[13px]" /> Required by group</Pill>
  if (!s.offered) return <Pill cls="bg-slate-100 text-slate-600"><Icon name="block" className="text-[13px]" /> Not offered</Pill>
  if (s.source === 'CHANGED') return <Pill cls="bg-amber-50 text-amber-800"><Icon name="tune" className="text-[13px]" /> Changed here</Pill>
  return <Pill cls="bg-blue-50 text-blue-700"><Icon name="account_tree" className="text-[13px]" /> From group</Pill>
}

function PeriodsDialog({ s, busy, onClose, onSave }: { s: SchoolSubject; busy: boolean; onClose: () => void; onSave: (n: number) => void }) {
  const [value, setValue] = useState(String(s.periodsPerWeek))
  const n = Number(value)
  const ok = Number.isInteger(n) && n >= 1 && n <= 20
  return (
    <Dialog
      title={`Periods for ${s.name}`}
      icon="schedule"
      onClose={onClose}
      footer={
        <>
          <button type="button" className={btn.secondary} onClick={onClose} disabled={busy}>Cancel</button>
          <button type="button" className={btn.primary} onClick={() => onSave(n)} disabled={busy || !ok}>{busy ? 'Saving…' : 'Save'}</button>
        </>
      }
    >
      <div>
        <label className={labelCls} htmlFor="pd-n">Periods a week at this school</label>
        <input id="pd-n" type="number" min={1} max={20} className={inputCls} value={value} onChange={(e) => setValue(e.target.value)} autoFocus />
        {!ok && <p className="mt-1 text-xs text-red-600">Between 1 and 20.</p>}
        {s.tenantPeriods !== null && <p className="mt-2 text-xs text-slate-500">Your group's catalogue says {periodsText(s.tenantPeriods)}.</p>}
      </div>
    </Dialog>
  )
}
