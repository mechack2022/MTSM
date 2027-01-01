// ============================================================================
// CLASS RESULTS
// ============================================================================
// One class's term results, built from the submitted score sheets:
//   · Broadsheet: learners × subjects, each learner's total, average and
//     subjects passed, with each subject's class average, highest and lowest.
//   · Remarks: the class teacher's and the head's remark for every learner.
//   · A learner's result: the full term result for one learner, with the
//     behaviour and skills ratings (1–5).
// Learners are never ranked. The Head Teacher, Principal or School Admin
// publishes once every subject is submitted and every remark is written;
// publishing locks the scores and remarks until a leader unpublishes with a reason.
// ============================================================================

import { useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { AdmissionsShell, Card, Dialog, EmptyState, Stat, Tabs, btn, inputCls, labelCls } from '@/components/admissions/ui'
import { ConfirmDialog, Icon } from '@/components/subjects/ui'
import { TablePager, usePagination } from '@/components/table/TablePager'
import { openReportPdf, useClassResult, useEmailReportCards, useReportDeliveries, useResultAction, type EmailResult } from '@/hooks/use-results'
import { errorText } from '@/lib/admissions/meta'
import { SHEET_STATUS, sheetPath } from '@/lib/score/types'
import { REMARK_STARTERS, fmt, type ClassResult, type LearnerResult, type RemarkRow } from '@/lib/result/types'

type Tab = 'broadsheet' | 'remarks' | 'cards'

export default function ClassResultsPage() {
  const { armId = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const q = useClassResult(armId, params.get('term'))
  const r = q.data
  const learnerId = params.get('learner')
  const tab = (params.get('tab') as Tab) || 'broadsheet'
  const go = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(patch)) (v == null ? next.delete(k) : next.set(k, v))
    setParams(next)
  }
  const [confirmPublish, setConfirmPublish] = useState(false)
  const [unpublishing, setUnpublishing] = useState(false)
  const action = useResultAction()

  const learner = r?.learners.find((l) => l.studentId === learnerId) ?? null

  return (
    <AdmissionsShell
      title={r ? `${r.armName} results` : 'Class results'}
      subtitle={r ? `${r.term.name}, ${r.term.session} · ${r.sectionLabel}${r.classTeacher ? ` · Class teacher: ${r.classTeacher}` : ''}` : undefined}
      crumbs={r?.supervisor
        ? [{ label: 'Assessments & Results' }, { label: 'Results', to: '/results' }, { label: r?.armName ?? 'Class' }]
        : [{ label: 'My Class', to: `/teacher/classes/${armId}` }, { label: 'Term results' }]}
      actions={r && (
        <>
          {r.canUnpublish && (
            <button type="button" className={btn.secondary} onClick={() => setUnpublishing(true)}>
              <Icon name="lock_open" className="text-[18px]" /> Unpublish
            </button>
          )}
          {r.supervisor && !r.published && (
            <button type="button" className={btn.primary} disabled={!r.canPublish} onClick={() => setConfirmPublish(true)}
              title={r.canPublish ? undefined : 'See what is still needed below'}>
              <Icon name="verified" className="text-[18px]" /> Publish results
            </button>
          )}
        </>
      )}
    >
      {q.isError ? (
        <Card><EmptyState icon="block" title="Can't open these results" body={errorText(q.error)} /></Card>
      ) : !r ? (
        <Card className="p-10 text-center text-sm text-slate-500">Loading…</Card>
      ) : (
        <div className="flex flex-col gap-5">
          <StatusCard r={r} />
          {learner ? (
            <LearnerView r={r} l={learner} onBack={() => go({ learner: null })} onGo={(id) => go({ learner: id })} />
          ) : (
            <>
              <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
                <Stat icon="groups" label="Learners" value={r.learners.length} hint={`${r.subjects.length} subjects`} />
                <Stat icon="task_alt" label="Subjects submitted" tone={r.readiness.submitted === r.readiness.subjects ? 'teal' : 'amber'}
                  value={`${r.readiness.submitted}/${r.readiness.subjects}`} hint="By the subject teachers" />
                <Stat icon="rate_review" label="Remarks written" tone="slate"
                  value={`${r.readiness.classTeacherRemarks}/${r.learners.length}`} hint={`Head's remarks: ${r.readiness.headRemarks}/${r.learners.length}`} />
                <Stat icon="functions" label="Class average" tone="slate" value={r.mode === 'RATINGS' ? '–' : fmt(r.classAverage)}
                  hint={r.mode === 'RATINGS' ? 'Ratings, not scores' : `Pass mark ${r.passMark}`} />
              </div>
              <Tabs<Tab> value={tab} onChange={(t) => go({ tab: t === 'broadsheet' ? null : t })} tabs={[
                { id: 'broadsheet', label: 'Broadsheet', icon: 'table_view' },
                { id: 'remarks', label: 'Remarks', icon: 'rate_review', count: r.learners.length - r.readiness.classTeacherRemarks || undefined },
                { id: 'cards', label: 'Report cards', icon: 'picture_as_pdf' },
              ]} />
              {tab === 'broadsheet' ? <Broadsheet r={r} onOpen={(id) => go({ learner: id })} />
                : tab === 'remarks' ? <RemarksTab r={r} onOpen={(id) => go({ learner: id })} />
                : <ReportCardsTab r={r} />}
            </>
          )}
        </div>
      )}

      {r && confirmPublish && (
        <ConfirmDialog
          title={`Publish ${r.armName} results?`}
          body={<p>The results of {r.learners.length} learners for {r.term.name} become final. Scores and remarks are locked; a leader can unpublish them, with a reason, to make a correction.</p>}
          confirm="Publish"
          busy={action.isPending}
          onClose={() => setConfirmPublish(false)}
          onConfirm={() => action.mutate({ termId: r.term.id, armId: r.armId, kind: 'publish' },
            { onSuccess: () => { toast.success(`${r.armName} results published`); setConfirmPublish(false) } })}
        />
      )}
      {r && unpublishing && (
        <UnpublishDialog r={r} busy={action.isPending} onClose={() => setUnpublishing(false)}
          onSend={(reason) => action.mutate({ termId: r.term.id, armId: r.armId, kind: 'unpublish', reason },
            { onSuccess: () => { toast.success('Results unpublished'); setUnpublishing(false) } })} />
      )}
    </AdmissionsShell>
  )
}

// ---------------------------------------------------------------------------- status

function StatusCard({ r }: { r: ClassResult }) {
  const when = (d: string | null) => (d ? new Date(d).toLocaleDateString('en-GB', { dateStyle: 'medium' }) : '')
  if (r.published) {
    return (
      <Card className="p-4 flex items-center gap-3 bg-teal-50/60 ring-teal-200">
        <Icon name="verified" className="text-[22px] text-teal-700" />
        <p className="text-sm text-slate-800">
          <b>Published</b> by {r.publishedBy}, {when(r.publishedAt)}. Scores and remarks are locked.
        </p>
      </Card>
    )
  }
  return (
    <Card className="p-4 flex gap-3">
      <Icon name={r.readiness.problems.length ? 'pending_actions' : 'task_alt'} className={`text-[22px] ${r.readiness.problems.length ? 'text-amber-600' : 'text-teal-700'}`} />
      <div className="text-sm text-slate-800 flex-1">
        {r.unpublishedAt && (
          <p className="mb-1 text-amber-800">Unpublished by {r.unpublishedBy}, {when(r.unpublishedAt)}: {r.unpublishReason}</p>
        )}
        {r.readiness.problems.length === 0 ? (
          <p><b>Ready to publish.</b> Every subject is submitted and every learner has both remarks.{!r.supervisor && ' The Head Teacher or Principal publishes it.'}</p>
        ) : (
          <>
            <p className="font-semibold">Not ready to publish yet</p>
            <ul className="mt-1 list-disc pl-5 text-slate-700 space-y-0.5">
              {r.readiness.problems.map((p) => <li key={p}>{p}</li>)}
            </ul>
          </>
        )}
      </div>
    </Card>
  )
}

// ---------------------------------------------------------------------------- broadsheet

function Broadsheet({ r, onOpen }: { r: ClassResult; onOpen: (id: string) => void }) {
  const [search, setSearch] = useState('')
  const rows = useMemo(() => {
    const t = search.trim().toLowerCase()
    return r.learners.filter((l) => !t || `${l.name} ${l.admissionNumber ?? ''}`.toLowerCase().includes(t))
  }, [r.learners, search])
  const pager = usePagination(rows, { pageSize: 50, resetOn: [search] })
  const ratings = r.mode === 'RATINGS'
  const label = (code: string | null) => r.ratingLevels.find((x) => x.code === code)?.label ?? code

  if (r.learners.length === 0) {
    return <Card><EmptyState icon="group_off" title="No learners in this class" body="Results appear once learners are enrolled and scored." /></Card>
  }
  return (
    <Card className="overflow-hidden">
      <div className="p-4 border-b border-slate-100 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-slate-400" />
          <label className="sr-only" htmlFor="bs-search">Search learners</label>
          <input id="bs-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name or admission number" className={`${inputCls} pl-10`} />
        </div>
        <p className="text-xs text-slate-500">{ratings ? 'Each subject shows the rating given.' : 'Each subject shows the total out of 100 and the grade; a fail is in red.'} Open a learner for their full result.</p>
      </div>
      <div className="overflow-x-auto">
        <table className="text-sm min-w-full">
          <thead>
            <tr className="text-[11px] font-bold uppercase tracking-wide text-slate-500 bg-slate-50 border-b border-slate-100">
              <th className="px-4 py-2.5 text-left sticky left-0 bg-slate-50 min-w-[220px] z-10">Learner</th>
              {r.subjects.map((s) => (
                <th key={s.subjectId} className="px-2 py-2.5 text-center min-w-[84px] align-bottom">
                  <span className="block normal-case tracking-normal text-[11px] font-semibold text-slate-700 leading-tight">{s.name}</span>
                  {s.sheetStatus !== 'SUBMITTED' && (
                    <Link to={sheetPath(r.term.id, r.armId, s.subjectId)} className={`mt-1 inline-block whitespace-nowrap normal-case tracking-normal text-[10px] font-semibold px-1.5 rounded ${SHEET_STATUS[s.sheetStatus].cls}`}>
                      {SHEET_STATUS[s.sheetStatus].label}
                    </Link>
                  )}
                </th>
              ))}
              {!ratings && <>
                <th className="px-3 py-2.5 text-center">Total</th>
                <th className="px-3 py-2.5 text-center">Average</th>
                <th className="px-3 py-2.5 text-center">Passed</th>
              </>}
              <th className="px-3 py-2.5 text-center">Attendance</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {pager.pageRows.map((l) => (
              <tr key={l.studentId} className="hover:bg-slate-50/70">
                <td className="px-4 py-2 sticky left-0 bg-white">
                  <button type="button" className="text-left group" onClick={() => onOpen(l.studentId)}>
                    <span className="font-semibold text-slate-900 group-hover:text-blue-700">{l.name}</span>
                    <span className="block text-xs text-slate-500">{l.admissionNumber}</span>
                  </button>
                </td>
                {r.subjects.map((s) => {
                  const x = l.subjects[s.subjectId]
                  if (!x) return <td key={s.subjectId} className="px-2 py-2 text-center text-slate-300">–</td>
                  if (x.exempt) return <td key={s.subjectId} className="px-2 py-2 text-center text-[11px] text-slate-400" title="Doesn't take this subject">n/a</td>
                  if (ratings) return <td key={s.subjectId} className="px-2 py-2 text-center text-xs text-slate-700">{x.rating ? label(x.rating) : <span className="text-slate-300">–</span>}</td>
                  return (
                    <td key={s.subjectId} className="px-2 py-2 text-center">
                      {x.complete ? (
                        <span className={x.passed ? 'text-slate-900' : 'text-red-700'}>
                          <b>{fmt(x.total)}</b> <span className="text-xs font-semibold">{x.grade}</span>
                        </span>
                      ) : <span className="text-slate-300" title="Not fully scored">{x.total != null ? fmt(x.total) + '…' : '–'}</span>}
                    </td>
                  )
                })}
                {!ratings && <>
                  <td className="px-3 py-2 text-center font-semibold">{fmt(l.total)}</td>
                  <td className="px-3 py-2 text-center font-semibold">{fmt(l.average)}</td>
                  <td className="px-3 py-2 text-center text-slate-700">{l.passed}/{l.taken}</td>
                </>}
                <td className="px-3 py-2 text-center text-slate-700">{l.attendance.rate == null ? '–' : `${l.attendance.rate}%`}</td>
              </tr>
            ))}
          </tbody>
          {!ratings && (
            <tfoot className="border-t-2 border-slate-200 bg-slate-50 text-xs">
              {([['Class average', 'average'], ['Highest', 'highest'], ['Lowest', 'lowest']] as const).map(([lbl, k]) => (
                <tr key={k}>
                  <th className="px-4 py-1.5 text-left font-semibold text-slate-600 sticky left-0 bg-slate-50">{lbl}</th>
                  {r.subjects.map((s) => <td key={s.subjectId} className="px-2 py-1.5 text-center text-slate-700">{fmt(s[k])}</td>)}
                  <td colSpan={4} />
                </tr>
              ))}
              <tr>
                <th className="px-4 py-1.5 text-left font-semibold text-slate-600 sticky left-0 bg-slate-50">Passed</th>
                {r.subjects.map((s) => <td key={s.subjectId} className="px-2 py-1.5 text-center text-slate-700">{s.passed}/{s.scored}</td>)}
                <td colSpan={4} />
              </tr>
            </tfoot>
          )}
        </table>
        {rows.length === 0 && <p className="px-5 py-8 text-center text-sm text-slate-500">No learners match.</p>}
      </div>
      <TablePager pager={pager} noun="learners" />
    </Card>
  )
}

// ---------------------------------------------------------------------------- remarks

function RemarksTab({ r, onOpen }: { r: ClassResult; onOpen: (id: string) => void }) {
  const action = useResultAction()
  const base = useMemo(() => Object.fromEntries(r.learners.map((l) => [l.studentId, { ct: l.classTeacherRemark ?? '', head: l.headRemark ?? '' }])), [r])
  const [edits, setEdits] = useState(base)
  useEffect(() => setEdits(base), [base])
  const [search, setSearch] = useState('')
  const rows = useMemo(() => {
    const t = search.trim().toLowerCase()
    return r.learners.filter((l) => !t || `${l.name} ${l.admissionNumber ?? ''}`.toLowerCase().includes(t))
  }, [r.learners, search])
  const pager = usePagination(rows, { pageSize: 20, resetOn: [search] })
  const changed = r.learners.filter((l) => edits[l.studentId]?.ct !== base[l.studentId].ct || edits[l.studentId]?.head !== base[l.studentId].head)
  const dirty = changed.length > 0
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const save = () => {
    const body: RemarkRow[] = changed.map((l) => {
      const e = edits[l.studentId]
      return {
        studentId: l.studentId,
        classTeacherRemark: r.canClassRemark && e.ct !== base[l.studentId].ct ? e.ct : null,
        headRemark: r.canHeadRemark && e.head !== base[l.studentId].head ? e.head : null,
      }
    })
    action.mutate({ termId: r.term.id, armId: r.armId, kind: 'remarks', rows: body }, { onSuccess: () => toast.success('Remarks saved') })
  }

  if (r.learners.length === 0) return <Card><EmptyState icon="group_off" title="No learners in this class" /></Card>
  return (
    <Card className="overflow-hidden">
      <datalist id="remark-starters">{REMARK_STARTERS.map((s) => <option key={s} value={s} />)}</datalist>
      <div className="p-4 border-b border-slate-100 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-slate-400" />
          <label className="sr-only" htmlFor="rm-search">Search learners</label>
          <input id="rm-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name or admission number" className={`${inputCls} pl-10`} />
        </div>
        {(r.canClassRemark || r.canHeadRemark) && (
          <>
            {dirty && <span className="text-sm text-amber-700">{changed.length} unsaved</span>}
            <button type="button" className={btn.secondary} disabled={!dirty || action.isPending} onClick={() => setEdits(base)}>Discard</button>
            <button type="button" className={btn.primary} disabled={!dirty || action.isPending} onClick={save}>
              <Icon name="save" className="text-[18px]" /> {action.isPending ? 'Saving…' : 'Save remarks'}
            </button>
          </>
        )}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[11px] font-bold uppercase tracking-wide text-slate-500 bg-slate-50 border-b border-slate-100">
              <th className="px-4 py-2.5 min-w-[200px]">Learner</th>
              {r.mode !== 'RATINGS' && <th className="px-3 py-2.5 text-center">Average</th>}
              <th className="px-3 py-2.5 min-w-[260px]">Class teacher's remark</th>
              <th className="px-3 py-2.5 min-w-[260px]">Head's remark</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {pager.pageRows.map((l) => {
              const e = edits[l.studentId] ?? base[l.studentId]
              const set = (k: 'ct' | 'head', v: string) => setEdits((x) => ({ ...x, [l.studentId]: { ...x[l.studentId], [k]: v } }))
              return (
                <tr key={l.studentId}>
                  <td className="px-4 py-2">
                    <button type="button" className="text-left group" onClick={() => onOpen(l.studentId)}>
                      <span className="font-semibold text-slate-900 group-hover:text-blue-700">{l.name}</span>
                      <span className="block text-xs text-slate-500">{l.admissionNumber} · {l.passed}/{l.taken} passed</span>
                    </button>
                  </td>
                  {r.mode !== 'RATINGS' && <td className="px-3 py-2 text-center font-semibold">{fmt(l.average)}</td>}
                  <td className="px-3 py-2">
                    {r.canClassRemark ? (
                      <input list="remark-starters" aria-label={`Class teacher's remark for ${l.name}`} className={`${inputCls} py-1.5 text-sm`} maxLength={400}
                        value={e.ct} onChange={(ev) => set('ct', ev.target.value)} placeholder="Write a remark" />
                    ) : <span className="text-slate-700">{l.classTeacherRemark ?? <span className="text-slate-400">Not written</span>}</span>}
                  </td>
                  <td className="px-3 py-2">
                    {r.canHeadRemark ? (
                      <input list="remark-starters" aria-label={`Head's remark for ${l.name}`} className={`${inputCls} py-1.5 text-sm`} maxLength={400}
                        value={e.head} onChange={(ev) => set('head', ev.target.value)} placeholder="Write a remark" />
                    ) : <span className="text-slate-700">{l.headRemark ?? <span className="text-slate-400">Not written</span>}</span>}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {rows.length === 0 && <p className="px-5 py-8 text-center text-sm text-slate-500">No learners match.</p>}
      </div>
      <TablePager pager={pager} noun="learners" />
    </Card>
  )
}

// ---------------------------------------------------------------------------- one learner's result

function LearnerView({ r, l, onBack, onGo }: { r: ClassResult; l: LearnerResult; onBack: () => void; onGo: (id: string) => void }) {
  const action = useResultAction()
  const i = r.learners.indexOf(l)
  const prev = r.learners[i - 1]
  const next = r.learners[i + 1]
  const ratings = r.mode === 'RATINGS'
  const levelLabel = (code: string | null) => r.ratingLevels.find((x) => x.code === code)?.label ?? code
  const canEdit = r.canClassRemark || r.canHeadRemark

  const [ct, setCt] = useState(l.classTeacherRemark ?? '')
  const [head, setHead] = useState(l.headRemark ?? '')
  const [traits, setTraits] = useState<Record<string, number>>(l.traits)
  useEffect(() => { setCt(l.classTeacherRemark ?? ''); setHead(l.headRemark ?? ''); setTraits(l.traits) }, [l])
  const traitsChanged = JSON.stringify(traits) !== JSON.stringify(l.traits)
  const dirty = ct !== (l.classTeacherRemark ?? '') || head !== (l.headRemark ?? '') || traitsChanged

  const save = () => {
    const t: Record<string, number | null> = {}
    for (const tr of r.traits) if (traits[tr.code] !== l.traits[tr.code]) t[tr.code] = traits[tr.code] ?? null
    action.mutate({
      termId: r.term.id, armId: r.armId, kind: 'remarks', rows: [{
        studentId: l.studentId,
        classTeacherRemark: r.canClassRemark && ct !== (l.classTeacherRemark ?? '') ? ct : null,
        headRemark: r.canHeadRemark && head !== (l.headRemark ?? '') ? head : null,
        traits: r.canClassRemark && traitsChanged ? t : null,
      }],
    }, { onSuccess: () => toast.success(`${l.name}'s result saved`) })
  }

  const groups = Array.from(new Set(r.traits.map((t) => t.group)))
  const att = l.attendance

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <button type="button" className={btn.ghost} onClick={onBack}><Icon name="arrow_back" className="text-[18px]" /> Back to class</button>
        <span className="flex-1" />
        <button type="button" className={btn.ghost} onClick={() => openReportPdf(r.term.id, r.armId, l.studentId)} disabled={r.subjects.length === 0}>
          <Icon name="picture_as_pdf" className="text-[18px]" /> {r.published ? 'Report card' : 'Preview report card'}
        </button>
        <button type="button" className={btn.ghost} disabled={!prev} onClick={() => prev && onGo(prev.studentId)}><Icon name="chevron_left" className="text-[18px]" /> Previous</button>
        <span className="text-xs text-slate-500">{i + 1} of {r.learners.length}</span>
        <button type="button" className={btn.ghost} disabled={!next} onClick={() => next && onGo(next.studentId)}>Next <Icon name="chevron_right" className="text-[18px]" /></button>
      </div>

      <Card className="overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100 bg-slate-50/60 flex flex-wrap gap-x-10 gap-y-3">
          <Field label="Learner" value={l.name} strong />
          <Field label="Admission no." value={l.admissionNumber ?? '–'} />
          <Field label="Class" value={r.armName} />
          <Field label="Term" value={`${r.term.name}, ${r.term.session}`} />
          <Field label="Gender" value={l.gender ? l.gender[0] + l.gender.slice(1).toLowerCase() : '–'} />
          <Field label="Learners in class" value={String(r.learners.length)} />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-[11px] font-bold uppercase tracking-wide text-slate-500 border-b border-slate-200">
                <th className="px-6 py-2.5 text-left">Subject</th>
                {ratings ? (
                  <><th className="px-3 py-2.5 text-left">Rating</th><th className="px-3 py-2.5 text-left">Comment</th></>
                ) : (
                  <>
                    {r.components.map((c) => <th key={c.code} className="px-2 py-2.5 text-center">{c.name}<span className="block font-medium normal-case tracking-normal text-slate-400">/{c.maxScore}</span></th>)}
                    <th className="px-2 py-2.5 text-center">Total<span className="block font-medium normal-case tracking-normal text-slate-400">/100</span></th>
                    <th className="px-2 py-2.5 text-center">Grade</th>
                    <th className="px-3 py-2.5 text-left">Remark</th>
                    <th className="px-2 py-2.5 text-center">Class avg.</th>
                    <th className="px-2 py-2.5 text-center">Highest</th>
                    <th className="px-2 py-2.5 text-center">Lowest</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {r.subjects.map((s) => {
                const x = l.subjects[s.subjectId]
                const name = <td className="px-6 py-2 font-medium text-slate-900">{s.name}</td>
                if (x?.exempt) {
                  return <tr key={s.subjectId}>{name}<td colSpan={ratings ? 2 : r.components.length + 6} className="px-3 py-2 text-xs text-slate-400">Doesn't take this subject</td></tr>
                }
                if (ratings) {
                  return <tr key={s.subjectId}>{name}<td className="px-3 py-2">{x?.rating ? levelLabel(x.rating) : '–'}</td><td className="px-3 py-2 text-slate-700">{x?.comment ?? ''}</td></tr>
                }
                return (
                  <tr key={s.subjectId}>
                    {name}
                    {r.components.map((c) => (
                      <td key={c.code} className="px-2 py-2 text-center text-slate-700">
                        {x?.absent.includes(c.code!) ? <span className="text-amber-700 font-semibold" title="Absent">A</span> : fmt(x?.scores[c.code!] ?? null)}
                      </td>
                    ))}
                    <td className={`px-2 py-2 text-center font-bold ${x?.complete && !x.passed ? 'text-red-700' : 'text-slate-900'}`}>{x?.complete ? fmt(x.total) : '–'}</td>
                    <td className={`px-2 py-2 text-center font-bold ${x?.complete && !x.passed ? 'text-red-700' : 'text-slate-900'}`}>{x?.complete ? x.grade : '–'}</td>
                    <td className="px-3 py-2 text-slate-700">{x?.complete ? x.remark : <span className="text-slate-400">Not fully scored</span>}</td>
                    <td className="px-2 py-2 text-center text-slate-500">{fmt(s.average)}</td>
                    <td className="px-2 py-2 text-center text-slate-500">{fmt(s.highest)}</td>
                    <td className="px-2 py-2 text-center text-slate-500">{fmt(s.lowest)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        <div className="px-6 py-4 border-t border-slate-200 grid grid-cols-2 md:grid-cols-4 gap-4 bg-slate-50/60">
          {!ratings && <>
            <Field label="Total score" value={`${fmt(l.total)} of ${l.taken * 100}`} strong />
            <Field label="Average" value={fmt(l.average)} strong />
            <Field label="Subjects passed" value={`${l.passed} of ${l.taken}`} />
          </>}
          <Field label="Attendance" value={att.marked ? `Present ${att.present + att.late} of ${att.marked} days (${att.rate}%)` : 'No register marked'}
            hint={att.marked ? `${att.late} late · ${att.absent} absent · ${att.excused} excused` : undefined} />
        </div>
      </Card>

      <div className="grid lg:grid-cols-2 gap-4">
        {groups.map((g) => (
          <Card key={g} className="overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">{g === 'Behaviour' ? 'Behaviour (affective)' : 'Skills (psychomotor)'}</h3>
              <span className="text-[11px] text-slate-500">5 Excellent · 4 Very good · 3 Good · 2 Fair · 1 Poor</span>
            </div>
            <table className="w-full text-sm">
              <tbody className="divide-y divide-slate-100">
                {r.traits.filter((t) => t.group === g).map((t) => (
                  <tr key={t.code}>
                    <td className="px-5 py-1.5 text-slate-700">{t.label}</td>
                    <td className="px-5 py-1.5">
                      <div className="flex justify-end gap-1" role="radiogroup" aria-label={t.label}>
                        {[1, 2, 3, 4, 5].map((n) => {
                          const on = traits[t.code] === n
                          return (
                            <button key={n} type="button" role="radio" aria-checked={on} disabled={!r.canClassRemark}
                              title={r.scale.find((s) => s.value === n)?.label}
                              onClick={() => setTraits((x) => { const y = { ...x }; if (y[t.code] === n) delete y[t.code]; else y[t.code] = n; return y })}
                              className={`w-7 h-7 rounded-md text-xs font-bold ${on ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-500'} ${r.canClassRemark ? 'hover:bg-blue-100 hover:text-blue-800' : ''} ${on && r.canClassRemark ? 'hover:bg-blue-700 hover:text-white' : ''}`}>
                              {n}
                            </button>
                          )
                        })}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        ))}
      </div>

      <Card className="p-5 grid lg:grid-cols-2 gap-5">
        <datalist id="remark-starters-one">{REMARK_STARTERS.map((s) => <option key={s} value={s} />)}</datalist>
        <div>
          <label className={labelCls} htmlFor="lr-ct">Class teacher's remark{r.classTeacher ? ` (${r.classTeacher})` : ''}</label>
          {r.canClassRemark
            ? <textarea id="lr-ct" className={inputCls} rows={3} maxLength={400} value={ct} onChange={(e) => setCt(e.target.value)} placeholder="e.g. A hardworking learner; should read more." />
            : <p className="text-sm text-slate-800">{l.classTeacherRemark ?? <span className="text-slate-400">Not written yet</span>}</p>}
        </div>
        <div>
          <label className={labelCls} htmlFor="lr-head">Head Teacher's / Principal's remark</label>
          {r.canHeadRemark
            ? <textarea id="lr-head" className={inputCls} rows={3} maxLength={400} value={head} onChange={(e) => setHead(e.target.value)} placeholder="e.g. A good result. Keep it up." />
            : <p className="text-sm text-slate-800">{l.headRemark ?? <span className="text-slate-400">Not written yet</span>}</p>}
        </div>
        {canEdit && (
          <div className="lg:col-span-2 flex justify-end gap-2">
            <button type="button" className={btn.secondary} disabled={!dirty || action.isPending}
              onClick={() => { setCt(l.classTeacherRemark ?? ''); setHead(l.headRemark ?? ''); setTraits(l.traits) }}>Discard</button>
            <button type="button" className={btn.primary} disabled={!dirty || action.isPending} onClick={save}>
              <Icon name="save" className="text-[18px]" /> {action.isPending ? 'Saving…' : 'Save'}
            </button>
          </div>
        )}
      </Card>

      {!ratings && r.bands.length > 0 && (
        <Card className="px-5 py-3 text-xs text-slate-600 flex flex-wrap gap-x-5 gap-y-1">
          <span className="font-semibold text-slate-800">Grades:</span>
          {r.bands.map((b) => <span key={b.grade}><b>{b.grade}</b> {b.min}–{b.max} {b.remark}</span>)}
          <span>· Pass mark {r.passMark} · A = absent (counts as 0)</span>
        </Card>
      )}
    </div>
  )
}

function Field({ label, value, hint, strong }: { label: string; value: string; hint?: string; strong?: boolean }) {
  return (
    <div>
      <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`text-sm ${strong ? 'font-bold text-slate-900' : 'text-slate-800'}`}>{value}</p>
      {hint && <p className="text-xs text-slate-500">{hint}</p>}
    </div>
  )
}

function UnpublishDialog({ r, busy, onClose, onSend }: { r: ClassResult; busy: boolean; onClose: () => void; onSend: (reason: string) => void }) {
  const [reason, setReason] = useState('')
  return (
    <Dialog title={`Unpublish ${r.armName} results`} icon="lock_open" tone="amber" onClose={onClose}
      footer={<>
        <button type="button" className={btn.secondary} onClick={onClose} disabled={busy}>Cancel</button>
        <button type="button" className={btn.warn} disabled={reason.trim().length < 5 || busy} onClick={() => onSend(reason.trim())}>{busy ? 'Unpublishing…' : 'Unpublish'}</button>
      </>}>
      <label className={labelCls} htmlFor="up-reason">Why? <span className="text-red-600">*</span></label>
      <textarea id="up-reason" className={inputCls} rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} autoFocus
        placeholder="e.g. A Mathematics exam score was entered wrongly." />
      <p className="mt-1 text-xs text-slate-500">Scores and remarks can be changed again. The reason is kept in the audit log. Publish again when the correction is made.</p>
    </Dialog>
  )
}

// ---------------------------------------------------------------------------- report cards

function ReportCardsTab({ r }: { r: ClassResult }) {
  const d = useReportDeliveries(r.term.id, r.armId, r.supervisor)
  const send = useEmailReportCards()
  const [confirm, setConfirm] = useState<{ ids?: string[]; label: string } | null>(null)
  const [last, setLast] = useState<EmailResult | null>(null)
  const rows = d.data?.learners ?? []
  const pager = usePagination(rows, { pageSize: 20 })
  const empty = r.learners.length === 0 || r.subjects.length === 0
  const withEmail = rows.filter((x) => x.guardianEmail).length
  const notSent = rows.filter((x) => x.guardianEmail && x.lastStatus !== 'SENT')
  const doSend = (ids?: string[]) => send.mutate({ termId: r.term.id, armId: r.armId, studentIds: ids }, {
    onSuccess: (res) => {
      setLast(res); setConfirm(null)
      if (res.failed) toast.error(`${res.sent} sent, ${res.failed} failed`)
      else toast.success(`${res.sent} report card${res.sent === 1 ? '' : 's'} sent`)
    },
  })

  return (
    <div className="flex flex-col gap-4">
      <Card className="p-5 flex flex-wrap items-center gap-4">
        <div className="flex-1 min-w-[260px]">
          <p className="text-sm font-semibold text-slate-900">{r.published ? 'Report cards are ready' : 'Preview only: results not published yet'}</p>
          <p className="text-xs text-slate-600 mt-0.5">
            {r.published
              ? 'One A4 page per learner: scores, grades, attendance, ratings and both remarks. Print the class, or email each card to the guardian.'
              : 'You can look at the cards now; they are marked "PREVIEW - NOT PUBLISHED". Once the Head Teacher or Principal publishes the results, cards can be printed for real and emailed.'}
          </p>
        </div>
        <button type="button" className={btn.secondary + ' flex items-center gap-2'} disabled={empty} onClick={() => openReportPdf(r.term.id, r.armId)}>
          <Icon name="visibility" className="text-[18px]" /> View the class
        </button>
        <button type="button" className={btn.primary} disabled={empty} onClick={() => openReportPdf(r.term.id, r.armId, undefined, true)}>
          <Icon name="download" className="text-[18px]" /> Download all ({r.learners.length})
        </button>
      </Card>

      {r.supervisor && (
        <Card className="overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex flex-wrap items-center gap-3">
            <div className="flex-1 min-w-[240px]">
              <p className="text-sm font-semibold text-slate-900">Email to guardians</p>
              <p className="text-xs text-slate-600">Each card goes to the learner's primary guardian as a PDF ({withEmail} of {rows.length} have an email).</p>
            </div>
            {d.data?.canEmail && (
              <>
                {notSent.length > 0 && notSent.length < withEmail && (
                  <button type="button" className={btn.secondary} disabled={send.isPending} onClick={() => setConfirm({ ids: notSent.map((x) => x.studentId), label: `the ${notSent.length} not sent yet` })}>
                    Send to the {notSent.length} not sent
                  </button>
                )}
                <button type="button" className={btn.primary} disabled={send.isPending || withEmail === 0} onClick={() => setConfirm({ label: `all ${withEmail} guardians` })}>
                  <Icon name="send" className="text-[18px]" /> {send.isPending ? 'Sending…' : 'Email all'}
                </button>
              </>
            )}
          </div>
          {last && last.noEmail.length > 0 && (
            <p className="px-5 py-2 text-xs text-amber-800 bg-amber-50 border-b border-amber-100">No guardian email for: {last.noEmail.join(', ')}. Add one on the learner's profile, or print their card.</p>
          )}
          {!!last?.optedOut?.length && (
            <p className="px-5 py-2 text-xs text-slate-600 bg-slate-50 border-b border-slate-100">Not emailed because the guardian turned these emails off: {last.optedOut.join(', ')}. They can open the card in the parent pages.</p>
          )}
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] font-bold uppercase tracking-wide text-slate-500 bg-slate-50 border-b border-slate-100">
                  <th className="px-5 py-2.5">Learner</th><th className="px-3 py-2.5">Guardian</th><th className="px-3 py-2.5">Emailed</th><th className="px-5 py-2.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pager.pageRows.map((x) => (
                  <tr key={x.studentId}>
                    <td className="px-5 py-2"><p className="font-semibold text-slate-900">{x.name}</p><p className="text-xs text-slate-500">{x.admissionNumber}</p></td>
                    <td className="px-3 py-2">{x.guardianEmail ? <><p className="text-slate-800">{x.guardianName}</p><p className="text-xs text-slate-500">{x.guardianEmail}</p></> : <span className="text-xs text-amber-700">No email on record</span>}</td>
                    <td className="px-3 py-2">
                      {x.lastStatus === 'SENT' ? <span className="text-xs text-teal-700 font-semibold flex items-center gap-1"><Icon name="check_circle" className="text-[15px]" /> Sent {new Date(x.lastSentAt!).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</span>
                        : x.lastStatus === 'FAILED' ? <span className="text-xs text-red-700 font-semibold" title={x.lastError ?? undefined}>Failed, {new Date(x.lastSentAt!).toLocaleDateString('en-GB', { dateStyle: 'medium' })}</span>
                        : <span className="text-xs text-slate-400">Not sent</span>}
                    </td>
                    <td className="px-5 py-2 text-right whitespace-nowrap">
                      <button type="button" className={btn.ghost + ' inline-flex'} onClick={() => openReportPdf(r.term.id, r.armId, x.studentId)}><Icon name="picture_as_pdf" className="text-[16px]" /> View</button>
                      {d.data?.canEmail && x.guardianEmail && (
                        <button type="button" className={btn.ghost + ' inline-flex'} disabled={send.isPending} onClick={() => setConfirm({ ids: [x.studentId], label: `${x.guardianName ?? 'the guardian'} (${x.guardianEmail})` })}>
                          <Icon name="send" className="text-[16px]" /> {x.lastStatus === 'SENT' ? 'Resend' : 'Send'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <TablePager pager={pager} noun="learners" />
        </Card>
      )}

      {confirm && (
        <ConfirmDialog title="Email report cards?" confirm="Send" busy={send.isPending}
          body={<p>Send {r.term.name} report cards to {confirm.label}? Each guardian gets their learner's card as a PDF attachment.</p>}
          onClose={() => setConfirm(null)} onConfirm={() => doSend(confirm.ids)} />
      )}
    </div>
  )
}
