import { useSchoolTiers } from '@/hooks/use-schools'
// ============================================================================
// ENTRANCE QUESTION BANK (tenant-shared)
// ============================================================================
// One bank for the whole tenant. Two views of the same page:
//   • Tenant Admin (/tenant-admin/question-bank): writes questions that go
//     straight in, approves or returns questions schools submit, retires old ones.
//   • School staff (/admissions/question-bank): browse approved questions to
//     build test papers, and submit new questions for tenant approval.
// Only approved questions can be used in a test paper.
// Data: /api/v1/admission-questions. Questions can also be imported in bulk
// from Excel/CSV (ImportQuestionsDialog).
// ============================================================================

import { useMemo, useState } from 'react'
import { TablePager, usePagination } from '@/components/table/TablePager'
import toast from 'react-hot-toast'
import { UnifiedSidebar } from '@/components/layout/UnifiedSidebar'
import { PageHeader } from '@/components/layout/PageHeader'
import { PageFooter } from '@/components/layout/PageFooter'
import { useCurrentSchool } from '@/hooks/use-schools'
import { useApproveAllQuestions, useQuestions, useReviewQuestion, useSaveQuestion } from '@/hooks/use-admissions'
import { ImportQuestionsDialog } from '@/components/admissions/ImportQuestionsDialog'
import {
  AdmissionsShell,
  Card,
  Dialog,
  EmptyState,
  FieldError,
  Icon,
  Pill,
  QuestionStatusPill,
  Req,
  Stat,
  btn,
  inputCls,
  labelCls,
} from '@/components/admissions/ui'
import {
  ADMISSION_SUBJECTS,
  CLASS_LEVELS,
  QUESTION_TYPE_META,
  SECTIONS,
  SECTION_LABEL,
  correctAnswerOf,
  errorText,
  subjectName,
  type Difficulty,
  type Question,
  type QuestionOption,
  type QuestionStatus,
  type QuestionType,
  type SaveQuestionInput,
} from '@/lib/admissions/meta'
import type { SchoolSection } from '@/types/class-arm'

/** What the editor works on: a new question has no id yet. */
type Editable = SaveQuestionInput & { id?: string }

const optId = () => `o${Math.random().toString(36).slice(2, 9)}`

const DIFF_CLS: Record<Difficulty, string> = { EASY: 'bg-green-50 text-green-700', MEDIUM: 'bg-amber-50 text-amber-700', HARD: 'bg-red-50 text-red-700' }

export default function QuestionBankPage({ mode }: { mode: 'tenant' | 'school' }) {
  const isTenant = mode === 'tenant'
  // The tenant keeps the bank for every tier; a school sees only the tiers it offers
  const schoolTiers = useSchoolTiers()
  const TIERS = isTenant ? SECTIONS : schoolTiers.pick(SECTIONS)
  const { data: school } = useCurrentSchool()
  const { data: questions = [], isLoading, error } = useQuestions()
  const saveQuestion = useSaveQuestion()
  const review = useReviewQuestion()
  const approveAll = useApproveAllQuestions()
  const [approveScope, setApproveScope] = useState<'ALL' | SchoolSection | null>(null)

  const [search, setSearch] = useState('')
  const [subject, setSubject] = useState('ALL')
  const [section, setSection] = useState<'ALL' | SchoolSection>('ALL')
  const [level, setLevel] = useState('ALL')
  const [type, setType] = useState<'ALL' | QuestionType>('ALL')
  const [status, setStatus] = useState<'ALL' | QuestionStatus>(isTenant ? 'ALL' : 'APPROVED')
  const [expanded, setExpanded] = useState<string | null>(null)
  const [editing, setEditing] = useState<Editable | null>(null)
  const [importing, setImporting] = useState(false)
  const [returning, setReturning] = useState<Question | null>(null)
  const [returnNote, setReturnNote] = useState('')

  // The server already limits schools to approved questions plus their own submissions
  const visible = questions
  const list = useMemo(
    () =>
      visible.filter(
        (q) =>
          (subject === 'ALL' || q.subject === subject) &&
          (section === 'ALL' || q.section === section) &&
          (level === 'ALL' || (level === 'NONE' ? !q.level : q.level === level)) &&
          (type === 'ALL' || q.type === type) &&
          (status === 'ALL' || q.status === status) &&
          (!search.trim() || q.text.toLowerCase().includes(search.trim().toLowerCase())),
      ),
    [visible, subject, section, level, type, status, search],
  )
  const pager = usePagination(list, { pageSize: 20, resetOn: [subject, section, level, type, status, search] })
  const count = (s: QuestionStatus) => visible.filter((q) => q.status === s).length
  const noClass = visible.filter((q) => !q.level && q.status !== 'RETIRED').length
  // Approve all: what is waiting, per tier, and how much of it has no class yet (left pending)
  const pendingIn = (scope: 'ALL' | SchoolSection) => {
    const qs = visible.filter((q) => q.status === 'PENDING' && (scope === 'ALL' || q.section === scope))
    return { total: qs.length, ready: qs.filter((q) => q.level).length }
  }
  const runApproveAll = (scope: 'ALL' | SchoolSection) =>
    approveAll.mutate(scope === 'ALL' ? null : scope, {
      onSuccess: ({ approved, skippedNoClass }) => {
        setApproveScope(null)
        const where = scope === 'ALL' ? '' : ` in ${SECTION_LABEL[scope]}`
        toast.success(
          `${approved} question${approved === 1 ? '' : 's'} approved${where}.` +
            (skippedNoClass ? ` ${skippedNoClass} left waiting: pick a class for them first.` : ''),
        )
      },
      onError: (e) => toast.error(errorText(e, 'Could not approve the questions')),
    })

  const blank = (): Editable => ({
    subject: 'ENG',
    section: TIERS.includes('JUNIOR_SECONDARY') ? 'JUNIOR_SECONDARY' : TIERS[0] ?? 'JUNIOR_SECONDARY',
    level: 'JSS 1',
    type: 'SINGLE',
    text: '',
    options: [0, 1, 2, 3].map(() => ({ id: optId(), text: '' })),
    correct: [],
    marks: 2,
    difficulty: 'MEDIUM',
    draft: false,
  })
  const toEditable = (q: Question): Editable => ({
    id: q.id,
    subject: q.subject,
    section: q.section,
    level: q.level ?? '',
    type: q.type,
    text: q.text,
    options: q.options,
    correct: q.correct,
    marks: q.marks,
    difficulty: q.difficulty,
    draft: false,
  })
  const changeStatus = (q: Question, next: QuestionStatus, note: string | undefined, done: string) =>
    review.mutate(
      { id: q.id, status: next, note },
      { onSuccess: () => toast.success(done), onError: (e) => toast.error(errorText(e, 'Could not update the question')) },
    )

  const body = isLoading || error ? (
    <Card>
      <EmptyState icon={error ? 'error' : 'hourglass_empty'} title={error ? 'Could not load the question bank' : 'Loading questions…'} body={error ? errorText(error) : undefined} />
    </Card>
  ) : (
    <>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat icon="quiz" label="Approved questions" value={count('APPROVED')} hint="Usable in test papers" tone="teal" />
        <Stat icon="pending_actions" label="Awaiting approval" value={count('PENDING')} hint={isTenant ? 'Submitted by schools' : 'Your submissions'} tone="amber" />
        <Stat icon="menu_book" label="Subjects covered" value={new Set(visible.filter((q) => q.status === 'APPROVED').map((q) => q.subject)).size} tone="blue" />
        <Stat icon="inventory_2" label="Retired" value={count('RETIRED')} hint="Kept for past results" tone="slate" />
      </div>

      {!isTenant && count('PENDING') > 0 && (
        <div className="flex flex-wrap items-center gap-3 p-4 rounded-xl bg-amber-50 ring-1 ring-amber-200 text-sm text-amber-900">
          <Icon name="pending_actions" className="text-[20px] text-amber-700" />
          <p className="flex-1 min-w-[240px]">
            <b>{count('PENDING')}</b> of your school's questions are waiting for approval. Only the <b>Tenant Admin</b> can approve them, from{' '}
            <b>Entrance Question Bank</b> in the Tenant Admin menu. They can approve them all at once, or one tier at a time. Until then they cannot be used in a test paper.
          </p>
          {status !== 'PENDING' && (
            <button type="button" className={btn.secondary} onClick={() => setStatus('PENDING')}>
              Show them
            </button>
          )}
        </div>
      )}

      <Card>
        <div className="p-4 flex flex-wrap items-center gap-3 border-b border-slate-100">
          <div className="relative flex-1 min-w-[220px]">
            <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search question text" className={`${inputCls} pl-9`} />
          </div>
          <select value={subject} onChange={(e) => setSubject(e.target.value)} className={`${inputCls} w-auto`} aria-label="Subject">
            <option value="ALL">All subjects</option>
            {ADMISSION_SUBJECTS.map((s) => (
              <option key={s.code} value={s.code}>
                {s.name}
              </option>
            ))}
          </select>
          <select
            value={section}
            onChange={(e) => {
              setSection(e.target.value as 'ALL' | SchoolSection)
              setLevel('ALL')
            }}
            className={`${inputCls} w-auto`}
            aria-label="Tier"
          >
            <option value="ALL">All tiers</option>
            {TIERS.map((s) => (
              <option key={s} value={s}>
                {SECTION_LABEL[s]} entrance
              </option>
            ))}
          </select>
          <select value={level} onChange={(e) => setLevel(e.target.value)} className={`${inputCls} w-auto`} aria-label="Class">
            <option value="ALL">All classes</option>
            {(section === 'ALL' ? TIERS : [section]).map((s) => (
              <optgroup key={s} label={SECTION_LABEL[s]}>
                {CLASS_LEVELS[s].map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </optgroup>
            ))}
            {noClass > 0 && <option value="NONE">No class set ({noClass})</option>}
          </select>
          <select value={type} onChange={(e) => setType(e.target.value as 'ALL' | QuestionType)} className={`${inputCls} w-auto`} aria-label="Type">
            <option value="ALL">All types</option>
            {(Object.keys(QUESTION_TYPE_META) as QuestionType[]).map((t) => (
              <option key={t} value={t}>
                {QUESTION_TYPE_META[t].label}
              </option>
            ))}
          </select>
          <select value={status} onChange={(e) => setStatus(e.target.value as 'ALL' | QuestionStatus)} className={`${inputCls} w-auto`} aria-label="Status">
            <option value="ALL">All statuses</option>
            <option value="APPROVED">Approved</option>
            <option value="PENDING">Awaiting approval</option>
            <option value="DRAFT">Returned / draft</option>
            <option value="RETIRED">Retired</option>
          </select>
        </div>

        {list.length === 0 ? (
          <EmptyState icon="quiz" title="No questions match" body="Change the filters, or add a question." />
        ) : (
          <ul className="divide-y divide-slate-100">
            {pager.pageRows.map((q) => {
              const open = expanded === q.id
              const mine = !isTenant && !!school && q.authorSchoolId === school.id
              return (
                <li key={q.id} className="px-5 py-4">
                  <div className="flex items-start gap-4">
                    <div className="w-9 h-9 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center shrink-0" title={QUESTION_TYPE_META[q.type].label}>
                      <Icon name={QUESTION_TYPE_META[q.type].icon} className="text-[18px]" />
                    </div>
                    <button type="button" onClick={() => setExpanded(open ? null : q.id)} className="flex-1 min-w-0 text-left">
                      <p className="text-sm font-medium text-slate-900">{q.text}</p>
                      <div className="flex items-center gap-2 mt-1.5 flex-wrap text-xs text-slate-500">
                        <span className="font-semibold text-slate-700">{subjectName(q.subject)}</span>
                        <span>·</span>
                        {q.level ? (
                          <span className="font-semibold text-blue-700">For {q.level}</span>
                        ) : (
                          <span className="font-semibold text-amber-700" title="Edit the question and choose its class. Papers only use questions with a class.">
                            No class set
                          </span>
                        )}
                        <span>·</span>
                        <span>{SECTION_LABEL[q.section]}</span>
                        <span>·</span>
                        <span>{QUESTION_TYPE_META[q.type].label}</span>
                        <span>·</span>
                        <span>
                          {q.marks} mark{q.marks === 1 ? '' : 's'}
                        </span>
                        <Pill cls={DIFF_CLS[q.difficulty]}>{q.difficulty.toLowerCase()}</Pill>
                        <QuestionStatusPill status={q.status} />
                        {q.authorSchool && <span className="text-slate-400">from {q.authorSchool}</span>}
                      </div>
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      {isTenant && q.status === 'PENDING' && (
                        <>
                          <button
                            type="button"
                            className={btn.ghost}
                            disabled={review.isPending}
                            onClick={() => changeStatus(q, 'APPROVED', undefined, 'Question approved. Schools can now use it.')}
                          >
                            <Icon name="check_circle" className="text-[18px] text-green-600" />
                            Approve
                          </button>
                          <button type="button" className={btn.ghost} onClick={() => setReturning(q)}>
                            <Icon name="undo" className="text-[18px]" />
                            Return
                          </button>
                        </>
                      )}
                      {(isTenant || (mine && q.status !== 'APPROVED')) && q.status !== 'RETIRED' && (
                        <button type="button" className={btn.ghost} onClick={() => setEditing(toEditable(q))}>
                          <Icon name="edit" className="text-[18px]" />
                          Edit
                        </button>
                      )}
                      {isTenant && q.status === 'APPROVED' && (
                        <button
                          type="button"
                          className={btn.ghost}
                          disabled={review.isPending}
                          onClick={() => changeStatus(q, 'RETIRED', undefined, 'Question retired. Published results that used it are unchanged.')}
                        >
                          <Icon name="inventory_2" className="text-[18px]" />
                          Retire
                        </button>
                      )}
                      {isTenant && q.status === 'RETIRED' && (
                        <button
                          type="button"
                          className={btn.ghost}
                          disabled={review.isPending}
                          onClick={() => changeStatus(q, 'APPROVED', undefined, 'Question restored to the bank')}
                        >
                          <Icon name="restore" className="text-[18px]" />
                          Restore
                        </button>
                      )}
                    </div>
                  </div>
                  {open && (
                    <div className="mt-3 ml-[3.25rem] rounded-lg bg-slate-50 p-4 text-sm">
                      {q.options.length > 0 && (
                        <ul className="grid sm:grid-cols-2 gap-2 mb-3">
                          {q.options.map((o, i) => (
                            <li key={o.id} className={`flex items-center gap-2 px-3 py-2 rounded-lg ${q.correct.includes(o.id) ? 'bg-green-100 text-green-800 font-semibold' : 'bg-white text-slate-700'}`}>
                              <span className="w-6 h-6 rounded-full bg-white/70 ring-1 ring-slate-200 flex items-center justify-center text-xs">{String.fromCharCode(65 + i)}</span>
                              {o.text}
                              {q.correct.includes(o.id) && <Icon name="check" className="text-[16px] ml-auto" />}
                            </li>
                          ))}
                        </ul>
                      )}
                      <p className="text-xs text-slate-600">
                        <span className="font-semibold">Correct answer: </span>
                        {correctAnswerOf(q) || '—'}
                      </p>
                      {q.reviewNote && (
                        <p className="text-xs text-amber-800 mt-2">
                          <span className="font-semibold">{q.status === 'DRAFT' ? 'Returned by tenant: ' : 'Tenant note: '}</span>
                          {q.reviewNote}
                        </p>
                      )}
                      <p className="text-xs text-slate-400 mt-2">Written by {q.author ?? '—'}</p>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}

        <TablePager pager={pager} noun="questions" onPageChange={() => setExpanded(null)} />
      </Card>

      {editing && (
        <QuestionEditor
          question={editing}
          isTenant={isTenant}
          tiers={TIERS}
          onClose={() => setEditing(null)}
          saving={saveQuestion.isPending}
          onSave={(q) => {
            const { id, ...input } = q
            saveQuestion.mutate(
              { id, input },
              {
                onSuccess: () => {
                  setEditing(null)
                  toast.success(
                    input.draft
                      ? 'Saved as a draft. It is not used until you send it.'
                      : isTenant
                        ? 'Question saved to the tenant bank'
                        : 'Question submitted. The tenant will review it before it can be used.',
                  )
                },
                onError: (e) => toast.error(errorText(e, 'Could not save the question')),
              },
            )
          }}
        />
      )}

      {approveScope && (() => {
        const chosen = pendingIn(approveScope)
        return (
          <Dialog
            title="Approve questions awaiting approval"
            icon="done_all"
            tone="teal"
            onClose={() => setApproveScope(null)}
            footer={
              <>
                <button type="button" className={btn.secondary} onClick={() => setApproveScope(null)}>
                  Cancel
                </button>
                <button type="button" className={btn.primary} disabled={chosen.ready === 0 || approveAll.isPending} onClick={() => runApproveAll(approveScope)}>
                  <Icon name="done_all" className="text-[18px]" />
                  {approveAll.isPending ? 'Approving…' : `Approve ${chosen.ready} question${chosen.ready === 1 ? '' : 's'}`}
                </button>
              </>
            }
          >
            <p className="text-sm text-slate-600">
              Approved questions can be used in every school's test papers straight away. Choose which tier to approve.
            </p>
            <div className="space-y-2">
              {(['ALL', ...SECTIONS] as const).map((scope) => {
                const n = pendingIn(scope)
                return (
                  <label
                    key={scope}
                    className={`flex items-center gap-3 p-3 rounded-lg ring-1 ${n.total === 0 ? 'opacity-50 cursor-not-allowed ring-slate-200' : 'cursor-pointer'} ${approveScope === scope ? 'ring-blue-600 bg-blue-50/50' : 'ring-slate-200'}`}
                  >
                    <input type="radio" name="approve-scope" checked={approveScope === scope} disabled={n.total === 0} onChange={() => setApproveScope(scope)} />
                    <span className="flex-1 text-sm font-medium text-slate-900">{scope === 'ALL' ? 'All tiers' : SECTION_LABEL[scope]}</span>
                    <span className="text-sm text-slate-600">{n.total} waiting</span>
                  </label>
                )
              })}
            </div>
            {chosen.total > chosen.ready && (
              <p className="text-sm text-amber-700 flex items-start gap-2">
                <Icon name="warning" className="text-[18px] shrink-0" />
                {chosen.total - chosen.ready} of these have no class set and will stay waiting. Edit them to pick a class, then approve them.
              </p>
            )}
            <p className="text-xs text-slate-500">To check questions one by one instead, filter by Awaiting approval and use Approve or Return on each.</p>
          </Dialog>
        )
      })()}

      {importing && <ImportQuestionsDialog isTenant={isTenant} onClose={() => setImporting(false)} />}

      {returning && (
        <Dialog
          title="Return question to the school"
          icon="undo"
          tone="amber"
          onClose={() => setReturning(null)}
          footer={
            <>
              <button type="button" className={btn.secondary} onClick={() => setReturning(null)}>
                Cancel
              </button>
              <button
                type="button"
                className={btn.warn}
                disabled={!returnNote.trim() || review.isPending}
                onClick={() =>
                  review.mutate(
                    { id: returning.id, status: 'DRAFT', note: returnNote.trim() },
                    {
                      onSuccess: () => {
                        setReturning(null)
                        setReturnNote('')
                        toast.success('Returned to the school with your note')
                      },
                      onError: (e) => toast.error(errorText(e, 'Could not return the question')),
                    },
                  )
                }
              >
                Return with note
              </button>
            </>
          }
        >
          <p className="font-medium text-slate-900">{returning.text}</p>
          <div>
            <label className={labelCls}>
              What should the school change? <Req />
            </label>
            <textarea rows={3} value={returnNote} onChange={(e) => setReturnNote(e.target.value)} className={inputCls} placeholder="e.g. Two options are correct; make the distractors clearly wrong." />
          </div>
        </Dialog>
      )}
    </>
  )

  const addButton = (
    <div className="flex items-center gap-2">
      {isTenant && (
        <button
          type="button"
          className={`${btn.secondary} disabled:opacity-50 disabled:cursor-not-allowed`}
          disabled={count('PENDING') === 0}
          title={count('PENDING') === 0 ? 'No questions are waiting for approval' : 'Approve every waiting question, or one tier at a time'}
          onClick={() => setApproveScope(section)}
        >
          <span className="flex items-center gap-2">
            <Icon name="done_all" className="text-[18px]" />
            Approve all ({count('PENDING')})
          </span>
        </button>
      )}
      <button type="button" className={btn.secondary} onClick={() => setImporting(true)}>
        <span className="flex items-center gap-2">
          <Icon name="upload_file" className="text-[18px]" />
          Import from Excel
        </span>
      </button>
      <button type="button" className={btn.primary} onClick={() => setEditing(blank())}>
        <Icon name="add" className="text-[18px]" />
        {isTenant ? 'New question' : 'Submit a question'}
      </button>
    </div>
  )

  if (!isTenant) {
    return (
      <AdmissionsShell
        title="Entrance Question Bank"
        subtitle="Questions shared by every school in the trust. Pick approved questions when you build a test paper, or submit new ones for the tenant to approve."
        crumbs={[{ label: 'Admissions', to: '/admissions-enrollment' }, { label: 'Question Bank' }]}
        actions={addButton}
      >
        {body}
      </AdmissionsShell>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <UnifiedSidebar />
      <div className="pl-72 pt-16">
        <PageHeader />
        <main className="px-8 py-8">
          <div className="max-w-7xl mx-auto flex flex-col gap-6">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div>
                <span className="text-[11px] font-bold tracking-widest uppercase text-blue-700">Admissions</span>
                <h1 className="text-3xl font-bold tracking-tight text-slate-900 mt-1">Entrance Question Bank</h1>
                <p className="text-sm text-slate-600 mt-1 max-w-2xl">
                  One bank for all your schools. Questions you write are approved straight away; questions schools submit wait for your approval.
                </p>
              </div>
              {addButton}
            </div>
            {body}
          </div>
        </main>
        <PageFooter />
      </div>
    </div>
  )
}

function QuestionEditor({
  question,
  isTenant,
  tiers,
  saving,
  onClose,
  onSave,
}: {
  question: Editable
  isTenant: boolean
  /** Tiers that can be picked: all for the tenant, the school's own for a school */
  tiers: SchoolSection[]
  saving: boolean
  onClose: () => void
  onSave: (q: Editable) => void
}) {
  const [q, setQ] = useState<Editable>(question)
  const [tried, setTried] = useState(false)
  const set = (patch: Partial<Editable>) => setQ((x) => ({ ...x, ...patch }))

  const changeType = (type: QuestionType) => {
    const fresh = (): QuestionOption[] => [0, 1, 2, 3].map(() => ({ id: optId(), text: '' }))
    if (type === 'TRUE_FALSE') set({ type, options: [{ id: optId(), text: 'True' }, { id: optId(), text: 'False' }], correct: [] })
    else set({ type, options: q.options.length >= 2 && q.type !== 'TRUE_FALSE' ? q.options : fresh(), correct: type === 'SINGLE' ? q.correct.slice(0, 1) : q.correct })
  }
  const toggleCorrect = (id: string) => {
    if (q.type === 'MULTIPLE') set({ correct: q.correct.includes(id) ? q.correct.filter((c) => c !== id) : [...q.correct, id] })
    else set({ correct: [id] })
  }

  const errors: Record<string, string> = {}
  if (!q.level) errors.level = 'Choose the class this question is for'
  if (!q.text.trim()) errors.text = 'Enter the question'
  if (q.options.some((o) => !o.text.trim())) errors.options = 'Fill in every option or remove the empty ones'
  else if (q.options.length < 2) errors.options = 'Add at least two options'
  if (q.correct.length === 0) errors.correct = q.type === 'MULTIPLE' ? 'Tick every correct option' : 'Pick the correct option'
  else if (q.type === 'MULTIPLE' && q.correct.length === q.options.length) errors.correct = 'At least one option must be wrong'
  if (!Number.isInteger(q.marks) || q.marks < 1 || q.marks > 20) errors.marks = 'Marks must be a whole number from 1 to 20'
  const err = (k: string) => (tried ? errors[k] : undefined)

  const save = (draft: boolean) => {
    setTried(true)
    if (Object.keys(errors).length) return
    onSave({ ...q, text: q.text.trim(), options: q.options.map((o) => ({ ...o, text: o.text.trim() })), draft })
  }

  return (
    <Dialog
      title={question.id ? 'Edit question' : isTenant ? 'New question' : 'Submit a question'}
      icon="quiz"
      wide
      onClose={onClose}
      footer={
        <>
          <button type="button" className={btn.secondary} onClick={onClose}>
            Cancel
          </button>
          <button type="button" className={btn.secondary} onClick={() => save(true)} disabled={saving}>
            Save as draft
          </button>
          <button type="button" className={btn.primary} onClick={() => save(false)} disabled={saving}>
            {saving ? 'Saving…' : isTenant ? 'Save to bank' : 'Submit for approval'}
          </button>
        </>
      }
    >
      <div className="grid sm:grid-cols-3 gap-3">
        <div>
          <label className={labelCls}>
            Subject <Req />
          </label>
          <select value={q.subject} onChange={(e) => set({ subject: e.target.value })} className={inputCls}>
            {ADMISSION_SUBJECTS.map((s) => (
              <option key={s.code} value={s.code}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelCls}>
            Entrance for <Req />
          </label>
          <select
            value={q.section}
            onChange={(e) => {
              const s = e.target.value as SchoolSection
              set({ section: s, level: CLASS_LEVELS[s].includes(q.level) ? q.level : '' })
            }}
            className={inputCls}
          >
            {tiers.map((s) => (
              <option key={s} value={s}>
                {SECTION_LABEL[s]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelCls}>
            Class applying for <Req />
          </label>
          <select value={q.level} onChange={(e) => set({ level: e.target.value })} className={`${inputCls}${err('level') ? ' ring-2 ring-red-500 bg-red-50' : ''}`}>
            <option value="">Select class</option>
            {CLASS_LEVELS[q.section].map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
          <FieldError msg={err('level')} />
          <p className="text-xs text-slate-500 mt-1">Only {q.level || 'that class'}'s entrance tests use it.</p>
        </div>
        <div>
          <label className={labelCls}>
            Question type <Req />
          </label>
          <select value={q.type} onChange={(e) => changeType(e.target.value as QuestionType)} className={inputCls}>
            {(Object.keys(QUESTION_TYPE_META) as QuestionType[]).map((t) => (
              <option key={t} value={t}>
                {QUESTION_TYPE_META[t].label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className={labelCls}>
          Question <Req />
        </label>
        <textarea rows={3} value={q.text} onChange={(e) => set({ text: e.target.value })} className={`${inputCls}${err('text') ? ' ring-2 ring-red-500' : ''}`} placeholder="Type the question as the candidate will see it" />
        <FieldError msg={err('text')} />
      </div>

      {(
        <div>
          <label className={labelCls}>
            Options · {q.type === 'MULTIPLE' ? 'tick every correct option' : 'pick the correct option'} <Req />
          </label>
          <ul className="flex flex-col gap-2">
            {q.options.map((o, i) => (
              <li key={o.id} className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleCorrect(o.id)}
                  aria-label={`Mark option ${String.fromCharCode(65 + i)} correct`}
                  className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-xs font-bold ${q.correct.includes(o.id) ? 'bg-green-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                >
                  {q.correct.includes(o.id) ? <Icon name="check" className="text-[16px]" /> : String.fromCharCode(65 + i)}
                </button>
                <input
                  value={o.text}
                  disabled={q.type === 'TRUE_FALSE'}
                  onChange={(e) => set({ options: q.options.map((x) => (x.id === o.id ? { ...x, text: e.target.value } : x)) })}
                  className={inputCls}
                  placeholder={`Option ${String.fromCharCode(65 + i)}`}
                />
                {q.type !== 'TRUE_FALSE' && q.options.length > 2 && (
                  <button type="button" aria-label="Remove option" onClick={() => set({ options: q.options.filter((x) => x.id !== o.id), correct: q.correct.filter((c) => c !== o.id) })} className="text-slate-400 hover:text-red-600">
                    <Icon name="close" className="text-[18px]" />
                  </button>
                )}
              </li>
            ))}
          </ul>
          {q.type !== 'TRUE_FALSE' && q.options.length < 6 && (
            <button type="button" className={`${btn.ghost} mt-2`} onClick={() => set({ options: [...q.options, { id: `${q.id}-o${Date.now()}`, text: '' }] })}>
              <Icon name="add" className="text-[18px]" />
              Add option
            </button>
          )}
          <FieldError msg={err('options') ?? err('correct')} />
        </div>
      )}

      <div className="grid sm:grid-cols-2 gap-3">
        <div>
          <label className={labelCls}>
            Marks <Req />
          </label>
          <input type="number" min={1} max={20} value={q.marks} onChange={(e) => set({ marks: Number(e.target.value) })} className={inputCls} />
          <FieldError msg={err('marks')} />
        </div>
        <div>
          <label className={labelCls}>Difficulty</label>
          <select value={q.difficulty} onChange={(e) => set({ difficulty: e.target.value as Difficulty })} className={inputCls}>
            <option value="EASY">Easy</option>
            <option value="MEDIUM">Medium</option>
            <option value="HARD">Hard</option>
          </select>
        </div>
      </div>
    </Dialog>
  )
}
