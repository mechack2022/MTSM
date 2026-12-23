// ============================================================================
// IMPORT PAST RESULTS
// ============================================================================
// Bring results over from the school's previous system (or a batch of old
// report cards) in one spreadsheet: one row per learner, term and subject.
// Check first: nothing is saved until "Import" and every problem is listed by
// row. Rows with a problem are skipped; the rest are imported. A learner's
// term already on record is replaced. Any session, even before this app.
// ============================================================================

import { useState } from 'react'
import toast from 'react-hot-toast'
import { AdmissionsShell, Card, EmptyState, Stat, btn } from '@/components/admissions/ui'
import { Icon } from '@/components/subjects/ui'
import { TablePager, usePagination } from '@/components/table/TablePager'
import { useImportOutside } from '@/hooks/use-outside-results'
import { useAuth } from '@/store'
import { IMPORT_TEMPLATE, TERM_LABEL, type ImportResult, type OutsideSource } from '@/lib/result/outside'

const MAX_BYTES = 5 * 1024 * 1024

export default function ImportPastResultsPage() {
  const { user } = useAuth()
  const isAdmin = (user?.roleName ?? '').toUpperCase() === 'SCHOOL_ADMIN'
  const [csv, setCsv] = useState<string | null>(null)
  const [fileName, setFileName] = useState('')
  const [source, setSource] = useState<OutsideSource>('PREVIOUS_SYSTEM')
  const [result, setResult] = useState<ImportResult | null>(null)
  const run = useImportOutside()

  const choose = async (f: File | undefined) => {
    if (!f) return
    if (f.size > MAX_BYTES) { setResult(null); setCsv(null); setFileName(''); toast.error('The file is larger than 5 MB. Split it into smaller files.'); return }
    const text = await f.text()
    setCsv(text); setFileName(f.name); setResult(null)
    run.mutate({ csv: text, apply: false, source }, { onSuccess: setResult })
  }
  const template = () => {
    const url = URL.createObjectURL(new Blob([IMPORT_TEMPLATE], { type: 'text/csv' }))
    const a = document.createElement('a'); a.href = url; a.download = 'past-results-template.csv'; a.click(); URL.revokeObjectURL(url)
  }

  return (
    <AdmissionsShell
      title="Import past results"
      subtitle="Bring results over from your previous system, for any session, even before this app. They show on each learner's profile and count in the annual average."
      crumbs={[{ label: 'Assessments & Results' }, { label: 'Import past results' }]}
      actions={<button type="button" className={btn.secondary + ' flex items-center gap-2'} onClick={template}><Icon name="download" className="text-[18px]" /> Download the template</button>}
    >
      {!isAdmin ? (
        <Card><EmptyState icon="lock" title="Only the School Admin imports results" body="Ask the School Admin to import results from the previous system." /></Card>
      ) : (
        <div className="flex flex-col gap-5">
          <Card className="p-5 grid lg:grid-cols-[1fr_320px] gap-6">
            <div className="text-sm text-slate-700 space-y-2">
              <p className="font-semibold text-slate-900">How the file should look</p>
              <p>A CSV file (save from Excel as “CSV”), one row per learner, term and subject. Columns, in any order:</p>
              <ul className="list-disc pl-5 space-y-0.5">
                <li><b>Admission Number</b>: as in this app</li>
                <li><b>Session</b> (2024/2025 or 2024/25) and <b>Term</b> (1, 2, 3 or First, Second, Third)</li>
                <li><b>Subject</b>: matched to your subjects by name; others are kept as written</li>
                <li><b>Score</b> and <b>Out Of</b> (leave Out Of empty when it is out of 100)</li>
                <li><b>Grade</b>: only needed when there is no score. One of your grades counts as the middle of that grade (estimated)</li>
                <li>Optional: <b>School</b>, <b>Class</b>, <b>Remarks</b></li>
              </ul>
            </div>
            <div className="flex flex-col gap-3">
              <p className="text-xs font-semibold text-slate-700">Where are these results from?</p>
              {(['PREVIOUS_SYSTEM', 'PREVIOUS_SCHOOL'] as const).map((s) => (
                <label key={s} className={`px-3 py-2 rounded-lg ring-1 text-sm flex items-center gap-2 cursor-pointer ${source === s ? 'ring-blue-300 bg-blue-50 text-blue-900' : 'ring-slate-200'}`}>
                  <input type="radio" name="src" checked={source === s} onChange={() => { setSource(s); setResult(null); if (csv) run.mutate({ csv, apply: false, source: s }, { onSuccess: setResult }) }} />
                  {s === 'PREVIOUS_SYSTEM' ? "This school's previous system" : "Learners' previous schools"}
                </label>
              ))}
              <label className={`${btn.primary} cursor-pointer justify-center`}>
                <Icon name="upload_file" className="text-[18px]" /> {fileName ? 'Choose another file' : 'Choose the CSV file'}
                <input type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => { choose(e.target.files?.[0]); e.target.value = '' }} />
              </label>
              {fileName && <p className="text-xs text-slate-500 truncate">{fileName}</p>}
            </div>
          </Card>

          {run.isPending && <Card className="p-6 text-sm text-slate-500 text-center">{result?.applied === false ? 'Importing…' : 'Checking the file…'}</Card>}
          {result && <Report r={result} busy={run.isPending}
            onImport={() => csv && run.mutate({ csv, apply: true, source }, { onSuccess: setResult })} />}
        </div>
      )}
    </AdmissionsShell>
  )
}

function Report({ r, busy, onImport }: { r: ImportResult; busy: boolean; onImport: () => void }) {
  const pager = usePagination(r.records, { pageSize: 20 })
  const problems = [...r.errors.map((p) => ({ ...p, error: true })), ...r.warnings.map((p) => ({ ...p, error: false }))].sort((a, b) => a.row - b.row)
  const probPager = usePagination(problems, { pageSize: 20 })
  const replaces = r.records.filter((x) => x.replaces).length
  return (
    <>
      {r.applied ? (
        <Card className="p-4 flex items-center gap-3 bg-teal-50/60 ring-teal-200">
          <Icon name="task_alt" className="text-[22px] text-teal-700" />
          <p className="text-sm text-slate-800"><b>Imported</b> {r.records.length} learner-term result{r.records.length === 1 ? '' : 's'} for {r.learners} learner{r.learners === 1 ? '' : 's'}.{r.errors.length > 0 && ` ${r.errors.length} row${r.errors.length === 1 ? ' was' : 's were'} skipped; see below.`}</p>
        </Card>
      ) : (
        <Card className="p-4 flex flex-wrap items-center gap-3">
          <Icon name="fact_check" className="text-[22px] text-blue-700" />
          <p className="text-sm text-slate-800 flex-1">
            <b>Checked. Nothing is saved yet.</b> {r.records.length} learner-term result{r.records.length === 1 ? '' : 's'} can be imported{replaces ? ` (${replaces} replace results already on record)` : ''}.
            {r.errors.length > 0 && ` ${r.errors.length} row${r.errors.length === 1 ? ' has a problem and is' : 's have problems and are'} skipped.`}
          </p>
          <button type="button" className={btn.primary} disabled={busy || r.records.length === 0} onClick={onImport}><Icon name="download_done" className="text-[18px]" /> Import {r.records.length}</button>
        </Card>
      )}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <Stat icon="table_rows" label="Rows in the file" tone="slate" value={r.rows} />
        <Stat icon="groups" label="Learners" value={r.learners} />
        <Stat icon="error" label="Rows with problems" tone={r.errors.length ? 'red' : 'slate'} value={r.errors.length} hint="Skipped" />
        <Stat icon="info" label="Notes" tone={r.warnings.length ? 'amber' : 'slate'} value={r.warnings.length} hint="Imported, worth a look" />
      </div>
      {problems.length > 0 && (
        <Card className="overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-100 text-sm font-semibold text-slate-900">Problems and notes, by row</div>
          <table className="w-full text-sm">
            <tbody className="divide-y divide-slate-100">
              {probPager.pageRows.map((p, i) => (
                <tr key={i}>
                  <td className="px-5 py-2 w-24 text-xs text-slate-500">Row {p.row}</td>
                  <td className="px-3 py-2 w-28">{p.error ? <span className="text-xs font-semibold text-red-700">Skipped</span> : <span className="text-xs font-semibold text-amber-700">Note</span>}</td>
                  <td className="px-3 py-2 text-slate-800">{p.message}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <TablePager pager={probPager} noun="rows" />
        </Card>
      )}
      {r.records.length > 0 && (
        <Card className="overflow-hidden">
          <div className="px-5 py-3 border-b border-slate-100 text-sm font-semibold text-slate-900">{r.applied ? 'Imported' : 'Will be imported'}</div>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] font-bold uppercase tracking-wide text-slate-500 bg-slate-50 border-b border-slate-100">
                <th className="px-5 py-2.5">Learner</th><th className="px-3 py-2.5">Term</th><th className="px-3 py-2.5 text-right">Subjects</th>
                <th className="px-3 py-2.5 text-right">Counted</th><th className="px-3 py-2.5 text-right">Estimated</th><th className="px-3 py-2.5 text-right">Not offered here</th><th className="px-5 py-2.5" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pager.pageRows.map((x) => (
                <tr key={x.admissionNumber + x.sessionName + x.termNumber}>
                  <td className="px-5 py-2"><p className="font-semibold text-slate-900">{x.learnerName}</p><p className="text-xs text-slate-500">{x.admissionNumber}</p></td>
                  <td className="px-3 py-2">{TERM_LABEL[x.termNumber]}, {x.sessionName}</td>
                  <td className="px-3 py-2 text-right">{x.subjects}</td>
                  <td className="px-3 py-2 text-right">{x.counted}</td>
                  <td className="px-3 py-2 text-right">{x.estimated || ''}</td>
                  <td className="px-3 py-2 text-right">{x.unmatchedSubjects || ''}</td>
                  <td className="px-5 py-2 text-right">{x.replaces && <span className="text-xs font-semibold text-amber-700">Replaces the one on record</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <TablePager pager={pager} noun="results" />
        </Card>
      )}
    </>
  )
}
