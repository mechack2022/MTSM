// Detail panel for one code set: settings, lifecycle actions and value management.

import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import {
  CODE_PATTERN,
  previewCode,
  useAddCodeValue,
  useApplicationCodeSet,
  useArchiveCodeSet,
  useBulkAddCodeValues,
  useDeleteCodeValue,
  usePublishCodeSet,
  useReorderCodeValues,
  useRestoreCodeSet,
  useRestoreCodeValue,
  useRetireCodeValue,
  useUpdateApplicationCodeSet,
  useUpdateCodeValue,
} from '@/hooks/use-application-code-sets'
import {
  CODE_SET_CATEGORY_LABELS,
  type ApplicationCodeSet,
  type CodeSetCategory,
  type CodeSetPolicy,
  type CodeValue,
} from '@/types'
import { attributesToText, CodeChip, fmtDate, GeneralBadge, Icon, KindBadge, pill, StatusBadge, textToAttributes } from './ui'
import { useAuth } from '@/store'
import { accessScopeOf } from '@/config/route-access'
import { TablePager, usePagination } from '@/components/table/TablePager'

const field =
  'w-full bg-slate-50 px-3 py-2 rounded-lg text-sm text-slate-900 focus:outline-none focus:bg-slate-100 focus:ring-2 focus:ring-blue-500/20 disabled:opacity-60'

export function CodeSetDrawer(props: { id: string; onClose: () => void; onDuplicate: (set: ApplicationCodeSet) => void }) {
  const { data: set, isLoading, isError } = useApplicationCodeSet(props.id)
  const { onClose } = props

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/30 backdrop-blur-[2px]" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside role="dialog" aria-modal="true" aria-label="Code set details" className="w-full max-w-3xl h-full bg-white shadow-2xl flex flex-col">
        {isLoading || !set ? (
          <div className="flex-1 flex items-center justify-center text-sm text-slate-500">
            {isError ? 'Could not load this code set.' : 'Loading…'}
          </div>
        ) : (
          <DrawerBody set={set} onClose={onClose} onDuplicate={props.onDuplicate} />
        )}
      </aside>
    </div>
  )
}

function DrawerBody({ set, onClose, onDuplicate }: { set: ApplicationCodeSet; onClose: () => void; onDuplicate: (s: ApplicationCodeSet) => void }) {
  const publish = usePublishCodeSet()
  const archive = useArchiveCodeSet()
  const restore = useRestoreCodeSet()
  const { user } = useAuth()
  // General lists are kept by the platform admin; a tenant only reads them
  const locked = set.general && accessScopeOf(user) !== 'SYSTEM'
  const readOnly = set.status === 'ARCHIVED' || locked
  const system = set.kind === 'SYSTEM'

  return (
    <>
      {/* Header */}
      <div className="px-6 py-5 border-b border-slate-100 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-xl font-semibold text-slate-900 truncate">{set.name}</h2>
            <StatusBadge status={set.status} />
            {set.general ? <GeneralBadge /> : <KindBadge kind={set.kind} />}
          </div>
          <div className="mt-1.5 flex items-center gap-2 text-xs text-slate-500 flex-wrap">
            <CodeChip code={set.code} />
            <button
              onClick={() => navigator.clipboard?.writeText(set.code).then(() => toast.success(`${set.code} copied`), () => undefined)}
              className="text-slate-400 hover:text-slate-700"
              aria-label="Copy code"
              title="Copy code"
            >
              <Icon name="content_copy" className="text-[14px]" />
            </button>
            <span>· revision {set.revision}</span>
            <span>· updated {fmtDate(set.updatedAt)}</span>
            {set.publishedAt && <span>· first published {fmtDate(set.publishedAt)}</span>}
          </div>
        </div>
        <button onClick={onClose} aria-label="Close" className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 shrink-0">
          <Icon name="close" className="text-[22px]" />
        </button>
      </div>

      {/* Lifecycle actions */}
      {!locked && (
      <div className="px-6 py-3 bg-slate-50 flex items-center gap-2 flex-wrap">
        {set.status === 'DRAFT' && (
          <button
            onClick={() => publish.mutate(set.id, { onSuccess: () => toast.success(`${set.name} published — forms can now use it`) })}
            disabled={publish.isPending}
            className="px-3.5 py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-600 flex items-center gap-1.5 disabled:opacity-50"
          >
            <Icon name="publish" className="text-[16px]" /> Publish
          </button>
        )}
        {set.status === 'ARCHIVED' ? (
          <button
            onClick={() => restore.mutate(set.id, { onSuccess: (s) => toast.success(`${s.name} restored as ${s.status.toLowerCase()}`) })}
            disabled={restore.isPending}
            className="px-3.5 py-2 rounded-lg bg-white ring-1 ring-slate-200 text-slate-800 text-xs font-semibold hover:bg-slate-100 flex items-center gap-1.5"
          >
            <Icon name="unarchive" className="text-[16px]" /> Restore
          </button>
        ) : (
          !system && (
            <button
              onClick={() => archive.mutate(set.id, { onSuccess: () => toast.success(`${set.name} archived — hidden from forms`) })}
              disabled={archive.isPending}
              className="px-3.5 py-2 rounded-lg bg-white ring-1 ring-slate-200 text-slate-800 text-xs font-semibold hover:bg-slate-100 flex items-center gap-1.5"
            >
              <Icon name="archive" className="text-[16px]" /> Archive
            </button>
          )
        )}
        <button
          onClick={() => onDuplicate(set)}
          className="px-3.5 py-2 rounded-lg bg-white ring-1 ring-slate-200 text-slate-800 text-xs font-semibold hover:bg-slate-100 flex items-center gap-1.5"
        >
          <Icon name="content_copy" className="text-[16px]" /> Duplicate
        </button>
        <span className="text-xs text-slate-500 ml-auto">
          {set.activeValueCount} active / {set.valueCount} values
        </span>
      </div>
      )}

      <div className="flex-1 overflow-y-auto px-6 py-5 flex flex-col gap-6">
        {locked && (
          <p className="p-3 rounded-lg bg-emerald-50 text-xs text-emerald-900 flex items-center gap-2">
            <Icon name="public" className="text-[18px]" />
            General list: kept by the platform and the same in every school, so there is nothing to set up here.
            If a value you need is missing, ask the platform admin.
          </p>
        )}
        {set.status === 'ARCHIVED' && (
          <p className="p-3 rounded-lg bg-slate-100 text-xs text-slate-700 flex items-center gap-2">
            <Icon name="inventory_2" className="text-[18px]" />
            Archived: hidden from forms and read-only. Existing records that use its values keep them. Restore to edit.
          </p>
        )}
        {system && !locked && (
          <p className="p-3 rounded-lg bg-violet-50 text-xs text-violet-900 flex items-center gap-2">
            <Icon name="lock" className="text-[18px]" />
            System code set: the application depends on these codes. You can rename labels and reorder values only.
          </p>
        )}
        <SettingsForm key={`${set.id}-${set.revision}`} set={set} readOnly={readOnly} />
        <ValuesSection set={set} readOnly={readOnly} />
      </div>
    </>
  )
}

// ----------------------------------------------------------------------------
// Settings
// ----------------------------------------------------------------------------

function SettingsForm({ set, readOnly }: { set: ApplicationCodeSet; readOnly: boolean }) {
  const update = useUpdateApplicationCodeSet()
  const [name, setName] = useState(set.name)
  const [description, setDescription] = useState(set.description ?? '')
  const [category, setCategory] = useState<CodeSetCategory>(set.category)
  const [policy, setPolicy] = useState<CodeSetPolicy>(set.policy)
  const system = set.kind === 'SYSTEM'
  const dirty =
    name !== set.name || description !== (set.description ?? '') || category !== set.category || policy !== set.policy

  const save = () => {
    if (!name.trim()) return toast.error('Name is required')
    update.mutate(
      { id: set.id, input: { name: name.trim(), description: description.trim() || null, category, policy } },
      { onSuccess: () => toast.success('Code set updated') }
    )
  }

  return (
    <section className="flex flex-col gap-3">
      <h3 className={`${pill} uppercase text-slate-500`}>Settings</h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="flex flex-col gap-1 text-xs font-semibold text-slate-900">
          Name
          <input value={name} onChange={(e) => setName(e.target.value)} disabled={readOnly} className={field} />
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-slate-900">
          Category
          <select value={category} onChange={(e) => setCategory(e.target.value as CodeSetCategory)} disabled={readOnly || system} className={field}>
            {Object.entries(CODE_SET_CATEGORY_LABELS).map(([id, label]) => (
              <option key={id} value={id}>{label}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-slate-900 sm:col-span-2">
          Description
          <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} disabled={readOnly} className={`${field} resize-none`} />
        </label>
        <div className="flex flex-col gap-1 text-xs font-semibold text-slate-900 sm:col-span-2">
          School policy
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {(['ENFORCED', 'APPEND'] as const).map((p) => (
              <button
                key={p}
                type="button"
                disabled={readOnly || system}
                onClick={() => setPolicy(p)}
                className={`text-left p-3 rounded-lg ring-1 font-normal disabled:opacity-60 ${
                  policy === p ? 'bg-blue-50 ring-blue-300' : 'bg-white ring-slate-200 hover:ring-slate-300'
                }`}
              >
                <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                  <Icon name={p === 'ENFORCED' ? 'lock' : 'add_circle'} className="text-[16px] text-slate-500" />
                  {p === 'ENFORCED' ? 'Enforced by tenant' : 'Schools may add values'}
                </span>
                <span className="block text-xs text-slate-600 mt-0.5">
                  {p === 'ENFORCED'
                    ? 'Every school uses exactly this list.'
                    : 'Schools inherit this list and can append their own values (e.g. bus routes).'}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
      {!readOnly && (
        <div className="flex justify-end">
          <button
            onClick={save}
            disabled={!dirty || update.isPending}
            className="px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-600 disabled:opacity-40"
          >
            Save settings
          </button>
        </div>
      )}
    </section>
  )
}

// ----------------------------------------------------------------------------
// Values
// ----------------------------------------------------------------------------

function ValuesSection({ set, readOnly }: { set: ApplicationCodeSet; readOnly: boolean }) {
  const add = useAddCodeValue()
  const bulk = useBulkAddCodeValues()
  const reorder = useReorderCodeValues()
  const [label, setLabel] = useState('')
  const [code, setCode] = useState('')
  const [bulkOpen, setBulkOpen] = useState(false)
  const [bulkText, setBulkText] = useState('')
  const [showRetired, setShowRetired] = useState(true)
  const [editing, setEditing] = useState<string | null>(null)

  const system = set.kind === 'SYSTEM'
  const canAdd = !readOnly && !system
  const all = set.values ?? []
  const values = showRetired ? all : all.filter((v) => v.active)

  const addOne = () => {
    if (!label.trim()) return
    if (code && !CODE_PATTERN.test(code)) return toast.error('Code must be UPPER_SNAKE_CASE and start with a letter')
    add.mutate(
      { setId: set.id, input: { label: label.trim(), code: code || undefined } },
      {
        onSuccess: () => {
          setLabel('')
          setCode('')
        },
      }
    )
  }

  const addBulk = () => {
    const labels = bulkText.split('\n').map((l) => l.trim()).filter(Boolean)
    if (!labels.length) return
    const before = all.length
    bulk.mutate(
      { setId: set.id, values: labels.map((l) => ({ label: l })) },
      {
        onSuccess: (s) => {
          const added = (s.values?.length ?? 0) - before
          toast.success(`${added} value${added === 1 ? '' : 's'} added${labels.length > added ? ` · ${labels.length - added} already existed` : ''}`)
          setBulkText('')
          setBulkOpen(false)
        },
      }
    )
  }

  const move = (index: number, dir: -1 | 1) => {
    const ids = all.map((v) => v.id)
    const realIndex = ids.indexOf(values[index].id)
    const target = realIndex + dir
    if (target < 0 || target >= ids.length) return
    ;[ids[realIndex], ids[target]] = [ids[target], ids[realIndex]]
    reorder.mutate({ setId: set.id, valueIds: ids })
  }

  const pager = usePagination(values, { pageSize: 20, resetOn: [showRetired] })
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h3 className={`${pill} uppercase text-slate-500`}>Values</h3>
        <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
          <input type="checkbox" checked={showRetired} onChange={(e) => setShowRetired(e.target.checked)} className="w-4 h-4 rounded" />
          Show retired
        </label>
      </div>

      {canAdd && (
        <div className="p-3 rounded-xl bg-slate-50 flex flex-col gap-2">
          <div className="flex gap-2 flex-wrap">
            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addOne()}
              placeholder="New value label"
              className="flex-1 min-w-[12rem] bg-white px-3 py-2 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, '_'))}
              placeholder={previewCode(label) || 'CODE (optional)'}
              maxLength={40}
              className="w-48 bg-white px-3 py-2 rounded-lg font-mono text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              aria-label="Code (optional, generated if empty)"
            />
            <button onClick={addOne} disabled={!label.trim() || add.isPending} className="px-3.5 py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-600 disabled:opacity-40">
              Add value
            </button>
          </div>
          <button onClick={() => setBulkOpen((o) => !o)} className="self-start text-xs font-semibold text-blue-700 hover:underline flex items-center gap-1">
            <Icon name={bulkOpen ? 'expand_less' : 'playlist_add'} className="text-[16px]" />
            {bulkOpen ? 'Hide bulk import' : 'Bulk import (paste one value per line)'}
          </button>
          {bulkOpen && (
            <div className="flex flex-col gap-2">
              <textarea
                rows={5}
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                placeholder={'Lekki – Ajah\nIkeja – Ogba\nSurulere – Yaba'}
                className="w-full bg-white px-3 py-2 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
              <div className="flex justify-end">
                <button onClick={addBulk} disabled={!bulkText.trim() || bulk.isPending} className="px-3.5 py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-600 disabled:opacity-40">
                  Import {bulkText.split('\n').filter((l) => l.trim()).length || ''} values
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {values.length === 0 ? (
        <p className="p-6 text-center text-sm text-slate-500 rounded-xl ring-1 ring-slate-200">No values yet.</p>
      ) : (
        <div className="rounded-xl ring-1 ring-slate-200 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left">
              <tr className={`${pill} uppercase text-slate-500`}>
                <th className="px-2 py-2 w-14" />
                <th className="px-3 py-2">Code</th>
                <th className="px-3 py-2">Label</th>
                <th className="px-3 py-2">Details</th>
                <th className="px-3 py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pager.pageRows.map((v, i) =>
                editing === v.id ? (
                  <EditValueRow key={v.id} set={set} value={v} onDone={() => setEditing(null)} />
                ) : (
                  <ValueRow
                    key={v.id}
                    set={set}
                    value={v}
                    readOnly={readOnly}
                    first={i === 0}
                    last={i === values.length - 1}
                    onMove={(dir) => move(i, dir)}
                    onEdit={() => setEditing(v.id)}
                  />
                )
              )}
            </tbody>
          </table>
          <TablePager pager={pager} noun="values" />
        </div>
      )}
      <p className="text-xs text-slate-500">
        Codes never change and are never reused.{' '}
        {set.publishedAt
          ? 'This set has been published, so values are retired instead of deleted — records that use them stay valid.'
          : 'Until the set is first published, values can be deleted outright.'}
      </p>
    </section>
  )
}

function ValueRow(props: {
  set: ApplicationCodeSet
  value: CodeValue
  readOnly: boolean
  first: boolean
  last: boolean
  onMove: (dir: -1 | 1) => void
  onEdit: () => void
}) {
  const { set, value: v } = props
  const retire = useRetireCodeValue()
  const restoreValue = useRestoreCodeValue()
  const del = useDeleteCodeValue()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const system = set.kind === 'SYSTEM'
  const canDelete = !props.readOnly && !system && !set.publishedAt
  const iconBtn = 'w-7 h-7 rounded-md flex items-center justify-center text-slate-500 hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent'

  return (
    <tr className={v.active ? '' : 'bg-slate-50/70'}>
      <td className="px-2 py-2">
        {!props.readOnly && (
          <div className="flex">
            <button onClick={() => props.onMove(-1)} disabled={props.first} className={iconBtn} aria-label={`Move ${v.label} up`}>
              <Icon name="arrow_upward" className="text-[15px]" />
            </button>
            <button onClick={() => props.onMove(1)} disabled={props.last} className={iconBtn} aria-label={`Move ${v.label} down`}>
              <Icon name="arrow_downward" className="text-[15px]" />
            </button>
          </div>
        )}
      </td>
      <td className="px-3 py-2"><CodeChip code={v.code} muted={!v.active} /></td>
      <td className="px-3 py-2">
        <span className={v.active ? 'text-slate-900' : 'text-slate-400'}>{v.label}</span>
        {!v.active && <span className={`${pill} uppercase ml-2 text-slate-400`}>Retired</span>}
        {v.scope === 'SCHOOL' && <span className={`${pill} uppercase ml-2 text-amber-700`}>School</span>}
        {v.description && <p className="text-xs text-slate-500 mt-0.5">{v.description}</p>}
      </td>
      <td className="px-3 py-2 text-xs text-slate-500">
        {v.parentCode && <span className="mr-2">parent: <CodeChip code={v.parentCode} /></span>}
        {v.attributes &&
          Object.entries(v.attributes).map(([k, val]) => (
            <span key={k} className="inline-block mr-1.5 mb-0.5 px-1.5 py-0.5 rounded bg-slate-100">
              {k}: {String(val)}
            </span>
          ))}
      </td>
      <td className="px-3 py-2">
        {confirmDelete ? (
          <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
            <span className="text-xs text-slate-600">Delete?</span>
            <button
              onClick={() => del.mutate({ setId: set.id, valueId: v.id }, { onSuccess: () => toast.success(`${v.label} deleted`) })}
              className="px-2 py-1 rounded-md bg-red-600 text-white text-xs font-semibold"
            >
              Delete
            </button>
            <button onClick={() => setConfirmDelete(false)} className="px-2 py-1 rounded-md bg-slate-100 text-xs font-semibold">
              Cancel
            </button>
          </div>
        ) : (
          !props.readOnly && (
            <div className="flex items-center justify-end gap-0.5">
              <button onClick={props.onEdit} className={iconBtn} aria-label={`Edit ${v.label}`} title="Edit">
                <Icon name="edit" className="text-[16px]" />
              </button>
              {!system &&
                (v.active ? (
                  <button
                    onClick={() => retire.mutate({ setId: set.id, valueId: v.id }, { onSuccess: () => toast.success(`${v.label} retired`) })}
                    className={iconBtn}
                    aria-label={`Retire ${v.label}`}
                    title="Retire (hide from forms, keep the code)"
                  >
                    <Icon name="archive" className="text-[16px]" />
                  </button>
                ) : (
                  <button
                    onClick={() => restoreValue.mutate({ setId: set.id, valueId: v.id }, { onSuccess: () => toast.success(`${v.label} restored`) })}
                    className={iconBtn}
                    aria-label={`Restore ${v.label}`}
                    title="Restore"
                  >
                    <Icon name="restore" className="text-[16px]" />
                  </button>
                ))}
              {canDelete && (
                <button onClick={() => setConfirmDelete(true)} className={`${iconBtn} hover:text-red-600 hover:bg-red-50`} aria-label={`Delete ${v.label}`} title="Delete">
                  <Icon name="delete" className="text-[16px]" />
                </button>
              )}
            </div>
          )
        )}
      </td>
    </tr>
  )
}

function EditValueRow({ set, value: v, onDone }: { set: ApplicationCodeSet; value: CodeValue; onDone: () => void }) {
  const update = useUpdateCodeValue()
  const [label, setLabel] = useState(v.label)
  const [description, setDescription] = useState(v.description ?? '')
  const [parentCode, setParentCode] = useState(v.parentCode ?? '')
  const [attrs, setAttrs] = useState(attributesToText(v.attributes))
  const system = set.kind === 'SYSTEM'

  const save = () => {
    if (!label.trim()) return toast.error('Label is required')
    if (parentCode && !CODE_PATTERN.test(parentCode)) return toast.error('Parent code must be UPPER_SNAKE_CASE')
    update.mutate(
      {
        setId: set.id,
        valueId: v.id,
        input: {
          label: label.trim(),
          description: description.trim() || null,
          parentCode: parentCode || null,
          attributes: textToAttributes(attrs),
        },
      },
      {
        onSuccess: () => {
          toast.success('Value updated')
          onDone()
        },
      }
    )
  }

  return (
    <tr className="bg-blue-50/40">
      <td />
      <td className="px-3 py-3 align-top"><CodeChip code={v.code} /><p className="text-[11px] text-slate-400 mt-1">Code is fixed</p></td>
      <td colSpan={3} className="px-3 py-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <label className="flex flex-col gap-1 text-xs font-semibold text-slate-900">
            Label
            <input autoFocus value={label} onChange={(e) => setLabel(e.target.value)} className={field} />
          </label>
          <label className="flex flex-col gap-1 text-xs font-semibold text-slate-900">
            Description
            <input value={description} onChange={(e) => setDescription(e.target.value)} className={field} />
          </label>
          {!system && (
            <>
              <label className="flex flex-col gap-1 text-xs font-semibold text-slate-900">
                Parent code <span className="font-normal text-slate-500">(e.g. a state code for an LGA)</span>
                <input
                  value={parentCode}
                  onChange={(e) => setParentCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, '_'))}
                  className={`${field} font-mono`}
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold text-slate-900">
                Attributes <span className="font-normal text-slate-500">(one "key: value" per line)</span>
                <textarea rows={3} value={attrs} onChange={(e) => setAttrs(e.target.value)} placeholder={'points: 50\nstart: 07:30'} className={`${field} font-mono text-xs`} />
              </label>
            </>
          )}
        </div>
        <div className="flex justify-end gap-2 mt-2">
          <button onClick={onDone} className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100">Cancel</button>
          <button onClick={save} disabled={update.isPending} className="px-3 py-1.5 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-600 disabled:opacity-50">
            Save
          </button>
        </div>
      </td>
    </tr>
  )
}
