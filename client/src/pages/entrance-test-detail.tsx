// ============================================================================
// ADMISSIONS - ENTRANCE TEST PAPER (build, run, mark, publish)
// ============================================================================
// Lifecycle: Draft → Scheduled → Sitting open (CBT) → Closed · marking →
// Results final. Subjects are sections of the paper; their scores add up to
// the total, and the total against the pass mark decides pass or fail.
// Publishing results is final: nobody can change a published result.
// Data: /api/v1/admissions/papers/{id} (+ candidates). The server scores the
// sittings and lists what still stops a draft from being scheduled.
// ============================================================================

import { PaperDateField, PaperLabelField } from '@/components/admissions/PaperFields'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { TablePager, usePagination } from '@/components/table/TablePager'
import { useAuth } from '@/store'
import {
  useApplications,
  useCandidates,
  useEligible,
  useIntakes,
  useMarkAbsent,
  usePaper,
  usePublishResults,
  useQuestions,
  useResendSlip,
  useSavePaper,
  useScheduleCandidates,
  useSetPaperScore,
  useSetPaperStatus,
} from '@/hooks/use-admissions'
import {
  AdmissionsShell,
  Card,
  CardHeader,
  Dialog,
  EmptyState,
  Icon,
  PaperStatusPill,
  Pill,
  Tabs,
  btn,
  inputCls,
  labelCls,
} from '@/components/admissions/ui'
import {
  ADMISSION_SUBJECTS,
  CLASS_LEVELS,
  QUESTION_TYPE_META,
  SECTION_LABEL,
  admissionsPermissions,
  correctAnswerOf,
  errorText,
  fmtDate,
  fmtDateTime,
  fullName,
  sectionMax,
  shortTime,
  subjectName,
  type Application,
  type Candidate,
  type PaperStatus,
  type Question,
  type Intake,
  type SavePaperInput,
  type TestPaper,
  type TestSection,
} from '@/lib/admissions/meta'
import { formatPersonName } from '@/lib/format-name'
import { RescheduleDialog, type RescheduleMode } from '@/components/admissions/TestDialogs'

type Tab = 'setup' | 'subjects' | 'candidates' | 'marking' | 'results'

const toInput = (p: TestPaper): SavePaperInput => ({
  intakeId: p.intakeId,
  label: p.label ?? '',
  section: p.section,
  level: p.level,
  mode: p.mode,
  venue: p.venue,
  testDate: p.testDate,
  startTime: shortTime(p.startTime),
  durationMinutes: p.durationMinutes,
  instructions: p.instructions ?? '',
  passMark: p.passMark,
  shuffle: p.shuffle,
  sections: p.sections,
})

/** Approved bank questions this paper's class and subject can use. */
const bankFor = (questions: Question[], input: Pick<SavePaperInput, 'section' | 'level'>, subject: string) =>
  questions.filter((q) => q.status === 'APPROVED' && q.section === input.section && q.level === input.level && q.subject === subject)

const newSectionId = () => `sec-${Math.random().toString(36).slice(2, 10)}`

export default function EntranceTestDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const perms = admissionsPermissions(user?.roleName)
  const { data: paper, isLoading, error } = usePaper(id)
  const { data: candidates = [] } = useCandidates(id)
  const { data: intakes = [] } = useIntakes()
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const { data: questions = [] } = useQuestions()
  const setStatus = useSetPaperStatus(id ?? '')
  const publish = usePublishResults(id ?? '')
  const save = useSavePaper()
  const [tab, setTab] = useState<Tab>('setup')
  const [publishing, setPublishing] = useState(false)
  const [closing, setClosing] = useState(false)

  // Setup and subjects edit a local copy; "Save changes" sends it
  const [draftInput, setDraftInput] = useState<SavePaperInput | null>(null)
  const serverInput = useMemo(() => (paper ? toInput(paper) : null), [paper])
  useEffect(() => setDraftInput(serverInput), [serverInput])
  const dirty = !!draftInput && !!serverInput && JSON.stringify(draftInput) !== JSON.stringify(serverInput)

  if (!paper || !draftInput) {
    return (
      <AdmissionsShell
        title={isLoading ? 'Loading test paper…' : 'Test paper not found'}
        crumbs={[{ label: 'Entrance tests', to: '/admissions/tests' }, { label: isLoading ? '…' : 'Not found' }]}
      >
        <Card>
          {isLoading ? (
            <EmptyState icon="hourglass_empty" title="Loading test paper…" />
          ) : (
            <EmptyState
              icon="search_off"
              title="This test paper does not exist"
              body={error ? errorText(error) : 'It may have been removed, or the link is wrong. Candidates take tests on the exam page at /exam.'}
              action={
                <div className="flex gap-2 justify-center">
                  <button type="button" className={btn.secondary} onClick={() => navigate('/admissions/tests')}>
                    All test papers
                  </button>
                  <a href="/exam" target="_blank" rel="noreferrer" className={btn.primary}>
                    <Icon name="open_in_new" className="text-[18px]" />
                    Open exam page
                  </a>
                </div>
              }
            />
          )}
        </Card>
      </AdmissionsShell>
    )
  }

  const draft = paper.status === 'DRAFT'
  const locked = !draft || !perms.canBuildPapers
  // Why the settings can't be changed, and how to change them
  const canUnlock = perms.canBuildPapers && paper.status === 'PUBLISHED' && candidates.length === 0
  const lockReason = !perms.canBuildPapers
    ? 'Only the School Admin can change a test paper.'
    : paper.status === 'PUBLISHED'
      ? candidates.length === 0
        ? 'This paper is scheduled, so its settings are locked. Move it back to draft to edit it, then schedule it again.'
        : `This paper is scheduled and ${candidates.length} candidate(s) have exam slips, so it can't change. To use other settings, create a new paper and move the candidates to it.`
      : paper.status === 'DRAFT'
        ? null
        : 'The test has been written, so the paper can no longer change.'
  const final = paper.status === 'RESULTS_PUBLISHED'
  const unmarked = candidates.filter((c) => c.sitting.status !== 'ABSENT' && (c.sitting.status !== 'SUBMITTED' || c.sitting.score?.pending)).length
  const written = candidates.filter((c) => c.sitting.status === 'SUBMITTED').length

  const changeStatus = (status: PaperStatus, done: string, after?: () => void) =>
    setStatus.mutate(status, {
      onSuccess: () => {
        toast.success(done)
        after?.()
      },
      onError: (e) => toast.error(errorText(e)),
    })

  const saveChanges = () =>
    save.mutate(
      { id: paper.id, input: { ...draftInput, label: draftInput.label?.trim() || null } },
      {
        onSuccess: () => {
          setFieldErrors({})
          toast.success('Paper saved')
        },
        // Field problems go beside their fields
        onError: (e) => {
          const details = (e as { details?: Record<string, string> } | null)?.details
          if (details) setFieldErrors(details)
          else toast.error(errorText(e, 'Could not save the paper'))
        },
      },
    )

  const statusAction = () => {
    if (!perms.canBuildPapers) return null
    switch (paper.status) {
      case 'DRAFT':
        return (
          <button
            type="button"
            className={btn.primary}
            disabled={paper.problems.length > 0 || dirty || setStatus.isPending}
            title={dirty ? 'Save your changes first' : paper.problems[0]}
            onClick={() => changeStatus('PUBLISHED', 'Paper scheduled. You can now add candidates and send exam slips.', () => setTab('candidates'))}
          >
            <Icon name="event_available" className="text-[18px]" />
            Schedule paper
          </button>
        )
      case 'PUBLISHED':
        return (
          <>
            {candidates.length === 0 && (
              <button type="button" className={btn.ghost} disabled={setStatus.isPending} onClick={() => changeStatus('DRAFT', 'Back to draft. You can edit the paper again.')}>
                <Icon name="undo" className="text-[18px]" />
                Back to draft
              </button>
            )}
            {paper.mode === 'CBT' ? (
              <button
                type="button"
                className={btn.warn}
                disabled={setStatus.isPending}
                onClick={() =>
                  changeStatus('IN_PROGRESS', `Sitting open. Candidates can sign in at /exam${paper.venue === 'SCHOOL' && paper.invigilatorPin ? ` with centre PIN ${paper.invigilatorPin}` : ''}.`)
                }
              >
                <Icon name="play_arrow" className="text-[18px]" />
                Open sitting
              </button>
            ) : (
              <button type="button" className={btn.warn} onClick={() => setClosing(true)}>
                <Icon name="rate_review" className="text-[18px]" />
                Test written · start marking
              </button>
            )}
          </>
        )
      case 'IN_PROGRESS':
        return (
          <button type="button" className={btn.warn} onClick={() => setClosing(true)}>
            <Icon name="stop" className="text-[18px]" />
            Close sitting
          </button>
        )
      case 'CLOSED':
        return perms.canPublishResults ? (
          <button type="button" className={btn.primary} disabled={unmarked > 0} title={unmarked ? `${unmarked} candidate(s) still need marking` : undefined} onClick={() => setPublishing(true)}>
            <Icon name="lock" className="text-[18px]" />
            Publish results (final)
          </button>
        ) : null
      default:
        return null
    }
  }

  return (
    <AdmissionsShell
      title={paper.name}
      subtitle={`${SECTION_LABEL[paper.section]} · ${paper.level} · ${intakes.find((i) => i.id === paper.intakeId)?.name ?? ''}`}
      crumbs={[{ label: 'Admissions', to: '/admissions-enrollment' }, { label: 'Entrance tests', to: '/admissions/tests' }, { label: paper.name }]}
      actions={
        <>
          <PaperStatusPill status={paper.status} />
          {statusAction()}
        </>
      }
    >
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <Mini label="Mode" value={paper.mode === 'CBT' ? (paper.venue === 'SCHOOL' ? 'CBT · at school' : 'CBT · remote') : 'Paper'} />
        <Mini label="Date" value={`${fmtDate(paper.testDate)} · ${shortTime(paper.startTime)}`} />
        <Mini label="Duration" value={`${paper.durationMinutes} minutes`} />
        <Mini label="Total marks" value={`${paper.maxMarks} · pass ${paper.passMark}%`} />
        <Mini label="Candidates" value={`${candidates.length} (${written} written)`} />
      </div>

      {paper.status === 'IN_PROGRESS' && paper.venue === 'SCHOOL' && paper.invigilatorPin && (
        <div className="flex items-center gap-3 px-4 py-3 rounded-lg bg-amber-50 ring-1 ring-amber-200 text-sm text-amber-900">
          <Icon name="key" className="text-[20px]" />
          <span>
            Sitting is open. Invigilators start each candidate at <span className="font-mono font-semibold">/exam</span> with centre PIN{' '}
            <span className="font-mono font-bold text-lg tracking-widest">{paper.invigilatorPin}</span>.
          </span>
          <a href="/exam" target="_blank" rel="noreferrer" className="ml-auto px-3 py-2 rounded-lg bg-amber-600 text-white font-semibold text-xs flex items-center gap-1.5 hover:bg-amber-700 whitespace-nowrap">
            <Icon name="open_in_new" className="text-[16px]" />
            Open exam page
          </a>
        </div>
      )}
      {final && (
        <div className="flex items-center gap-3 px-4 py-3 rounded-lg bg-green-50 ring-1 ring-green-200 text-sm text-green-900">
          <Icon name="lock" className="text-[20px]" />
          Results were published {fmtDateTime(paper.resultsPublishedAt)} by {paper.resultsPublishedBy}. They are final and cannot be changed.
        </div>
      )}
      {dirty && !locked && (
        <div className="flex items-center gap-3 px-4 py-3 rounded-lg bg-blue-50 ring-1 ring-blue-200 text-sm text-blue-900 sticky top-2 z-10">
          <Icon name="edit" className="text-[20px]" />
          You have unsaved changes to this paper.
          <button type="button" className={`${btn.ghost} ml-auto`} onClick={() => setDraftInput(serverInput)}>
            Discard
          </button>
          <button type="button" className={btn.primary} disabled={save.isPending} onClick={saveChanges}>
            {save.isPending ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      )}

      <Tabs<Tab>
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'setup', label: 'Setup', icon: 'tune' },
          { id: 'subjects', label: paper.mode === 'CBT' ? 'Subjects & questions' : 'Subjects', icon: 'menu_book', count: draftInput.sections.length },
          { id: 'candidates', label: 'Candidates', icon: 'groups', count: candidates.length },
          { id: 'marking', label: 'Marking', icon: 'rate_review', count: paper.status === 'CLOSED' ? unmarked || undefined : undefined },
          { id: 'results', label: 'Results', icon: 'workspace_premium' },
        ]}
      />

      {tab === 'setup' && (
        <SetupTab
          paper={paper}
          input={draftInput}
          intakes={intakes}
          intake={intakes.find((i) => i.id === draftInput.intakeId)}
          serverErrors={fieldErrors}
          onChange={(x) => {
            setFieldErrors({})
            setDraftInput({ ...draftInput, ...x })
          }}
          locked={locked}
          dirty={dirty}
          lockReason={lockReason}
          onUnlock={canUnlock ? () => changeStatus('DRAFT', 'Back to draft. You can edit the paper again.') : undefined}
          unlocking={setStatus.isPending}
        />
      )}
      {tab === 'subjects' && (
        <SubjectsTab paper={paper} input={draftInput} questions={questions} onChange={(sections) => setDraftInput({ ...draftInput, sections })} locked={locked} />
      )}
      {tab === 'candidates' && <CandidatesTab paper={paper} candidates={candidates} canManage={perms.canManage} canAdmin={perms.canPublishResults} />}
      {tab === 'marking' && <MarkingTab paper={paper} candidates={candidates} canMark={perms.canMark && paper.status === 'CLOSED'} />}
      {tab === 'results' && <ResultsTab paper={paper} candidates={candidates} unmarked={unmarked} onOpen={(appId) => navigate(`/admissions/applications/${appId}`)} />}

      {closing && (
        <Dialog
          title={paper.mode === 'CBT' ? 'Close the sitting?' : 'Start marking?'}
          icon="stop_circle"
          tone="amber"
          onClose={() => setClosing(false)}
          footer={
            <>
              <button type="button" className={btn.secondary} onClick={() => setClosing(false)}>
                Cancel
              </button>
              <button
                type="button"
                className={btn.warn}
                disabled={setStatus.isPending}
                onClick={() =>
                  changeStatus('CLOSED', paper.mode === 'CBT' ? 'Sitting closed. Check the results, then publish them.' : 'Enter each candidate’s subject scores.', () => {
                    setClosing(false)
                    setTab('marking')
                  })
                }
              >
                {paper.mode === 'CBT' ? 'Close sitting' : 'Start marking'}
              </button>
            </>
          }
        >
          {paper.mode === 'CBT' ? (
            <p>Candidates still writing are submitted with the answers they have saved. Candidates who never started are marked absent. Nobody can sign in after this.</p>
          ) : (
            <p>The paper test has been written. Teachers can now enter each candidate's subject scores on the Marking tab.</p>
          )}
        </Dialog>
      )}

      {publishing && (
        <PublishDialog
          paper={paper}
          candidates={candidates}
          pending={publish.isPending}
          onClose={() => setPublishing(false)}
          onPublish={(confirm) =>
            publish.mutate(confirm, {
              onSuccess: () => {
                setPublishing(false)
                setTab('results')
                toast.success('Results published. Guardians are being emailed. Results are now final.')
              },
              onError: (e) => toast.error(errorText(e, 'Could not publish the results')),
            })
          }
        />
      )}
    </AdmissionsShell>
  )
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <Card className="px-4 py-3">
      <p className="text-[11px] text-slate-500 uppercase tracking-wide">{label}</p>
      <p className="font-semibold text-slate-900 text-sm mt-0.5">{value}</p>
    </Card>
  )
}

// ----------------------------------------------------------------------------
// Setup
// ----------------------------------------------------------------------------

function SetupTab({
  paper,
  input,
  onChange: set,
  locked,
  dirty,
  intake,
  intakes,
  serverErrors,
  lockReason,
  onUnlock,
  unlocking,
}: {
  lockReason: string | null
  /** Back to draft, when allowed */
  onUnlock?: () => void
  unlocking: boolean
  paper: TestPaper
  intake: Intake | undefined
  /** Intakes the paper can move to (while a draft): open, not legacy, admitting the paper's tier */
  intakes: Intake[]
  serverErrors: Record<string, string>
  input: SavePaperInput
  onChange: (x: Partial<SavePaperInput>) => void
  locked: boolean
  dirty: boolean
}) {
  return (
    <div className="grid lg:grid-cols-[1fr_320px] gap-6 items-start">
      <Card>
        <CardHeader icon="tune" title="Paper settings" subtitle={locked ? 'Locked' : 'Use “Save changes” when you are done.'} />
        {locked && lockReason && (
          <div className="mx-5 mt-4 rounded-lg bg-amber-50 px-4 py-3 flex flex-wrap items-center gap-3">
            <Icon name="lock" className="text-[18px] text-amber-700" />
            <p className="text-sm text-amber-900 flex-1 min-w-[220px]">{lockReason}</p>
            {onUnlock && (
              <button type="button" className={btn.secondary} disabled={unlocking} onClick={onUnlock}>
                <Icon name="undo" className="text-[16px]" /> {unlocking ? 'Moving…' : 'Back to draft to edit'}
              </button>
            )}
          </div>
        )}
        <div className="p-5 grid sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className={labelCls}>Intake</label>
            <select
              disabled={locked}
              value={input.intakeId}
              onChange={(e) => set({ intakeId: e.target.value })}
              className={inputCls}
            >
              {intakes
                .filter((i) => i.id === input.intakeId || (i.status !== 'CLOSED' && !i.legacy && i.sections.includes(input.section)))
                .map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name}
                  </option>
                ))}
            </select>
            <p className="mt-1 mb-3 text-xs text-slate-500">Only applicants of this intake can sit the paper. The name and allowed dates follow the intake.</p>
            <PaperLabelField label={input.label ?? ''} level={input.level} intake={intake} disabled={locked} onChange={(label) => set({ label })} error={serverErrors.label} />
          </div>
          <div>
            <label className={labelCls}>Class</label>
            <select disabled={locked} value={input.level} onChange={(e) => set({ level: e.target.value })} className={inputCls}>
              {CLASS_LEVELS[input.section].map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Mode</label>
            <select disabled={locked} value={input.mode} onChange={(e) => set({ mode: e.target.value as SavePaperInput['mode'] })} className={inputCls}>
              <option value="CBT">Computer-based (CBT)</option>
              <option value="PAPER">Paper</option>
            </select>
          </div>
          {input.mode === 'CBT' && (
            <>
              <div>
                <label className={labelCls}>Where candidates sit</label>
                <select disabled={locked} value={input.venue} onChange={(e) => set({ venue: e.target.value as SavePaperInput['venue'] })} className={inputCls}>
                  <option value="SCHOOL">At school, supervised (recommended)</option>
                  <option value="REMOTE">Remote, from home</option>
                </select>
              </div>
              {input.venue === 'SCHOOL' ? (
                <div>
                  <label className={labelCls}>Centre PIN for invigilators</label>
                  <p className={`${inputCls} font-mono tracking-widest bg-slate-50`}>{paper.invigilatorPin ?? '••••'}</p>
                  <p className="text-xs text-slate-500 mt-1">Set by the system. Only the Registrar and School Admin see it.</p>
                </div>
              ) : (
                <div className="text-xs text-amber-800 bg-amber-50 rounded-lg p-3 self-end">Remote tests are convenient but easier to cheat in. Tab switches are logged for review.</div>
              )}
            </>
          )}
          {locked ? (
            <div>
              <label className={labelCls}>Date</label>
              <input type="date" disabled value={input.testDate} className={inputCls} />
            </div>
          ) : (
            <PaperDateField value={input.testDate} intake={intake} onChange={(testDate) => set({ testDate })} showError={false} serverError={serverErrors.testDate} />
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Start</label>
              <input type="time" disabled={locked} value={input.startTime} onChange={(e) => set({ startTime: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Minutes</label>
              <input type="number" min={10} max={300} disabled={locked} value={input.durationMinutes} onChange={(e) => set({ durationMinutes: Number(e.target.value) })} className={inputCls} />
            </div>
          </div>
          <div>
            <label className={labelCls}>Pass mark (% of total score)</label>
            <input type="number" min={1} max={100} disabled={locked} value={input.passMark} onChange={(e) => set({ passMark: Number(e.target.value) })} className={inputCls} />
            <p className="text-xs text-slate-500 mt-1">Only the total counts. There is no minimum per subject.</p>
          </div>
          {input.mode === 'CBT' && (
            <label className="flex items-start gap-2 text-sm self-center cursor-pointer">
              <input type="checkbox" disabled={locked} checked={input.shuffle} onChange={(e) => set({ shuffle: e.target.checked })} className="w-4 h-4 mt-0.5 accent-blue-600" />
              <span>
                <span className="font-semibold text-slate-900">Shuffle question order</span>
                <span className="block text-xs text-slate-500">Neighbouring candidates see questions in a different order.</span>
              </span>
            </label>
          )}
          <div className="sm:col-span-2">
            <label className={labelCls}>Instructions shown to candidates</label>
            <textarea rows={3} disabled={locked} value={input.instructions ?? ''} onChange={(e) => set({ instructions: e.target.value })} className={inputCls} />
          </div>
        </div>
      </Card>
      <Card>
        <CardHeader icon="checklist" title="Ready to schedule?" />
        <div className="p-5 text-sm">
          {paper.status !== 'DRAFT' ? (
            <p className="text-slate-600">This paper is scheduled; its settings and questions are locked so every candidate writes the same test.</p>
          ) : (
            <>
              {dirty && <p className="text-blue-800 mb-3">Save your changes to re-check the paper.</p>}
              {paper.problems.length ? (
                <ul className="flex flex-col gap-2">
                  {paper.problems.map((p) => (
                    <li key={p} className="flex gap-2 text-amber-800">
                      <Icon name="error" className="text-[16px] mt-0.5" />
                      {p}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-green-700 flex gap-2">
                  <Icon name="check_circle" className="text-[18px]" />
                  All set. Use “Schedule paper” at the top.
                </p>
              )}
            </>
          )}
        </div>
      </Card>
    </div>
  )
}

// ----------------------------------------------------------------------------
// Subjects & questions
// ----------------------------------------------------------------------------

function SubjectsTab({
  paper,
  input,
  questions,
  onChange,
  locked,
}: {
  paper: TestPaper
  input: SavePaperInput
  questions: Question[]
  onChange: (sections: TestSection[]) => void
  locked: boolean
}) {
  const [picking, setPicking] = useState<TestSection | null>(null)
  const [adding, setAdding] = useState(false)
  const sections = input.sections
  const used = new Set(sections.map((s) => s.subject))
  const updateSection = (sec: TestSection) => onChange(sections.map((s) => (s.id === sec.id ? sec : s)))
  const removeSection = (id: string) => onChange(sections.filter((s) => s.id !== id))
  const addSection = (subject: string) => {
    onChange([...sections, { id: newSectionId(), subject, selection: 'FIXED', questionIds: [], randomCount: 5, marksEach: 2, paperMaxMarks: input.mode === 'PAPER' ? 20 : 0 }])
    setAdding(false)
  }

  return (
    <div className="flex flex-col gap-4">
      {sections.map((s) => {
        const max = sectionMax(input, s, questions)
        const bank = bankFor(questions, input, s.subject)
        return (
          <Card key={s.id}>
            <CardHeader
              icon="menu_book"
              title={subjectName(s.subject)}
              subtitle={`${max} marks${input.mode === 'CBT' ? ` · ${s.selection === 'FIXED' ? `${s.questionIds.length} chosen question${s.questionIds.length === 1 ? '' : 's'}` : `${s.randomCount} drawn at random per candidate`}` : ''}`}
              right={
                !locked && (
                  <button type="button" aria-label="Remove subject" className="text-slate-400 hover:text-red-600" onClick={() => removeSection(s.id)}>
                    <Icon name="delete" className="text-[20px]" />
                  </button>
                )
              }
            />
            <div className="p-5 text-sm flex flex-col gap-4">
              {input.mode === 'PAPER' ? (
                <div className="max-w-xs">
                  <label className={labelCls}>Maximum marks for this subject</label>
                  <input type="number" min={1} disabled={locked} value={s.paperMaxMarks} onChange={(e) => updateSection({ ...s, paperMaxMarks: Number(e.target.value) })} className={inputCls} />
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-2">
                    {(
                      [
                        ['FIXED', 'Choose questions'],
                        ['RANDOM', 'Draw at random from the bank'],
                      ] as const
                    ).map(([v, label]) => (
                      <button
                        key={v}
                        type="button"
                        disabled={locked}
                        onClick={() => updateSection({ ...s, selection: v })}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold ${s.selection === v ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'} disabled:opacity-60`}
                      >
                        {label}
                      </button>
                    ))}
                    <span className="text-xs text-slate-500 ml-auto">
                      {bank.length} approved {input.level} question{bank.length === 1 ? '' : 's'} in the bank
                    </span>
                  </div>
                  {s.selection === 'RANDOM' ? (
                    <div className="grid sm:grid-cols-3 gap-3 max-w-xl">
                      <div>
                        <label className={labelCls}>Questions per candidate</label>
                        <input type="number" min={1} max={bank.length} disabled={locked} value={s.randomCount} onChange={(e) => updateSection({ ...s, randomCount: Number(e.target.value) })} className={inputCls} />
                      </div>
                      <div>
                        <label className={labelCls}>Marks each</label>
                        <input type="number" min={1} disabled={locked} value={s.marksEach} onChange={(e) => updateSection({ ...s, marksEach: Number(e.target.value) })} className={inputCls} />
                      </div>
                      <p className="text-xs text-slate-500 self-end pb-2">Each candidate gets a different set of auto-marked questions; every question counts the same.</p>
                    </div>
                  ) : (
                    <>
                      {s.questionIds.length === 0 ? (
                        <p className="text-slate-500">No questions chosen yet.</p>
                      ) : (
                        <ol className="flex flex-col gap-2">
                          {s.questionIds.map((qid, i) => {
                            const q = questions.find((x) => x.id === qid)
                            return (
                              <li key={qid} className="flex items-start gap-3 px-3 py-2 rounded-lg bg-slate-50">
                                <span className="text-xs font-bold text-slate-500 w-5 pt-0.5">{i + 1}.</span>
                                <span className="flex-1 text-slate-800">{q ? q.text : <span className="text-red-700">Question no longer in the bank</span>}</span>
                                {q && (
                                  <span className="text-xs text-slate-500 whitespace-nowrap">
                                    {QUESTION_TYPE_META[q.type].label} · {q.marks} mk
                                    {q.status !== 'APPROVED' && <span className="text-amber-700"> · {q.status.toLowerCase()}</span>}
                                    {q.level !== input.level && <span className="text-red-700"> · for {q.level ?? 'no class'}</span>}
                                  </span>
                                )}
                                {!locked && (
                                  <button type="button" aria-label="Remove question" className="text-slate-400 hover:text-red-600" onClick={() => updateSection({ ...s, questionIds: s.questionIds.filter((x) => x !== qid) })}>
                                    <Icon name="close" className="text-[16px]" />
                                  </button>
                                )}
                              </li>
                            )
                          })}
                        </ol>
                      )}
                      {!locked && (
                        <button type="button" className={`${btn.ghost} self-start`} onClick={() => setPicking(s)}>
                          <Icon name="library_add" className="text-[18px]" />
                          Choose from question bank
                        </button>
                      )}
                    </>
                  )}
                </>
              )}
            </div>
          </Card>
        )
      })}

      {!locked && (
        <button type="button" onClick={() => setAdding(true)} className="rounded-xl border-2 border-dashed border-slate-300 py-5 text-sm font-semibold text-slate-600 hover:border-blue-600 hover:text-blue-700 flex items-center justify-center gap-2">
          <Icon name="add" className="text-[20px]" />
          Add subject
        </button>
      )}
      {sections.length === 0 && locked && (
        <Card>
          <EmptyState icon="menu_book" title="No subjects" />
        </Card>
      )}

      {adding && (
        <Dialog title="Add subject" icon="menu_book" onClose={() => setAdding(false)} footer={<button className={btn.secondary} onClick={() => setAdding(false)}>Cancel</button>}>
          <div className="grid grid-cols-2 gap-2">
            {ADMISSION_SUBJECTS.filter((s) => !used.has(s.code)).map((s) => (
              <button key={s.code} type="button" onClick={() => addSection(s.code)} className="p-3 rounded-lg ring-1 ring-slate-200 hover:ring-blue-600 text-left">
                <p className="font-semibold text-slate-900">{s.name}</p>
                {input.mode === 'CBT' && <p className="text-xs text-slate-500">{bankFor(questions, input, s.code).length} approved {input.level} questions</p>}
              </button>
            ))}
          </div>
        </Dialog>
      )}

      {picking && (
        <PickQuestions
          paper={paper}
          section={picking}
          bank={bankFor(questions, input, picking.subject)}
          level={input.level}
          onClose={() => setPicking(null)}
          onSave={(ids) => {
            updateSection({ ...picking, questionIds: ids })
            setPicking(null)
          }}
        />
      )}
    </div>
  )
}

function PickQuestions({
  paper,
  section,
  bank,
  level,
  onClose,
  onSave,
}: {
  paper: TestPaper
  section: TestSection
  bank: Question[]
  level: string
  onClose: () => void
  onSave: (ids: string[]) => void
}) {
  // Keep only picks that still fit this class (e.g. after the paper's class was changed)
  const [ids, setIds] = useState<string[]>(section.questionIds.filter((id) => bank.some((q) => q.id === id)))
  const [search, setSearch] = useState('')
  const marks = ids.reduce((t, id) => t + (bank.find((q) => q.id === id)?.marks ?? 0), 0)
  const shown = bank.filter((q) => !search.trim() || q.text.toLowerCase().includes(search.trim().toLowerCase()))
  const pager = usePagination(shown, { pageSize: 10, resetOn: [search] })
  return (
    <Dialog
      title={`${subjectName(section.subject)} · choose questions`}
      icon="library_add"
      wide
      onClose={onClose}
      footer={
        <>
          <span className="text-xs text-slate-500 mr-auto">
            {ids.length} chosen · {marks} marks
          </span>
          <button type="button" className={btn.secondary} onClick={onClose}>
            Cancel
          </button>
          <button type="button" className={btn.primary} onClick={() => onSave(ids)}>
            Use these questions
          </button>
        </>
      }
    >
      <p className="text-xs text-slate-500">
        Approved {level} questions ({SECTION_LABEL[paper.section]}) from the tenant bank. Questions for other classes are not shown.
      </p>
      {bank.length > 8 && <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search questions" className={inputCls} />}
      {bank.length === 0 ? (
        <EmptyState icon="quiz" title={`No approved ${level} questions for this subject`} body={`Add or import ${level} questions in the question bank first.`} />
      ) : (
        <ul className="flex flex-col gap-2">
          {pager.pageRows.map((q) => (
            <li key={q.id}>
              <label className={`flex items-start gap-3 p-3 rounded-lg ring-1 cursor-pointer ${ids.includes(q.id) ? 'ring-blue-600 bg-blue-50/50' : 'ring-slate-200 hover:bg-slate-50'}`}>
                <input type="checkbox" checked={ids.includes(q.id)} onChange={(e) => setIds(e.target.checked ? [...ids, q.id] : ids.filter((x) => x !== q.id))} className="w-4 h-4 mt-0.5 accent-blue-600" />
                <span className="flex-1">
                  <span className="block text-slate-900">{q.text}</span>
                  <span className="block text-xs text-slate-500 mt-0.5">
                    {QUESTION_TYPE_META[q.type].label} · {q.marks} marks · {q.difficulty.toLowerCase()} · answer: {correctAnswerOf(q)}
                  </span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      )}
      <TablePager pager={pager} noun="questions" inset={false} />
    </Dialog>
  )
}

// ----------------------------------------------------------------------------
// Candidates
// ----------------------------------------------------------------------------

function CandidatesTab({ paper, candidates, canManage, canAdmin }: { paper: TestPaper; candidates: Candidate[]; canManage: boolean; canAdmin: boolean }) {
  const navigate = useNavigate()
  const canAdd = canManage && paper.status === 'PUBLISHED'
  const { data: eligible = [] } = useEligible(paper.id, canAdd)
  // Applicants of this class at the entrance-test stage but in another intake: a paper only takes
  // its own intake's applicants, so say where they are instead of a silent empty list
  const { data: applications = [] } = useApplications()
  const { data: allIntakes = [] } = useIntakes()
  const elsewhere = applications.filter(
    (a) =>
      a.intakeId !== paper.intakeId &&
      a.status === 'IN_PROGRESS' &&
      a.stageType === 'ENTRANCE_TEST' &&
      a.section === paper.section &&
      a.level.toLowerCase() === paper.level.toLowerCase(),
  )
  const elsewhereText = (() => {
    if (!elsewhere.length) return null
    const byIntake = new Map<string, string[]>()
    for (const a of elsewhere) byIntake.set(a.intakeId, [...(byIntake.get(a.intakeId) ?? []), `${a.firstName} ${a.lastName}`])
    const parts = [...byIntake.entries()].map(([id, names]) => {
      const who = names.length > 3 ? `${names.slice(0, 3).join(', ')} and ${names.length - 3} more` : names.join(', ')
      return `${who} (${allIntakes.find((i) => i.id === id)?.name ?? 'another intake'})`
    })
    return `${paper.level} applicants at the entrance-test stage in another intake: ${parts.join('; ')}. A paper only takes applicants from its own intake. Move this paper back to draft and change its intake, or create a paper in theirs.`
  })()
  const markAbsent = useMarkAbsent(paper.id)
  const resend = useResendSlip(paper.id)
  const [adding, setAdding] = useState(false)
  const [reveal, setReveal] = useState<Record<string, boolean>>({})
  const [moving, setMoving] = useState<{ c: Candidate; mode: RescheduleMode } | null>(null)
  const pager = usePagination(candidates, { pageSize: 20 })
  const open = paper.status !== 'RESULTS_PUBLISHED'
  const slips = candidates.some((c) => c.sitting.status === 'SCHEDULED' || c.sitting.status === 'IN_PROGRESS')

  const statusText = (c: Candidate) => {
    const s = c.sitting
    if (s.status === 'IN_PROGRESS') return <Pill cls="bg-amber-100 text-amber-800">Writing{s.startedAt ? ` · since ${fmtDateTime(s.startedAt)}` : ''}</Pill>
    if (s.status === 'SUBMITTED')
      return (
        <Pill cls="bg-green-100 text-green-700">
          {s.autoSubmitted ? 'Auto-submitted' : 'Submitted'} {s.submittedAt ? fmtDateTime(s.submittedAt) : ''}
        </Pill>
      )
    if (s.status === 'ABSENT') return <Pill cls="bg-slate-200 text-slate-700">Absent</Pill>
    return <Pill cls="bg-blue-100 text-blue-700">Scheduled</Pill>
  }

  return (
    <Card>
      <CardHeader
        icon="groups"
        title="Candidates"
        subtitle={paper.status === 'DRAFT' ? 'Schedule the paper first, then add candidates.' : 'Each candidate gets a candidate number and one-time access code by email.'}
        right={
          <div className="flex items-center gap-2">
            {slips && (
              <button type="button" className={btn.ghost} title="Opens every candidate's exam slip, one per page" onClick={() => window.open(`/admissions/tests/${paper.id}/print/slips`, '_blank')}>
                <Icon name="print" className="text-[18px]" />
                Print slips
              </button>
            )}
            {canAdd && (
              <button
                type="button"
                className={btn.primary}
                onClick={() => setAdding(true)}
                disabled={eligible.length === 0}
                title={eligible.length === 0 ? elsewhereText ?? `No ${paper.level} applicant of this intake is at the entrance-test stage yet.` : undefined}
              >
                <Icon name="group_add" className="text-[18px]" />
                Add candidates {eligible.length > 0 && `(${eligible.length} waiting)`}
              </button>
            )}
          </div>
        }
      />
      {candidates.length === 0 ? (
        <EmptyState
          icon="groups"
          title="No candidates yet"
          body={
            eligible.length
              ? `${eligible.length} applicant(s) at the entrance-test stage can be added.`
              : elsewhereText ?? `${paper.level} applicants of this intake appear here once they reach the entrance-test stage.`
          }
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wide bg-slate-50">
                <th className="px-5 py-3">Candidate</th>
                <th className="px-5 py-3">Candidate no.</th>
                {paper.mode === 'CBT' && <th className="px-5 py-3">Access code</th>}
                <th className="px-5 py-3">Status</th>
                {paper.mode === 'CBT' && <th className="px-5 py-3">Tab switches</th>}
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pager.pageRows.map((c) => (
                <tr key={c.applicationId}>
                  <td className="px-5 py-3">
                    <button type="button" className="font-semibold text-slate-900 hover:text-blue-700" onClick={() => navigate(`/admissions/applications/${c.applicationId}`)}>
                      {fullName(c)}
                    </button>
                    <p className="text-xs text-slate-500">
                      {c.ref}
                      {c.sitting.previousAttempts.length > 0 && (
                        <span className="ml-1.5 text-amber-700" title={c.sitting.previousAttempts.map((p) => `${p.paperName}: ${p.reason}`).join('\n')}>
                          · {c.sitting.previousAttempts[c.sitting.previousAttempts.length - 1].kind === 'RESIT' ? 'resit' : 'new date'}
                        </span>
                      )}
                    </p>
                  </td>
                  <td className="px-5 py-3 font-mono">{c.sitting.candidateNo}</td>
                  {paper.mode === 'CBT' && (
                    <td className="px-5 py-3">
                      {c.sitting.accessCode ? (
                        <button type="button" className="font-mono text-blue-700" onClick={() => setReveal({ ...reveal, [c.applicationId]: !reveal[c.applicationId] })}>
                          {reveal[c.applicationId] ? c.sitting.accessCode : '••••••••'}
                        </button>
                      ) : (
                        <span className="text-slate-400">Hidden</span>
                      )}
                    </td>
                  )}
                  <td className="px-5 py-3">{statusText(c)}</td>
                  {paper.mode === 'CBT' && (
                    <td className="px-5 py-3">
                      {c.sitting.tabSwitches > 0 ? <Pill cls="bg-red-100 text-red-700">{c.sitting.tabSwitches}</Pill> : <span className="text-slate-400">0</span>}
                    </td>
                  )}
                  <td className="px-5 py-3 text-right whitespace-nowrap">
                    {canManage && paper.mode === 'CBT' && (c.sitting.status === 'SCHEDULED' || c.sitting.status === 'IN_PROGRESS') && (
                      <button
                        type="button"
                        className={btn.ghost}
                        disabled={resend.isPending}
                        title="Emails a new slip. The old access code stops working."
                        onClick={() =>
                          resend.mutate(c.applicationId, {
                            onSuccess: () => toast.success('New exam slip emailed'),
                            onError: (e) => toast.error(errorText(e)),
                          })
                        }
                      >
                        Resend slip
                      </button>
                    )}
                    {canManage && c.sitting.status === 'SCHEDULED' && paper.status !== 'RESULTS_PUBLISHED' && (
                      <button
                        type="button"
                        className={btn.ghost}
                        disabled={markAbsent.isPending}
                        onClick={() =>
                          markAbsent.mutate(c.applicationId, {
                            onSuccess: () => toast.success(`${formatPersonName(c.firstName)} marked absent`),
                            onError: (e) => toast.error(errorText(e)),
                          })
                        }
                      >
                        Mark absent
                      </button>
                    )}
                    {canManage && open && (c.sitting.status === 'SCHEDULED' || c.sitting.status === 'ABSENT') && (
                      <button type="button" className={btn.ghost} title="Move to another scheduled paper" onClick={() => setMoving({ c, mode: 'reschedule' })}>
                        New date
                      </button>
                    )}
                    {canAdmin && open && c.sitting.status === 'SUBMITTED' && (
                      <button type="button" className={btn.ghost} title="School Admin: for a power or network failure" onClick={() => setMoving({ c, mode: 'resit' })}>
                        Allow resit
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <TablePager pager={pager} noun="candidates" />
      {adding && <AddCandidates paper={paper} eligible={eligible} onClose={() => setAdding(false)} />}
      {moving && (
        <RescheduleDialog
          a={{ id: moving.c.applicationId, firstName: moving.c.firstName, lastName: moving.c.lastName, intakeId: paper.intakeId, section: paper.section, level: paper.level }}
          fromPaperId={paper.id}
          mode={moving.mode}
          onClose={() => setMoving(null)}
        />
      )}
    </Card>
  )
}

function AddCandidates({ paper, eligible, onClose }: { paper: TestPaper; eligible: Application[]; onClose: () => void }) {
  const [ids, setIds] = useState<string[]>(eligible.map((a) => a.id))
  const pager = usePagination(eligible, { pageSize: 10 })
  const schedule = useScheduleCandidates(paper.id)
  return (
    <Dialog
      title="Add candidates"
      icon="group_add"
      onClose={onClose}
      footer={
        <>
          <button type="button" className={btn.secondary} onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className={btn.primary}
            disabled={ids.length === 0 || schedule.isPending}
            onClick={() =>
              schedule.mutate(ids, {
                onSuccess: () => {
                  toast.success(`${ids.length} candidate${ids.length === 1 ? '' : 's'} scheduled. Exam slips are emailed to guardians.`)
                  onClose()
                },
                onError: (e) => toast.error(errorText(e, 'Could not schedule the candidates')),
              })
            }
          >
            {schedule.isPending ? 'Scheduling…' : `Schedule ${ids.length} & email slips`}
          </button>
        </>
      }
    >
      <p className="text-xs text-slate-500">Applicants for {paper.level} at the entrance-test stage who are not yet scheduled.</p>
      <ul className="flex flex-col gap-2">
        {pager.pageRows.map((a) => (
          <li key={a.id}>
            <label className="flex items-center gap-3 p-3 rounded-lg ring-1 ring-slate-200 cursor-pointer hover:bg-slate-50">
              <input type="checkbox" checked={ids.includes(a.id)} onChange={(e) => setIds(e.target.checked ? [...ids, a.id] : ids.filter((x) => x !== a.id))} className="w-4 h-4 accent-blue-600" />
              <span className="flex-1">
                <span className="font-semibold text-slate-900">{fullName(a)}</span>
                <span className="block text-xs text-slate-500">
                  {a.ref} · guardian {a.guardian.email}
                </span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      <TablePager pager={pager} noun="applicants" inset={false} />
    </Dialog>
  )
}

// ----------------------------------------------------------------------------
// Marking
// ----------------------------------------------------------------------------

/** A score box that saves when it loses focus (not on every keystroke). */
function ScoreCell({ value, max, disabled, label, onSave }: { value: number | undefined; max: number; disabled: boolean; label: string; onSave: (v: number | null) => void }) {
  const [text, setText] = useState(value === undefined ? '' : String(value))
  useEffect(() => setText(value === undefined ? '' : String(value)), [value])
  const n = text === '' ? null : Number(text)
  const bad = n !== null && (!Number.isInteger(n) || n < 0 || n > max)
  return (
    <input
      type="number"
      min={0}
      max={max}
      disabled={disabled}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => {
        if (bad) return
        if ((n ?? undefined) !== value) onSave(n)
      }}
      onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
      className={`${inputCls} w-24 ${bad ? 'ring-2 ring-red-500' : ''} ${text === '' ? 'bg-amber-50' : ''}`}
      aria-label={label}
      title={bad ? `Enter a whole number from 0 to ${max}` : undefined}
    />
  )
}

function MarkingTab({ paper, candidates, canMark }: { paper: TestPaper; candidates: Candidate[]; canMark: boolean }) {
  const setScore = useSetPaperScore(paper.id)
  const present = candidates.filter((c) => c.sitting.status !== 'ABSENT')
  const final = paper.status === 'RESULTS_PUBLISHED'
  const submitted = present.filter((c) => c.sitting.status === 'SUBMITTED')
  const presentPager = usePagination(present, { pageSize: 20 })
  const submittedPager = usePagination(submitted, { pageSize: 20 })

  if (paper.status === 'DRAFT' || paper.status === 'PUBLISHED' || paper.status === 'IN_PROGRESS') {
    return (
      <Card>
        <EmptyState
          icon="rate_review"
          title="Marking starts after the test"
          body={paper.mode === 'CBT' ? 'Close the sitting when the test is over. Every question is marked automatically.' : 'When the paper test is written, use “Test written · start marking”.'}
        />
      </Card>
    )
  }

  if (paper.mode === 'PAPER') {
    return (
      <Card>
        <CardHeader icon="edit_document" title="Enter subject scores" subtitle={final ? 'Results are final.' : 'Each score saves when you leave the box. Subjects add up to the total.'} />
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wide bg-slate-50">
                <th className="px-5 py-3">Candidate</th>
                {paper.sections.map((s) => (
                  <th key={s.id} className="px-3 py-3">
                    {subjectName(s.subject)} <span className="font-normal normal-case">/ {s.paperMaxMarks}</span>
                  </th>
                ))}
                <th className="px-5 py-3 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {presentPager.pageRows.map((c) => {
                const sc = c.sitting.score
                return (
                  <tr key={c.applicationId}>
                    <td className="px-5 py-3">
                      <p className="font-semibold text-slate-900">{fullName(c)}</p>
                      <p className="text-xs text-slate-500 font-mono">{c.sitting.candidateNo}</p>
                    </td>
                    {paper.sections.map((s) => (
                      <td key={s.id} className="px-3 py-3">
                        <ScoreCell
                          value={c.sitting.paperScores[s.id]}
                          max={s.paperMaxMarks}
                          disabled={!canMark}
                          label={`${subjectName(s.subject)} score for ${fullName(c)}`}
                          onSave={(score) =>
                            setScore.mutate({ applicationId: c.applicationId, sectionId: s.id, score }, { onError: (e) => toast.error(errorText(e, 'Score not saved')) })
                          }
                        />
                      </td>
                    ))}
                    <td className="px-5 py-3 text-right font-semibold tabular-nums">
                      {sc ? `${sc.total} / ${sc.max}` : '—'}
                      <p className="text-xs font-normal text-slate-500">{!sc || sc.pending ? 'incomplete' : `${sc.pct}%`}</p>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {present.length === 0 && <EmptyState icon="rate_review" title="No candidates to mark" />}
        <TablePager pager={presentPager} noun="candidates" />
      </Card>
    )
  }

  // CBT: every question is objective (choice or true/false), so marking is automatic
  return (
    <Card>
      <CardHeader icon="auto_awesome" title="Marked automatically" subtitle="Every question on this paper is objective or true/false, so there is nothing to mark by hand." />
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wide bg-slate-50">
              <th className="px-5 py-3">Candidate no.</th>
              {paper.sections.map((s) => (
                <th key={s.id} className="px-3 py-3">
                  {subjectName(s.subject)}
                </th>
              ))}
              <th className="px-5 py-3 text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {submittedPager.pageRows.map((c) => {
              const sc = c.sitting.score
              return (
                <tr key={c.applicationId}>
                  <td className="px-5 py-3 font-mono">{c.sitting.candidateNo}</td>
                  {paper.sections.map((s) => {
                    const b = sc?.bySection.find((x) => x.sectionId === s.id)
                    return (
                      <td key={s.id} className="px-3 py-3 tabular-nums">
                        {b ? `${b.score}/${b.max}` : '—'}
                      </td>
                    )
                  })}
                  <td className="px-5 py-3 text-right font-semibold tabular-nums">{sc ? `${sc.total}/${sc.max} · ${sc.pct}%` : '—'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {submitted.length === 0 && <EmptyState icon="rate_review" title="No submitted tests" />}
      <TablePager pager={submittedPager} noun="tests" />
    </Card>
  )
}

// ----------------------------------------------------------------------------
// Results
// ----------------------------------------------------------------------------

function ResultsTab({ paper, candidates, unmarked, onOpen }: { paper: TestPaper; candidates: Candidate[]; unmarked: number; onOpen: (applicationId: string) => void }) {
  const final = paper.status === 'RESULTS_PUBLISHED'
  const pctOf = (c: Candidate) => (final ? c.result?.pct : c.sitting.status === 'ABSENT' ? undefined : c.sitting.score?.pct) ?? -1
  const sorted = [...candidates].sort((x, y) => pctOf(y) - pctOf(x))
  const pager = usePagination(sorted, { pageSize: 20 })
  if (paper.status === 'DRAFT' || paper.status === 'PUBLISHED' || paper.status === 'IN_PROGRESS') {
    return (
      <Card>
        <EmptyState icon="workspace_premium" title="No results yet" body="Results appear once the test is written and marked." />
      </Card>
    )
  }
  const passOf = (c: Candidate) => {
    if (final) return c.result?.passed
    const sc = c.sitting.score
    if (c.sitting.status === 'ABSENT' || !sc || sc.pending) return undefined
    return sc.pct >= paper.passMark
  }
  const passCount = candidates.filter((c) => passOf(c) === true).length

  return (
    <Card>
      <CardHeader
        icon="workspace_premium"
        title={final ? 'Final results' : 'Provisional results'}
        subtitle={
          final
            ? `${passCount} of ${candidates.length} passed (pass mark ${paper.passMark}%).`
            : unmarked
              ? `${unmarked} candidate(s) still need marking before results can be published.`
              : `Ready to publish: ${passCount} of ${candidates.length} would pass.`
        }
        right={
          final ? (
            <Pill cls="bg-green-100 text-green-700">
              <Icon name="lock" className="text-[12px]" />
              Final
            </Pill>
          ) : (
            <Pill cls="bg-amber-100 text-amber-800">Not published</Pill>
          )
        }
      />
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wide bg-slate-50">
              <th className="px-5 py-3">#</th>
              <th className="px-5 py-3">Candidate</th>
              {paper.sections.map((s) => (
                <th key={s.id} className="px-3 py-3">
                  {subjectName(s.subject)}
                </th>
              ))}
              <th className="px-5 py-3 text-right">Total</th>
              <th className="px-5 py-3">Outcome</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {pager.pageRows.map((c, i) => {
              const absent = c.sitting.status === 'ABSENT'
              const sc = absent ? null : c.sitting.score
              const pass = passOf(c)
              return (
                <tr key={c.applicationId} className="hover:bg-slate-50 cursor-pointer" onClick={() => onOpen(c.applicationId)}>
                  <td className="px-5 py-3 text-slate-400">{sc ? pager.first + i : '—'}</td>
                  <td className="px-5 py-3">
                    <p className="font-semibold text-slate-900">{fullName(c)}</p>
                    <p className="text-xs text-slate-500 font-mono">{c.sitting.candidateNo}</p>
                  </td>
                  {paper.sections.map((s) => {
                    const b = sc?.bySection.find((x) => x.sectionId === s.id)
                    return (
                      <td key={s.id} className="px-3 py-3 tabular-nums">
                        {b ? (
                          <>
                            {b.score}/{b.max}
                            {b.pending && <span className="block text-[11px] text-amber-700">marking</span>}
                          </>
                        ) : (
                          '—'
                        )}
                      </td>
                    )
                  })}
                  <td className="px-5 py-3 text-right font-semibold tabular-nums">
                    {final && c.result ? `${c.result.total}/${c.result.max} · ${c.result.pct}%` : sc ? `${sc.total}/${sc.max} · ${sc.pct}%` : 'Absent'}
                  </td>
                  <td className="px-5 py-3">
                    {pass === undefined ? (
                      <span className="text-xs text-slate-400">{absent ? 'Not admitted' : 'Pending'}</span>
                    ) : (
                      <Pill cls={pass ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}>{pass ? 'Pass' : 'Fail'}</Pill>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <TablePager pager={pager} noun="candidates" />
    </Card>
  )
}

function PublishDialog({
  paper,
  candidates,
  pending,
  onClose,
  onPublish,
}: {
  paper: TestPaper
  candidates: Candidate[]
  pending: boolean
  onClose: () => void
  onPublish: (confirm: string) => void
}) {
  const [confirm, setConfirm] = useState('')
  const present = candidates.filter((c) => c.sitting.status !== 'ABSENT' && c.sitting.score)
  const pass = present.filter((c) => c.sitting.score!.pct >= paper.passMark).length
  const fail = present.length - pass
  const absent = candidates.filter((c) => c.sitting.status === 'ABSENT').length
  return (
    <Dialog
      title="Publish final results"
      icon="lock"
      tone="amber"
      onClose={onClose}
      footer={
        <>
          <button type="button" className={btn.secondary} onClick={onClose}>
            Cancel
          </button>
          <button type="button" className={btn.warn} disabled={confirm.trim().toUpperCase() !== 'PUBLISH' || pending} onClick={() => onPublish(confirm.trim().toUpperCase())}>
            <Icon name="lock" className="text-[18px]" />
            {pending ? 'Publishing…' : 'Publish results'}
          </button>
        </>
      }
    >
      <p className="font-semibold text-slate-900">Results are final once published. Nobody, including the School Admin, can change them afterwards.</p>
      <div className="grid grid-cols-3 gap-3 text-center">
        <div className="rounded-lg bg-green-50 p-3">
          <p className="text-2xl font-bold text-green-700">{pass}</p>
          <p className="text-xs text-green-800">Pass → next stage</p>
        </div>
        <div className="rounded-lg bg-red-50 p-3">
          <p className="text-2xl font-bold text-red-700">{fail}</p>
          <p className="text-xs text-red-800">Fail → not admitted</p>
        </div>
        <div className="rounded-lg bg-slate-100 p-3">
          <p className="text-2xl font-bold text-slate-700">{absent}</p>
          <p className="text-xs text-slate-600">Absent → not admitted</p>
        </div>
      </div>
      <p>Every guardian is emailed the result. Pass or fail is decided on the total score against the pass mark of {paper.passMark}%.</p>
      <div>
        <label className={labelCls}>Type PUBLISH to confirm</label>
        <input value={confirm} onChange={(e) => setConfirm(e.target.value)} className={`${inputCls} font-mono`} />
      </div>
    </Dialog>
  )
}
