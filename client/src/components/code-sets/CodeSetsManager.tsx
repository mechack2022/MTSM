// Application code sets table for the Code Sets Hub.
// Tenant admin: the general lists (kept by the platform, read-only) plus the tenant's own lists.
// Platform admin: the general lists, which every tenant shares.

import { useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import {
  CODE_PATTERN,
  downloadCodeSetWorkbook,
  previewCode,
  useApplicationCodeSets,
  useArchiveCodeSet,
  useDeleteCodeSet,
  useDuplicateCodeSet,
  usePublishCodeSet,
  useRestoreCodeSet,
} from '@/hooks/use-application-code-sets'
import { CODE_SET_CATEGORY_LABELS, type ApplicationCodeSet, type CodeSetCategory, type CodeSetStatus } from '@/types'
import { CodeSetDrawer } from './CodeSetDrawer'
import { CreateCodeSetModal } from './CreateCodeSetModal'
import { ImportCodeSetsModal } from './ImportCodeSetsModal'
import { CodeChip, errorMessage, fmtDate, GeneralBadge, Icon, KindBadge, pill, StatusBadge } from './ui'
import { useAuth } from '@/store'
import { accessScopeOf } from '@/config/route-access'
import { TablePager, usePagination } from '@/components/table/TablePager'

type Tab = 'active' | CodeSetStatus

const TABS: { id: Tab; label: string }[] = [
  { id: 'active', label: 'Active' },
  { id: 'PUBLISHED', label: 'Published' },
  { id: 'DRAFT', label: 'Drafts' },
  { id: 'ARCHIVED', label: 'Archived' },
]

export function CodeSetsManager(props: {
  /** Shared search box from the page. */
  search?: string
  createOpen: boolean
  onCreateOpenChange: (open: boolean) => void
  /** Lets the page header open the import dialog too. */
  importOpen?: boolean
  onImportOpenChange?: (open: boolean) => void
}) {
  const { data, isLoading, isError, error, refetch } = useApplicationCodeSets()
  const { user } = useAuth()
  const isPlatform = accessScopeOf(user) === 'SYSTEM'
  const [tab, setTab] = useState<Tab>('active')
  const [category, setCategory] = useState<CodeSetCategory | 'all'>('all')
  const [openId, setOpenId] = useState<string | null>(null)
  const [duplicating, setDuplicating] = useState<ApplicationCodeSet | null>(null)
  const [localImportOpen, setLocalImportOpen] = useState(false)
  const importOpen = props.importOpen ?? localImportOpen
  const setImportOpen = props.onImportOpenChange ?? setLocalImportOpen

  const everything = useMemo(() => data ?? [], [data])
  // A tenant only manages its own lists; the general ones are shown apart, read-only
  const general = useMemo(() => (isPlatform ? [] : everything.filter((s) => s.general)), [everything, isPlatform])
  const all = useMemo(() => (isPlatform ? everything : everything.filter((s) => !s.general)), [everything, isPlatform])
  const counts = useMemo(
    () => ({
      active: all.filter((s) => s.status !== 'ARCHIVED').length,
      PUBLISHED: all.filter((s) => s.status === 'PUBLISHED').length,
      DRAFT: all.filter((s) => s.status === 'DRAFT').length,
      ARCHIVED: all.filter((s) => s.status === 'ARCHIVED').length,
    }),
    [all]
  )

  const visible = useMemo(() => {
    const q = (props.search ?? '').toLowerCase().trim()
    return all.filter(
      (s) =>
        (tab === 'active' ? s.status !== 'ARCHIVED' : s.status === tab) &&
        (category === 'all' || s.category === category) &&
        (!q || [s.code, s.name, s.description ?? ''].join(' ').toLowerCase().includes(q))
    )
  }, [all, tab, category, props.search])

  const pager = usePagination(visible, { pageSize: 20, resetOn: [tab, category, props.search] })
  return (
    <section className="flex flex-col gap-4">
      {/* Toolbar */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="inline-flex p-1 rounded-xl bg-slate-100">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                tab === t.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label} <span className="text-slate-400">{counts[t.id]}</span>
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as CodeSetCategory | 'all')}
            className="px-3 py-2 rounded-xl bg-white ring-1 ring-slate-200 text-xs font-semibold text-slate-800 focus:outline-none"
            aria-label="Filter by category"
          >
            <option value="all">All categories</option>
            {Object.entries(CODE_SET_CATEGORY_LABELS).map(([id, label]) => (
              <option key={id} value={id}>{label}</option>
            ))}
          </select>
          {!isPlatform && (<>
          <button
            onClick={() => setImportOpen(true)}
            className="px-3 py-2 rounded-xl bg-white ring-1 ring-slate-200 text-xs font-semibold text-slate-800 hover:bg-slate-50 flex items-center gap-1.5"
            title="Upload an Excel file of code sets and values (safe to re-upload)"
          >
            <Icon name="upload_file" className="text-[16px] text-teal-700" /> Import Excel / CSV
          </button>
          <button
            onClick={() => downloadCodeSetWorkbook('export').catch((e) => toast.error(errorMessage(e, 'Export failed')))}
            disabled={all.length === 0}
            className="px-3 py-2 rounded-xl bg-white ring-1 ring-slate-200 text-xs font-semibold text-slate-800 hover:bg-slate-50 flex items-center gap-1.5 disabled:opacity-40"
            title="Download your code sets as Excel (same format as the import)"
          >
            <Icon name="file_download" className="text-[16px] text-slate-600" /> Export
          </button>
          </>)}
          <button
            onClick={() => props.onCreateOpenChange(true)}
            className="px-3.5 py-2 rounded-xl bg-blue-700 text-white text-xs font-semibold hover:bg-blue-600 flex items-center gap-1.5 shadow-sm"
          >
            <Icon name="add" className="text-[16px]" /> {isPlatform ? 'New General List' : 'New Code Set'}
          </button>
        </div>
      </div>

      {!isPlatform && general.length > 0 && (
        <GeneralLists sets={general} search={props.search ?? ''} onOpen={setOpenId} />
      )}

      {/* Table */}
      {isLoading ? (
        <div className="bg-white rounded-2xl p-10 text-center text-sm text-slate-500 shadow-sm">Loading code sets…</div>
      ) : isError ? (
        <div className="bg-white rounded-2xl p-10 text-center shadow-sm">
          <Icon name="cloud_off" className="text-[36px] text-slate-300" />
          <p className="mt-2 text-sm text-slate-600">{errorMessage(error, 'Could not load code sets.')}</p>
          <button onClick={() => refetch()} className="mt-2 text-sm font-semibold text-blue-700 hover:underline">Try again</button>
        </div>
      ) : all.length === 0 ? (
        <div className="bg-white rounded-2xl p-10 text-center shadow-sm">
          <Icon name="dataset" className="text-[40px] text-slate-300" />
          <p className="mt-3 text-sm text-slate-700 font-semibold">
            {isPlatform ? 'No general lists yet' : 'No lists of your own yet'}
          </p>
          <p className="text-sm text-slate-500 mt-1">
            {isPlatform
              ? 'General lists are created when the backend starts. Restart it, or create one.'
              : 'Every built-in list is ready to use above. Create a list only for something your schools have that others don\'t, such as clubs or scholarships.'}
          </p>
          {isPlatform ? (
            <div className="mt-4 flex justify-center">
              <button onClick={() => props.onCreateOpenChange(true)} className="px-4 py-2 rounded-xl bg-blue-700 text-white text-sm font-semibold hover:bg-blue-600">
                Create a general list
              </button>
            </div>
          ) : (
          <div className="mt-4 flex justify-center gap-2">
            <button onClick={() => props.onCreateOpenChange(true)} className="px-4 py-2 rounded-xl bg-blue-700 text-white text-sm font-semibold hover:bg-blue-600">
              Create a list
            </button>
            <button onClick={() => setImportOpen(true)} className="px-4 py-2 rounded-xl bg-slate-100 text-slate-800 text-sm font-semibold hover:bg-slate-200">
              Import from Excel / CSV
            </button>
          </div>
          )}
        </div>
      ) : visible.length === 0 ? (
        <div className="bg-white rounded-2xl p-8 text-center text-sm text-slate-600 shadow-sm">No code sets match the current filters.</div>
      ) : (
        <div className="bg-white rounded-2xl shadow-sm overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left">
              <tr className={`${pill} uppercase text-slate-500`}>
                <th className="px-5 py-3">Code</th>
                <th className="px-5 py-3">Code Set</th>
                <th className="px-5 py-3">Category</th>
                <th className="px-5 py-3">Values</th>
                <th className="px-5 py-3">Policy</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Updated</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pager.pageRows.map((s) => (
                <Row key={s.id} set={s} onOpen={() => setOpenId(s.id)} onDuplicate={() => setDuplicating(s)} />
              ))}
            </tbody>
          </table>
          <TablePager pager={pager} noun="code sets" />
        </div>
      )}

      {props.createOpen && (
        <CreateCodeSetModal
          defaultCategory={category === 'all' ? undefined : category}
          onClose={() => props.onCreateOpenChange(false)}
          onCreated={(set) => {
            props.onCreateOpenChange(false)
            setTab('active')
            setOpenId(set.id)
          }}
        />
      )}
      {openId && (
        <CodeSetDrawer
          id={openId}
          onClose={() => setOpenId(null)}
          onDuplicate={(set) => {
            setOpenId(null)
            setDuplicating(set)
          }}
        />
      )}
      {importOpen && <ImportCodeSetsModal onClose={() => setImportOpen(false)} />}
      {duplicating && (
        <DuplicateDialog
          source={duplicating}
          onClose={() => setDuplicating(null)}
          onDone={(copy) => {
            setDuplicating(null)
            setTab('DRAFT')
            setOpenId(copy.id)
          }}
        />
      )}
    </section>
  )
}

/** The platform's general lists, as a tenant sees them: ready to use, nothing to set up. */
function GeneralLists({ sets, search, onOpen }: { sets: ApplicationCodeSet[]; search: string; onOpen: (id: string) => void }) {
  const [open, setOpen] = useState(false)
  const q = search.toLowerCase().trim()
  const shown = sets
    .filter((s) => s.status === 'PUBLISHED')
    .filter((s) => !q || [s.code, s.name, s.description ?? ''].join(' ').toLowerCase().includes(q))
  if (shown.length === 0) return null
  return (
    <div className="bg-gradient-to-br from-emerald-50 to-white rounded-2xl ring-1 ring-emerald-100 shadow-sm">
      <button onClick={() => setOpen((o) => !o)} className="w-full px-5 py-4 flex items-center gap-3 text-left">
        <span className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
          <Icon name="public" className="text-[22px]" />
        </span>
        <span className="flex-1 min-w-0">
          <span className="block text-sm font-semibold text-slate-900">
            {shown.length} general list{shown.length === 1 ? '' : 's'} ready to use
          </span>
          <span className="block text-xs text-slate-600 mt-0.5">
            Gender, blood group, residency, transport, staff departments, meal and nap plans and more. Kept by the
            platform and the same in every school: your schools just pick from them, so there is nothing to set up.
          </span>
        </span>
        <Icon name={open ? 'expand_less' : 'expand_more'} className="text-[22px] text-slate-500" />
      </button>
      {open && (
        <div className="px-5 pb-5 grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-2">
          {shown.map((s) => (
            <button
              key={s.id}
              onClick={() => onOpen(s.id)}
              className="text-left p-3 rounded-xl bg-white ring-1 ring-slate-100 hover:ring-emerald-300 hover:shadow-sm transition"
            >
              <span className="block text-sm font-semibold text-slate-900 truncate">{s.name}</span>
              <span className="block text-xs text-slate-500 mt-0.5">
                {s.activeValueCount} option{s.activeValueCount === 1 ? '' : 's'} · {CODE_SET_CATEGORY_LABELS[s.category]}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function Row({ set: s, onOpen, onDuplicate }: { set: ApplicationCodeSet; onOpen: () => void; onDuplicate: () => void }) {
  const publish = usePublishCodeSet()
  const archive = useArchiveCodeSet()
  const restore = useRestoreCodeSet()
  const del = useDeleteCodeSet()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const canDelete = s.kind !== 'SYSTEM' && !s.publishedAt
  const iconBtn = 'w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100'

  return (
    <tr className="hover:bg-slate-50/60">
      <td className="px-5 py-3.5 align-top"><CodeChip code={s.code} /></td>
      <td className="px-5 py-3.5 align-top">
        <button onClick={onOpen} className="text-left">
          <span className="font-semibold text-slate-900 hover:text-blue-700 flex items-center gap-2">
            {s.name} {s.general ? <GeneralBadge /> : <KindBadge kind={s.kind} />}
          </span>
          {s.description && <span className="block text-xs text-slate-500 mt-0.5 line-clamp-1 max-w-xs">{s.description}</span>}
        </button>
      </td>
      <td className="px-5 py-3.5 align-top text-xs text-slate-600">{CODE_SET_CATEGORY_LABELS[s.category]}</td>
      <td className="px-5 py-3.5 align-top text-xs text-slate-600 whitespace-nowrap">
        <span className="font-semibold text-slate-900">{s.activeValueCount}</span> active
        {s.valueCount > s.activeValueCount && <span className="text-slate-400"> · {s.valueCount - s.activeValueCount} retired</span>}
      </td>
      <td className="px-5 py-3.5 align-top text-xs text-slate-600 whitespace-nowrap">
        <span className="inline-flex items-center gap-1">
          <Icon name={s.policy === 'ENFORCED' ? 'lock' : 'add_circle'} className="text-[14px]" />
          {s.policy === 'ENFORCED' ? 'Enforced' : 'Schools may add'}
        </span>
      </td>
      <td className="px-5 py-3.5 align-top"><StatusBadge status={s.status} /></td>
      <td className="px-5 py-3.5 align-top text-xs text-slate-600 whitespace-nowrap">
        {fmtDate(s.updatedAt)}
        <span className="block text-slate-400">rev {s.revision}</span>
      </td>
      <td className="px-5 py-3.5 align-top">
        {confirmDelete ? (
          <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
            <span className="text-xs text-slate-600">Delete draft?</span>
            <button
              onClick={() => del.mutate(s.id, { onSuccess: () => toast.success(`${s.name} deleted`) })}
              className="px-2.5 py-1 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700"
            >
              Delete
            </button>
            <button onClick={() => setConfirmDelete(false)} className="px-2.5 py-1 rounded-lg bg-slate-100 text-xs font-semibold">Cancel</button>
          </div>
        ) : (
          <div className="flex items-center justify-end gap-0.5">
            {s.status === 'DRAFT' && (
              <button
                onClick={() => publish.mutate(s.id, { onSuccess: () => toast.success(`${s.name} published`) })}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-blue-700 hover:bg-blue-50"
              >
                Publish
              </button>
            )}
            <button onClick={onOpen} className={iconBtn} title="Open" aria-label={`Open ${s.name}`}>
              <Icon name="edit" className="text-[18px]" />
            </button>
            <button onClick={onDuplicate} className={iconBtn} title="Duplicate" aria-label={`Duplicate ${s.name}`}>
              <Icon name="content_copy" className="text-[18px]" />
            </button>
            {s.status === 'ARCHIVED' ? (
              <button
                onClick={() => restore.mutate(s.id, { onSuccess: () => toast.success(`${s.name} restored`) })}
                className={iconBtn}
                title="Restore"
                aria-label={`Restore ${s.name}`}
              >
                <Icon name="unarchive" className="text-[18px]" />
              </button>
            ) : (
              s.kind !== 'SYSTEM' && (
                <button
                  onClick={() => archive.mutate(s.id, { onSuccess: () => toast.success(`${s.name} archived`) })}
                  className={iconBtn}
                  title="Archive (hide from forms, keep records valid)"
                  aria-label={`Archive ${s.name}`}
                >
                  <Icon name="archive" className="text-[18px]" />
                </button>
              )
            )}
            {canDelete && (
              <button
                onClick={() => setConfirmDelete(true)}
                className={`${iconBtn} hover:bg-red-50 hover:text-red-600`}
                title="Delete draft"
                aria-label={`Delete ${s.name}`}
              >
                <Icon name="delete" className="text-[18px]" />
              </button>
            )}
          </div>
        )}
      </td>
    </tr>
  )
}

function DuplicateDialog({ source, onClose, onDone }: { source: ApplicationCodeSet; onClose: () => void; onDone: (copy: ApplicationCodeSet) => void }) {
  const duplicate = useDuplicateCodeSet()
  const [name, setName] = useState(`${source.name} (copy)`)
  const code = previewCode(name)

  const submit = () => {
    if (!name.trim() || !CODE_PATTERN.test(code)) return toast.error('Enter a name that produces a valid code')
    duplicate.mutate(
      { id: source.id, name: name.trim() },
      {
        onSuccess: (copy) => {
          toast.success(`${copy.name} created as a draft`)
          onDone(copy)
        },
      }
    )
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="Duplicate code set" className="bg-white w-full max-w-md rounded-2xl shadow-2xl p-6 flex flex-col gap-4">
        <h2 className="text-lg font-semibold text-slate-900">Duplicate {source.name}</h2>
        <p className="text-sm text-slate-600">
          Creates a new draft with the same active values and codes. The original is not changed.
        </p>
        <label className="flex flex-col gap-1.5 text-xs font-semibold text-slate-900">
          New name
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && submit()}
            className="w-full bg-slate-50 px-3.5 py-2.5 rounded-xl text-sm font-normal focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </label>
        <p className="text-xs text-slate-500 flex items-center gap-1.5">Code: {code ? <CodeChip code={code} /> : '—'}</p>
        <div className="flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 rounded-lg text-sm font-semibold text-slate-600 hover:bg-slate-100">Cancel</button>
          <button onClick={submit} disabled={duplicate.isPending} className="px-4 py-2 rounded-lg bg-blue-700 text-white text-sm font-semibold hover:bg-blue-600 disabled:opacity-50">
            Duplicate
          </button>
        </div>
      </div>
    </div>
  )
}
