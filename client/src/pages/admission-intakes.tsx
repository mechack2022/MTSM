// ============================================================================
// ADMISSIONS - INTAKES
// ============================================================================
// An intake is one admission round, e.g. "2027/2028 First Intake". It belongs
// to a session of the school's academic calendar and says which term applicants
// start in; applications close by the end of that term. It also sets the tiers
// it covers and, optionally, seats per class. Passed applicants wait for a seat
// on a waiting list ranked by score; freed seats can be offered automatically.
// A legacy intake holds records from before the system (any past session, no
// dates, seats or tests). Applicants and entrance test papers belong to an intake.
// Data: /api/v1/admissions/intakes and /intakes/seats; sessions from the calendar.
// ============================================================================

import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useAuth } from '@/store'
import { AdmissionsShell, Card, Dialog, EmptyState, FieldError, Icon, Pill, Req, btn, inputCls, labelCls } from '@/components/admissions/ui'
import { useApplications, useIntakeSeats, useIntakes, usePapers, useSaveIntake } from '@/hooks/use-admissions'
import { useAcademicSessions } from '@/hooks/use-academic-calendar'
import { useSchoolTiers } from '@/hooks/use-schools'
import { CLASS_LEVELS, SECTIONS, SECTION_LABEL, admissionsPermissions, errorText, fmtDate, type ClassSeats, type Intake, type IntakeInput } from '@/lib/admissions/meta'
import type { AcademicSession } from '@/types'

const STATUS_CLS: Record<Intake['status'], string> = { DRAFT: 'bg-slate-200 text-slate-700', OPEN: 'bg-green-100 text-green-700', CLOSED: 'bg-slate-100 text-slate-500' }

export default function AdmissionIntakesPage() {
  const { data: intakes = [], isLoading, error } = useIntakes()
  const { data: applications = [] } = useApplications()
  const { data: papers = [] } = usePapers()
  const { data: seatData = [] } = useIntakeSeats()
  const navigate = useNavigate()
  const { user } = useAuth()
  const perms = admissionsPermissions(user?.roleName)
  const [editing, setEditing] = useState<Intake | 'new' | null>(null)


  return (
    <AdmissionsShell
      title="Intakes"
      subtitle="Each intake is one admission round: the session it is for, the tiers it accepts and when applications open and close."
      crumbs={[{ label: 'Admissions', to: '/admissions-enrollment' }, { label: 'Intakes' }]}
      actions={
        perms.canManage && (
          <button type="button" className={btn.primary} onClick={() => setEditing('new')}>
            <Icon name="add" className="text-[18px]" />
            New intake
          </button>
        )
      }
    >
      {(isLoading || error || intakes.length === 0) && (
        <Card>
          <EmptyState
            icon={error ? 'error' : 'event_note'}
            title={error ? 'Could not load intakes' : isLoading ? 'Loading intakes…' : 'No intakes yet'}
            body={error ? errorText(error) : isLoading ? undefined : 'Create an intake to start registering applicants.'}
          />
        </Card>
      )}
      <div className="grid md:grid-cols-2 gap-4">
        {intakes.map((i) => {
          const apps = applications.filter((a) => a.intakeId === i.id)
          const intakePapers = papers.filter((p) => p.intakeId === i.id)
          return (
            <Card key={i.id} className="p-5 flex flex-col gap-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-slate-500">
                    {i.session} session{i.termName ? ` · joins ${i.termName}` : ''}
                  </p>
                  <h2 className="text-lg font-bold text-slate-900">{i.name}</h2>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {i.legacy && <Pill cls="bg-violet-100 text-violet-800">Legacy records</Pill>}
                  <Pill cls={STATUS_CLS[i.status]}>{i.status === 'OPEN' ? 'Open' : i.status === 'CLOSED' ? 'Closed' : 'Draft'}</Pill>
                </div>
              </div>
              {!i.sessionId && (
                <p className="text-xs text-amber-800 bg-amber-50 px-3 py-2 rounded-lg flex items-start gap-2">
                  <Icon name="link_off" className="text-[16px]" />
                  <span>
                    Not linked to the academic calendar: there's no {i.session} session in it.
                    {perms.canManage ? ' Edit the intake to pick its session.' : ''}
                  </span>
                </p>
              )}
              <div className="flex flex-wrap gap-1.5">
                {i.sections.map((s) => (
                  <Pill key={s} cls="bg-blue-50 text-blue-700">
                    {SECTION_LABEL[s]}
                  </Pill>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-3 text-sm">
                <div>
                  <p className="text-xs text-slate-500">Applications</p>
                  <p className="font-semibold text-slate-900">
                    {i.opensOn && i.closesOn ? `${fmtDate(i.opensOn)} – ${fmtDate(i.closesOn)}` : i.legacy ? 'Before the system' : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Applicants</p>
                  <p className="font-semibold text-slate-900">{apps.length}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Test papers</p>
                  <p className="font-semibold text-slate-900">{intakePapers.length}</p>
                </div>
              </div>
              {!i.legacy && <SeatTable classes={seatData.find((d) => d.intakeId === i.id)?.classes ?? []} autoOffer={i.autoOffer} />}
              <div className="flex items-center gap-2 pt-3 border-t border-slate-100">
                <button type="button" className={btn.ghost} onClick={() => navigate('/admissions-enrollment')}>
                  <Icon name="groups" className="text-[18px]" />
                  Applicants
                </button>
                <button type="button" className={btn.ghost} onClick={() => navigate('/admissions/tests')}>
                  <Icon name="quiz" className="text-[18px]" />
                  Test papers
                </button>
                {perms.canManage && (
                  <button type="button" className={`${btn.ghost} ml-auto`} onClick={() => setEditing(i)}>
                    <Icon name="edit" className="text-[18px]" />
                    Edit
                  </button>
                )}
              </div>
            </Card>
          )
        })}
      </div>
      {editing && <IntakeDialog intake={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </AdmissionsShell>
  )
}

/** Seats per class: taken / limit, free and waiting. Only classes with a limit or applicants are listed. */
function SeatTable({ classes, autoOffer }: { classes: ClassSeats[]; autoOffer: boolean }) {
  const limited = classes.filter((c) => c.seats !== null)
  if (limited.length === 0) {
    return <p className="text-xs text-slate-500">No seat limits: offers can be issued to every applicant who passes.</p>
  }
  return (
    <div className="rounded-lg ring-1 ring-slate-200 overflow-hidden">
      <table className="w-full text-xs">
        <thead>
          <tr className="text-left text-slate-500 uppercase tracking-wide bg-slate-50">
            <th className="px-3 py-2">Class</th>
            <th className="px-3 py-2">Seats taken</th>
            <th className="px-3 py-2 text-right">Free</th>
            <th className="px-3 py-2 text-right">Waiting</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {limited.map((c) => {
            const pct = c.seats ? Math.min(100, Math.round((c.taken / c.seats) * 100)) : 0
            return (
              <tr key={c.level}>
                <td className="px-3 py-2 font-semibold text-slate-900">{c.level}</td>
                <td className="px-3 py-2">
                  <div className="flex items-center gap-2">
                    <div className="h-1.5 w-20 rounded-full bg-slate-100 overflow-hidden">
                      <div className={`h-full ${pct >= 100 ? 'bg-amber-500' : 'bg-blue-600'}`} style={{ width: `${pct}%` }} />
                    </div>
                    <span className="tabular-nums text-slate-700">
                      {c.taken} / {c.seats}
                    </span>
                  </div>
                </td>
                <td className={`px-3 py-2 text-right tabular-nums font-semibold ${c.free === 0 ? 'text-amber-700' : 'text-slate-900'}`}>{c.free}</td>
                <td className="px-3 py-2 text-right tabular-nums text-slate-700">{c.waiting}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="px-3 py-2 text-[11px] text-slate-500 bg-slate-50 border-t border-slate-100 flex items-center gap-1.5">
        <Icon name={autoOffer ? 'bolt' : 'touch_app'} className="text-[14px]" />
        {autoOffer ? 'Freed seats are offered to the top of the waiting list automatically.' : 'Freed seats are offered by staff, in waiting-list order.'}
      </p>
    </div>
  )
}

const today = () => new Date().toISOString().slice(0, 10)

/** Upcoming sessions first (soonest first), then the current one; legacy also offers past ones. */
function sessionChoices(all: AcademicSession[], legacy: boolean) {
  const rank = (s: AcademicSession) => (s.status === 'UPCOMING' ? 0 : s.status === 'CURRENT' ? 1 : 2)
  return all
    .filter((s) => legacy || s.status !== 'ARCHIVED')
    .sort((a, b) => rank(a) - rank(b) || (rank(a) === 2 ? b.startDate.localeCompare(a.startDate) : a.startDate.localeCompare(b.startDate)))
}

/** Terms applicants can still join: a normal intake can't join a term that has ended. */
const termChoices = (s: AcademicSession | undefined, legacy: boolean) =>
  (s?.terms ?? []).filter((t) => legacy || t.endDate >= today())

/** Same rule as the server: from the start of the session before, else 12 months before the term starts. */
function earliestOpening(all: AcademicSession[], session: AcademicSession, termStart: string) {
  const before = all
    .filter((s) => s.startDate < session.startDate)
    .sort((a, b) => b.startDate.localeCompare(a.startDate))[0]
  if (before) return { date: before.startDate, why: `the start of the ${before.name} session` }
  const d = new Date(`${termStart}T00:00:00`)
  d.setMonth(d.getMonth() - 12)
  const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  return { date: iso, why: '12 months before the joining term starts' }
}

const sessionStatusText = (s: AcademicSession) =>
  s.status === 'CURRENT' ? 'current' : s.status === 'UPCOMING' ? 'upcoming' : s.historical ? 'past, before the system' : 'archived'

function IntakeDialog({ intake, onClose }: { intake: Intake | null; onClose: () => void }) {
  const isNew = !intake
  const { data: allSessions = [], isLoading: sessionsLoading } = useAcademicSessions()
  const save = useSaveIntake()
  // The school's other intakes: their names (to warn before saving) and the terms they join
  const { data: allIntakes = [] } = useIntakes()
  const others = allIntakes.filter((i) => i.id !== intake?.id)
  // Only the tiers this school offers (its topology). Until the school has loaded, all tiers
  // show and the server still refuses one the school doesn't offer.
  const schoolTiers = useSchoolTiers()
  const offered = schoolTiers.pick(SECTIONS)

  const [legacy, setLegacy] = useState(intake?.legacy ?? false)
  const choices = useMemo(() => sessionChoices([...allSessions], legacy), [allSessions, legacy])
  const [sessionId, setSessionId] = useState(intake?.sessionId ?? '')
  const [termId, setTermId] = useState(intake?.termId ?? '')
  const [label, setLabel] = useState(intake?.label ?? '')
  const [sectionsRaw, setSections] = useState(intake?.sections ?? [])
  // A tier the school no longer offers is dropped (and the server would refuse it)
  const sections = sectionsRaw.filter((s) => offered.includes(s))
  const droppedTiers = sectionsRaw.filter((s) => !offered.includes(s))
  const [opensOn, setOpensOn] = useState(intake?.opensOn ?? '')
  const [closesOn, setClosesOn] = useState(intake?.closesOn ?? '')
  const [status, setStatus] = useState<Intake['status']>(intake?.status ?? 'DRAFT')
  const [seats, setSeats] = useState<Record<string, number>>(intake?.seats ?? {})
  const [autoOffer, setAutoOffer] = useState(intake?.autoOffer ?? false)
  const [tried, setTried] = useState(false)
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({})

  // Default to the soonest upcoming session once the calendar has loaded
  const chosenId = sessionId || (isNew ? choices[0]?.id ?? '' : '')
  const session = choices.find((s) => s.id === chosenId) ?? allSessions.find((s) => s.id === chosenId)
  const terms = termChoices(session, legacy)
  const term = terms.find((t) => t.id === termId) ?? terms[0]
  // Same rule as the server (AdmissionIntakeService.nameFor): the name always says what the intake is for
  const cleanLabel = label.trim().replace(/\s+/g, ' ')
  const builtName =
    session && term
      ? `${session.name} ${term.name} ${legacy ? 'Admissions (imported)' : 'Intake'}${cleanLabel ? ` – ${cleanLabel}` : ''}`
      : ''

  const changed = () => setServerErrors({})

  const earliest = session && term ? earliestOpening(allSessions, session, term.startDate) : null
  const errors: Record<string, string> = {}
  const clash = builtName ? others.find((o) => o.name.toLowerCase() === builtName.toLowerCase()) : undefined
  if (clash)
    errors.label = `Another intake is already called "${clash.name}" (same session and joining term). Pick a different joining term, or add a label to tell them apart, e.g. Second batch.`
  else if (cleanLabel.length > 60) errors.label = 'Keep the label under 60 characters'
  else if (/\d{4}\s*\/\s*\d{4}/.test(cleanLabel)) errors.label = "Leave the session out of the label: it's added from the calendar."
  else if (term && cleanLabel.toLowerCase().includes(term.name.toLowerCase()))
    errors.label = "Leave the term out of the label: it's added from the joining term."
  if (!session) errors.sessionId = 'Pick the session applicants join'
  else if (!legacy && session.status === 'ARCHIVED') errors.sessionId = `The ${session.name} session is over. Pick the current or an upcoming session, or mark this a legacy intake.`
  else if (!term) errors.termId = session.terms.length ? 'Every term of this session has ended. Pick a later session.' : `The ${session.name} session has no terms yet. Add them in the Academic Calendar first.`
  if (sections.length === 0) errors.sections = 'Pick at least one tier'
  if (!legacy) {
    if (!opensOn) errors.opensOn = 'Enter the opening date'
    else if (earliest && opensOn < earliest.date) errors.opensOn = `The intake can't open before ${fmtDate(earliest.date)}, ${earliest.why}`
    else if (term && opensOn > term.endDate) errors.opensOn = `The intake must open by the end of ${term.name} (${fmtDate(term.endDate)})`
    if (status === 'OPEN' && closesOn && closesOn < today()) errors.status = "The closing date has passed, so the intake can't be open. Move the closing date or close it."
    if (!closesOn) errors.closesOn = 'Enter the closing date'
    else if (opensOn && closesOn < opensOn) errors.closesOn = 'Closing date must be on or after the opening date'
    else if (term && closesOn > term.endDate) errors.closesOn = `Applications must close by the end of ${term.name} (${fmtDate(term.endDate)}), the term applicants join`
  } else if (opensOn && closesOn && closesOn < opensOn) errors.closesOn = 'Closing date must be on or after the opening date'

  // Only seats for the tiers this intake accepts are kept
  const levels = sections.flatMap((sec) => CLASS_LEVELS[sec])
  const keptSeats = Object.fromEntries(Object.entries(seats).filter(([level]) => levels.includes(level)))
  if (!legacy && Object.values(keptSeats).some((n) => !Number.isInteger(n) || n < 0 || n > 5000)) errors.seats = 'Seats must be whole numbers from 0 to 5000'
  const setSeat = (level: string, raw: string) => {
    changed()
    const next = { ...seats }
    if (raw.trim() === '') delete next[level]
    else next[level] = Number(raw)
    setSeats(next)
  }
  // A name clash shows straight away, not only after "Save"
  const err = (k: string) => serverErrors[k] ?? (tried || (k === 'label' && clash) ? errors[k] : undefined)

  const submit = () => {
    setTried(true)
    if (Object.keys(errors).length || !session) return
    const input: IntakeInput = {
      label: cleanLabel || null,
      sessionId: session.id,
      termId: term?.id ?? null,
      sections,
      opensOn: opensOn || null,
      closesOn: closesOn || null,
      status: legacy ? 'CLOSED' : status,
      seats: legacy ? {} : keptSeats,
      autoOffer: !legacy && autoOffer,
      legacy,
    }
    save.mutate(
      { id: intake?.id, input },
      {
        onSuccess: () => {
          toast.success(isNew ? 'Intake created' : 'Intake updated')
          onClose()
        },
        // Field problems go beside their fields; the global toast shows the message
        onError: (e) => {
          const details = (e as { details?: Record<string, string> } | null)?.details
          if (details) setServerErrors(details)
        },
      },
    )
  }

  const noSessions = !sessionsLoading && choices.length === 0

  return (
    <Dialog
      title={isNew ? 'New intake' : 'Edit intake'}
      icon="event_note"
      onClose={onClose}
      footer={
        <>
          <button type="button" className={btn.secondary} onClick={onClose}>
            Cancel
          </button>
          <button type="button" className={btn.primary} disabled={save.isPending || noSessions} onClick={submit}>
            {save.isPending ? 'Saving…' : 'Save intake'}
          </button>
        </>
      }
    >
      {/* Legacy switch: records from before the system */}
      <label className={`flex items-start gap-3 p-3 rounded-lg ring-1 cursor-pointer ${legacy ? 'ring-violet-400 bg-violet-50/60' : 'ring-slate-200'}`}>
        <input
          type="checkbox"
          checked={legacy}
          onChange={(e) => {
            changed()
            setLegacy(e.target.checked)
            setSessionId('')
            setTermId('')
          }}
          className="w-4 h-4 mt-0.5 accent-violet-600"
        />
        <span>
          <span className="block text-sm font-medium text-slate-900">Legacy intake, for records from before the system</span>
          <span className="block text-xs text-slate-500">
            For migrating old admissions. It can use a past session, is always closed, and takes no new applicants, test papers or seat limits.
          </span>
        </span>
      </label>

      {noSessions ? (
        <p className="text-sm text-amber-800 bg-amber-50 px-3 py-2.5 rounded-lg flex items-start gap-2">
          <Icon name="event_busy" className="text-[18px]" />
          <span>
            {legacy
              ? 'Your academic calendar has no sessions yet. Add a past session first (School Settings → Academic Calendar, or ask your tenant admin).'
              : 'There is no current or upcoming session in your academic calendar. Add the session applicants will join first.'}{' '}
            <Link to="/school-settings/academic-calendar" className="font-semibold underline">
              Open the Academic Calendar
            </Link>
          </span>
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>
              Session applicants join <Req />
            </label>
            <select
              value={chosenId}
              disabled={sessionsLoading}
              onChange={(e) => {
                changed()
                setSessionId(e.target.value)
                setTermId('')
              }}
              className={inputCls}
            >
              {sessionsLoading && <option value="">Loading calendar…</option>}
              {!chosenId && !sessionsLoading && <option value="">Pick a session</option>}
              {choices.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({sessionStatusText(s)})
                </option>
              ))}
            </select>
            <FieldError msg={err('sessionId')} />
          </div>
          <div>
            <label className={labelCls}>
              Joining term <Req />
            </label>
            <select
              value={term?.id ?? ''}
              disabled={!session}
              onChange={(e) => {
                changed()
                setTermId(e.target.value)
              }}
              className={inputCls}
            >
              {terms.map((t) => {
                const used = others.filter((o) => o.termId === t.id && !o.label).map((o) => o.name)
                return (
                  <option key={t.id} value={t.id}>
                    {t.name} · {fmtDate(t.startDate)} – {fmtDate(t.endDate)}
                    {used.length ? ' · has an intake already' : ''}
                  </option>
                )
              })}
            </select>
            <FieldError msg={err('termId')} />
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <label className={labelCls}>Label (optional)</label>
          <input
            value={label}
            maxLength={60}
            onChange={(e) => {
              changed()
              setLabel(e.target.value)
            }}
            placeholder="e.g. Second batch, Scholarship round"
            className={inputCls}
          />
          <FieldError msg={err('label')} />
          <div className="mt-2 rounded-lg bg-slate-50 px-3 py-2 flex items-center gap-2">
            <Icon name="badge" className="text-[18px] text-blue-700" />
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Intake name</p>
              <p className="text-sm font-semibold text-slate-900 truncate">{builtName || 'Pick the session and term'}</p>
            </div>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            The name is made from the session and joining term, so it always matches them. Add a label only to tell two intakes for the same term apart.
          </p>
        </div>
        {!legacy && (
          <div className="col-span-2">
            <label className={labelCls}>Status</label>
            <select
              value={status}
              onChange={(e) => {
                changed()
                setStatus(e.target.value as Intake['status'])
              }}
              className={inputCls}
            >
              <option value="DRAFT">Draft (not accepting)</option>
              <option value="OPEN">Open (accepting applicants)</option>
              <option value="CLOSED">Closed</option>
            </select>
            <FieldError msg={err('status')} />
          </div>
        )}
        <div>
          <label className={labelCls}>
            Opens {!legacy && <Req />}
          </label>
          <input
            type="date"
            value={opensOn}
            disabled={!legacy && !term}
            min={!legacy && earliest ? earliest.date : undefined}
            max={!legacy && term ? term.endDate : undefined}
            onChange={(e) => {
              changed()
              setOpensOn(e.target.value)
            }}
            className={inputCls}
          />
          <FieldError msg={err('opensOn')} />
        </div>
        <div>
          <label className={labelCls}>
            Closes {!legacy && <Req />}
          </label>
          <input
            type="date"
            value={closesOn}
            disabled={!legacy && !term}
            min={opensOn || (!legacy && earliest ? earliest.date : undefined)}
            max={!legacy && term ? term.endDate : undefined}
            onChange={(e) => {
              changed()
              setClosesOn(e.target.value)
            }}
            className={inputCls}
          />
          <FieldError msg={err('closesOn')} />
        </div>
        {!legacy && term && (
          <p className="col-span-2 -mt-1 text-xs text-slate-500 flex items-center gap-1.5">
            <Icon name="info" className="text-[14px]" />
            Opens from {earliest ? `${fmtDate(earliest.date)} (${earliest.why})` : 'the session before'}, so admissions can run ahead of
            the term; closes by the end of {term.name} ({fmtDate(term.endDate)}).
          </p>
        )}
        {legacy && <p className="col-span-2 -mt-1 text-xs text-slate-500">Dates are optional for imported records.</p>}
      </div>

      <div>
        <label className={labelCls}>
          Tiers accepted <Req />
        </label>
        <div className="grid grid-cols-2 gap-2">
          {offered.map((s) => (
            <label key={s} className={`flex items-center gap-2 p-2.5 rounded-lg ring-1 cursor-pointer ${sections.includes(s) ? 'ring-blue-600 bg-blue-50/50' : 'ring-slate-200'}`}>
              <input
                type="checkbox"
                checked={sections.includes(s)}
                onChange={(e) => {
                  changed()
                  if (!e.target.checked) {
                    // Seats of the tier's classes go with it
                    const next = { ...seats }
                    CLASS_LEVELS[s].forEach((level) => delete next[level])
                    setSeats(next)
                  }
                  setSections(e.target.checked ? [...sections, s] : sections.filter((x) => x !== s))
                }}
                className="w-4 h-4 accent-blue-600"
              />
              <span className="text-sm font-medium">{SECTION_LABEL[s]}</span>
            </label>
          ))}
        </div>
        {schoolTiers.known && (
          <p className="mt-1.5 text-xs text-slate-500">Only the tiers {schoolTiers.schoolName ?? 'your school'} offers are listed.</p>
        )}
        {droppedTiers.length > 0 && (
          <p className="mt-1.5 text-xs text-amber-700">
            Removed {droppedTiers.map((t) => SECTION_LABEL[t]).join(', ')}: the school no longer offers {droppedTiers.length > 1 ? 'them' : 'it'}.
          </p>
        )}
        <FieldError msg={err('sections')} />
      </div>

      {!legacy && sections.length > 0 && (
        <div>
          <label className={labelCls}>Seats per class (optional)</label>
          <p className="text-xs text-slate-500 mb-2">
            Leave a class blank for no limit. Accepted and enrolled applicants, and offers waiting for an answer, take a seat. When a class is full, applicants who
            pass wait on a list ranked by score.
          </p>
          <div className="flex flex-col gap-3">
            {SECTIONS.filter((sec) => sections.includes(sec)).map((sec) => (
              <div key={sec}>
                <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide mb-1.5">{SECTION_LABEL[sec]}</p>
                <div className="grid grid-cols-3 gap-2">
                  {CLASS_LEVELS[sec].map((level) => (
                    <label key={level} className="flex items-center gap-2 rounded-lg ring-1 ring-slate-200 px-2.5 py-1.5">
                      <span className="text-xs font-medium text-slate-700 flex-1 truncate">{level}</span>
                      <input
                        type="number"
                        min={0}
                        max={5000}
                        inputMode="numeric"
                        value={seats[level] ?? ''}
                        onChange={(e) => setSeat(level, e.target.value)}
                        placeholder="—"
                        className="w-16 px-2 py-1 rounded-md bg-slate-50 border border-slate-200 text-sm text-right tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
                        aria-label={`Seats for ${level}`}
                      />
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <FieldError msg={err('seats')} />
          <label className={`mt-3 flex items-start gap-3 p-3 rounded-lg ring-1 cursor-pointer ${autoOffer ? 'ring-blue-600 bg-blue-50/50' : 'ring-slate-200'}`}>
            <input type="checkbox" checked={autoOffer} onChange={(e) => setAutoOffer(e.target.checked)} className="w-4 h-4 mt-0.5 accent-blue-600" />
            <span>
              <span className="block text-sm font-medium text-slate-900">Offer freed seats automatically</span>
              <span className="block text-xs text-slate-500">
                When an offer is declined, lapses or is withdrawn, the seat is offered to the top of the waiting list and the guardian is emailed straight away.
              </span>
            </span>
          </label>
        </div>
      )}
      <FieldError msg={serverErrors.legacy} />
    </Dialog>
  )
}
