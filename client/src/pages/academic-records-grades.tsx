// ============================================================================
// ACADEMIC RECORDS & EXAMINATION LEDGER
// ============================================================================
// Every learner's term scores across the school's classes, read from the class
// results. Scores are entered on Score Entry and published on Results; this page
// only reads them. Learners are listed by class and name, never ranked.
// ============================================================================

import { useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useCurrentSchool, useSchoolTiers } from '@/hooks/use-schools'
import { useClassResults, useResultsOverview } from '@/hooks/use-results'
import { UnifiedSidebar } from '@/components/layout/UnifiedSidebar'
import { PageHeader } from '@/components/layout/PageHeader'
import { PageFooter } from '@/components/layout/PageFooter'
import { TablePager, usePagination } from '@/components/table/TablePager'
import { Icon } from '@/components/subjects/ui'
import { formatPersonName } from '@/lib/format-name'
import { fmt, resultPath, type ClassResult, type ClassSummary, type LearnerResult, type SubjectResult } from '@/lib/result/types'
import { TERM_STATUS_LABEL } from '@/lib/teaching/types'

type Tier = 'EARLY_YEARS' | 'PRIMARY' | 'JUNIOR_SECONDARY' | 'SENIOR_SECONDARY'
type Show = 'all' | 'failing' | 'border'

const TIERS: { id: Tier; label: string }[] = [
  { id: 'EARLY_YEARS', label: 'Early Years (Milestones)' },
  { id: 'PRIMARY', label: 'Primary (UBE Basic 1-6)' },
  { id: 'JUNIOR_SECONDARY', label: 'Junior Secondary (JSS 1-3 BECE)' },
  { id: 'SENIOR_SECONDARY', label: 'Senior Secondary (SSS 1-3 WAEC/NECO)' },
]
/** Subject columns when several classes are listed: only those most of the classes take. One class shows all its subjects. */
const SHARED_COLUMNS = 4
const SHARED_BY = 0.75
/** A subject total this close under the pass mark is worth a second look */
const BORDER = 3
const AVATARS = ['bg-blue-100 text-blue-700', 'bg-teal-100 text-teal-700', 'bg-orange-100 text-orange-700', 'bg-purple-100 text-purple-700', 'bg-red-100 text-red-700']

const examClass = (c: ClassSummary) => /^(JSS|SSS) ?3\b/i.test(c.armName)
const mean = (list: ClassSummary[]) => {
  const scored = list.filter((c) => c.classAverage !== null && c.learners > 0)
  const n = scored.reduce((a, c) => a + c.learners, 0)
  return n ? Math.round((scored.reduce((a, c) => a + c.classAverage! * c.learners, 0) / n) * 10) / 10 : null
}
const scoredSubjects = (l: LearnerResult) => Object.values(l.subjects).filter((s) => s.complete && !s.exempt)
const isBorder = (s: SubjectResult, r: ClassResult) => s.complete && !s.exempt && s.passed === false && s.total !== null && r.passMark - s.total <= BORDER
const bandOf = (r: ClassResult, average: number | null) => (average === null ? null : r.bands.find((b) => Math.round(average) >= b.min && Math.round(average) <= b.max) ?? null)
const ratingLabel = (r: ClassResult, code: string | null) => r.ratingLevels.find((x) => x.code === code)?.label ?? code

/** Each section has its own copy of a subject (JSS and SSS English), so columns go by name. */
const subjectNamed = (r: ClassResult, l: LearnerResult, name: string) => {
  const s = r.subjects.find((x) => x.name === name)
  return s ? l.subjects[s.subjectId] : undefined
}

function statusOf(r: ClassResult, l: LearnerResult) {
  if (r.published) return { label: 'Published', cls: 'bg-green-100 text-green-700', icon: 'verified' }
  const missing = Object.values(l.subjects).filter((s) => !s.exempt && !s.complete).length
  if (missing) return { label: `${missing} ${missing === 1 ? 'subject' : 'subjects'} to score`, cls: 'bg-yellow-100 text-yellow-800', icon: 'schedule' }
  if (r.readiness.problems.length) return { label: 'Scores complete', cls: 'bg-gray-100 text-gray-700', icon: 'task_alt' }
  return { label: 'Ready to publish', cls: 'bg-blue-100 text-blue-700', icon: 'task_alt' }
}

interface Row { r: ClassResult; l: LearnerResult }

function downloadCsv(rows: Row[], file: string) {
  // A leading = + - @ would run as a formula in Excel
  const esc = (v: unknown) => { const s = String(v ?? ''); return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"` }
  const subjects = [...new Set(rows.flatMap(({ r }) => r.subjects.map((s) => s.name)))].sort()
  const cell = (r: ClassResult, s: SubjectResult | undefined) => (!s ? '' : s.exempt ? 'n/a' : r.mode === 'RATINGS' ? ratingLabel(r, s.rating) : s.complete ? s.total : '')
  const lines = [
    ['Learner', 'Admission number', 'Class', ...subjects, 'Total', 'Average', 'Subjects passed', 'Subjects taken', 'Status'],
    ...rows.map(({ r, l }) => [l.name, l.admissionNumber, r.armName, ...subjects.map((n) => cell(r, subjectNamed(r, l, n))), l.total, l.average, r.mode === 'RATINGS' ? '' : l.passed, l.taken, statusOf(r, l).label]),
  ]
  const url = URL.createObjectURL(new Blob(['\uFEFF' + lines.map((x) => x.map(esc).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = file
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

export default function AcademicRecordsGradesPage() {
  const navigate = useNavigate()
  const { data: school, isLoading } = useCurrentSchool()
  const { offers } = useSchoolTiers()
  const [termId, setTermId] = useState<string | null>(null)
  const [tier, setTier] = useState<Tier | 'all'>('all')
  const [armId, setArmId] = useState('')
  const [search, setSearch] = useState('')
  const [show, setShow] = useState<Show>('all')

  const overview = useResultsOverview(termId)
  const o = overview.data
  const term = o?.term ?? null
  const terms = (o?.terms ?? []).filter((t) => t.status !== 'UPCOMING' || t.id === term?.id)
  // The previous term of this session, to compare the average with
  const before = term ? [...(o?.terms ?? [])].filter((t) => t.start < term.start).sort((a, b) => b.start.localeCompare(a.start))[0] ?? null : null
  const earlier = useResultsOverview(before?.id ?? termId)
  const beforeAverage = before && earlier.data?.term?.id === before.id ? mean(earlier.data.classes) : null

  const classes = useMemo(() => (o?.classes ?? []).filter((c) => c.learners > 0).sort((a, b) => a.armName.localeCompare(b.armName, undefined, { numeric: true })), [o])
  const inTier = classes.filter((c) => tier === 'all' || c.section === tier)
  const shown = inTier.filter((c) => !armId || c.armId === armId)
  const queries = useClassResults(shown.map((c) => c.armId), termId, !!o && (!termId || term?.id === termId))
  const loaded = queries.flatMap((q) => (q.data ? [q.data] : []))
  const loading = !o ? !overview.isError : queries.some((q) => q.isLoading)
  const failed = queries.filter((q) => q.isError).length

  const everyone: Row[] = loaded.flatMap((r) => r.learners.map((l) => ({ r, l })))
  const borderCount = everyone.filter(({ r, l }) => Object.values(l.subjects).some((s) => isBorder(s, r))).length
  const text = search.trim().toLowerCase()
  const rows = everyone
    .filter(({ r, l }) => !text || `${l.name} ${l.admissionNumber ?? ''} ${r.armName}`.toLowerCase().includes(text))
    .filter(({ r, l }) => show === 'all' || Object.values(l.subjects).some((s) => (show === 'border' ? isBorder(s, r) : s.complete && !s.exempt && s.passed === false)))
  const pager = usePagination(rows, { pageSize: 10, resetOn: [search, tier, armId, show, term?.id] })

  // One class: all its subjects. Several: the ones most of them take.
  const taken = new Map<string, number>()
  loaded.forEach((r) => r.subjects.forEach((s) => taken.set(s.name, (taken.get(s.name) ?? 0) + 1)))
  const columns = [...taken].filter(([, n]) => armId || n >= loaded.length * SHARED_BY).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, armId ? undefined : SHARED_COLUMNS).map(([name]) => name)

  // The rules each section was scored with this term
  const rules = new Map<string, { sections: string[]; r: ClassResult }>()
  loaded.forEach((r) => {
    const key = r.mode === 'RATINGS' ? `R${r.ratingLevels.map((x) => x.label)}` : `S${r.components.map((c) => `${c.name}${c.maxScore}`)}|${r.passMark}`
    const x = rules.get(key)
    if (!x) rules.set(key, { sections: [r.sectionLabel], r })
    else if (!x.sections.includes(r.sectionLabel)) x.sections.push(r.sectionLabel)
  })

  if (isLoading || !school) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
          <span className="text-gray-600 font-medium">Loading school information...</span>
        </div>
      </div>
    )
  }

  const sheets = classes.reduce((a, c) => a + c.subjects, 0)
  const submitted = classes.reduce((a, c) => a + c.submitted, 0)
  const inflow = sheets ? Math.round((submitted * 1000) / sheets) / 10 : null
  const average = mean(classes)
  const change = average !== null && beforeAverage !== null ? Math.round((average - beforeAverage) * 10) / 10 : null
  const exam = classes.filter(examClass)
  const examAverage = mean(exam)
  const examNames = [offers('JUNIOR_SECONDARY') && 'BECE', offers('SENIOR_SECONDARY') && 'WAEC'].filter(Boolean).reverse().join(' / ')
  const ready = classes.filter((c) => c.ready && !c.published).length
  const published = classes.filter((c) => c.published).length
  const learnersIn = (t: Tier | 'all') => classes.filter((c) => t === 'all' || c.section === t).reduce((a, c) => a + c.learners, 0)
  const termName = term ? `${term.name}, ${term.session}` : ''
  const dash = (v: ReactNode) => (o ? v : '—')
  const waiting = overview.isError ? "Couldn't load" : 'Loading…'

  const exportRows = () => {
    if (loading || failed) return toast.error(loading ? 'The scores are still loading.' : "Some classes didn't load. Refresh before downloading.")
    if (!rows.length) return toast.error('There are no learners to download.')
    const what = armId ? shown[0]?.armName : tier === 'all' ? 'all classes' : TIERS.find((t) => t.id === tier)!.label.split(' (')[0]
    downloadCsv(rows, `${what} ${term?.name ?? ''} ${term?.session ?? ''} scores.csv`.replace(/[\\/:*?"<>|]+/g, '-'))
  }
  const refresh = () => { overview.refetch(); queries.forEach((q) => q.refetch()) }
  const seeBorder = () => { setShow('border'); setSearch(''); document.getElementById('ledger')?.scrollIntoView({ behavior: 'smooth' }) }

  return (
    <div className="min-h-screen bg-gray-50">
      <UnifiedSidebar />

      <div className="pl-72">
        <PageHeader />

        <main className="relative pt-[88px] bg-white min-h-screen px-8 pb-6 w-full">
          <div className="flex flex-col w-full space-y-6 pb-12 max-w-[1440px] mx-auto">
            {/* Top Command & Action Bar */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex flex-col space-y-1">
                <div className="flex items-center gap-2 text-gray-600 text-sm">
                  <span>Learner Management</span>
                  <Icon name="chevron_right" className="text-base" />
                  <span className="text-blue-600 font-semibold">Academic Records & Grades{termName && ` • ${termName}`}</span>
                </div>
                <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Academic Records & Examination Ledger</h1>
                <p className="text-sm text-gray-600 max-w-4xl">
                  Every learner's assessment and examination scores for the term, by class, with the grading rules used and what is ready to publish.
                </p>
              </div>

              <div className="flex flex-wrap lg:flex-nowrap items-center gap-2 pt-2 lg:pt-0 shrink-0 whitespace-nowrap">
                <button onClick={exportRows} className="px-4 py-2.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-900 text-sm transition-all flex items-center gap-2 shadow-sm">
                  <Icon name="download" className="text-lg text-gray-600" /><span>Download Scores (CSV)</span>
                </button>
                <button onClick={() => navigate(armId ? resultPath(armId, term?.id) : '/results')} className="px-4 py-2.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-900 text-sm transition-all flex items-center gap-2 shadow-sm">
                  <Icon name="table_view" className="text-lg text-blue-600" /><span>{armId ? 'Open Class Broadsheet' : 'Term Broadsheets'}</span>
                </button>
                <button onClick={() => navigate('/score-entry')} className="px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm transition-all flex items-center gap-2 shadow-md hover:shadow-lg">
                  <Icon name="add" className="text-lg" /><span>Enter Scores</span>
                </button>
              </div>
            </div>

            {overview.isError && !o && (
              <div role="alert" className="flex items-center gap-3 p-4 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900">
                <Icon name="cloud_off" className="text-xl" /><span className="flex-1">The academic records didn't load.{(overview.error as { message?: string })?.message ? ` ${(overview.error as { message?: string }).message}` : ''}</span>
                <button onClick={() => overview.refetch()} className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold">Try again</button>
              </div>
            )}

            {/* Key figures: the whole school, this term */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <Metric label="Assessment Inflow" value={dash(inflow === null ? '—' : `${inflow}%`)} icon="assignment_turned_in" box="bg-green-100 text-green-600">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-gray-600 font-medium">{dash(`${submitted} of ${sheets} score sheets`)}</span>
                  <span className={`font-bold ${sheets - submitted ? 'text-amber-700' : 'text-green-600'}`}>{o ? (sheets - submitted ? `${sheets - submitted} pending` : 'All in') : ''}</span>
                </div>
                <div className="w-full bg-gray-100 h-2 rounded-full overflow-hidden"><div className="bg-green-600 h-full rounded-full transition-all duration-500" style={{ width: `${inflow ?? 0}%` }} /></div>
              </Metric>
              <Metric label="School Average" value={dash(average === null ? '—' : `${average}%`)} icon="trending_up" box="bg-gray-200 text-blue-600">
                <p className="text-xs text-gray-600">{!o ? waiting : average === null ? 'No subject is fully scored yet' : change !== null ? `${change > 0 ? '+' : ''}${change} vs ${before!.name}` : "This term's scores so far"}</p>
              </Metric>
              {examNames && (
                <Metric label={`${examNames} Classes`} value={dash(examAverage === null ? '—' : `${examAverage}%`)} icon="verified_user" box="bg-orange-100 text-orange-600">
                  <p className="text-xs text-gray-600">{dash(`Average of ${exam.reduce((a, c) => a + c.learners, 0)} learners in ${exam.length} ${exam.length === 1 ? 'class' : 'classes'}`)}</p>
                </Metric>
              )}
              <Metric label="Principal Sign-off" labelCls={ready ? 'text-red-600' : 'text-gray-500'} value={dash(`${ready} ${ready === 1 ? 'Class' : 'Classes'}`)} icon="schedule" box="bg-red-100 text-red-600">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-gray-600">{dash(ready ? 'Ready to publish' : `${published} of ${classes.length} published`)}</span>
                  <button onClick={() => navigate('/results')} className="text-xs text-blue-600 font-semibold hover:underline">{ready ? 'Review Now' : 'Open results'}</button>
                </div>
              </Metric>
            </div>

            {/* Scoring rules and tier filter */}
            <div className="bg-gray-50 rounded-xl p-6 shadow-sm flex flex-col space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-2">
                  {!rules.size && <p className="text-xs text-gray-600">{loading ? 'Loading the scoring rules…' : 'No scoring rules to show for these classes.'}</p>}
                  {[...rules.values()].map(({ sections, r }) => (
                    <div key={sections.join()} className="flex flex-wrap items-center gap-2">
                      <span className="text-xs text-gray-900 font-semibold flex items-center gap-1.5 mr-2"><Icon name="account_balance" className="text-base text-blue-600" />{sections.join(' and ')}:</span>
                      {r.mode === 'RATINGS' ? r.ratingLevels.map((x) => <span key={x.label} className="px-2.5 py-1 rounded-lg bg-white shadow-sm text-xs font-semibold text-blue-600">{x.label}</span>) : (
                        <>
                          {r.components.map((c, i) => (
                            <span key={c.name} className="flex items-center gap-2">
                              {i > 0 && <span className="text-gray-600 font-bold text-xs">+</span>}
                              <span className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white shadow-sm"><span className="text-xs text-gray-500 uppercase">{c.name}:</span><span className="text-xs font-bold text-blue-600">{c.maxScore}</span></span>
                            </span>
                          ))}
                          <span className="text-gray-600 font-bold text-xs">=</span>
                          <span className="px-3 py-1 rounded-lg bg-blue-600 text-white font-bold shadow-sm text-xs">{r.components.reduce((a, c) => a + c.maxScore, 0)} MARKS</span>
                          <span className="text-xs text-gray-600">Pass mark {r.passMark}</span>
                        </>
                      )}
                    </div>
                  ))}
                </div>
                <button onClick={() => navigate('/assessment-setup')} className="px-3 py-1.5 rounded-lg bg-white hover:bg-gray-100 text-gray-900 text-xs flex items-center gap-1.5 shadow-sm transition-colors whitespace-nowrap self-start">
                  <Icon name="tune" className="text-base text-orange-600" /><span>Edit Scoring Rules</span>
                </button>
              </div>

              <div className="flex items-center gap-1 overflow-x-auto pb-1 pt-1 border-t border-gray-200">
                {[{ id: 'all' as const, label: 'All Tiers' }, ...TIERS.filter((t) => offers(t.id))].map((t) => (
                  <button key={t.id} onClick={() => { setTier(t.id); setArmId('') }} aria-pressed={tier === t.id}
                    className={`px-3.5 py-1.5 rounded-lg text-xs shrink-0 transition-colors ${tier === t.id ? 'bg-blue-600 text-white shadow-sm' : 'bg-white text-gray-600 hover:text-gray-900 hover:bg-gray-100'}`}>
                    {t.label}{o && ` · ${learnersIn(t.id)} ${learnersIn(t.id) === 1 ? 'learner' : 'learners'}`}
                  </button>
                ))}
              </div>
            </div>

            {/* Ledger */}
            <div id="ledger" className="bg-white rounded-xl shadow-sm overflow-hidden flex flex-col scroll-mt-20">
              <div className="p-6 bg-white flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-4 flex-1">
                  <div className="relative flex-1 min-w-[220px] max-w-md">
                    <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-xl text-gray-400" />
                    <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search learners"
                      className="w-full pl-10 pr-4 py-2 rounded-lg bg-gray-50 text-gray-900 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 shadow-inner" placeholder="Search by learner name, admission number or class..." />
                  </div>
                  <div className="flex items-center gap-2">
                    <select value={armId} onChange={(e) => setArmId(e.target.value)} aria-label="Class" className="px-3 py-2 rounded-lg bg-gray-50 text-gray-900 text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer">
                      <option value="">All Classes</option>
                      {inTier.map((c) => <option key={c.armId} value={c.armId}>{c.armName}</option>)}
                    </select>
                    <select value={term?.id ?? ''} onChange={(e) => { setTermId(e.target.value); setArmId('') }} aria-label="Term" className="px-3 py-2 rounded-lg bg-gray-50 text-gray-900 text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer">
                      {!terms.length && <option value="">No terms yet</option>}
                      {terms.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.session}) · {TERM_STATUS_LABEL[t.status]}</option>)}
                    </select>
                    <select value={show} onChange={(e) => setShow(e.target.value as Show)} aria-label="Which learners" className="px-3 py-2 rounded-lg bg-gray-50 text-gray-900 text-xs focus:outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer">
                      <option value="all">All learners</option>
                      <option value="failing">Failing a subject</option>
                      <option value="border">Border scores</option>
                    </select>
                  </div>
                </div>
                <button onClick={refresh} disabled={overview.isFetching} className="p-2 rounded-lg bg-gray-50 text-gray-600 hover:text-gray-900 transition-colors flex self-start disabled:opacity-50" title="Refresh records" aria-label="Refresh records">
                  <Icon name="refresh" className={`text-xl ${overview.isFetching ? 'animate-spin' : ''}`} />
                </button>
              </div>

              {failed > 0 && <p role="alert" className="mx-6 mb-4 px-4 py-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">{failed} {failed === 1 ? 'class' : 'classes'} didn't load, so this list isn't complete. Use refresh to try again.</p>}

              <div className="overflow-x-auto w-full">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-100 text-gray-600 text-xs uppercase tracking-wider">
                      <th className="py-3 px-4 font-semibold sticky left-0 bg-gray-100 z-10">Learner Name & ID</th>
                      {!armId && <th className="py-3 px-3 font-semibold">Class & Arm</th>}
                      {columns.map((c) => <th key={c} className="py-3 px-3 font-semibold text-center normal-case tracking-normal min-w-[88px]">{c}</th>)}
                      <th className="py-3 px-3 font-semibold text-center">Term Total</th>
                      <th className="py-3 px-3 font-semibold text-center">Average</th>
                      <th className="py-3 px-3 font-semibold text-center">Passed</th>
                      <th className="py-3 px-3 font-semibold">Remarks</th>
                      <th className="py-3 px-3 font-semibold text-center">Status</th>
                      <th className="py-3 px-4 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-sm text-gray-900">
                    {pager.pageRows.map(({ r, l }) => {
                      const name = formatPersonName(l.name)
                      const band = r.mode === 'RATINGS' ? null : bandOf(r, l.average)
                      const pass = l.average !== null && Math.round(l.average) >= r.passMark
                      const st = statusOf(r, l)
                      const tone = AVATARS[[...l.studentId].reduce((a, ch) => a + ch.charCodeAt(0), 0) % AVATARS.length]
                      const open = () => navigate(`/results/${r.armId}?term=${r.term.id}&learner=${l.studentId}`)
                      return (
                        <tr key={`${r.armId}-${l.studentId}`} className="group hover:bg-gray-50 transition-colors">
                          <td className="py-3 px-4 sticky left-0 bg-white group-hover:bg-gray-50 transition-colors z-10">
                            <div className="flex items-center gap-3">
                              <div className={`w-8 h-8 rounded-full ${tone} flex items-center justify-center font-bold text-xs flex-shrink-0`}>{name.split(' ').map((n) => n[0]).join('').slice(0, 2)}</div>
                              <div className="flex flex-col"><button onClick={open} className="font-semibold text-gray-900 hover:text-blue-600 leading-tight whitespace-nowrap text-left">{name}</button><span className="text-xs text-gray-600 font-mono whitespace-nowrap">{l.admissionNumber ?? 'No number'}</span></div>
                            </div>
                          </td>
                          {!armId && <td className="py-3 px-3"><span className="px-2 py-0.5 rounded-full bg-gray-100 text-xs font-medium text-gray-900 whitespace-nowrap">{r.armName}</span></td>}
                          {columns.map((c) => <td key={c} className="py-3 px-3 text-center"><Score r={r} s={subjectNamed(r, l, c)} /></td>)}
                          <td className="py-3 px-3 text-center font-mono font-semibold">{fmt(l.total)}</td>
                          <td className="py-3 px-3 text-center font-semibold">{l.average === null ? <span className="text-gray-400">–</span> : <span className={pass ? 'text-green-700' : 'text-red-700'}>{fmt(l.average)}%</span>}</td>
                          <td className="py-3 px-3 text-center whitespace-nowrap">{r.mode === 'RATINGS' ? '–' : `${l.passed}/${l.taken}`}</td>
                          <td className="py-3 px-3"><span className={`font-semibold text-xs whitespace-nowrap ${!band ? 'text-gray-400' : pass ? 'text-green-700' : 'text-red-700'}`}>{band ? `${band.grade} · ${band.remark}` : scoredSubjects(l).length && r.mode === 'RATINGS' ? 'Ratings' : '–'}</span></td>
                          <td className="py-3 px-3 text-center"><span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full ${st.cls} text-xs font-semibold whitespace-nowrap`}><Icon name={st.icon} className="!text-sm" />{st.label}</span></td>
                          <td className="py-3 px-4 text-right"><button onClick={open} title={`Open ${name}'s result`} aria-label={`Open ${name}'s result`} className="p-1.5 rounded-lg text-gray-600 hover:text-blue-600 hover:bg-gray-100 transition-colors inline-flex"><Icon name="open_in_new" className="text-lg" /></button></td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
                {!rows.length && (loading
                  ? <div className="p-6 space-y-3">{[0, 1, 2].map((i) => <div key={i} className="h-10 rounded-lg bg-gray-100 animate-pulse" />)}</div>
                  : <p className="px-6 py-10 text-center text-sm text-gray-600">{!o || failed ? "The records didn't load." : !everyone.length ? 'No learners in these classes this term.' : show === 'border' && !text ? 'No subject score is just under the pass mark.' : 'No learners match.'}</p>)}
              </div>
              {!armId && taken.size > columns.length && <p className="px-6 py-2 text-xs text-gray-600">Only subjects shared by most of these classes are shown. Pick a class to see all its subjects; totals and averages count every subject.</p>}
              <TablePager pager={pager} noun="learners" />
            </div>

            {/* Operational cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Command icon="mail" box="bg-gray-100 text-blue-600" title="Publish Term Report Cards" action="Open Results" actionIcon="send" primary onClick={() => navigate('/results')}
                body={o ? `${ready} ${ready === 1 ? 'class is' : 'classes are'} ready to publish. After publishing, report cards can be emailed to guardians from the class's page.` : waiting} />
              <Command icon="lock" box="bg-orange-100 text-orange-600" title="Locked Results" action="See Classes" actionIcon="key" onClick={() => navigate('/results')}
                body={o ? `${published} of ${classes.length} classes are published and locked. Scores and remarks can't change until a leader unpublishes the class with a reason.` : waiting} />
              <Command icon="bar_chart" box="bg-green-100 text-green-600" title="Border Scores" action="Show Border Scores" actionIcon="tune" onClick={seeBorder}
                body={!o || loading ? waiting : `${borderCount} ${borderCount === 1 ? 'learner has' : 'learners have'} a subject up to ${BORDER} marks under the pass mark in the classes shown. Check them before publishing.`} />
            </div>

            {/* Previous-school results */}
            <div className="rounded-xl bg-gradient-to-r from-blue-600 to-blue-700 p-6 text-white shadow-md flex flex-col lg:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-white/10 backdrop-blur-md flex items-center justify-center shrink-0"><Icon name="history_edu" className="text-3xl text-white" /></div>
                <div className="flex flex-col">
                  <span className="text-base font-bold leading-tight">Results From a Previous School</span>
                  <p className="text-xs text-white/90 mt-0.5">Bring in the past results of learners who joined from another school. They are kept apart from this term's scores.</p>
                </div>
              </div>
              <button onClick={() => navigate('/results/import')} className="px-4 py-2 rounded-lg bg-white text-blue-600 hover:bg-gray-100 text-xs transition-colors font-bold shadow-sm shrink-0">Import Past Results</button>
            </div>
          </div>
        </main>
        <PageFooter />
      </div>
    </div>
  )
}

function Metric({ label, labelCls = 'text-gray-500', value, icon, box, children }: { label: string; labelCls?: string; value: ReactNode; icon: string; box: string; children: ReactNode }) {
  return (
    <div className="p-6 rounded-xl bg-white shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between">
      <div className="flex items-start justify-between">
        <div className="flex flex-col"><span className={`text-xs uppercase tracking-wider font-bold ${labelCls}`}>{label}</span><span className="text-2xl text-gray-900 mt-1 font-bold">{value}</span></div>
        <div className={`w-11 h-11 rounded-lg flex items-center justify-center flex-shrink-0 ${box}`}><Icon name={icon} className="text-2xl" /></div>
      </div>
      <div className="mt-4">{children}</div>
    </div>
  )
}

function Score({ r, s }: { r: ClassResult; s: SubjectResult | undefined }) {
  if (!s) return <span className="text-gray-300" title="Not taken in this class">–</span>
  if (s.exempt) return <span className="text-xs text-gray-400" title="Doesn't take this subject">n/a</span>
  if (r.mode === 'RATINGS') return s.rating ? <span className="text-xs">{ratingLabel(r, s.rating)}</span> : <span className="text-gray-300">–</span>
  if (!s.complete) return <span className="text-gray-400" title="Not fully scored">{s.total === null ? '–' : `${fmt(s.total)}…`}</span>
  return <span className={s.passed === false ? 'font-bold text-red-700' : 'font-medium'} title={isBorder(s, r) ? `Just under the pass mark (${r.passMark})` : undefined}>{fmt(s.total)}{isBorder(s, r) && <span className="block text-[10px] font-semibold text-amber-700">border</span>}</span>
}

function Command({ icon, box, title, body, action, actionIcon, primary, onClick }: { icon: string; box: string; title: string; body: string; action: string; actionIcon: string; primary?: boolean; onClick: () => void }) {
  return (
    <div className="p-6 rounded-xl bg-white shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between space-y-4">
      <div className="flex items-start gap-3">
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${box}`}><Icon name={icon} className="text-2xl" /></div>
        <div className="flex flex-col"><h3 className="text-base font-bold text-gray-900">{title}</h3><p className="text-xs text-gray-600 mt-1">{body}</p></div>
      </div>
      <button onClick={onClick} className={`w-full py-2.5 px-4 rounded-lg text-sm transition-colors flex items-center justify-center gap-2 ${primary ? 'bg-blue-600 hover:bg-blue-700 text-white' : 'bg-gray-100 hover:bg-gray-200 text-gray-900'}`}>
        <Icon name={actionIcon} className="text-lg" /><span>{action}</span>
      </button>
    </div>
  )
}
