// Staff Directory › Import staff: many staff from one CSV file.
// 1. Choose a file (or download the sample)  2. Check: every row is read, nothing saved
// 3. Import the good rows: each gets a staff number and a login, like Add New Staff.

import { useMemo, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { Icon } from '@/components/config-inheritance/ConfigInheritance'
import { TablePager, usePagination } from '@/components/table/TablePager'
import { useImportStaff, type StaffImportResult, type StaffImportRow } from '@/hooks/use-staff'
import { useSchoolTiers } from '@/hooks/use-schools'

const COLUMNS: { name: string; required?: boolean; note: string }[] = [
  { name: 'First name', required: true, note: '' },
  { name: 'Last name', required: true, note: '' },
  { name: 'Email', required: true, note: 'Their login; one per person' },
  { name: 'Section', required: true, note: 'Early Years, Primary, Junior Secondary, Senior Secondary' },
  { name: 'Job title', required: true, note: 'e.g. Mathematics Teacher, Primary Educator' },
  { name: 'Phone', note: '+2348031234567 or 08031234567' },
  { name: 'App access', note: 'Empty = the usual for the job title' },
  { name: 'Department', note: 'e.g. Mathematics, Sciences & STEM' },
  { name: 'Qualification', note: 'e.g. B.Ed, NCE, PGDE' },
  { name: 'TRCN number', note: '' },
  { name: 'Date of birth', note: '1985-03-21 or 21/03/1985' },
  { name: 'Gender', note: 'Male or Female' },
  { name: 'Employment type', note: 'Empty = Full Time' },
  { name: 'Employment status', note: 'Empty = Active' },
  { name: 'Start date', note: 'The day they started at the school, e.g. 2024-09-09. Staff attendance counts from then; empty = the day of the import' },
  { name: 'Subjects', note: 'Subjects they can teach, separated by ; e.g. General Mathematics; Further Mathematics. Empty = suggested from the job title' },
]

// Sample teachers per section: only the sections the school offers go in the file
const SAMPLE: Record<string, [string, string, string, string, string, string][]> = {
  EARLY_YEARS: [
    ['Adaeze', 'Okafor', 'Nursery Teacher', 'EYFS & Crèche', 'NCE', 'Female'],
    ['Funmilayo', 'Adebayo', 'Early Childhood Educator', 'EYFS & Crèche', 'B.Ed', 'Female'],
    ['Halima', 'Musa', 'Nursery Teacher', 'EYFS & Crèche', 'NCE', 'Female'],
  ],
  PRIMARY: [
    ['Chinedu', 'Eze', 'Primary Educator', 'Primary Homeroom', 'B.Ed', 'Male'],
    ['Bisola', 'Ogunleye', 'UBE Certified Teacher', 'Primary Homeroom', 'NCE', 'Female'],
    ['Ifeoma', 'Nwosu', 'Primary Educator', 'Primary Homeroom', 'B.Ed', 'Female'],
    ['Tunde', 'Bakare', 'Primary Educator', 'Primary Homeroom', 'PGDE', 'Male'],
  ],
  JUNIOR_SECONDARY: [
    ['Emeka', 'Obi', 'Basic Science Teacher', 'Sciences & STEM', 'B.Sc + PGDE', 'Male'],
    ['Aisha', 'Bello', 'Junior Secondary Educator', 'Languages & Literature', 'B.Ed', 'Female'],
    ['Yetunde', 'Afolabi', 'Business Studies Teacher', 'Commercial Studies', 'B.Sc + PGDE', 'Female'],
    ['Kelechi', 'Umeh', 'French Teacher', 'Languages & Literature', 'B.Ed', 'Male'],
    ['Segun', 'Alade', 'Junior Secondary Educator', 'Mathematics', 'B.Ed', 'Male'],
  ],
  SENIOR_SECONDARY: [
    ['Olumide', 'Adeyemi', 'Mathematics Teacher', 'Mathematics', 'M.Ed / M.Sc', 'Male'],
    ['Ngozi', 'Chukwu', 'English Teacher', 'Languages & Literature', 'B.Ed', 'Female'],
    ['Babatunde', 'Lawal', 'Physics Teacher', 'Sciences & STEM', 'B.Sc + PGDE', 'Male'],
    ['Zainab', 'Abdullahi', 'Chemistry Teacher', 'Sciences & STEM', 'B.Sc + PGDE', 'Female'],
    ['Chiamaka', 'Okonkwo', 'Biology Teacher', 'Sciences & STEM', 'B.Sc + PGDE', 'Female'],
    ['Ibrahim', 'Sani', 'Economics Teacher', 'Commercial Studies', 'B.Sc + PGDE', 'Male'],
    ['Folake', 'Ajayi', 'Geography Teacher', 'Humanities & Social Studies', 'B.Ed', 'Female'],
  ],
}
const SECTION_LABEL: Record<string, string> = {
  EARLY_YEARS: 'Early Years',
  PRIMARY: 'Primary',
  JUNIOR_SECONDARY: 'Junior Secondary',
  SENIOR_SECONDARY: 'Senior Secondary',
}

const csvCell = (v: string) => (/[",;\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)

/** A sample file for this school's sections. Emails get a fresh tag so the sample can be imported more than once. */
function sampleCsv(sections: string[]): string {
  const tag = Math.random().toString(36).slice(2, 6)
  const header = ['First name', 'Last name', 'Email', 'Section', 'Job title', 'Phone', 'App access', 'Department', 'Qualification', 'TRCN number', 'Date of birth', 'Gender', 'Employment type', 'Employment status', 'Start date']
  const lines = [header.join(',')]
  let n = 0
  for (const s of sections) {
    for (const [first, last, job, dept, qual, gender] of SAMPLE[s] ?? []) {
      n++
      const year = 1975 + ((n * 7) % 22)
      lines.push(
        [first, last, `${first}.${last}.${tag}@example.com`.toLowerCase(), SECTION_LABEL[s], job, '', '', dept, qual, `TRCN/${year}/${String(1000 + n * 37)}`, `${year}-0${(n % 9) + 1}-1${n % 9}`, gender, n % 5 === 0 ? 'Contract' : '', '', `20${String(15 + (n % 10)).padStart(2, '0')}-09-0${(n % 5) + 1}`]
          .map(csvCell)
          .join(',')
      )
    }
  }
  return lines.join('\n') + '\n'
}

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob(['\uFEFF' + text], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}

const STATUS: Record<StaffImportRow['status'], { label: string; cls: string; icon: string }> = {
  READY: { label: 'Ready', cls: 'bg-emerald-50 text-emerald-700', icon: 'check_circle' },
  ADDED: { label: 'Added', cls: 'bg-emerald-50 text-emerald-700', icon: 'person_add' },
  ERROR: { label: 'Needs fixing', cls: 'bg-red-50 text-red-700', icon: 'error' },
  FAILED: { label: 'Not added', cls: 'bg-amber-50 text-amber-800', icon: 'warning' },
}

export function ImportStaffModal({ onClose }: { onClose: () => void }) {
  const tiers = useSchoolTiers()
  const offered = tiers.pick(['EARLY_YEARS', 'PRIMARY', 'JUNIOR_SECONDARY', 'SENIOR_SECONDARY'] as const)
  const input = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [result, setResult] = useState<StaffImportResult | null>(null)
  const [sendInvitations, setSendInvitations] = useState(true)
  const [onlyProblems, setOnlyProblems] = useState(false)
  const importer = useImportStaff()

  const rows = useMemo(
    () => (result ? (onlyProblems ? result.rows.filter((r) => r.status === 'ERROR' || r.status === 'FAILED') : result.rows) : []),
    [result, onlyProblems]
  )
  const pager = usePagination(rows, { pageSize: 10, resetOn: [result, onlyProblems] })
  const problems = result ? result.rows.filter((r) => r.status === 'ERROR' || r.status === 'FAILED').length : 0

  const choose = (f: File | null) => {
    if (!f) return
    if (!/\.csv$/i.test(f.name)) return toast.error('Choose a .csv file. In Excel: File › Save As › CSV.')
    setFile(f)
    setResult(null)
    importer.mutate({ file: f, check: true, sendInvitations }, { onSuccess: setResult })
  }

  const runImport = () => {
    if (!file) return
    importer.mutate(
      { file, check: false, sendInvitations },
      {
        onSuccess: (r) => {
          setResult(r)
          setOnlyProblems(false)
          if (r.added) toast.success(`${r.added} staff member${r.added === 1 ? '' : 's'} added`)
        },
      }
    )
  }

  const problemsCsv = () => {
    if (!result) return
    const lines = ['Line,Name,Email,Problem']
    for (const r of result.rows.filter((x) => x.status === 'ERROR' || x.status === 'FAILED')) {
      lines.push([String(r.line), r.name, r.email ?? '', r.problems.join(' · ')].map(csvCell).join(','))
    }
    download('staff-import-problems.csv', lines.join('\n') + '\n')
  }

  const done = result?.imported

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden" onClick={(e) => e.stopPropagation()}>
        {/* Hero */}
        <div className="relative px-7 py-6 bg-gradient-to-br from-blue-700 via-blue-600 to-teal-600 text-white">
          <button onClick={onClose} className="absolute right-4 top-4 p-1.5 rounded-lg hover:bg-white/15" aria-label="Close">
            <Icon name="close" className="text-[20px]" />
          </button>
          <p className="text-xs font-bold uppercase tracking-widest text-blue-100">Staff Directory</p>
          <h2 className="text-2xl font-bold mt-1 flex items-center gap-2">
            <Icon name="upload_file" className="text-[28px]" /> Import staff from a file
          </h2>
          <p className="text-sm text-blue-50 mt-1 max-w-2xl">
            One staff member per row. Every row is checked first and nothing is saved until you press Import. Each
            person gets a staff number and a login, exactly as with Add New Staff.
          </p>
          <ol className="flex gap-2 mt-4 text-xs font-semibold">
            {['Choose file', 'Check rows', 'Import'].map((s, i) => {
              const step = done ? 2 : result ? 1 : 0
              return (
                <li key={s} className={`px-3 py-1 rounded-full ${i <= step ? 'bg-white text-blue-700' : 'bg-white/15 text-blue-50'}`}>
                  {i + 1}. {s}
                </li>
              )
            })}
          </ol>
        </div>

        <div className="flex-1 overflow-y-auto p-7 flex flex-col gap-6">
          {/* Step 1: file */}
          {!result && (
            <div className="grid md:grid-cols-[1fr_320px] gap-6">
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault()
                  choose(e.dataTransfer.files?.[0] ?? null)
                }}
                className="border-2 border-dashed border-blue-200 rounded-2xl bg-blue-50/40 flex flex-col items-center justify-center text-center p-10 gap-3"
              >
                <span className="w-16 h-16 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center">
                  <Icon name={importer.isPending ? 'hourglass_top' : 'cloud_upload'} className="text-[34px]" />
                </span>
                <p className="font-semibold text-slate-900">{importer.isPending ? `Checking ${file?.name}…` : 'Drop a CSV file here'}</p>
                <p className="text-sm text-slate-500">or</p>
                <button
                  onClick={() => input.current?.click()}
                  disabled={importer.isPending}
                  className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm shadow disabled:opacity-50"
                >
                  Choose file
                </button>
                <input ref={input} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => choose(e.target.files?.[0] ?? null)} />
                <p className="text-xs text-slate-500 mt-2">CSV (comma or semicolon), up to 300 staff and 2 MB. From Excel: File › Save As › CSV UTF-8.</p>
              </div>

              <div className="flex flex-col gap-3">
                <button
                  onClick={() => download('staff-import-sample.csv', sampleCsv(offered))}
                  className="flex items-center gap-3 p-4 rounded-xl border border-teal-200 bg-teal-50 hover:bg-teal-100 text-left"
                >
                  <Icon name="download" className="text-[24px] text-teal-700" />
                  <span>
                    <span className="block font-semibold text-teal-900 text-sm">Download the sample file</span>
                    <span className="block text-xs text-teal-800">
                      {offered.reduce((n, s) => n + (SAMPLE[s]?.length ?? 0), 0)} sample teachers for {offered.map((s) => SECTION_LABEL[s]).join(', ')}
                    </span>
                  </span>
                </button>
                <div className="rounded-xl border border-slate-200 overflow-hidden">
                  <p className="px-4 py-2.5 bg-slate-50 text-xs font-bold uppercase tracking-wide text-slate-600">Columns</p>
                  <ul className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                    {COLUMNS.map((c) => (
                      <li key={c.name} className="px-4 py-2 text-sm">
                        <span className="font-medium text-slate-900">{c.name}</span>
                        {c.required && <span className="ml-1.5 text-[10px] font-bold uppercase text-red-600">Required</span>}
                        {c.note && <span className="block text-xs text-slate-500">{c.note}</span>}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* Steps 2–3: results */}
          {result && (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {(done
                  ? [
                      ['Rows in file', result.total, 'description', 'text-slate-900'],
                      ['Added', result.added, 'person_add', 'text-emerald-700'],
                      ['Not added', result.failed, 'warning', 'text-amber-700'],
                      ['Need fixing', result.total - result.ready, 'error', 'text-red-700'],
                    ]
                  : [
                      ['Rows in file', result.total, 'description', 'text-slate-900'],
                      ['Ready to add', result.ready, 'check_circle', 'text-emerald-700'],
                      ['Need fixing', result.total - result.ready, 'error', 'text-red-700'],
                      ['Logins to create', result.ready, 'key', 'text-blue-700'],
                    ]
                ).map(([label, value, icon, cls]) => (
                  <div key={label as string} className="rounded-xl border border-slate-200 p-4">
                    <p className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
                      <Icon name={icon as string} className="text-[16px]" /> {label}
                    </p>
                    <p className={`text-3xl font-bold mt-1 ${cls}`}>{value as number}</p>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between gap-3 flex-wrap">
                <label className="flex items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" checked={onlyProblems} onChange={(e) => setOnlyProblems(e.target.checked)} />
                  Show only rows with problems ({problems})
                </label>
                <div className="flex gap-2">
                  {problems > 0 && (
                    <button onClick={problemsCsv} className="px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-sm font-semibold text-slate-700 flex items-center gap-1.5">
                      <Icon name="download" className="text-[17px]" /> Problems as CSV
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setResult(null)
                      setFile(null)
                    }}
                    className="px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-sm font-semibold text-slate-700 flex items-center gap-1.5"
                  >
                    <Icon name="restart_alt" className="text-[17px]" /> {done ? 'Import another file' : 'Choose another file'}
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-left text-xs font-bold uppercase tracking-wide text-slate-600">
                    <tr>
                      <th className="px-4 py-2.5">Line</th>
                      <th className="px-4 py-2.5">Staff member</th>
                      <th className="px-4 py-2.5">Section · job title</th>
                      <th className="px-4 py-2.5">App access</th>
                      <th className="px-4 py-2.5">Result</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pager.pageRows.map((r) => (
                      <tr key={r.line} className={r.status === 'ERROR' ? 'bg-red-50/30' : r.status === 'FAILED' ? 'bg-amber-50/40' : ''}>
                        <td className="px-4 py-3 text-slate-500">{r.line}</td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-slate-900">{r.name || '—'}</p>
                          <p className="text-xs text-slate-500">{r.email ?? 'no email'}</p>
                        </td>
                        <td className="px-4 py-3 text-slate-700">
                          {r.section ?? '—'}
                          <span className="block text-xs text-slate-500">{r.jobTitle ?? '—'}</span>
                          {r.subjects && <span className="block text-xs text-teal-700 mt-0.5">{r.subjects}</span>}
                        </td>
                        <td className="px-4 py-3 text-slate-700">{r.access ?? '—'}</td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${STATUS[r.status].cls}`}>
                            <Icon name={STATUS[r.status].icon} className="text-[14px]" /> {STATUS[r.status].label}
                          </span>
                          {r.staffNumber && <p className="text-xs text-slate-500 mt-1">{r.staffNumber}</p>}
                          {r.problems.map((p) => (
                            <p key={p} className="text-xs text-red-700 mt-1">{p}</p>
                          ))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <TablePager pager={pager} noun="rows" />
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-7 py-4 border-t border-slate-100 bg-slate-50 flex items-center justify-between gap-4 flex-wrap">
          {result && !done ? (
            <label className="flex items-start gap-2 text-sm text-slate-700 max-w-xl">
              <input type="checkbox" className="mt-0.5" checked={sendInvitations} onChange={(e) => setSendInvitations(e.target.checked)} />
              <span>
                Email each new staff member their login (temporary password)
                <span className="block text-xs text-slate-500">Leave off to send later from each profile.</span>
              </span>
            </label>
          ) : (
            <span className="text-xs text-slate-500">
              {done ? 'Fix the rows that need it, then import the file again: rows already added are skipped as existing.' : 'Nothing is saved until you press Import.'}
            </span>
          )}
          <div className="flex gap-2">
            <button onClick={onClose} className="px-4 py-2.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-sm font-semibold text-slate-700">
              {done ? 'Done' : 'Cancel'}
            </button>
            {result && !done && (
              <button
                onClick={runImport}
                disabled={result.ready === 0 || importer.isPending}
                className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold shadow disabled:opacity-50 flex items-center gap-2"
              >
                <Icon name={importer.isPending ? 'hourglass_top' : 'group_add'} className="text-[18px]" />
                {importer.isPending
                  ? `Adding ${result.ready} staff…`
                  : `Import ${result.ready} staff member${result.ready === 1 ? '' : 's'}${result.total - result.ready ? ` (skip ${result.total - result.ready})` : ''}`}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
