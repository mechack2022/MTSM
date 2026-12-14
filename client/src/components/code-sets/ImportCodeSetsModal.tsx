// Excel import of application code sets: choose file → preview (dry run) → import.
// Re-uploading the same file is safe: existing code sets and values are skipped.

import { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { downloadCodeSetWorkbook, useImportCodeSets } from '@/hooks/use-application-code-sets'
import type { CodeSetImportResult } from '@/types'
import { CodeChip, errorMessage, Icon, pill } from './ui'
import { TablePager, usePagination } from '@/components/table/TablePager'

const MAX_BYTES = 10 * 1024 * 1024

const SET_ACTION_STYLE = {
  CREATED: { label: 'New', cls: 'bg-blue-50 text-blue-800' },
  SEEDED: { label: 'From default', cls: 'bg-violet-50 text-violet-800' },
  EXISTING: { label: 'Exists', cls: 'bg-slate-100 text-slate-700' },
  ERROR: { label: 'Error', cls: 'bg-red-50 text-red-700' },
} as const

export function ImportCodeSetsModal({ onClose }: { onClose: () => void }) {
  const importer = useImportCodeSets()
  const inputRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [publish, setPublish] = useState(true)
  const [preview, setPreview] = useState<CodeSetImportResult | null>(null)
  const [done, setDone] = useState<CodeSetImportResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const [rowFilter, setRowFilter] = useState<'issues' | 'all'>('issues')

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !importer.isPending && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, importer.isPending])

  const runPreview = (f: File, pub = publish) => {
    setError(null)
    setPreview(null)
    importer.mutate(
      { file: f, publish: pub, dryRun: true },
      {
        onSuccess: setPreview,
        onError: (err) => setError(errorMessage(err, 'Could not read the file')),
      }
    )
  }

  const pick = (f: File | undefined) => {
    if (!f) return
    if (!/\.(xlsx?|csv)$/i.test(f.name)) return setError('Please choose an Excel (.xlsx) or CSV (.csv) file.')
    if (f.size > MAX_BYTES) return setError('The file is larger than 10 MB. Split it into smaller files.')
    setFile(f)
    setDone(null)
    runPreview(f)
  }

  const confirmImport = () => {
    if (!file) return
    importer.mutate(
      { file, publish, dryRun: false },
      {
        onSuccess: (r) => {
          setDone(r)
          setPreview(null)
          toast.success(
            r.valuesCreated + r.setsCreated + r.setsSeeded === 0
              ? 'Nothing new to import — everything in the file already exists'
              : `Imported ${r.setsCreated + r.setsSeeded} new code set${r.setsCreated + r.setsSeeded === 1 ? '' : 's'} and ${r.valuesCreated} value${r.valuesCreated === 1 ? '' : 's'}`
          )
        },
        onError: (err) => setError(errorMessage(err, 'Import failed')),
      }
    )
  }

  const download = (kind: 'template' | 'export') =>
    downloadCodeSetWorkbook(kind).catch((err) => toast.error(errorMessage(err, 'Download failed')))

  const result = done ?? preview
  const nothingNew = result && result.valuesCreated + result.setsCreated + result.setsSeeded === 0

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4 overflow-y-auto"
      onMouseDown={(e) => e.target === e.currentTarget && !importer.isPending && onClose()}
    >
      <div role="dialog" aria-modal="true" aria-labelledby="import-cs-title" className="bg-white w-full max-w-3xl rounded-2xl shadow-2xl flex flex-col my-auto max-h-[92vh]">
        {/* Header */}
        <div className="px-6 pt-6 pb-4 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-100 text-teal-700 flex items-center justify-center">
              <Icon name="upload_file" className="text-[22px]" />
            </div>
            <div>
              <h2 id="import-cs-title" className="text-lg font-semibold text-slate-900">Import Code Sets from Excel or CSV</h2>
              <p className="text-xs text-slate-600">
                Safe to re-upload: existing code sets and values are skipped, only new ones are added.
              </p>
            </div>
          </div>
          <button onClick={onClose} aria-label="Close" className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100">
            <Icon name="close" className="text-[20px]" />
          </button>
        </div>

        <div className="px-6 pb-5 flex flex-col gap-4 overflow-y-auto">
          {/* Step 1: file */}
          <div
            onDragOver={(e) => {
              e.preventDefault()
              setDragOver(true)
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDragOver(false)
              pick(e.dataTransfer.files?.[0])
            }}
            className={`rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
              dragOver ? 'border-blue-500 bg-blue-50' : 'border-slate-200 bg-slate-50'
            }`}
          >
            <Icon name="table_view" className="text-[34px] text-slate-400" />
            <p className="mt-2 text-sm text-slate-700">
              {file ? (
                <>
                  <strong>{file.name}</strong> · {(file.size / 1024).toFixed(0)} KB
                </>
              ) : (
                'Drag an Excel (.xlsx) or CSV file here, or'
              )}
            </p>
            <div className="mt-3 flex items-center justify-center gap-2 flex-wrap">
              <button
                onClick={() => inputRef.current?.click()}
                disabled={importer.isPending}
                className="px-4 py-2 rounded-lg bg-white ring-1 ring-slate-200 text-sm font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-50"
              >
                {file ? 'Choose another file' : 'Choose file'}
              </button>
              <button onClick={() => download('template')} className="px-3 py-2 rounded-lg text-sm font-semibold text-blue-700 hover:bg-blue-50 flex items-center gap-1">
                <Icon name="download" className="text-[18px]" /> Download template
              </button>
              <button onClick={() => download('export')} className="px-3 py-2 rounded-lg text-sm font-semibold text-blue-700 hover:bg-blue-50 flex items-center gap-1" title="Your current code sets in the same format — edit and re-upload">
                <Icon name="file_download" className="text-[18px]" /> Export current
              </button>
            </div>
            <input
              ref={inputRef}
              type="file"
              accept=".xlsx,.xls,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className="hidden"
              onChange={(e) => {
                pick(e.target.files?.[0])
                e.target.value = ''
              }}
            />
          </div>

          <label className="flex items-center gap-3 text-sm text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={publish}
              disabled={importer.isPending || !!done}
              onChange={(e) => {
                setPublish(e.target.checked)
                if (file && !done) runPreview(file, e.target.checked)
              }}
              className="w-4 h-4 rounded"
            />
            Publish new code sets immediately <span className="text-slate-500">(otherwise they're saved as drafts)</span>
          </label>

          {importer.isPending && (
            <p className="text-sm text-slate-600 flex items-center gap-2">
              <Icon name="progress_activity" className="text-[18px] animate-spin" />
              {preview || !file ? 'Importing…' : 'Checking the file…'}
            </p>
          )}

          {error && (
            <p role="alert" className="text-sm text-red-700 bg-red-50 px-3 py-2 rounded-lg flex items-start gap-2">
              <Icon name="error" className="text-[18px]" /> {error}
            </p>
          )}

          {/* Step 2: preview / result */}
          {result && (
            <>
              <div className={`p-3 rounded-xl text-sm flex items-start gap-2 ${done ? 'bg-teal-50 text-teal-900' : 'bg-blue-50 text-blue-900'}`}>
                <Icon name={done ? 'check_circle' : 'visibility'} className="text-[20px]" />
                <span>
                  {done ? 'Import complete. ' : 'Preview — nothing has been saved yet. '}
                  {nothingNew
                    ? 'Everything in this file already exists, so nothing new will be added.'
                    : `${result.rowsRead} rows read.`}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                <Stat label="New code sets" value={result.setsCreated} tone="text-blue-700" />
                <Stat label="From defaults" value={result.setsSeeded} tone="text-violet-700" />
                <Stat label="Existing sets" value={result.setsExisting} tone="text-slate-700" />
                <Stat label={done ? 'Values added' : 'Values to add'} value={result.valuesCreated} tone="text-teal-700" />
                <Stat label="Skipped (exist)" value={result.valuesSkipped} tone="text-slate-500" />
              </div>

              {result.errorCount > 0 && (
                <p className="text-sm text-amber-800 bg-amber-50 px-3 py-2 rounded-lg flex items-start gap-2">
                  <Icon name="warning" className="text-[18px]" />
                  {result.errorCount} row{result.errorCount === 1 ? ' has' : 's have'} errors and will be skipped. Fix them in
                  the file and upload it again — rows already imported won't be duplicated.
                </p>
              )}

              {/* Per code set */}
              <div className="rounded-xl ring-1 ring-slate-200 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-left">
                    <tr className={`${pill} uppercase text-slate-500`}>
                      <th className="px-3 py-2">Code set</th>
                      <th className="px-3 py-2">Code</th>
                      <th className="px-3 py-2">Result</th>
                      <th className="px-3 py-2 text-right">Added</th>
                      <th className="px-3 py-2 text-right">Skipped</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {result.sets.map((s) => (
                      <tr key={s.code}>
                        <td className="px-3 py-2 text-slate-900">
                          {s.name}
                          {s.message && <p className="text-xs text-slate-500">{s.message}</p>}
                        </td>
                        <td className="px-3 py-2"><CodeChip code={s.code} /></td>
                        <td className="px-3 py-2">
                          <span className={`px-2 py-0.5 rounded-md ${pill} ${SET_ACTION_STYLE[s.action].cls}`}>
                            {SET_ACTION_STYLE[s.action].label}
                          </span>
                          {s.status && s.action !== 'ERROR' && <span className="ml-1.5 text-xs text-slate-500">{s.status.toLowerCase()}</span>}
                        </td>
                        <td className="px-3 py-2 text-right font-semibold text-teal-700">{s.valuesAdded || '—'}</td>
                        <td className="px-3 py-2 text-right text-slate-500">{s.valuesSkipped || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Row details */}
              <div className="flex items-center justify-between gap-2">
                <span className={`${pill} uppercase text-slate-500`}>Row details</span>
                <div className="inline-flex p-0.5 rounded-lg bg-slate-100 text-xs font-semibold">
                  {(['issues', 'all'] as const).map((f) => (
                    <button
                      key={f}
                      onClick={() => setRowFilter(f)}
                      className={`px-2.5 py-1 rounded-md ${rowFilter === f ? 'bg-white shadow-sm text-slate-900' : 'text-slate-600'}`}
                    >
                      {f === 'issues' ? 'Errors & skipped' : 'All rows'}
                    </button>
                  ))}
                </div>
              </div>
              <RowTable result={result} filter={rowFilter} />
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 rounded-b-2xl flex items-center justify-end gap-2">
          {done ? (
            <button onClick={onClose} className="px-4 py-2.5 rounded-lg bg-blue-700 text-white text-sm font-semibold hover:bg-blue-600">
              Done
            </button>
          ) : (
            <>
              <button onClick={onClose} disabled={importer.isPending} className="px-4 py-2.5 rounded-lg text-sm font-semibold text-slate-600 hover:bg-slate-200">
                Cancel
              </button>
              <button
                onClick={confirmImport}
                disabled={!preview || importer.isPending || !!nothingNew}
                className="px-4 py-2.5 rounded-lg bg-blue-700 text-white text-sm font-semibold hover:bg-blue-600 shadow-sm flex items-center gap-2 disabled:opacity-40"
              >
                <Icon name="upload" className="text-[18px]" />
                {preview && !nothingNew
                  ? `Import ${preview.setsCreated + preview.setsSeeded} set${preview.setsCreated + preview.setsSeeded === 1 ? '' : 's'} · ${preview.valuesCreated} value${preview.valuesCreated === 1 ? '' : 's'}`
                  : 'Import'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

function Stat({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className="px-3 py-2 rounded-xl bg-slate-50 text-center">
      <p className={`text-xl font-bold ${tone}`}>{value}</p>
      <p className="text-[11px] text-slate-500">{label}</p>
    </div>
  )
}

function RowTable({ result, filter }: { result: CodeSetImportResult; filter: 'issues' | 'all' }) {
  const rows = filter === 'all' ? result.rows : result.rows.filter((r) => r.action === 'ERROR' || r.action === 'SKIPPED')
  const pager = usePagination(rows, { pageSize: 50, resetOn: [filter, result] })
  if (rows.length === 0) {
    return <p className="text-sm text-slate-500 px-1">{filter === 'issues' ? 'No errors or skipped rows.' : 'No rows.'}</p>
  }
  return (
    <>
    <div className="rounded-xl ring-1 ring-slate-200 overflow-x-auto max-h-72 overflow-y-auto">
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-left sticky top-0">
          <tr className={`${pill} uppercase text-slate-500`}>
            <th className="px-3 py-2 w-14">Row</th>
            <th className="px-3 py-2">Code set</th>
            <th className="px-3 py-2">Value</th>
            <th className="px-3 py-2">Outcome</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {pager.pageRows.map((r, i) => (
            <tr key={`${r.row}-${i}`} className={r.action === 'ERROR' ? 'bg-red-50/50' : ''}>
              <td className="px-3 py-1.5 text-slate-500">{r.row}</td>
              <td className="px-3 py-1.5 text-slate-900">{r.codeSet}</td>
              <td className="px-3 py-1.5">
                {r.value ?? <span className="text-slate-400">—</span>}
                {r.valueCode && <span className="ml-1.5"><CodeChip code={r.valueCode} /></span>}
              </td>
              <td className="px-3 py-1.5 text-xs">
                <span
                  className={
                    r.action === 'ERROR'
                      ? 'text-red-700 font-semibold'
                      : r.action === 'VALUE_CREATED'
                        ? 'text-teal-700 font-semibold'
                        : 'text-slate-500'
                  }
                >
                  {r.action === 'VALUE_CREATED' ? (result.dryRun ? 'Will be added' : 'Added') : r.action === 'SKIPPED' ? 'Skipped' : r.action === 'ERROR' ? 'Error' : 'Code set only'}
                </span>
                {r.message && <span className="text-slate-500"> · {r.message}</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    <TablePager pager={pager} noun="rows" inset={false} />
    </>
  )
}
