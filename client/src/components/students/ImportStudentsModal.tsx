// Learner Directory › Import learners: many learners, in any of the school's classes, from one CSV file.
// 1. Choose a file (or download the sample)  2. Check: every row is read, nothing saved
// 3. Import the good rows: each is enrolled exactly as with Enrol New Learner.
// Guardian logins are NOT emailed unless the box is ticked; the school sends them later
// from the directory ("Send guardian logins") or a learner's profile.

import { useMemo, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { Icon } from '@/components/config-inheritance/ConfigInheritance'
import { TablePager, usePagination } from '@/components/table/TablePager'
import { useImportStudents, type StudentImportResult, type StudentImportRow } from '@/hooks/use-students'
import { useClassArms } from '@/hooks/use-class-arms'
import type { SchoolSection } from '@/types/class-arm'

const COLUMNS: { name: string; required?: boolean; note: string }[] = [
  { name: 'First name', required: true, note: '' },
  { name: 'Surname', required: true, note: '' },
  { name: 'Gender', required: true, note: 'Male or Female' },
  { name: 'Date of birth', required: true, note: '2014-03-21 or 21/03/2014' },
  { name: 'Class', required: true, note: 'The arm as on Configure Streams, e.g. JSS 1 Gold. One file can fill every class' },
  { name: 'Admission number', required: true, note: "The number the school already gave them. Empty only with another joining route (one is generated)" },
  { name: 'Joining route', note: 'Empty = Existing learner. Or Transfer, Government placement, Returning, Special placement' },
  { name: 'Joining note', note: 'Previous school, placement letter; required for a special placement' },
  { name: 'Start date', note: "Existing learners only: the day they started in the class, earlier this term (from the term's first day). Their registers start then. Empty = the import day" },
  { name: 'Admission type', required: true, note: 'e.g. Fresh Intake, Lateral Transfer' },
  { name: 'Nationality', required: true, note: 'e.g. Nigerian, Ghanaian' },
  { name: 'State of origin', note: 'Required for Nigerian learners, e.g. Lagos' },
  { name: 'LGA', note: 'Required for Nigerian learners, e.g. Ikeja' },
  { name: 'Residential address', required: true, note: '' },
  { name: 'Residency', note: 'Day, Full Boarding, Weekly Boarding. Required except Early Years' },
  { name: 'Transport', note: 'Required for day learners, e.g. Parent Drop-off, School Bus' },
  { name: 'Department', note: 'SSS only, required there: Science, Commercial, Arts / Humanities, Technical' },
  { name: 'Attendance schedule', note: 'Early Years only, required there: Full Day or Half Day' },
  { name: 'Guardian first name', note: 'Needed for a new parent; empty if the email already has a parent account' },
  { name: 'Guardian surname', note: 'As above' },
  { name: 'Guardian email', required: true, note: 'Their login. Siblings share one parent: use the same email' },
  { name: 'Guardian phone', note: 'Needed for a new parent, e.g. 08031234567' },
  { name: 'Guardian relationship', required: true, note: 'Father, Mother, Legal Guardian, …' },
  { name: 'Guardian 2 first name / surname / email / phone / relationship', note: 'Optional second guardian' },
  { name: 'NIN, Religion, Blood group, Genotype', note: 'Optional' },
  { name: 'Emergency phone, Emergency relationship', note: 'Optional' },
  { name: 'Medical notes', note: 'Optional' },
  { name: 'Different child', note: 'Yes for twins or namesakes already in the school with the same name and date of birth' },
]

const HEADER = [
  'First name', 'Surname', 'Gender', 'Date of birth', 'Class', 'Admission number', 'Joining route', 'Joining note', 'Start date',
  'Admission type', 'Nationality', 'State of origin', 'LGA', 'Residential address', 'Residency', 'Transport', 'Department',
  'Attendance schedule', 'Guardian first name', 'Guardian surname', 'Guardian email', 'Guardian phone', 'Guardian relationship',
  'Guardian 2 first name', 'Guardian 2 surname', 'Guardian 2 email', 'Guardian 2 phone', 'Guardian 2 relationship',
  'NIN', 'Religion', 'Blood group', 'Genotype', 'Emergency phone', 'Emergency relationship', 'Medical notes',
]

const CHILDREN: [string, string][] = [
  ['Chiamaka', 'Female'], ['Tobi', 'Male'], ['Aisha', 'Female'], ['Emeka', 'Male'], ['Zainab', 'Female'], ['Seyi', 'Male'],
]
const FAMILIES: [string, string, string][] = [
  ['Okafor', 'Chidi', 'Ikeja'], ['Adeyemi', 'Funke', 'Surulere'], ['Bello', 'Musa', 'Eti-Osa'],
  ['Nwosu', 'Ifeoma', 'Ikorodu'], ['Lawal', 'Kunle', 'Alimosho'], ['Eze', 'Ngozi', 'Kosofe'],
]
// A typical age for the first class of each tier (learners in later classes are a year older per class)
const AGE: Record<SchoolSection, number> = { EARLY_YEARS: 3, PRIMARY: 6, JUNIOR_SECONDARY: 11, SENIOR_SECONDARY: 14 }

const csvCell = (v: string) => (/[",;\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)

/** A sample file built from this school's own classes: one or two learners per class, a pair of siblings. */
function sampleCsv(arms: { fullName: string; schoolSection: SchoolSection }[]): string {
  const tag = Math.random().toString(36).slice(2, 6)
  // Phones must be unique in the system: a fresh block per download
  const base = 1000000 + Math.floor(Math.random() * 8000000)
  const phone = (prefix: string, n: number) => `${prefix}${String(base + n)}`
  const lines = [HEADER.join(',')]
  const year = new Date().getFullYear()
  arms.slice(0, 6).forEach((arm, i) => {
    const [first, gender] = CHILDREN[i % CHILDREN.length]
    const [surname, parent, lga] = FAMILIES[i % FAMILIES.length]
    const level = Number((arm.fullName.match(/\d+/) ?? ['1'])[0]) || 1
    const age = AGE[arm.schoolSection] + level - 1
    const early = arm.schoolSection === 'EARLY_YEARS'
    const row = (childFirst: string, childGender: string, n: number, sibling: boolean) =>
      [
        childFirst, surname, childGender, `${year - age - (sibling ? 1 : 0)}-0${(n % 9) + 1}-1${n % 9}`, arm.fullName,
        `SAMPLE-${tag}/${String(n).padStart(3, '0')}`, '', '', '', 'Fresh Intake', 'Nigerian', 'Lagos', lga,
        `${10 + n} Allen Avenue, ${lga}, Lagos`, early ? '' : 'Day', early ? '' : 'Parent Drop-off',
        arm.schoolSection === 'SENIOR_SECONDARY' ? 'Science' : '', early ? 'Full Day' : '',
        parent, surname, `${parent}.${surname}.${tag}@example.com`.toLowerCase(), phone('0803', i), i % 2 ? 'Mother' : 'Father',
        sibling || i % 3 ? '' : 'Ada', sibling || i % 3 ? '' : surname,
        sibling || i % 3 ? '' : `ada.${surname}.${tag}@example.com`.toLowerCase(), sibling || i % 3 ? '' : phone('0805', i),
        sibling || i % 3 ? '' : 'Mother',
        '', '', '', '', '', '', '',
      ]
        .map(csvCell)
        .join(',')
    lines.push(row(first, gender, i * 2 + 1, false))
    // The first class also gets a sibling with the same parent: one parent account for both
    if (i === 0) lines.push(row('David', 'Male', i * 2 + 2, true))
  })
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

const STATUS: Record<StudentImportRow['status'], { label: string; cls: string; icon: string }> = {
  READY: { label: 'Ready', cls: 'bg-emerald-50 text-emerald-700', icon: 'check_circle' },
  ADDED: { label: 'Enrolled', cls: 'bg-emerald-50 text-emerald-700', icon: 'person_add' },
  ERROR: { label: 'Needs fixing', cls: 'bg-red-50 text-red-700', icon: 'error' },
  FAILED: { label: 'Not added', cls: 'bg-amber-50 text-amber-800', icon: 'warning' },
}

export function ImportStudentsModal({ onClose, onSendLogins }: { onClose: () => void; onSendLogins?: () => void }) {
  const { data: arms = [] } = useClassArms()
  const activeArms = useMemo(
    () => arms.filter((a) => a.isActive).sort((a, b) => a.fullName.localeCompare(b.fullName, undefined, { numeric: true })),
    [arms]
  )
  const input = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [result, setResult] = useState<StudentImportResult | null>(null)
  // Off by default: nobody is emailed until the school chooses to send the logins
  const [sendLogins, setSendLogins] = useState(false)
  const [onlyProblems, setOnlyProblems] = useState(false)
  const importer = useImportStudents()

  const rows = useMemo(
    () => (result ? (onlyProblems ? result.rows.filter((r) => r.status === 'ERROR' || r.status === 'FAILED' || r.warnings.length) : result.rows) : []),
    [result, onlyProblems]
  )
  const pager = usePagination(rows, { pageSize: 10, resetOn: [result, onlyProblems] })
  const problems = result ? result.rows.filter((r) => r.status === 'ERROR' || r.status === 'FAILED' || r.warnings.length).length : 0
  const classes = result ? new Set(result.rows.filter((r) => r.status === 'READY' || r.status === 'ADDED').map((r) => r.className)).size : 0

  const choose = (f: File | null) => {
    if (!f) return
    if (!/\.csv$/i.test(f.name)) return toast.error('Choose a .csv file. In Excel: File › Save As › CSV.')
    setFile(f)
    setResult(null)
    importer.mutate({ file: f, check: true, sendGuardianLogins: false }, { onSuccess: setResult })
  }

  const runImport = () => {
    if (!file) return
    importer.mutate(
      { file, check: false, sendGuardianLogins: sendLogins },
      {
        onSuccess: (r) => {
          setResult(r)
          setOnlyProblems(false)
          if (r.added) toast.success(`${r.added} learner${r.added === 1 ? '' : 's'} enrolled`)
        },
      }
    )
  }

  const problemsCsv = () => {
    if (!result) return
    const lines = ['Line,Learner,Class,Problem']
    for (const r of result.rows.filter((x) => x.status === 'ERROR' || x.status === 'FAILED' || x.warnings.length)) {
      lines.push([String(r.line), r.name, r.className ?? '', [...r.problems, ...r.warnings].join(' · ')].map(csvCell).join(','))
    }
    download('learner-import-problems.csv', lines.join('\n') + '\n')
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
          <p className="text-xs font-bold uppercase tracking-widest text-blue-100">Learner Directory</p>
          <h2 className="text-2xl font-bold mt-1 flex items-center gap-2">
            <Icon name="upload_file" className="text-[28px]" /> Import learners from a file
          </h2>
          <p className="text-sm text-blue-50 mt-1 max-w-2xl">
            One learner per row, in any of your classes. Every row is checked first and nothing is saved until you press
            Import. Each learner is enrolled exactly as with Enrol New Learner, with their guardians linked.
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
            <div className="grid md:grid-cols-[1fr_340px] gap-6">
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
                <p className="text-xs text-slate-500 mt-2">CSV (comma or semicolon), up to 500 learners and 3 MB. From Excel: File › Save As › CSV UTF-8.</p>
                <p className="text-xs text-slate-500">Learners join the current session, in its current term, from the term's first day.</p>
              </div>

              <div className="flex flex-col gap-3">
                <button
                  onClick={() => download('learner-import-sample.csv', sampleCsv(activeArms))}
                  disabled={!activeArms.length}
                  className="flex items-center gap-3 p-4 rounded-xl border border-teal-200 bg-teal-50 hover:bg-teal-100 text-left disabled:opacity-50"
                >
                  <Icon name="download" className="text-[24px] text-teal-700" />
                  <span>
                    <span className="block font-semibold text-teal-900 text-sm">Download the sample file</span>
                    <span className="block text-xs text-teal-800">
                      {activeArms.length
                        ? `Sample learners in your classes (${activeArms.slice(0, 6).map((a) => a.fullName).join(', ')}${activeArms.length > 6 ? ', …' : ''})`
                        : 'Add your classes on Configure Streams first'}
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
              <p className="text-sm text-slate-600 -mb-2">
                Joining <span className="font-semibold text-slate-900">{result.session}</span>, {result.term}
              </p>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {(done
                  ? [
                      ['Rows in file', result.total, 'description', 'text-slate-900'],
                      ['Enrolled', result.added, 'person_add', 'text-emerald-700'],
                      ['Not added', result.failed, 'warning', 'text-amber-700'],
                      ['Need fixing', result.total - result.ready, 'error', 'text-red-700'],
                    ]
                  : [
                      ['Rows in file', result.total, 'description', 'text-slate-900'],
                      ['Ready to enrol', result.ready, 'check_circle', 'text-emerald-700'],
                      ['Need fixing', result.total - result.ready, 'error', 'text-red-700'],
                      ['Classes', classes, 'meeting_room', 'text-blue-700'],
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

              {done && result.added > 0 && (
                <div
                  className={`rounded-xl border p-4 flex items-start gap-3 ${
                    result.guardianLoginsSent ? 'border-emerald-200 bg-emerald-50' : 'border-amber-200 bg-amber-50'
                  }`}
                >
                  <Icon name={result.guardianLoginsSent ? 'mark_email_read' : 'schedule_send'} className={`text-[22px] ${result.guardianLoginsSent ? 'text-emerald-700' : 'text-amber-700'}`} />
                  <div className="flex-1 text-sm">
                    {result.guardianLoginsSent ? (
                      <p className="text-emerald-900">New parents were emailed their login.</p>
                    ) : (
                      <>
                        <p className="font-semibold text-amber-900">Guardian logins were not emailed.</p>
                        <p className="text-amber-800">
                          The parents' accounts are ready. Send their logins when you are ready, for everyone, a class or a
                          single learner: Learner Directory › Send guardian logins, or on a learner's profile.
                        </p>
                      </>
                    )}
                  </div>
                  {!result.guardianLoginsSent && onSendLogins && (
                    <button onClick={onSendLogins} className="px-3 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold flex-shrink-0">
                      Send logins…
                    </button>
                  )}
                </div>
              )}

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
                      <th className="px-4 py-2.5">Learner</th>
                      <th className="px-4 py-2.5">Class</th>
                      <th className="px-4 py-2.5">Guardian</th>
                      <th className="px-4 py-2.5">Result</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pager.pageRows.map((r) => (
                      <tr key={r.line} className={r.status === 'ERROR' ? 'bg-red-50/30' : r.status === 'FAILED' ? 'bg-amber-50/40' : ''}>
                        <td className="px-4 py-3 text-slate-500">{r.line}</td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-slate-900">{r.name || '—'}</p>
                          <p className="text-xs text-slate-500">{r.admissionNumber ?? 'no admission number'}</p>
                        </td>
                        <td className="px-4 py-3 text-slate-700">{r.className ?? '—'}</td>
                        <td className="px-4 py-3 text-slate-700 break-all">{r.guardianEmail ?? '—'}</td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${STATUS[r.status].cls}`}>
                            <Icon name={STATUS[r.status].icon} className="text-[14px]" /> {STATUS[r.status].label}
                          </span>
                          {r.problems.map((p) => (
                            <p key={p} className="text-xs text-red-700 mt-1">{p}</p>
                          ))}
                          {r.warnings.map((p) => (
                            <p key={p} className="text-xs text-amber-800 mt-1">{p}</p>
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
              <input type="checkbox" className="mt-0.5" checked={sendLogins} onChange={(e) => setSendLogins(e.target.checked)} />
              <span>
                Email guardians their login now
                <span className="block text-xs text-slate-500">
                  Off: parents' accounts are made but nobody is emailed. Send the logins later, for everyone, a class or one learner.
                </span>
              </span>
            </label>
          ) : (
            <span className="text-xs text-slate-500">
              {done ? 'Fix the rows that need it and import just those rows again: rows already enrolled are refused (their admission number is taken).' : 'Nothing is saved until you press Import.'}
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
                  ? `Enrolling ${result.ready} learners…`
                  : `Import ${result.ready} learner${result.ready === 1 ? '' : 's'}${result.total - result.ready ? ` (skip ${result.total - result.ready})` : ''}`}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
