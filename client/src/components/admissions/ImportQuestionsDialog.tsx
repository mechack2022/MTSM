// ============================================================================
// IMPORT ENTRANCE QUESTIONS FROM EXCEL / CSV
// ============================================================================
// 1. Download the template (examples + instructions sheet).
// 2. Choose the filled-in file: the server checks every row and returns a
//    preview (nothing saved yet).
// 3. Confirm: only the rows marked "Ready" are added. Re-uploading is safe;
//    questions already in the bank are skipped.
// Tenant imports go live at once; school imports wait for tenant approval.
// ============================================================================

import { useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { TablePager, usePagination } from '@/components/table/TablePager'
import { Dialog, Icon, Pill, btn } from '@/components/admissions/ui'
import { downloadQuestionTemplate, useImportQuestions } from '@/hooks/use-admissions'
import { SECTION_LABEL, errorText, subjectName, type QuestionImportResult } from '@/lib/admissions/meta'
import type { SchoolSection } from '@/types/class-arm'

const ACTION: Record<QuestionImportResult['rows'][number]['action'], { label: string; cls: string }> = {
  READY: { label: 'Ready', cls: 'bg-blue-100 text-blue-700' },
  CREATED: { label: 'Added', cls: 'bg-green-100 text-green-700' },
  SKIPPED: { label: 'Skipped', cls: 'bg-slate-200 text-slate-700' },
  ERROR: { label: 'Problem', cls: 'bg-red-100 text-red-700' },
}

const TYPE_LABEL: Record<string, string> = { SINGLE: 'Single', MULTIPLE: 'Multiple', TRUE_FALSE: 'True/False' }

export function ImportQuestionsDialog({ isTenant, onClose }: { isTenant: boolean; onClose: () => void }) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [asDraft, setAsDraft] = useState(false)
  const [result, setResult] = useState<QuestionImportResult | null>(null)
  const [onlyProblems, setOnlyProblems] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const importer = useImportQuestions()

  const run = (f: File, dryRun: boolean) =>
    importer.mutate(
      { file: f, dryRun, asDraft },
      {
        onSuccess: (r) => {
          setResult(r)
          if (!r.dryRun) {
            toast.success(
              `${r.created} question${r.created === 1 ? '' : 's'} added${isTenant ? '' : ' and sent for approval'}${r.skipped ? `, ${r.skipped} skipped` : ''}`,
            )
          }
        },
        onError: (e) => toast.error(errorText(e, 'Could not read the file')),
      },
    )

  const choose = (f: File | undefined) => {
    if (!f) return
    setFile(f)
    setResult(null)
    run(f, true)
  }

  const template = async () => {
    setDownloading(true)
    try {
      await downloadQuestionTemplate()
    } catch (e) {
      toast.error(errorText(e, 'Could not download the template'))
    } finally {
      setDownloading(false)
    }
  }

  const done = result && !result.dryRun
  const rows = (result?.rows ?? []).filter((r) => !onlyProblems || r.action === 'ERROR')
  const pager = usePagination(rows, { pageSize: 50, resetOn: [onlyProblems, result] })

  return (
    <Dialog
      title="Import questions from Excel"
      icon="upload_file"
      wide
      onClose={onClose}
      footer={
        done ? (
          <button type="button" className={btn.primary} onClick={onClose}>
            Done
          </button>
        ) : (
          <>
            <button type="button" className={btn.secondary} onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              className={btn.primary}
              disabled={!file || !result || result.ready === 0 || importer.isPending}
              onClick={() => file && run(file, false)}
            >
              {importer.isPending && result ? 'Importing…' : `Import ${result?.ready ?? 0} question${result?.ready === 1 ? '' : 's'}`}
            </button>
          </>
        )
      }
    >
      {!done && (
        <ol className="grid sm:grid-cols-3 gap-3 text-sm">
          <li className="rounded-lg ring-1 ring-slate-200 p-3">
            <p className="font-semibold text-slate-900">1. Get the template</p>
            <p className="text-xs text-slate-500 mt-1">One row per question. The Instructions sheet explains every column.</p>
            <button type="button" className={`${btn.ghost} mt-2 -ml-2`} onClick={template} disabled={downloading}>
              <Icon name="download" className="text-[18px]" />
              {downloading ? 'Downloading…' : 'Download template'}
            </button>
          </li>
          <li className="rounded-lg ring-1 ring-slate-200 p-3">
            <p className="font-semibold text-slate-900">2. Choose your file</p>
            <p className="text-xs text-slate-500 mt-1">Excel (.xlsx) or CSV. We check every row first; nothing is saved yet.</p>
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(e) => {
                choose(e.target.files?.[0])
                e.target.value = ''
              }}
            />
            <button type="button" className={`${btn.ghost} mt-2 -ml-2`} onClick={() => fileRef.current?.click()} disabled={importer.isPending}>
              <Icon name="folder_open" className="text-[18px]" />
              {file ? 'Choose another file' : 'Choose file'}
            </button>
            {file && <p className="text-xs text-slate-700 mt-1 truncate">{file.name}</p>}
          </li>
          <li className="rounded-lg ring-1 ring-slate-200 p-3">
            <p className="font-semibold text-slate-900">3. Check and import</p>
            <p className="text-xs text-slate-500 mt-1">
              Rows with problems are listed with the reason; fix them in the file and upload again. Questions already in the bank are skipped.
            </p>
            <label className="flex items-center gap-2 text-xs mt-2 cursor-pointer">
              <input
                type="checkbox"
                checked={asDraft}
                onChange={(e) => setAsDraft(e.target.checked)}
                className="w-4 h-4 accent-blue-600"
              />
              {isTenant ? 'Import as drafts (not live yet)' : 'Import as drafts (do not send for approval yet)'}
            </label>
          </li>
        </ol>
      )}

      {importer.isPending && !result && <p className="text-sm text-slate-500">Checking the file…</p>}

      {result && (
        <>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-semibold text-slate-900">
              {result.rowsRead} row{result.rowsRead === 1 ? '' : 's'} read:
            </span>
            {result.dryRun ? <Pill cls={ACTION.READY.cls}>{result.ready} ready</Pill> : <Pill cls={ACTION.CREATED.cls}>{result.created} added</Pill>}
            {result.skipped > 0 && <Pill cls={ACTION.SKIPPED.cls}>{result.skipped} already in the bank</Pill>}
            {result.errors > 0 && <Pill cls={ACTION.ERROR.cls}>{result.errors} with problems</Pill>}
            {result.errors > 0 && (
              <label className="ml-auto flex items-center gap-2 text-xs cursor-pointer">
                <input type="checkbox" checked={onlyProblems} onChange={(e) => setOnlyProblems(e.target.checked)} className="w-4 h-4 accent-blue-600" />
                Show only problems
              </label>
            )}
          </div>
          {!result.dryRun && !isTenant && result.created > 0 && (
            <p className="text-xs text-slate-600">The tenant reviews the new questions before schools can use them in a test paper.</p>
          )}
          <div className="max-h-[50vh] overflow-auto rounded-lg ring-1 ring-slate-200">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 sticky top-0">
                <tr className="text-left text-slate-500 uppercase tracking-wide">
                  <th className="px-3 py-2">Row</th>
                  <th className="px-3 py-2">Subject</th>
                  <th className="px-3 py-2">Class</th>
                  <th className="px-3 py-2">Type</th>
                  <th className="px-3 py-2">Question</th>
                  <th className="px-3 py-2">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pager.pageRows.map((r) => (
                  <tr key={r.row} className={r.action === 'ERROR' ? 'bg-red-50/50' : ''}>
                    <td className="px-3 py-2 tabular-nums text-slate-500">{r.row}</td>
                    <td className="px-3 py-2">{r.action === 'ERROR' ? r.subject || '—' : subjectName(r.subject)}</td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      {r.level || '—'}
                      <span className="block text-slate-400">{SECTION_LABEL[r.tier as SchoolSection] ?? r.tier}</span>
                    </td>
                    <td className="px-3 py-2">{TYPE_LABEL[r.type] ?? (r.type || '—')}</td>
                    <td className="px-3 py-2 max-w-[320px]">
                      <p className="truncate text-slate-900">{r.question || '—'}</p>
                      {r.message && <p className={r.action === 'ERROR' ? 'text-red-700' : 'text-slate-500'}>{r.message}</p>}
                    </td>
                    <td className="px-3 py-2">
                      <Pill cls={ACTION[r.action].cls}>{ACTION[r.action].label}</Pill>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <TablePager pager={pager} noun="rows" inset={false} />
        </>
      )}
    </Dialog>
  )
}
