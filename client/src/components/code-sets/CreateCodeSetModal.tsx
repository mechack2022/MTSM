// Create a new custom application code set (tenant admin).

import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { CODE_PATTERN, previewCode, useCreateApplicationCodeSet } from '@/hooks/use-application-code-sets'
import {
  CODE_SET_CATEGORY_LABELS,
  type ApplicationCodeSet,
  type CodeSetCategory,
  type CodeSetPolicy,
  type CreateCodeValueInput,
} from '@/types'
import { CodeChip, Icon, pill } from './ui'

const field =
  'w-full bg-slate-50 px-3.5 py-2.5 rounded-xl text-sm text-slate-900 focus:outline-none focus:bg-slate-100 focus:ring-2 focus:ring-blue-500/20'

export function CreateCodeSetModal(props: {
  defaultCategory?: CodeSetCategory
  onClose: () => void
  onCreated: (set: ApplicationCodeSet) => void
}) {
  const create = useCreateApplicationCodeSet()
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [editCode, setEditCode] = useState(false)
  const [category, setCategory] = useState<CodeSetCategory>(props.defaultCategory ?? 'GENERAL')
  const [policy, setPolicy] = useState<CodeSetPolicy>('ENFORCED')
  const [description, setDescription] = useState('')
  const [values, setValues] = useState<CreateCodeValueInput[]>([])
  const [draft, setDraft] = useState('')
  const [error, setError] = useState<string | null>(null)

  const { onClose } = props
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !create.isPending && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, create.isPending])

  const effectiveCode = editCode ? code : previewCode(name)

  const addDraft = (text: string = draft) => {
    const labels = text
      .split(/[,\n]/)
      .map((l) => l.trim())
      .filter(Boolean)
    const next = [...values]
    for (const label of labels) {
      if (next.some((v) => v.label.toLowerCase() === label.toLowerCase())) continue
      next.push({ label })
    }
    setValues(next)
    setDraft('')
    setError(null)
  }

  // Codes the server will most likely generate (it de-duplicates authoritatively)
  const valueCodes = (() => {
    const taken = new Set<string>()
    return values.map((v) => {
      const base = v.code || previewCode(v.label)
      let c = base
      for (let n = 2; taken.has(c); n++) c = `${base}_${n}`
      taken.add(c)
      return c
    })
  })()

  const submit = (publish: boolean) => {
    if (!name.trim()) return setError('Give the code set a name.')
    if (!effectiveCode) return setError('The name needs at least one letter or number to generate a code.')
    if (editCode && !CODE_PATTERN.test(code)) return setError('Code must be UPPER_SNAKE_CASE and start with a letter.')
    if (publish && values.length === 0) return setError('Add at least one value before publishing.')
    setError(null)
    create.mutate(
      {
        name: name.trim(),
        code: editCode ? code : undefined,
        description: description.trim() || undefined,
        category,
        policy,
        publish,
        values,
      },
      {
        onSuccess: (set) => {
          toast.success(publish ? `${set.name} (${set.code}) published` : `${set.name} (${set.code}) saved as draft`)
          props.onCreated(set)
        },
      }
    )
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4 overflow-y-auto"
      onMouseDown={(e) => e.target === e.currentTarget && !create.isPending && onClose()}
    >
      <div role="dialog" aria-modal="true" aria-labelledby="create-cs-title" className="bg-white w-full max-w-xl rounded-2xl shadow-2xl flex flex-col my-auto">
        <div className="px-6 pt-6 pb-4 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
              <Icon name="add_box" className="text-[22px]" />
            </div>
            <div>
              <h2 id="create-cs-title" className="text-lg font-semibold text-slate-900">New Code Set</h2>
              <p className="text-xs text-slate-600">A list of options your schools' forms can use</p>
            </div>
          </div>
          <button onClick={onClose} aria-label="Close" className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100">
            <Icon name="close" className="text-[20px]" />
          </button>
        </div>

        <div className="px-6 pb-6 flex flex-col gap-4 max-h-[70vh] overflow-y-auto">
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-slate-900">Name <span className="text-red-600">*</span></span>
            <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. CCA Clubs, Bus Lines" className={field} />
          </label>

          <div className="flex items-center gap-2 text-xs text-slate-600 flex-wrap">
            <Icon name="tag" className="text-[16px]" /> Code:
            {editCode ? (
              <input
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, '_'))}
                maxLength={40}
                className="px-2 py-1 rounded-md bg-slate-50 font-mono text-[12px] font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            ) : effectiveCode ? (
              <CodeChip code={effectiveCode} />
            ) : (
              <span className="italic">generated from the name</span>
            )}
            <button
              type="button"
              onClick={() => {
                if (!editCode) setCode(previewCode(name))
                setEditCode((e) => !e)
              }}
              className="text-blue-700 font-semibold hover:underline"
            >
              {editCode ? 'Use generated code' : 'Edit code'}
            </button>
            <span className="text-slate-400">· can't be changed after creation</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-slate-900">Category</span>
              <select value={category} onChange={(e) => setCategory(e.target.value as CodeSetCategory)} className={field}>
                {Object.entries(CODE_SET_CATEGORY_LABELS).map(([id, label]) => (
                  <option key={id} value={id}>{label}</option>
                ))}
              </select>
            </label>
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-semibold text-slate-900">School policy</span>
              <div role="radiogroup" className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-50">
                {(['ENFORCED', 'APPEND'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    role="radio"
                    aria-checked={policy === p}
                    onClick={() => setPolicy(p)}
                    className={`py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 ${
                      policy === p ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Icon name={p === 'ENFORCED' ? 'lock' : 'add_circle'} className="text-[15px]" />
                    {p === 'ENFORCED' ? 'Enforced' : 'Schools may add'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-semibold text-slate-900">Description</span>
            <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className={`${field} resize-none`} placeholder="Where is this list used?" />
          </label>

          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-slate-900">Values</span>
            {values.length > 0 && (
              <div className="rounded-xl ring-1 ring-slate-200 overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-left">
                    <tr className={`${pill} uppercase text-slate-500`}>
                      <th className="px-3 py-2">Code</th>
                      <th className="px-3 py-2">Label</th>
                      <th className="w-10" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {values.map((v, i) => (
                      <tr key={v.label}>
                        <td className="px-3 py-1.5"><CodeChip code={valueCodes[i] || '—'} /></td>
                        <td className="px-3 py-1.5 text-slate-900">{v.label}</td>
                        <td className="px-2 text-right">
                          <button
                            type="button"
                            onClick={() => setValues(values.filter((_, j) => j !== i))}
                            aria-label={`Remove ${v.label}`}
                            className="w-7 h-7 rounded-md flex items-center justify-center text-slate-500 hover:bg-red-50 hover:text-red-600"
                          >
                            <Icon name="close" className="text-[16px]" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="flex gap-2">
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    addDraft()
                  }
                }}
                onPaste={(e) => {
                  // Pasting a column from a spreadsheet adds every line
                  const text = e.clipboardData.getData('text')
                  if (text.includes('\n')) {
                    e.preventDefault()
                    addDraft(text)
                  }
                }}
                placeholder="Type a value and press Enter (commas or pasted lines add several)"
                className="flex-1 bg-slate-50 px-3 py-2 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
              <button type="button" onClick={() => addDraft()} disabled={!draft.trim()} className="px-3 py-2 rounded-xl bg-slate-100 text-slate-800 text-sm font-semibold hover:bg-slate-200 disabled:opacity-50">
                Add
              </button>
            </div>
            <p className="text-xs text-slate-500">Codes are generated from labels by the server and never change afterwards.</p>
          </div>

          {error && (
            <p role="alert" className="text-sm text-red-700 bg-red-50 px-3 py-2 rounded-lg flex items-center gap-2">
              <Icon name="error" className="text-[18px]" /> {error}
            </p>
          )}
        </div>

        <div className="px-6 py-4 bg-slate-50 rounded-b-2xl flex items-center justify-between gap-3 flex-wrap">
          <button type="button" onClick={onClose} disabled={create.isPending} className="px-4 py-2.5 rounded-lg text-sm font-semibold text-slate-600 hover:bg-slate-200">
            Cancel
          </button>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => submit(false)} disabled={create.isPending} className="px-4 py-2.5 rounded-lg bg-slate-200 text-slate-900 text-sm font-semibold hover:bg-slate-300 disabled:opacity-50">
              Save as Draft
            </button>
            <button type="button" onClick={() => submit(true)} disabled={create.isPending} className="px-4 py-2.5 rounded-lg bg-blue-700 text-white text-sm font-semibold hover:bg-blue-600 shadow-sm flex items-center gap-2 disabled:opacity-50">
              <Icon name={create.isPending ? 'progress_activity' : 'publish'} className={`text-[18px] ${create.isPending ? 'animate-spin' : ''}`} />
              Create &amp; Publish
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
