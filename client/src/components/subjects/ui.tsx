// ============================================================================
// SUBJECTS - shared pieces for the tenant catalogue and the school's subjects
// ============================================================================

import { useMemo, useState, type ReactNode } from 'react'
import { Card, Dialog, Icon, Pill, btn, inputCls, labelCls } from '@/components/admissions/ui'
import { TablePager, usePagination } from '@/components/table/TablePager'
import {
  SECTION_META,
  SECTION_ORDER,
  SUBJECT_ICONS,
  TYPE_CLS,
  type Section,
  type SubjectOptions,
  type SubjectRequest,
  type SubjectTypeCode,
  type TrackCode,
} from '@/lib/subjects/types'

export { Icon }

export const TypePill = ({ type, label }: { type: SubjectTypeCode; label: string }) => <Pill cls={TYPE_CLS[type]}>{label}</Pill>

export const CodeChip = ({ code }: { code: string }) => (
  <span className="px-1.5 py-0.5 rounded bg-slate-100 font-mono text-[11px] text-slate-600 whitespace-nowrap">{code}</span>
)

export const periodsText = (n: number) => `${n} period${n === 1 ? '' : 's'} a week`

/** Name, code and description, with the subject's icon. */
export function SubjectName({ s, muted }: { s: { name: string; code: string; description: string | null; icon: string | null; practical: boolean }; muted?: boolean }) {
  return (
    <div className="flex items-start gap-3 min-w-0">
      <span className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${muted ? 'bg-slate-100 text-slate-400' : 'bg-blue-50 text-blue-700'}`}>
        <Icon name={s.icon || 'menu_book'} className="text-[20px]" />
      </span>
      <div className="min-w-0">
        <p className={`text-sm font-semibold ${muted ? 'text-slate-500' : 'text-slate-900'} flex items-center gap-2 flex-wrap`}>
          {s.name}
          <CodeChip code={s.code} />
          {s.practical && (
            <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-slate-500" title="Needs a lab, workshop or practical space">
              <Icon name="science" className="text-[14px]" /> Practical
            </span>
          )}
        </p>
        {s.description && <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">{s.description}</p>}
      </div>
    </div>
  )
}

// ----------------------------------------------------------------------------
// Filters
// ----------------------------------------------------------------------------

export interface Filters {
  search: string
  section: Section | ''
  type: SubjectTypeCode | ''
  track: TrackCode | ''
}

export const NO_FILTERS: Filters = { search: '', section: '', type: '', track: '' }

export function matches<T extends { name: string; code: string; description: string | null; section: Section; type: SubjectTypeCode; track: TrackCode }>(s: T, f: Filters) {
  const term = f.search.trim().toLowerCase()
  return (
    (!f.section || s.section === f.section) &&
    (!f.type || s.type === f.type) &&
    (!f.track || s.track === f.track) &&
    (!term || `${s.name} ${s.code} ${s.description ?? ''}`.toLowerCase().includes(term))
  )
}

export function FilterBar({ value, onChange, options, extra }: { value: Filters; onChange: (f: Filters) => void; options?: SubjectOptions; extra?: ReactNode }) {
  const sel = 'px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/30'
  const any = value.search || value.section || value.type || value.track
  return (
    <Card className="p-4 flex flex-col gap-3">
      <div className="flex flex-col lg:flex-row gap-3">
        <label className="relative flex-1">
          <span className="sr-only">Search subjects</span>
          <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[20px]" />
          <input
            value={value.search}
            onChange={(e) => onChange({ ...value, search: e.target.value })}
            placeholder="Search by subject name or code"
            className={`${inputCls} pl-10`}
          />
        </label>
        <select aria-label="Section" className={sel} value={value.section} onChange={(e) => onChange({ ...value, section: e.target.value as Section | '' })}>
          <option value="">All sections</option>
          {options?.sections.map((o) => <option key={o.code} value={o.code}>{o.label}</option>)}
        </select>
        <select aria-label="Subject type" className={sel} value={value.type} onChange={(e) => onChange({ ...value, type: e.target.value as SubjectTypeCode | '' })}>
          <option value="">All types</option>
          {options?.types.map((o) => <option key={o.code} value={o.code}>{o.label}</option>)}
        </select>
        <select aria-label="Track" className={sel} value={value.track} onChange={(e) => onChange({ ...value, track: e.target.value as TrackCode | '' })}>
          <option value="">All tracks</option>
          {options?.tracks.map((o) => <option key={o.code} value={o.code}>{o.label}</option>)}
        </select>
      </div>
      {(extra || any) && (
        <div className="flex items-center gap-4 flex-wrap text-sm">
          {extra}
          {any && (
            <button type="button" onClick={() => onChange(NO_FILTERS)} className="text-blue-700 font-semibold hover:underline">
              Clear filters
            </button>
          )}
        </div>
      )}
    </Card>
  )
}

// ----------------------------------------------------------------------------
// One table per section, each with its own pager
// ----------------------------------------------------------------------------

export interface Column<T> {
  label: string
  className?: string
  cell: (row: T) => ReactNode
}

export function SectionTable<T extends { id: string }>(props: {
  section: Section
  rows: T[]
  columns: Column<T>[]
  badge?: ReactNode
  resetOn: unknown[]
}) {
  const meta = SECTION_META[props.section]
  const pager = usePagination(props.rows, { pageSize: 10, resetOn: props.resetOn })
  return (
    <Card className="overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <span className="w-9 h-9 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center">
            <Icon name={meta.icon} className="text-[20px]" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-slate-900">{meta.title}</h2>
            <p className="text-xs text-slate-500">{meta.classes}</p>
          </div>
        </div>
        {props.badge}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[11px] font-bold uppercase tracking-wide text-slate-500 bg-slate-50">
              {props.columns.map((c) => (
                <th key={c.label} className={`px-5 py-2.5 ${c.className ?? ''}`}>{c.label}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {pager.pageRows.map((r) => (
              <tr key={r.id} className="hover:bg-slate-50/60 align-middle">
                {props.columns.map((c) => (
                  <td key={c.label} className={`px-5 py-3 ${c.className ?? ''}`}>{c.cell(r)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <TablePager pager={pager} noun="subjects" />
    </Card>
  )
}

/** Rows grouped by section in curriculum order. */
export function bySection<T extends { section: Section }>(rows: T[]) {
  return SECTION_ORDER.map((section) => ({ section, rows: rows.filter((r) => r.section === section) })).filter((g) => g.rows.length > 0)
}

// ----------------------------------------------------------------------------
// Add / edit form
// ----------------------------------------------------------------------------

export interface SubjectFormValue {
  code: string
  name: string
  description: string
  icon: string
  section: Section | ''
  type: SubjectTypeCode | ''
  track: TrackCode | ''
  periodsPerWeek: string
  practical: boolean
  locked: boolean
}

export const emptyForm = (section: Section | '' = ''): SubjectFormValue => ({
  code: '',
  name: '',
  description: '',
  icon: 'menu_book',
  section,
  type: 'ELECTIVE',
  track: 'GENERAL',
  periodsPerWeek: '2',
  practical: false,
  locked: false,
})

export function SubjectFormDialog(props: {
  title: string
  initial: SubjectFormValue
  /** true: editing; the code can no longer change */
  editing: boolean
  /** Tenant Admin form: shows the "schools must offer it" choice */
  tenant: boolean
  options?: SubjectOptions
  busy: boolean
  onClose: () => void
  onSave: (body: SubjectRequest) => void
}) {
  const [v, setV] = useState<SubjectFormValue>(props.initial)
  const [tried, setTried] = useState(false)
  const set = <K extends keyof SubjectFormValue>(k: K, val: SubjectFormValue[K]) => setV((p) => ({ ...p, [k]: val }))
  const periods = Number(v.periodsPerWeek)
  const errors = useMemo(() => {
    const e: Partial<Record<keyof SubjectFormValue, string>> = {}
    if (v.name.trim().length < 2) e.name = 'Enter the subject name.'
    if (!v.section) e.section = 'Choose the section.'
    if (!v.type) e.type = 'Choose the type.'
    if (!v.track) e.track = 'Choose the track.'
    if (!Number.isInteger(periods) || periods < 1 || periods > 20) e.periodsPerWeek = 'Between 1 and 20.'
    if (!props.editing && v.code.trim() && !/^[A-Za-z][A-Za-z0-9_]{1,39}$/.test(v.code.trim())) e.code = 'Letters, digits and _ only, for example JSS_MATH.'
    return e
  }, [v, periods, props.editing])

  const save = () => {
    setTried(true)
    if (Object.keys(errors).length) return
    props.onSave({
      code: props.editing ? undefined : v.code.trim().toUpperCase() || undefined,
      name: v.name.trim(),
      description: v.description.trim(),
      icon: v.icon,
      section: v.section as Section,
      type: v.type as SubjectTypeCode,
      track: v.track as TrackCode,
      periodsPerWeek: periods,
      practical: v.practical,
      locked: props.tenant ? v.locked : undefined,
    })
  }

  const err = (k: keyof SubjectFormValue) => tried && errors[k] ? <p className="mt-1 text-xs text-red-600">{errors[k]}</p> : null
  const sel = inputCls

  return (
    <Dialog
      title={props.title}
      icon="menu_book"
      wide
      onClose={props.onClose}
      footer={
        <>
          <button type="button" className={btn.secondary} onClick={props.onClose} disabled={props.busy}>Cancel</button>
          <button type="button" className={btn.primary} onClick={save} disabled={props.busy}>
            {props.busy ? 'Saving…' : props.editing ? 'Save changes' : 'Add subject'}
          </button>
        </>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="sm:col-span-2">
          <label className={labelCls} htmlFor="sf-name">Subject name <span className="text-red-600">*</span></label>
          <input id="sf-name" className={inputCls} value={v.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Basic Science" autoFocus />
          {err('name')}
        </div>
        <div>
          <label className={labelCls} htmlFor="sf-section">Section <span className="text-red-600">*</span></label>
          <select id="sf-section" className={sel} value={v.section} onChange={(e) => set('section', e.target.value as Section)}>
            <option value="">Choose…</option>
            {props.options?.sections.map((o) => <option key={o.code} value={o.code}>{o.label}</option>)}
          </select>
          {err('section')}
        </div>
        <div>
          <label className={labelCls} htmlFor="sf-code">Code</label>
          {props.editing ? (
            <p className="py-2.5"><CodeChip code={v.code} /> <span className="text-xs text-slate-500 ml-1">Codes never change.</span></p>
          ) : (
            <>
              <input id="sf-code" className={`${inputCls} font-mono uppercase`} value={v.code} onChange={(e) => set('code', e.target.value)} placeholder="Made from the name if left empty" />
              {err('code')}
            </>
          )}
        </div>
        <div>
          <label className={labelCls} htmlFor="sf-type">Type <span className="text-red-600">*</span></label>
          <select id="sf-type" className={sel} value={v.type} onChange={(e) => set('type', e.target.value as SubjectTypeCode)}>
            {props.options?.types.map((o) => <option key={o.code} value={o.code}>{o.label}</option>)}
          </select>
          {err('type')}
        </div>
        <div>
          <label className={labelCls} htmlFor="sf-track">Track <span className="text-red-600">*</span></label>
          <select id="sf-track" className={sel} value={v.track} onChange={(e) => set('track', e.target.value as TrackCode)}>
            {props.options?.tracks.map((o) => <option key={o.code} value={o.code}>{o.label}</option>)}
          </select>
          {err('track')}
        </div>
        <div>
          <label className={labelCls} htmlFor="sf-periods">Periods a week <span className="text-red-600">*</span></label>
          <input id="sf-periods" type="number" min={1} max={20} className={inputCls} value={v.periodsPerWeek} onChange={(e) => set('periodsPerWeek', e.target.value)} />
          {err('periodsPerWeek')}
        </div>
        <div className="flex items-end">
          <label className="flex items-center gap-2 text-sm text-slate-700 py-2.5 cursor-pointer">
            <input type="checkbox" checked={v.practical} onChange={(e) => set('practical', e.target.checked)} className="w-4 h-4 rounded" />
            Needs a lab, workshop or practical space
          </label>
        </div>
        <div className="sm:col-span-2">
          <label className={labelCls} htmlFor="sf-desc">Short description</label>
          <input id="sf-desc" className={inputCls} value={v.description} onChange={(e) => set('description', e.target.value)} placeholder="What it covers, in a line" maxLength={300} />
        </div>
        <div className="sm:col-span-2">
          <span className={labelCls}>Icon</span>
          <div className="flex flex-wrap gap-1.5">
            {SUBJECT_ICONS.map((i) => (
              <button
                key={i}
                type="button"
                onClick={() => set('icon', i)}
                aria-label={i.replace(/_/g, ' ')}
                aria-pressed={v.icon === i}
                className={`w-9 h-9 rounded-lg flex items-center justify-center ${v.icon === i ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
              >
                <Icon name={i} className="text-[20px]" />
              </button>
            ))}
          </div>
        </div>
        {props.tenant && (
          <label className="sm:col-span-2 flex items-start gap-3 p-3 rounded-lg bg-slate-50 ring-1 ring-slate-200 cursor-pointer">
            <input type="checkbox" checked={v.locked} onChange={(e) => set('locked', e.target.checked)} className="w-4 h-4 rounded mt-0.5" />
            <span>
              <span className="block text-sm font-semibold text-slate-900">Every school must offer it, as set here</span>
              <span className="block text-xs text-slate-500 mt-0.5">Schools can't stop offering it or change its periods. Leave unticked to let each school decide.</span>
            </span>
          </label>
        )}
      </div>
    </Dialog>
  )
}

/** A yes/no question before something that affects other people. */
export function ConfirmDialog(props: { title: string; body: ReactNode; confirm: string; busy: boolean; onClose: () => void; onConfirm: () => void }) {
  return (
    <Dialog
      title={props.title}
      icon="help"
      tone="amber"
      onClose={props.onClose}
      footer={
        <>
          <button type="button" className={btn.secondary} onClick={props.onClose} disabled={props.busy}>Cancel</button>
          <button type="button" className={btn.warn} onClick={props.onConfirm} disabled={props.busy}>{props.busy ? 'Working…' : props.confirm}</button>
        </>
      }
    >
      {props.body}
    </Dialog>
  )
}
