// ============================================================================
// Session form: create or edit an academic session with its terms.
// Used by the tenant calendar (Tenant Settings) and a school's own calendar
// (School Settings). Date rules mirror the server (lib/academic-calendar/validation.ts).
// ============================================================================

import { useEffect, useMemo, useState } from 'react'
import { PolicyPicker } from '@/components/config-inheritance/ConfigInheritance'
import { moduleStats, useModuleConfig, type ModuleConfig, type OverridePolicy } from '@/components/config-inheritance/store'
import type { AcademicSession as ApiSession, SessionInput } from '@/types'
import {
  addDays,
  checkCalendar,
  fmtDay,
  sessionYearRange,
  suggestMidTerm,
  suggestTerms,
  termKey,
  type DateErrors,
  type OtherSession,
} from '@/lib/academic-calendar/validation'

export interface CreateOpts {
  makeCurrent: boolean
  autoSync: boolean
  /** Set when the session is published as the tenant default calendar. */
  defaultPolicy?: OverridePolicy
}

const DEFAULT_TERM_LABELS = ['First Term', 'Second Term', 'Third Term']
const pill = 'text-[11px] font-bold tracking-wide'

const weeksBetween = (start: string, end: string) =>
  Math.max(1, Math.round((new Date(end).getTime() - new Date(start).getTime()) / (7 * 86_400_000)))

function Icon({ name, className = '' }: { name: string; className?: string }) {
  return (
    <span className={`material-symbols-outlined leading-none ${className}`} aria-hidden="true">
      {name}
    </span>
  )
}

// ----------------------------------------------------------------------------
// New session modal
// ----------------------------------------------------------------------------

interface TermDraft {
  start: string
  end: string
  /** Optional mid-term break dates (both or neither) */
  midStart: string
  midEnd: string
  /** true while the break follows the term dates; editing a break date turns it off */
  midAuto: boolean
}

/** Three terms (with their breaks) worked out from the session dates, or null if it's too short. */
function autoTerms(sessionStart: string, sessionEnd: string, count = 3): TermDraft[] | null {
  return suggestTerms(sessionStart, sessionEnd, count)?.map((t) => autoTerm(t.start, t.end)) ?? null
}

/** A term with its mid-term break worked out from its dates. */
function autoTerm(start: string, end: string): TermDraft {
  const mid = suggestMidTerm(start, end)
  return { start, end, midStart: mid?.midStart ?? '', midEnd: mid?.midEnd ?? '', midAuto: true }
}

/** TermDraft field → API field, for error keys */
const FIELD_OF = { start: 'startDate', end: 'endDate', midStart: 'midTermStart', midEnd: 'midTermEnd', midAuto: 'midTermStart' } as const

const TERM_NAMES = ['Term 1 (First Term)', 'Term 2 (Second Term)', 'Term 3 (Third Term / Promotional)']

type DraftStatus = 'draft' | 'active'

export function SessionFormModal(props: {
  existingNames: string[]
  /** Sessions of the same calendar, for the overlap check (the one being edited left out) */
  otherSessions: OtherSession[]
  currentName?: string
  onClose: () => void
  onCreate: (input: SessionInput, opts: CreateOpts) => Promise<void>
  saving: boolean
  /**
   * Tenant calendar (default): shows the trust-wide sync and default-calendar sections.
   * School calendar: only the school's own options.
   */
  scope?: 'tenant' | 'school'
  /** e.g. the school's name, for the subtitle */
  ownerName?: string
  /** Edit mode: prefill from this session and save via onSave. */
  initial?: ApiSession
  onSave?: (input: SessionInput) => Promise<void>
  /** Tenant calendar: the group's real school count and school adoption (else the sample store) */
  campusCount?: number
  calendarConfig?: ModuleConfig
}) {
  const CAMPUS_COUNT = props.campusCount ?? 0
  const editing = !!props.initial
  const isTenant = (props.scope ?? 'tenant') === 'tenant'
  // Suggest the year after the latest existing session
  const latestStartYear = Math.max(0, ...props.existingNames.map((n) => parseInt(n, 10) || 0))
  // No sessions yet → suggest the session starting this September
  const y = latestStartYear ? latestStartYear + 1 : new Date().getFullYear()

  const [label, setLabel] = useState(props.initial?.label ?? `${y}/${y + 1} Academic Session`)
  const [status, setStatus] = useState<DraftStatus>('draft')
  /** A past session for records from before the system (create only; kept when editing one) */
  const [historical, setHistorical] = useState(!!props.initial?.historical)
  const today = new Date().toISOString().slice(0, 10)
  const [sessionStart, setSessionStart] = useState(props.initial?.startDate ?? `${y}-09-07`)
  const [sessionEnd, setSessionEnd] = useState(props.initial?.endDate ?? `${y + 1}-07-23`)
  const [terms, setTerms] = useState<TermDraft[]>(
    props.initial?.terms.map((t) => ({
      start: t.startDate,
      end: t.endDate,
      midStart: t.midTermStart ?? '',
      midEnd: t.midTermEnd ?? '',
      // Keep a saved break as it is; follow the term dates only if there is none yet
      midAuto: !t.midTermStart && !t.midTermEnd,
    })) ??
      // Suggested from the session dates: every date can still be changed
      autoTerms(`${y}-09-07`, `${y + 1}-07-23`)!
  )
  /** true while the terms follow the session dates; editing a term date turns it off */
  const [termsAuto, setTermsAuto] = useState(!props.initial)
  // Term labels: keep the session's own names when editing
  const termLabel = (i: number) => props.initial?.terms[i]?.name ?? TERM_NAMES[i] ?? `Term ${i + 1}`
  const [inheritHolidays, setInheritHolidays] = useState(true)
  const [autoSync, setAutoSync] = useState(true)
  const sampleModule = useModuleConfig('academic-calendar')
  const calendarModule = props.calendarConfig ?? sampleModule
  const customSchools = moduleStats(calendarModule).custom
  const [setAsDefault, setSetAsDefault] = useState(false)
  const [policy, setPolicy] = useState<OverridePolicy>(calendarModule.policy)
  const [error, setError] = useState<string | null>(null)
  /** Field errors the server sent back; cleared when the form changes */
  const [serverErrors, setServerErrors] = useState<DateErrors>({})
  /** Before the first save, only show errors for fields the user has touched */
  const [touched, setTouched] = useState<Set<string>>(new Set())
  const [submitted, setSubmitted] = useState(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && props.onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [props])

  const touch = (...keys: string[]) => {
    setError(null)
    setServerErrors({})
    setTouched((prev) => new Set([...prev, ...keys]))
  }

  /** Session dates changed: while the terms are automatic, work them out again. */
  const setSessionDates = (start: string, end: string) => {
    setSessionStart(start)
    setSessionEnd(end)
    if (!termsAuto) return
    const next = autoTerms(start, end, terms.length)
    if (next) setTerms(next)
  }

  /** Fill every term (and its break) from the session dates; terms follow them again. */
  const fillTermsFromSession = () => {
    const next = autoTerms(sessionStart, sessionEnd, terms.length)
    if (!next) {
      setError('The session is too short to split into terms. Check the session dates.')
      return
    }
    touch()
    setTerms(next)
    setTermsAuto(true)
  }

  const updateTerm = (i: number, patch: Partial<TermDraft>) => {
    // Moving a term date by hand stops the terms following the session dates
    if ('start' in patch || 'end' in patch) setTermsAuto(false)
    touch(...Object.keys(patch).map((k) => termKey(i, FIELD_OF[k as keyof typeof FIELD_OF])))
    setTerms((prev) =>
      prev.map((t, j) => {
        if (j !== i) return t
        const next = { ...t, ...patch }
        // Term dates moved and the break is still automatic: move the break with them
        if (next.midAuto && ('start' in patch || 'end' in patch)) {
          const mid = suggestMidTerm(next.start, next.end)
          next.midStart = mid?.midStart ?? ''
          next.midEnd = mid?.midEnd ?? ''
        }
        return next
      })
    )
  }

  /** Editing a break date makes the break manual. */
  const updateMid = (i: number, patch: Pick<Partial<TermDraft>, 'midStart' | 'midEnd'>) =>
    updateTerm(i, { ...patch, midAuto: false })

  const recalcMid = (i: number) => {
    const t = terms[i]
    const mid = suggestMidTerm(t.start, t.end)
    updateTerm(i, { midStart: mid?.midStart ?? '', midEnd: mid?.midEnd ?? '', midAuto: true })
  }

  const termName = (i: number) => props.initial?.terms[i]?.name ?? DEFAULT_TERM_LABELS[i] ?? `Term ${i + 1}`

  // The label's years bound the session dates: 2026/2027 → 1 Jan 2026 to 31 Dec 2027
  const labelYears = label.trim().match(/^(\d{4})\/(\d{4})/)
  const firstYear =
    labelYears && Number(labelYears[2]) === Number(labelYears[1]) + 1 ? Number(labelYears[1]) : null
  const yearRange = firstYear != null ? sessionYearRange(firstYear) : null

  // Same rules as the server (lib/academic-calendar/validation.ts mirrors CalendarRules.java)
  const liveErrors = useMemo(
    () =>
      checkCalendar(
        firstYear,
        sessionStart,
        sessionEnd,
        terms.map((t, i) => ({ name: termName(i), start: t.start, end: t.end, midStart: t.midStart, midEnd: t.midEnd })),
        props.otherSessions
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [firstYear, sessionStart, sessionEnd, terms, props.otherSessions]
  )
  // A past session must have ended before today (same rule as the server)
  const dateErrors: DateErrors =
    historical && sessionEnd && sessionEnd >= today && !liveErrors.endDate
      ? {
          ...liveErrors,
          endDate: `A past session must have ended before today (${fmtDay(today)}). For this or a coming year, add a normal session.`,
        }
      : liveErrors
  const errorFor = (key: string): string | undefined =>
    serverErrors[key] ?? (submitted || touched.has(key) ? dateErrors[key] : undefined)

  const termWeeks = terms.map((t) => (t.start && t.end && t.end > t.start ? weeksBetween(t.start, t.end) : 0))
  const totalWeeks = termWeeks.reduce((a, b) => a + b, 0)

  // Returns the API payload or sets an error and returns null (the server re-validates)
  const build = (): SessionInput | null => {
    const match = label.trim().match(/^(\d{4})\/(\d{4})/)
    if (!match) {
      setError('The label must start with the session years, e.g. "2026/2027 Academic Session".')
      return null
    }
    if (Number(match[2]) !== Number(match[1]) + 1) {
      setError('The second year must follow the first, e.g. 2026/2027.')
      return null
    }
    const name = `${match[1]}/${match[2]}`
    if (props.existingNames.includes(name)) {
      setError(`The ${name} session already exists.`)
      return null
    }
    setSubmitted(true)
    const problems = Object.keys(dateErrors).length
    if (problems) {
      setError(`Fix the ${problems === 1 ? 'date' : `${problems} dates`} marked below.`)
      return null
    }

    return {
      name,
      label: label.trim(),
      startDate: sessionStart,
      endDate: sessionEnd,
      inheritStatutoryHolidays: inheritHolidays && !historical,
      historical: !editing && historical ? true : undefined,
      terms: terms.map((t, i) => ({
        name: termName(i),
        startDate: t.start,
        endDate: t.end,
        midTermStart: t.midStart || null,
        midTermEnd: t.midEnd || null,
      })),
    }
  }

  const submit = async (makeCurrent: boolean) => {
    const input = build()
    if (!input || props.saving) return
    try {
      if (editing && props.onSave) {
        await props.onSave(input)
        return
      }
      await props.onCreate(
        { ...input, makeCurrent },
        { makeCurrent, autoSync, defaultPolicy: setAsDefault ? policy : undefined }
      )
    } catch (err) {
      // Server-side validation: field errors go beside their fields, the message on top
      const e = (err ?? {}) as { message?: unknown; details?: unknown }
      const details = e.details && typeof e.details === 'object' ? (e.details as DateErrors) : {}
      setServerErrors(details)
      const message = typeof e.message === 'string' ? e.message : ''
      setError(
        Object.keys(details).length
          ? 'The server found problems with the dates marked below.'
          : message || 'Could not save the session. Please try again.'
      )
    }
  }

  const field =
    'w-full px-3.5 py-2.5 rounded-lg bg-slate-50 text-slate-900 text-sm focus:outline-none focus:bg-slate-100 focus:ring-2 focus:ring-blue-500/20 transition-colors'
  const termField =
    'w-full px-2.5 py-1.5 rounded-lg bg-white text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/20'
  const sectionLabel = `${pill} uppercase tracking-wider text-blue-700`

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      onMouseDown={(e) => e.target === e.currentTarget && props.onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-session-title"
        className="w-full max-w-[640px] bg-white rounded-xl shadow-2xl overflow-hidden flex flex-col my-auto"
      >
        {/* Header */}
        <div className="px-6 pt-6 pb-5 flex items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-11 h-11 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
              <Icon name="calendar_add_on" className="text-[24px]" />
            </div>
            <div>
              <h2 id="new-session-title" className="text-[22px] leading-[30px] font-semibold tracking-tight text-slate-900">
                {editing
                  ? `Edit ${props.initial!.name}${historical ? ' Past' : ''} Session`
                  : historical
                    ? 'Add a Past Session'
                    : 'Add New Academic Session'}
              </h2>
              <p className="text-xs text-slate-600 mt-1">
                {isTenant
                  ? `Configure academic year dates, term structure, and mid-term breaks for all ${CAMPUS_COUNT} campuses.`
                  : `Dates, terms and mid-term breaks for ${props.ownerName ?? 'your school'} only. The tenant calendar is not changed.`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={props.onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors shrink-0"
          >
            <Icon name="close" className="text-[20px]" />
          </button>
        </div>

        {/* Body */}
        <form
          id="new-session-form"
          onSubmit={(e) => {
            e.preventDefault()
            submit(!historical && status === 'active')
          }}
          className="px-6 pb-6 flex flex-col gap-6 max-h-[70vh] overflow-y-auto"
        >
          {/* 01 — identity & dates */}
          <div className="flex flex-col gap-4">
            <span className={sectionLabel}>01 • Session Identity &amp; Dates</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2 flex flex-col gap-1.5">
                <label htmlFor="session-label" className="text-xs font-semibold text-slate-900">
                  Session Name / Label <span className="text-red-600">*</span>
                </label>
                <input
                  id="session-label"
                  value={label}
                  onChange={(e) => {
                    // The years bound the session dates, so recheck them
                    touch('startDate', 'endDate')
                    setLabel(e.target.value)
                  }}
                  placeholder="e.g., 2026/2027 Academic Session"
                  className={field}
                />
              </div>

              {!editing && (
              <button
                type="button"
                role="switch"
                aria-checked={historical}
                onClick={() => {
                  touch('endDate')
                  setHistorical(!historical)
                }}
                className={`sm:col-span-2 flex items-start gap-3 p-3 rounded-xl text-left transition-colors ${
                  historical ? 'bg-violet-50 ring-1 ring-violet-300' : 'bg-slate-50 hover:bg-slate-100'
                }`}
              >
                <Icon name="history_edu" className={`text-[20px] mt-0.5 ${historical ? 'text-violet-700' : 'text-slate-500'}`} />
                <span className="flex-1">
                  <span className="block text-sm font-semibold text-slate-900">Past session, for records from before the system</span>
                  <span className="block text-xs text-slate-600 mt-0.5">
                    For migrating old learners and admissions. It must have ended already, is saved archived, never becomes
                    current, and gets no public holidays.
                  </span>
                </span>
                <span
                  className={`w-11 h-6 rounded-full p-0.5 flex items-center shrink-0 transition-colors ${
                    historical ? 'bg-violet-600 justify-end' : 'bg-slate-300 justify-start'
                  }`}
                >
                  <span className="w-5 h-5 rounded-full bg-white shadow-sm" />
                </span>
              </button>
              )}

              {!editing && !historical && (
              <div className="sm:col-span-2 flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-slate-900">Session Status</span>
                <div role="radiogroup" aria-label="Session Status" className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-50">
                  {(
                    [
                      { id: 'draft', label: 'Upcoming / Draft' },
                      { id: 'active', label: 'Set as Current Active' },
                    ] as const
                  ).map((opt) => {
                    const on = status === opt.id
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => setStatus(opt.id)}
                        className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                          on ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <span className={`w-2 h-2 rounded-full ${on ? 'bg-blue-700' : 'bg-slate-400/50'}`} />
                        {opt.label}
                      </button>
                    )
                  })}
                </div>
                {status === 'active' && props.currentName && (
                  <p className="text-xs text-amber-800 bg-amber-50 px-3 py-2 rounded-lg flex items-center gap-2">
                    <Icon name="warning" className="text-[16px]" />
                    The current {props.currentName} session will be archived when this one is created.
                  </p>
                )}
              </div>
              )}

              <div className="flex flex-col gap-1.5">
                <label htmlFor="session-start" className="text-xs font-semibold text-slate-900">
                  Session Start Date <span className="text-red-600">*</span>
                </label>
                <input
                  id="session-start"
                  type="date"
                  value={sessionStart}
                  min={yearRange?.min}
                  max={sessionEnd ? addDays(sessionEnd, -1) : yearRange?.max}
                  onChange={(e) => {
                    touch('startDate')
                    setSessionDates(e.target.value, sessionEnd)
                  }}
                  aria-invalid={!!errorFor('startDate')}
                  aria-describedby="session-start-error"
                  className={`${field} ${invalid(errorFor('startDate'))}`}
                />
                <FieldError id="session-start-error" message={errorFor('startDate')} />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="session-end" className="text-xs font-semibold text-slate-900">
                  Session End Date <span className="text-red-600">*</span>
                </label>
                <input
                  id="session-end"
                  type="date"
                  value={sessionEnd}
                  min={sessionStart ? addDays(sessionStart, 1) : yearRange?.min}
                  max={historical ? addDays(today, -1) : yearRange?.max}
                  onChange={(e) => {
                    touch('endDate')
                    setSessionDates(sessionStart, e.target.value)
                  }}
                  aria-invalid={!!errorFor('endDate')}
                  aria-describedby="session-end-error"
                  className={`${field} ${invalid(errorFor('endDate'))}`}
                />
                <FieldError id="session-end-error" message={errorFor('endDate')} />
              </div>
            </div>
          </div>

          {/* 02 — term structure */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="flex items-center gap-2 flex-wrap">
                <span className={sectionLabel}>02 • Term Structure (3-Term Standard)</span>
                {termsAuto ? (
                  <span
                    title="Worked out from the session dates. Change any date and the terms stop following the session."
                    className={`${pill} px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 inline-flex items-center gap-1`}
                  >
                    <Icon name="auto_awesome" className="text-[13px]" /> Auto from session dates
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={fillTermsFromSession}
                    className={`${pill} px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 hover:bg-blue-100 inline-flex items-center gap-1`}
                  >
                    <Icon name="auto_awesome" className="text-[13px]" /> Auto-fill terms from session dates
                  </button>
                )}
              </span>
              <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-100 text-teal-800 ${pill}`}>
                <Icon name="schedule" className="text-[14px]" />
                Total Duration: {totalWeeks} Weeks • {terms.length} Terms
              </span>
            </div>
            <div className="flex flex-col gap-2.5">
              {terms.map((t, i) => {
                // Pickers only offer dates the rules allow: inside the session, after the previous term
                const prevEnd = i > 0 ? terms[i - 1].end : ''
                const startMin = prevEnd ? addDays(prevEnd, 1) : sessionStart || undefined
                const startMax = sessionEnd ? addDays(sessionEnd, -1) : undefined
                const endMin = t.start ? addDays(t.start, 1) : startMin
                const endMax = sessionEnd || undefined
                const midMin = t.start ? addDays(t.start, 1) : undefined
                const midMax = t.end ? addDays(t.end, -1) : undefined
                const err = {
                  start: errorFor(termKey(i, 'startDate')),
                  end: errorFor(termKey(i, 'endDate')),
                  midStart: errorFor(termKey(i, 'midTermStart')),
                  midEnd: errorFor(termKey(i, 'midTermEnd')),
                }
                const canSuggest = !!suggestMidTerm(t.start, t.end)
                return (
                <div key={i} className="p-3.5 rounded-xl bg-slate-50 flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className={`w-6 h-6 rounded-md bg-blue-100 text-blue-700 flex items-center justify-center ${pill}`}>
                        T{i + 1}
                      </span>
                      <span className="text-sm font-semibold text-slate-900">{termLabel(i)}</span>
                    </div>
                    <span className={`text-xs ${termWeeks[i] ? 'text-slate-600' : 'text-red-600'}`}>
                      {termWeeks[i] ? `${termWeeks[i]} Weeks` : 'Invalid dates'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div className="flex flex-col gap-1 text-xs text-slate-600">
                      <label htmlFor={`term-${i}-start`}>Start Date</label>
                      <input
                        id={`term-${i}-start`}
                        type="date"
                        value={t.start}
                        min={startMin}
                        max={startMax}
                        onChange={(e) => updateTerm(i, { start: e.target.value })}
                        aria-invalid={!!err.start}
                        aria-describedby={`term-${i}-start-error`}
                        className={`${termField} ${invalid(err.start)}`}
                      />
                      <FieldError id={`term-${i}-start-error`} message={err.start} />
                    </div>
                    <div className="flex flex-col gap-1 text-xs text-slate-600">
                      <label htmlFor={`term-${i}-end`}>End Date</label>
                      <input
                        id={`term-${i}-end`}
                        type="date"
                        value={t.end}
                        min={endMin}
                        max={endMax}
                        onChange={(e) => updateTerm(i, { end: e.target.value })}
                        aria-invalid={!!err.end}
                        aria-describedby={`term-${i}-end-error`}
                        className={`${termField} ${invalid(err.end)}`}
                      />
                      <FieldError id={`term-${i}-end-error`} message={err.end} />
                    </div>
                    <div className="flex flex-col gap-1 text-xs text-slate-600">
                      <span className="flex items-center justify-between gap-1">
                        <span>
                          Mid-Term Break <span className="text-slate-400">(optional)</span>
                        </span>
                        {t.midAuto && t.midStart ? (
                          <span
                            title="Worked out from the term dates: the week around the middle of the term. Change it if your school differs."
                            className={`${pill} px-1.5 py-0.5 rounded bg-teal-100 text-teal-800 inline-flex items-center gap-0.5`}
                          >
                            <Icon name="auto_awesome" className="text-[12px]" /> Auto
                          </span>
                        ) : (
                          canSuggest && (
                            <button
                              type="button"
                              onClick={() => recalcMid(i)}
                              className={`${pill} text-blue-700 hover:underline inline-flex items-center gap-0.5`}
                            >
                              <Icon name="auto_awesome" className="text-[12px]" /> Auto-fill
                            </button>
                          )
                        )}
                      </span>
                      <div className="flex items-center gap-1">
                        <input
                          type="date"
                          aria-label={`${termLabel(i)} mid-term start`}
                          value={t.midStart}
                          min={midMin}
                          max={midMax}
                          onChange={(e) => updateMid(i, { midStart: e.target.value })}
                          aria-invalid={!!err.midStart}
                          aria-describedby={`term-${i}-mid-error`}
                          className={`${termField} ${invalid(err.midStart)}`}
                        />
                        <span className="text-slate-400">–</span>
                        <input
                          type="date"
                          aria-label={`${termLabel(i)} mid-term end`}
                          value={t.midEnd}
                          min={t.midStart || midMin}
                          max={midMax}
                          onChange={(e) => updateMid(i, { midEnd: e.target.value })}
                          aria-invalid={!!err.midEnd}
                          aria-describedby={`term-${i}-mid-error`}
                          className={`${termField} ${invalid(err.midEnd)}`}
                        />
                        {(t.midStart || t.midEnd) && (
                          <button
                            type="button"
                            onClick={() => updateMid(i, { midStart: '', midEnd: '' })}
                            aria-label={`Clear ${termLabel(i)} mid-term break`}
                            title="No mid-term break"
                            className="w-6 h-6 shrink-0 rounded flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50"
                          >
                            <Icon name="close" className="text-[14px]" />
                          </button>
                        )}
                      </div>
                      <FieldError id={`term-${i}-mid-error`} message={err.midStart ?? err.midEnd} />
                    </div>
                  </div>
                </div>
                )
              })}
            </div>
            <p className="text-[11px] text-slate-500 flex items-start gap-1.5">
              <Icon name="info" className="text-[14px] text-slate-400" />
              The terms and their mid-term breaks are worked out from the session dates: equal terms with a holiday
              between each. Change any date to suit your school. Terms can be any length and gaps are fine, but each
              term must start after the one before ends, and all must fit inside the session.
            </p>
          </div>

          {/* 03 — inheritance & sync (create only; a past session gets no holidays) */}
          {!editing && !historical && (
          <div className="flex flex-col gap-3">
            <span className={sectionLabel}>{isTenant ? '03 • Trust-Wide Inheritance & Sync' : '03 • Public Holidays'}</span>
            <div className="flex flex-col gap-2.5">
              <SwitchRow
                icon="event_busy"
                label="Inherit State & National Statutory Holidays (Lagos, Ogun, FCT)"
                checked={inheritHolidays}
                onChange={setInheritHolidays}
              />
              {isTenant && (
              <SwitchRow
                icon="sync_saved_locally"
                label={`Auto-sync calendar to all ${CAMPUS_COUNT} campus SQLite nodes upon creation`}
                checked={autoSync}
                onChange={setAutoSync}
              />
              )}
            </div>
          </div>
          )}

          {/* 04 — configuration scope & school policy (tenant create only) */}
          {!editing && isTenant && (
          <div className="flex flex-col gap-3">
            <span className={sectionLabel}>04 • Configuration Scope &amp; School Policy</span>
            <SwitchRow
              icon="verified"
              label="Set as default academic calendar — inherited by schools under this tenant"
              checked={setAsDefault}
              onChange={setSetAsDefault}
            />
            {setAsDefault && (
              <>
                <span className="text-xs font-semibold text-slate-900">School-level customization policy</span>
                <PolicyPicker module={calendarModule} value={policy} onChange={setPolicy} />
                {policy === 'enforce' && customSchools > 0 ? (
                  <p className="text-xs text-violet-900 bg-violet-50 px-3 py-2 rounded-lg flex items-start gap-2">
                    <Icon name="lock" className="text-[16px]" />
                    {customSchools} school{customSchools === 1 ? ' uses' : 's use'} a custom calendar. Enforcing switches
                    {customSchools === 1 ? ' it' : ' them'} back to this default; their calendars are archived, not deleted.
                  </p>
                ) : (
                  <p className="text-xs text-slate-600 bg-slate-50 px-3 py-2 rounded-lg flex items-start gap-2">
                    <Icon name="account_tree" className="text-[16px] text-teal-700" />
                    Publishing reaches every school currently inheriting the default. Schools with their own calendar
                    {policy === 'allow' ? ' keep it.' : ' are switched back.'}
                  </p>
                )}
              </>
            )}
          </div>
          )}

          {error && (
            <p role="alert" className="text-sm text-red-700 bg-red-50 px-3 py-2 rounded-lg flex items-center gap-2">
              <Icon name="error" className="text-[18px]" /> {error}
            </p>
          )}
        </form>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 flex items-center justify-between gap-3 flex-wrap">
          <button
            type="button"
            onClick={() => submit(false)}
            disabled={props.saving}
            hidden={editing || historical}
            className="px-4 py-2.5 rounded-lg text-sm font-semibold text-slate-600 hover:bg-slate-200 hover:text-slate-900 transition-colors disabled:opacity-50"
          >
            Save as Draft
          </button>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={props.onClose}
              className="px-4 py-2.5 rounded-lg bg-slate-200 text-slate-900 text-sm font-semibold hover:bg-slate-300 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="new-session-form"
              disabled={props.saving}
              className="px-5 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-all shadow-sm flex items-center gap-2 disabled:opacity-60"
            >
              <Icon name={props.saving ? 'progress_activity' : 'add'} className={`text-[18px] ${props.saving ? 'animate-spin' : ''}`} />
              {props.saving ? 'Saving…' : editing ? 'Save Changes' : historical ? 'Save Past Session' : 'Create Academic Session'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

const invalid = (message?: string) => (message ? 'ring-2 ring-red-500/40 bg-red-50/60' : '')

/** A validation message shown right under its field. */
function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null
  return (
    <p id={id} role="alert" className="text-[11px] leading-4 text-red-700 flex items-start gap-1">
      <Icon name="error" className="text-[13px] mt-px" />
      <span>{message}</span>
    </p>
  )
}

function SwitchRow(props: { icon: string; label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={props.checked}
      onClick={() => props.onChange(!props.checked)}
      className="w-full flex items-center justify-between gap-4 p-3.5 rounded-xl bg-slate-50 hover:bg-slate-100 transition-colors text-left"
    >
      <span className="flex items-center gap-3">
        <Icon name={props.icon} className="text-teal-700 text-[20px]" />
        <span className="text-sm text-slate-900">{props.label}</span>
      </span>
      <span
        className={`w-11 h-6 rounded-full p-0.5 flex items-center shrink-0 transition-colors ${
          props.checked ? 'bg-blue-600 justify-end' : 'bg-slate-300 justify-start'
        }`}
      >
        <span className="w-5 h-5 rounded-full bg-white shadow-sm" />
      </span>
    </button>
  )
}
