// ============================================================================
// ADMISSIONS - ENTRANCE TEST PAPERS
// ============================================================================
// Every entrance test the school runs, by intake. A paper is either written
// on paper (teachers enter subject scores) or on school computers (CBT, built
// from the tenant question bank and marked automatically). Pass or fail is
// decided on the total score against the pass mark; published results are final.
// Data: /api/v1/admissions/papers.
// ============================================================================

import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { TablePager, usePagination } from '@/components/table/TablePager'
import toast from 'react-hot-toast'
import { useAuth } from '@/store'
import { useIntakes, usePapers, useSavePaper } from '@/hooks/use-admissions'
import { AdmissionsShell, Card, Dialog, EmptyState, FieldError, Icon, PaperStatusPill, Pill, Req, Stat, btn, inputCls, labelCls } from '@/components/admissions/ui'
import { CLASS_LEVELS, SECTION_LABEL, admissionsPermissions, errorText, fmtDate, paperDateRules, paperLabelError, shortTime, type Intake, type SavePaperInput, type TestPaper } from '@/lib/admissions/meta'
import { PaperDateField, PaperLabelField } from '@/components/admissions/PaperFields'
import type { SchoolSection } from '@/types/class-arm'

export default function EntranceTestsPage() {
  const { data: papers = [], isLoading, error } = usePapers()
  const { data: intakes = [] } = useIntakes()
  const navigate = useNavigate()
  const { user } = useAuth()
  const perms = admissionsPermissions(user?.roleName)
  const [creating, setCreating] = useState(false)

  return (
    <AdmissionsShell
      title="Entrance Tests"
      subtitle="Test papers for each intake. Candidates write them on paper or on school computers; the total score against the pass mark decides who is admitted."
      crumbs={[{ label: 'Admissions', to: '/admissions-enrollment' }, { label: 'Entrance tests' }]}
      actions={
        <>
          <a href="/exam" target="_blank" rel="noreferrer" className={btn.secondary}>
            <span className="flex items-center gap-2">
              <Icon name="open_in_new" className="text-[18px]" />
              Exam page
            </span>
          </a>
          <button type="button" className={btn.secondary} onClick={() => navigate('/admissions/question-bank')}>
            <span className="flex items-center gap-2">
              <Icon name="library_books" className="text-[18px]" />
              Question bank
            </span>
          </button>
          {perms.canBuildPapers && (
            <button type="button" className={btn.primary} onClick={() => setCreating(true)}>
              <Icon name="add" className="text-[18px]" />
              New test paper
            </button>
          )}
        </>
      }
    >
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Stat icon="quiz" label="Test papers" value={papers.length} />
        <Stat icon="event" label="Upcoming" value={papers.filter((p) => p.status === 'PUBLISHED').length} tone="amber" />
        <Stat icon="rate_review" label="Awaiting results" value={papers.filter((p) => p.status === 'CLOSED').length} tone="blue" />
        <Stat icon="lock" label="Results final" value={papers.filter((p) => p.status === 'RESULTS_PUBLISHED').length} tone="teal" />
      </div>

      {intakes.map((intake) => {
        const intakePapers = papers.filter((p) => p.intakeId === intake.id)
        return intakePapers.length ? (
          <IntakePapers key={intake.id} intake={intake} papers={intakePapers} onOpen={(id) => navigate(`/admissions/tests/${id}`)} />
        ) : null
      })}
      {(isLoading || error || papers.length === 0) && (
        <Card>
          <EmptyState
            icon={error ? 'error' : 'quiz'}
            title={error ? 'Could not load test papers' : isLoading ? 'Loading test papers…' : 'No test papers yet'}
            body={error ? errorText(error) : isLoading ? undefined : 'Create a test paper for an intake to start scheduling candidates.'}
          />
        </Card>
      )}

      {creating && (
        <NewPaperDialog
          intakes={intakes}
          onClose={() => setCreating(false)}
          onCreated={(id) => {
            toast.success('Test paper created as a draft. Add subjects and questions next.')
            navigate(`/admissions/tests/${id}`)
          }}
        />
      )}
    </AdmissionsShell>
  )
}

function NewPaperDialog({ intakes: all, onClose, onCreated }: { intakes: Intake[]; onClose: () => void; onCreated: (id: string) => void }) {
  // Papers go in an intake still running, never a legacy (imported) one
  const intakes = all.filter((i) => i.status !== 'CLOSED' && !i.legacy)
  const save = useSavePaper()
  const [p, setP] = useState<SavePaperInput>({
    intakeId: intakes[0]?.id ?? '',
    label: '',
    section: intakes[0]?.sections[0] ?? 'PRIMARY',
    level: '',
    mode: 'CBT',
    venue: 'SCHOOL',
    testDate: '',
    startTime: '09:00',
    durationMinutes: 45,
    instructions: 'Answer every question. Your answers are saved automatically. Do not leave this page during the test.',
    passMark: 50,
    shuffle: true,
    sections: [],
  })
  const [tried, setTried] = useState(false)
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({})
  const set = (x: Partial<SavePaperInput>) => {
    setServerErrors({})
    setP((o) => ({ ...o, ...x }))
  }
  const intake = all.find((i) => i.id === p.intakeId)

  const errors: Record<string, string> = {}
  if (!p.intakeId) errors.intake = 'Select the intake'
  const labelError = paperLabelError(p.label ?? '', p.level, intake)
  if (labelError) errors.label = labelError
  if (!p.level) errors.level = 'Select the class'
  const dateError = paperDateRules(intake).error(p.testDate)
  if (dateError) errors.date = dateError
  if (!p.startTime) errors.time = 'Enter the start time'
  if (!(p.durationMinutes >= 10 && p.durationMinutes <= 300)) errors.duration = 'Between 10 and 300 minutes'
  if (!(p.passMark > 0 && p.passMark <= 100)) errors.passMark = 'Between 1 and 100'
  const err = (k: string) => (tried ? errors[k] : undefined)

  return (
    <Dialog
      title="New test paper"
      icon="quiz"
      wide
      onClose={onClose}
      footer={
        <>
          <button type="button" className={btn.secondary} onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className={btn.primary}
            disabled={save.isPending}
            onClick={() => {
              setTried(true)
              if (Object.keys(errors).length) return
              save.mutate(
                { input: { ...p, label: p.label?.trim() || null } },
                {
                  onSuccess: (created) => onCreated(created.id),
                  // Field problems go beside their fields; the global toast shows the message
                  onError: (e) => {
                    const details = (e as { details?: Record<string, string> } | null)?.details
                    if (details) setServerErrors(details)
                    else toast.error(errorText(e, 'Could not create the test paper'))
                  },
                },
              )
            }}
          >
            {save.isPending ? 'Creating…' : 'Create draft'}
          </button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={labelCls}>
            Intake <Req />
          </label>
          <select value={p.intakeId} onChange={(e) => set({ intakeId: e.target.value, section: all.find((i) => i.id === e.target.value)?.sections[0] ?? 'PRIMARY', level: '' })} className={inputCls}>
            {/* Legacy intakes hold imported records: no test papers */}
            {intakes.filter((i) => !i.legacy).map((i) => (
              <option key={i.id} value={i.id}>
                {i.name}
              </option>
            ))}
          </select>
          <FieldError msg={err('intake')} />
        </div>
        <PaperLabelField label={p.label ?? ''} level={p.level} intake={intake} onChange={(label) => set({ label })} error={serverErrors.label} />
        <div>
          <label className={labelCls}>
            Tier <Req />
          </label>
          <select value={p.section} onChange={(e) => set({ section: e.target.value as SchoolSection, level: '' })} className={inputCls}>
            {(intake?.sections ?? []).map((s) => (
              <option key={s} value={s}>
                {SECTION_LABEL[s]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelCls}>
            Class <Req />
          </label>
          <select value={p.level} onChange={(e) => set({ level: e.target.value })} className={inputCls}>
            <option value="">Select class</option>
            {CLASS_LEVELS[p.section].map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
          <FieldError msg={err('level')} />
        </div>
      </div>

      <div>
        <label className={labelCls}>How candidates write it</label>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ['CBT', 'computer', 'Computer-based (CBT)', 'Questions from the question bank, marked automatically.'],
              ['PAPER', 'edit_document', 'Paper', 'Written on paper; teachers enter each subject score.'],
            ] as const
          ).map(([m, icon, title, body]) => (
            <button key={m} type="button" onClick={() => set({ mode: m })} className={`text-left p-3 rounded-lg ring-1 ${p.mode === m ? 'ring-blue-600 bg-blue-50/50' : 'ring-slate-200 hover:bg-slate-50'}`}>
              <Icon name={icon} className="text-[20px] text-blue-700" />
              <p className="font-semibold text-slate-900 mt-1">{title}</p>
              <p className="text-xs text-slate-500">{body}</p>
            </button>
          ))}
        </div>
      </div>

      {p.mode === 'CBT' && (
        <div>
          <label className={labelCls}>Where candidates sit</label>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ['SCHOOL', 'apartment', 'At school, supervised', 'School computers. An invigilator enters the centre PIN to start each candidate. Recommended.'],
                ['REMOTE', 'home', 'Remote (from home)', 'Convenient, but harder to stop cheating. Tab switches are logged.'],
              ] as const
            ).map(([v, icon, title, body]) => (
              <button key={v} type="button" onClick={() => set({ venue: v })} className={`text-left p-3 rounded-lg ring-1 ${p.venue === v ? 'ring-blue-600 bg-blue-50/50' : 'ring-slate-200 hover:bg-slate-50'}`}>
                <Icon name={icon} className="text-[20px] text-blue-700" />
                <p className="font-semibold text-slate-900 mt-1">{title}</p>
                <p className="text-xs text-slate-500">{body}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-4 gap-3">
        <div className="col-span-2">
          <PaperDateField value={p.testDate} intake={intake} onChange={(testDate) => set({ testDate })} showError={tried} serverError={serverErrors.testDate} />
        </div>
        <div>
          <label className={labelCls}>Start</label>
          <input type="time" value={p.startTime} onChange={(e) => set({ startTime: e.target.value })} className={inputCls} />
          <FieldError msg={err('time')} />
        </div>
        <div>
          <label className={labelCls}>Minutes</label>
          <input type="number" min={10} max={300} value={p.durationMinutes} onChange={(e) => set({ durationMinutes: Number(e.target.value) })} className={inputCls} />
          <FieldError msg={err('duration')} />
        </div>
        <div className="col-span-2">
          <label className={labelCls}>
            Pass mark (% of total) <Req />
          </label>
          <input type="number" min={1} max={100} value={p.passMark} onChange={(e) => set({ passMark: Number(e.target.value) })} className={inputCls} />
          <FieldError msg={err('passMark')} />
        </div>
      </div>
    </Dialog>
  )
}

/** One intake's papers, paged. */
function IntakePapers({ intake, papers: intakePapers, onOpen }: { intake: Intake; papers: TestPaper[]; onOpen: (id: string) => void }) {
  const pager = usePagination(intakePapers, { pageSize: 10 })
  return (
    <Card>
      <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
        <h2 className="text-sm font-bold text-slate-900">{intake.name}</h2>
        <span className="text-xs text-slate-500">{intakePapers.length} paper{intakePapers.length === 1 ? '' : 's'}</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wide bg-slate-50">
              <th className="px-5 py-3">Paper</th>
              <th className="px-5 py-3">Mode</th>
              <th className="px-5 py-3">Date</th>
              <th className="px-5 py-3">Marks · pass</th>
              <th className="px-5 py-3">Candidates</th>
              <th className="px-5 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {pager.pageRows.map((p) => {
              return (
                <tr key={p.id} className="hover:bg-slate-50 cursor-pointer" onClick={() => onOpen(p.id)}>
                  <td className="px-5 py-3">
                    <p className="font-semibold text-slate-900">{p.name}</p>
                    <p className="text-xs text-slate-500">
                      {SECTION_LABEL[p.section]} · {p.level} · {p.sections.length} subject{p.sections.length === 1 ? '' : 's'}
                    </p>
                  </td>
                  <td className="px-5 py-3">
                    <Pill cls={p.mode === 'CBT' ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-700'}>
                      <Icon name={p.mode === 'CBT' ? 'computer' : 'edit_document'} className="text-[13px]" />
                      {p.mode === 'CBT' ? 'Computer-based' : 'Paper'}
                    </Pill>
                    {p.mode === 'CBT' && <p className="text-[11px] text-slate-500 mt-1">{p.venue === 'SCHOOL' ? 'At school, supervised' : 'Remote'}</p>}
                  </td>
                  <td className="px-5 py-3">
                    {fmtDate(p.testDate)}
                    <p className="text-xs text-slate-500">
                      {shortTime(p.startTime)} · {p.durationMinutes} min
                    </p>
                  </td>
                  <td className="px-5 py-3">
                    {p.maxMarks} marks
                    <p className="text-xs text-slate-500">pass {p.passMark}%</p>
                  </td>
                  <td className="px-5 py-3">
                    {p.candidates}
                  </td>
                  <td className="px-5 py-3">
                    <PaperStatusPill status={p.status} />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <TablePager pager={pager} noun="papers" />
    </Card>
  )
}
