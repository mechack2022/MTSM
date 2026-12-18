// ============================================================================
// CANDIDATE EXAM PORTAL (/exam) - public, no account
// ============================================================================
// Applicants have no account, so they sign in with the candidate number and
// one-time access code from their exam slip. For supervised tests the
// invigilator also enters the centre PIN. Answers save as the candidate goes,
// the timer is fixed by the server from the start time, the test submits itself
// when time runs out, and leaving the page is logged. Scores are never shown
// here; the school publishes results and the guardian is emailed.
// Data: /api/v1/exam/* with an exam token (X-Exam-Token), not a staff login.
// The server marks the answers and never sends correct answers to the browser.
// ============================================================================

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Icon } from '@/components/config-inheritance/ConfigInheritance'
import { examApi } from '@/hooks/use-admissions'
import { QUESTION_TYPE_META, subjectName, type ExamSession } from '@/lib/admissions/meta'
import { formatPersonName } from '@/lib/format-name'

const SESSION_KEY = 'mtsms.exam.session'
const field =
  'w-full px-4 py-3 rounded-xl bg-white ring-1 ring-slate-300 text-slate-900 text-lg focus:outline-none focus:ring-2 focus:ring-blue-600 placeholder:text-slate-400'

const msg = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong. Please ask the invigilator.')

export default function ExamPortalPage() {
  const [token, setToken] = useState<string | null>(() => sessionStorage.getItem(SESSION_KEY))
  const [session, setSession] = useState<ExamSession | null>(null)
  // Server time minus browser time, so a wrong computer clock cannot change the timer
  const [offset, setOffset] = useState(0)
  const [loadError, setLoadError] = useState('')

  const signOut = useCallback((reason = '') => {
    sessionStorage.removeItem(SESSION_KEY)
    setToken(null)
    setSession(null)
    setLoadError(reason)
  }, [])

  const accept = useCallback((s: ExamSession) => {
    setOffset(Date.parse(s.serverNow) - Date.now())
    setSession(s)
  }, [])

  const reload = useCallback(async () => {
    if (!token) return
    try {
      accept(await examApi.session(token))
    } catch (e) {
      signOut(msg(e))
    }
  }, [token, accept, signOut])

  useEffect(() => {
    if (token && !session) void reload()
  }, [token, session, reload])

  let content
  if (!token) {
    content = (
      <Login
        notice={loadError}
        onIn={(t) => {
          sessionStorage.setItem(SESSION_KEY, t)
          setLoadError('')
          setToken(t)
        }}
      />
    )
  } else if (!session) {
    content = (
      <div className="flex-1 flex items-center justify-center text-slate-500">
        <Icon name="hourglass_empty" className="text-[28px] mr-2" />
        Loading your test…
      </div>
    )
  } else if (session.status === 'SUBMITTED' || session.status === 'ABSENT') {
    content = <Done name={formatPersonName(session.firstName)} absent={session.status === 'ABSENT'} onExit={() => signOut()} />
  } else if (session.status === 'SCHEDULED') {
    content = <Instructions session={session} token={token} onStarted={accept} onCancel={() => signOut()} />
  } else {
    content = <Sitting key={session.startedAt} session={session} token={token} offset={offset} onFinished={reload} />
  }

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col">
      <header className="h-14 bg-white shadow-sm flex items-center justify-between px-6">
        <div className="flex items-center gap-2 font-bold text-slate-900">
          <Icon name="school" className="text-[22px] text-blue-700" />
          Entrance Test
        </div>
        {session && (
          <span className="text-sm text-slate-600">
            {formatPersonName(session.firstName)} · <span className="font-mono">{session.candidateNo}</span>
          </span>
        )}
      </header>
      <div className="flex-1 flex">{content}</div>
    </div>
  )
}

function Login({ onIn, notice }: { onIn: (token: string) => void; notice: string }) {
  const [no, setNo] = useState('')
  const [code, setCode] = useState('')
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!no.trim() || !code.trim()) return setError('Enter your candidate number and access code from the exam slip.')
    setBusy(true)
    setError('')
    try {
      onIn(await examApi.login(no.trim().toUpperCase(), code.trim().toUpperCase(), pin))
    } catch (err) {
      setError(msg(err))
    } finally {
      setBusy(false)
    }
  }
  const shown = error || notice
  return (
    <div className="flex-1 flex items-center justify-center p-6">
      <form onSubmit={submit} noValidate className="w-full max-w-md bg-white rounded-2xl shadow-xl p-8 flex flex-col gap-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Sign in to your test</h1>
          <p className="text-sm text-slate-600 mt-1">Use the candidate number and access code on your exam slip.</p>
        </div>
        <div>
          <label className="block text-sm font-semibold text-slate-800 mb-1.5">Candidate number</label>
          <input value={no} onChange={(e) => setNo(e.target.value)} placeholder="e.g. JSS1-0001" maxLength={30} className={`${field} font-mono uppercase`} autoFocus autoComplete="off" />
        </div>
        <div>
          <label className="block text-sm font-semibold text-slate-800 mb-1.5">Access code</label>
          <input value={code} onChange={(e) => setCode(e.target.value.replace(/\s/g, ''))} placeholder="8 characters" maxLength={12} className={`${field} font-mono uppercase tracking-widest`} autoComplete="off" />
        </div>
        <div className="rounded-xl bg-slate-50 p-4">
          <label className="block text-sm font-semibold text-slate-800 mb-1.5 flex items-center gap-1.5">
            <Icon name="key" className="text-[18px]" />
            Centre PIN <span className="font-normal text-slate-500">(invigilator)</span>
          </label>
          <input value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} type="password" inputMode="numeric" maxLength={6} className={`${field} font-mono tracking-[0.5em]`} autoComplete="off" />
          <p className="text-xs text-slate-500 mt-1.5">At a school test centre the invigilator types this in. Leave it empty for a remote test.</p>
        </div>
        {shown && (
          <p className="text-sm font-medium text-red-700 bg-red-50 rounded-lg px-3 py-2 flex items-start gap-2" role="alert">
            <Icon name="error" className="text-[18px] mt-0.5" />
            {shown}
          </p>
        )}
        <button type="submit" disabled={busy} className="w-full py-3.5 rounded-xl bg-blue-600 text-white font-bold text-lg hover:bg-blue-700 disabled:opacity-60">
          {busy ? 'Checking…' : 'Continue'}
        </button>
      </form>
    </div>
  )
}

function Instructions({ session, token, onStarted, onCancel }: { session: ExamSession; token: string; onStarted: (s: ExamSession) => void; onCancel: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const start = async () => {
    setBusy(true)
    setError('')
    try {
      onStarted(await examApi.start(token))
    } catch (e) {
      setError(msg(e))
      setBusy(false)
    }
  }
  return (
    <div className="flex-1 flex items-center justify-center p-6">
      <div className="w-full max-w-2xl bg-white rounded-2xl shadow-xl p-8 flex flex-col gap-6">
        <div>
          <p className="text-sm font-semibold text-blue-700">Welcome, {formatPersonName(session.firstName)}</p>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">{session.paperName}</h1>
        </div>
        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-2xl font-bold text-slate-900">{session.questionCount}</p>
            <p className="text-xs text-slate-500">questions</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-2xl font-bold text-slate-900">{session.durationMinutes}</p>
            <p className="text-xs text-slate-500">minutes</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="text-2xl font-bold text-slate-900">{session.subjects.length}</p>
            <p className="text-xs text-slate-500">subjects</p>
          </div>
        </div>
        <div>
          <p className="text-sm font-semibold text-slate-800 mb-1">Subjects</p>
          <p className="text-sm text-slate-600">{session.subjects.map(subjectName).join(' · ')}</p>
        </div>
        {session.instructions && <div className="rounded-xl bg-blue-50 p-4 text-sm text-blue-900 whitespace-pre-line">{session.instructions}</div>}
        <ul className="text-sm text-slate-600 list-disc ml-5 space-y-1">
          <li>The timer starts when you press Start and keeps running even if the page closes.</li>
          <li>When time runs out, your test is submitted automatically.</li>
          <li>Leaving this page or switching tabs is recorded.</li>
        </ul>
        {error && (
          <p className="text-sm font-medium text-red-700 bg-red-50 rounded-lg px-3 py-2" role="alert">
            {error}
          </p>
        )}
        <div className="flex justify-between gap-3">
          <button type="button" onClick={onCancel} className="px-5 py-3 rounded-xl text-slate-600 font-semibold hover:bg-slate-100">
            Not me
          </button>
          <button type="button" disabled={busy} onClick={start} className="px-8 py-3 rounded-xl bg-blue-600 text-white font-bold text-lg hover:bg-blue-700 flex items-center gap-2 disabled:opacity-60">
            {busy ? 'Starting…' : 'Start test'}
            <Icon name="arrow_forward" className="text-[22px]" />
          </button>
        </div>
      </div>
    </div>
  )
}

function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(t)
  }, [ms])
  return now
}

type SaveState = 'idle' | 'saving' | 'saved' | 'failed'

function Sitting({ session, token, offset, onFinished }: { session: ExamSession; token: string; offset: number; onFinished: () => void }) {
  const now = useNow()
  const items = useMemo(() => session.sections.flatMap((s) => s.questions.map((q) => ({ section: s, q }))), [session.sections])
  const [answers, setAnswers] = useState<Record<string, string[]>>(session.answers ?? {})
  const [failed, setFailed] = useState<Record<string, string[]>>({})
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const [saveError, setSaveError] = useState('')
  const [idx, setIdx] = useState(0)
  const [flags, setFlags] = useState<Record<string, boolean>>({})
  const [confirming, setConfirming] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [warn, setWarn] = useState(false)
  const pending = useRef(0)
  const finished = useRef(false)

  const deadline = session.deadlineAt ? Date.parse(session.deadlineAt) : Number.POSITIVE_INFINITY
  const left = Math.max(0, deadline - (now + offset))
  const mm = Math.floor(left / 60_000)
  const ss = Math.floor((left % 60_000) / 1000)

  const finish = useCallback(async () => {
    if (finished.current) return
    finished.current = true
    setSubmitting(true)
    try {
      await examApi.submit(token)
    } catch {
      // Already submitted (e.g. by the server when time ran out): just reload
    }
    onFinished()
  }, [token, onFinished])

  // The server also submits late sittings; this only ends the page promptly
  useEffect(() => {
    if (left === 0) void finish()
  }, [left, finish])

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') {
        examApi.tabSwitch(token).catch(() => undefined)
        setWarn(true)
      }
    }
    document.addEventListener('visibilitychange', onHide)
    return () => document.removeEventListener('visibilitychange', onHide)
  }, [token])

  const save = useCallback(
    async (questionId: string, optionIds: string[]) => {
      pending.current += 1
      setSaveState('saving')
      try {
        await examApi.answer(token, questionId, optionIds)
        setFailed(({ [questionId]: _, ...rest }) => rest)
        if (pending.current === 1) setSaveState('saved')
        setSaveError('')
      } catch (e) {
        setFailed((f) => ({ ...f, [questionId]: optionIds }))
        setSaveState('failed')
        setSaveError(msg(e))
      } finally {
        pending.current -= 1
      }
    },
    [token],
  )

  const retryFailed = () => Object.entries(failed).forEach(([q, v]) => void save(q, v))

  const answered = (qid: string) => (answers[qid] ?? []).length > 0
  const unanswered = items.filter((x) => !answered(x.q.id)).length
  const cur = items[idx]
  if (!cur) {
    return <div className="flex-1 flex items-center justify-center text-slate-600">This test has no questions. Please tell the invigilator.</div>
  }
  const q = cur.q
  const value = answers[q.id] ?? []
  const choose = (v: string[]) => {
    setAnswers((a) => ({ ...a, [q.id]: v }))
    void save(q.id, v)
  }
  const failedCount = Object.keys(failed).length

  return (
    <div className="flex-1 flex">
      {/* Navigator */}
      <aside className="w-72 bg-white border-r border-slate-200 p-5 flex flex-col gap-5 overflow-y-auto">
        <div className={`rounded-xl p-4 text-center ${left < 5 * 60_000 ? 'bg-red-50 text-red-700' : 'bg-slate-50 text-slate-900'}`}>
          <p className="text-xs font-semibold uppercase tracking-wide opacity-70">Time left</p>
          <p className="text-3xl font-bold tabular-nums">{Number.isFinite(left) ? `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}` : '--:--'}</p>
        </div>
        {session.sections.map((s) => (
          <div key={s.id}>
            <p className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-2">{subjectName(s.subject)}</p>
            <div className="grid grid-cols-5 gap-1.5">
              {items.map((it, i) =>
                it.section.id !== s.id ? null : (
                  <button
                    key={it.q.id}
                    type="button"
                    onClick={() => setIdx(i)}
                    className={`h-9 rounded-lg text-sm font-semibold relative ${
                      i === idx ? 'ring-2 ring-blue-600 bg-white text-blue-700' : answered(it.q.id) ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {i + 1}
                    {flags[it.q.id] && <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-amber-500" />}
                    {failed[it.q.id] && <span className="absolute -bottom-1 -right-1 w-2.5 h-2.5 rounded-full bg-red-600" />}
                  </button>
                ),
              )}
            </div>
          </div>
        ))}
        <div className="mt-auto text-xs text-slate-500 flex flex-col gap-1">
          {failedCount ? (
            <span className="flex items-start gap-1.5 text-red-700">
              <Icon name="cloud_off" className="text-[16px]" />
              <span>
                {failedCount} answer{failedCount === 1 ? '' : 's'} not saved. {saveError}{' '}
                <button type="button" className="font-semibold underline" onClick={retryFailed}>
                  Try again
                </button>
              </span>
            </span>
          ) : (
            <span className="flex items-center gap-1.5">
              <Icon name={saveState === 'saving' ? 'cloud_sync' : 'cloud_done'} className={`text-[16px] ${saveState === 'saving' ? 'text-slate-400' : 'text-green-600'}`} />
              {saveState === 'saving' ? 'Saving…' : 'Answers saved automatically'}
            </span>
          )}
          <span>
            {items.length - unanswered} of {items.length} answered
          </span>
        </div>
        <button type="button" onClick={() => setConfirming(true)} className="w-full py-3 rounded-xl bg-green-600 text-white font-bold hover:bg-green-700">
          Submit test
        </button>
      </aside>

      {/* Question */}
      <main className="flex-1 p-8 flex flex-col">
        {warn && (
          <div className="mb-4 px-4 py-3 rounded-xl bg-amber-100 text-amber-900 text-sm flex items-center gap-2">
            <Icon name="warning" className="text-[20px]" />
            You left the test page. This has been recorded for the school.
            <button type="button" className="ml-auto font-semibold" onClick={() => setWarn(false)}>
              OK
            </button>
          </div>
        )}
        <div className="max-w-3xl w-full mx-auto bg-white rounded-2xl shadow-sm p-8 flex-1 flex flex-col">
          <div className="flex items-center justify-between text-sm text-slate-500 mb-4">
            <span>
              Question {idx + 1} of {items.length} · {subjectName(cur.section.subject)}
            </span>
            <span>
              {q.marks} mark{q.marks === 1 ? '' : 's'}
            </span>
          </div>
          <p className="text-xl font-medium text-slate-900 leading-relaxed whitespace-pre-line">{q.text}</p>
          <p className="text-xs text-slate-400 mt-1">{q.type === 'MULTIPLE' ? 'Choose all that apply' : QUESTION_TYPE_META[q.type].label}</p>

          <div className="mt-6 flex flex-col gap-3">
            {q.options.map((o, i) => {
              const on = value.includes(o.id)
              return (
                <button
                  key={o.id}
                  type="button"
                  disabled={submitting}
                  onClick={() => choose(q.type === 'MULTIPLE' ? (on ? value.filter((v) => v !== o.id) : [...value, o.id]) : [o.id])}
                  className={`flex items-center gap-4 p-4 rounded-xl text-left text-lg ring-1 transition-all ${on ? 'ring-2 ring-blue-600 bg-blue-50' : 'ring-slate-200 hover:bg-slate-50'}`}
                >
                  <span className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-sm ${on ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
                    {q.type === 'MULTIPLE' ? <Icon name={on ? 'check_box' : 'check_box_outline_blank'} className="text-[20px]" /> : String.fromCharCode(65 + i)}
                  </span>
                  {o.text}
                </button>
              )
            })}
          </div>

          <div className="mt-auto pt-8 flex items-center justify-between">
            <button type="button" disabled={idx === 0} onClick={() => setIdx(idx - 1)} className="px-5 py-3 rounded-xl font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-30 flex items-center gap-1">
              <Icon name="arrow_back" className="text-[20px]" />
              Previous
            </button>
            <button
              type="button"
              onClick={() => setFlags({ ...flags, [q.id]: !flags[q.id] })}
              className={`px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-1.5 ${flags[q.id] ? 'bg-amber-100 text-amber-800' : 'text-slate-500 hover:bg-slate-100'}`}
            >
              <Icon name="flag" className="text-[18px]" />
              {flags[q.id] ? 'Flagged' : 'Flag to review'}
            </button>
            {idx < items.length - 1 ? (
              <button type="button" onClick={() => setIdx(idx + 1)} className="px-6 py-3 rounded-xl bg-blue-600 text-white font-semibold hover:bg-blue-700 flex items-center gap-1">
                Next
                <Icon name="arrow_forward" className="text-[20px]" />
              </button>
            ) : (
              <button type="button" onClick={() => setConfirming(true)} className="px-6 py-3 rounded-xl bg-green-600 text-white font-semibold hover:bg-green-700">
                Finish
              </button>
            )}
          </div>
        </div>
      </main>

      {(confirming || submitting) && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-7 flex flex-col gap-4">
            {submitting ? (
              <>
                <h2 className="text-xl font-bold text-slate-900">Submitting your test…</h2>
                <p className="text-slate-600">{left === 0 ? 'Time is up. ' : ''}Please wait.</p>
              </>
            ) : (
              <>
                <h2 className="text-xl font-bold text-slate-900">Submit your test?</h2>
                <p className="text-slate-600">
                  {unanswered ? (
                    <>
                      You have <span className="font-bold text-amber-700">{unanswered} unanswered question{unanswered === 1 ? '' : 's'}</span>.{' '}
                    </>
                  ) : (
                    'You have answered every question. '
                  )}
                  {failedCount > 0 && <span className="font-bold text-red-700">{failedCount} answer(s) are not saved yet. </span>}
                  You cannot change your answers after submitting.
                </p>
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setConfirming(false)} className="px-5 py-2.5 rounded-xl font-semibold text-slate-700 hover:bg-slate-100">
                    Keep working
                  </button>
                  <button type="button" onClick={() => void finish()} className="px-5 py-2.5 rounded-xl bg-green-600 text-white font-bold hover:bg-green-700">
                    Submit
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function Done({ name, absent, onExit }: { name: string; absent: boolean; onExit: () => void }) {
  return (
    <div className="flex-1 flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl p-8 text-center flex flex-col items-center gap-4">
        <div className={`w-16 h-16 rounded-full flex items-center justify-center ${absent ? 'bg-slate-100 text-slate-600' : 'bg-green-100 text-green-700'}`}>
          <Icon name={absent ? 'event_busy' : 'task_alt'} className="text-[36px]" />
        </div>
        <h1 className="text-2xl font-bold text-slate-900">{absent ? `${name}, this sitting is closed` : `Well done, ${name}!`}</h1>
        <p className="text-slate-600">
          {absent ? 'You were marked absent for this test. Please contact the school.' : 'Your test has been submitted. The school will send the result to your parent or guardian by email.'}
        </p>
        <button type="button" onClick={onExit} className="mt-2 px-6 py-3 rounded-xl bg-slate-900 text-white font-semibold">
          Finish
        </button>
      </div>
    </div>
  )
}
