// ============================================================================
// STUDENT ATTENDANCE - CLASS REGISTER
// ============================================================================
// One class arm, one school day. Everyone starts as present on a new
// register, so the teacher only marks the exceptions; a day off the school
// approved for the parent starts as excused, for the teacher to confirm. Keyboard: focus a row,
// press P / L / A / E; arrow keys move between students. A reason is asked
// for late, absent and excused (required for excused). The server decides
// who may edit which day and says why when it is read-only.
// Data: GET / PUT /api/v1/attendance/students/arms/{armId}/register?date=
// ============================================================================

import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useRegister, useSaveRegister } from '@/hooks/use-attendance'
import { SECTION_LABEL, errorText, fmtDateTime } from '@/lib/admissions/meta'
import { STATUSES, STATUS_META, isoDate, rateTone, type AttendanceStatus, type Register, type RegisterRow } from '@/lib/attendance/meta'
import { formatPersonName } from '@/lib/format-name'
import { AttendanceShell, Card, ClosedDay, CountUp, DateNav, Icon, Initials, Rise, StatusBar, StatusToggle, StudentRecordDialog, btn } from '@/components/attendance/ui'

type Mark = { status: AttendanceStatus; reason: string }

const REASON_HINT: Record<AttendanceStatus, string> = {
  PRESENT: '',
  LATE: 'Reason for lateness (optional), e.g. traffic',
  ABSENT: 'Reason if known (optional)',
  EXCUSED: 'Reason the absence is excused (required), e.g. hospital note seen',
}

/** Before anyone marks them: present, or excused when the school approved the day off. */
const approvedReason = (row: RegisterRow) => (row.approvedAway ? `Approved by the school (request #${row.approvedAway.requestNumber})` : '')
const startMark = (row: RegisterRow): Mark => (row.approvedAway ? { status: 'EXCUSED', reason: approvedReason(row) } : { status: 'PRESENT', reason: '' })
const initialMarks = (r: Register): Record<string, Mark> =>
  Object.fromEntries(r.rows.map((row) => [row.studentId, row.status ? { status: row.status, reason: row.reason ?? '' } : startMark(row)]))

export default function AttendanceRegisterPage() {
  const { armId } = useParams()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const date = params.get('date') ?? isoDate(new Date())
  const { data: reg, isLoading, error } = useRegister(armId, date)
  const save = useSaveRegister(armId ?? '', date)

  const [marks, setMarks] = useState<Record<string, Mark>>({})
  const [tried, setTried] = useState(false)
  const [q, setQ] = useState('')
  const [student, setStudent] = useState<string | null>(null)
  const [justSaved, setJustSaved] = useState(false)
  const rowRefs = useRef<(HTMLDivElement | null)[]>([])

  // Reset the working copy whenever the saved register changes (new day, after saving)
  useEffect(() => {
    if (reg) {
      setMarks(initialMarks(reg))
      setTried(false)
    }
  }, [reg])

  const saved = useMemo(() => (reg ? initialMarks(reg) : {}), [reg])
  const changed = reg ? reg.rows.filter((r) => saved[r.studentId] && marks[r.studentId] && (saved[r.studentId].status !== marks[r.studentId].status || saved[r.studentId].reason.trim() !== marks[r.studentId].reason.trim())).length : 0
  const dirty = !!reg && (!reg.taken || changed > 0)
  const editable = !!reg?.canEdit

  // Ask before leaving with unsaved changes
  useEffect(() => {
    if (!dirty || !reg?.taken) return
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty, reg?.taken])

  const counts = useMemo(() => {
    const c = { present: 0, late: 0, absent: 0, excused: 0 }
    Object.values(marks).forEach((m) => (c[m.status.toLowerCase() as keyof typeof c] += 1))
    const marked = c.present + c.late + c.absent + c.excused
    return { ...c, marked, rate: marked ? Math.round(((c.present + c.late) * 100) / marked) : null }
  }, [marks])

  const rows = useMemo(
    () => (reg?.rows ?? []).filter((r) => !q.trim() || `${r.firstName} ${r.lastName} ${r.admissionNumber}`.toLowerCase().includes(q.trim().toLowerCase())),
    [reg, q],
  )

  const setStatus = (id: string, status: AttendanceStatus) => {
    const row = reg?.rows.find((r) => r.studentId === id)
    const approved = row ? approvedReason(row) : ''
    setMarks((m) => {
      // The approval is the reason for Excused only
      const typed = m[id]?.reason === approved ? '' : m[id]?.reason ?? ''
      return { ...m, [id]: { status, reason: status === 'PRESENT' ? '' : status === 'EXCUSED' ? typed || approved : typed } }
    })
  }
  const setReason = (id: string, reason: string) => setMarks((m) => ({ ...m, [id]: { ...m[id], reason } }))

  const changeDate = (d: string) => {
    if (dirty && reg?.taken && !window.confirm('You have unsaved changes on this register. Leave without saving?')) return
    setParams(d === isoDate(new Date()) ? {} : { date: d })
  }

  const approved = reg?.rows.filter((r) => r.approvedAway).length ?? 0

  const missingReason = reg?.rows.filter((r) => marks[r.studentId]?.status === 'EXCUSED' && !marks[r.studentId].reason.trim()) ?? []

  const submit = () => {
    if (!reg) return
    setTried(true)
    if (missingReason.length) {
      toast.error(`Give the reason ${formatPersonName(missingReason[0].firstName)} is excused`)
      const i = rows.findIndex((r) => r.studentId === missingReason[0].studentId)
      rowRefs.current[i]?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    save.mutate(
      reg.rows.map((r) => ({ studentId: r.studentId, status: marks[r.studentId].status, reason: marks[r.studentId].reason.trim() || null })),
      {
        onSuccess: (r) => {
          setJustSaved(true)
          setTimeout(() => setJustSaved(false), 1600)
          const absent = r.rows.filter((x) => x.status === 'ABSENT').length
          toast.success(reg.taken ? 'Register updated' : `Register saved${absent ? ` · ${absent} absent` : ' · everyone here'}`)
        },
        onError: (e) => toast.error(errorText(e, 'The register could not be saved')),
      },
    )
  }

  const onRowKey = (e: KeyboardEvent<HTMLDivElement>, i: number, row: RegisterRow) => {
    if ((e.target as HTMLElement).tagName === 'INPUT') return
    const k = e.key.toLowerCase()
    const hit = STATUSES.find((s) => STATUS_META[s].key === k)
    if (hit && editable) {
      e.preventDefault()
      setStatus(row.studentId, hit)
      if (hit === 'PRESENT') rowRefs.current[i + 1]?.focus()
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      rowRefs.current[i + 1]?.focus()
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      rowRefs.current[i - 1]?.focus()
    }
  }

  const backTo = `/student-attendance${date === isoDate(new Date()) ? '' : `?date=${date}`}`

  return (
    <AttendanceShell
      title={reg?.arm ?? 'Class register'}
      subtitle={reg ? `${SECTION_LABEL[reg.section]} · ${reg.classTeacher ? `Class teacher ${formatPersonName(reg.classTeacher)}` : 'No class teacher set'}` : undefined}
      crumbs={[{ label: 'Learner Management' }, { label: 'Attendance', to: backTo }, { label: reg?.arm ?? 'Register' }]}
      actions={<DateNav day={reg?.day} onChange={changeDate} />}
    >
      {isLoading && !reg ? (
        <div className="h-96 rounded-xl bg-slate-200/60 animate-pulse" />
      ) : error || !reg ? (
        <Card className="p-6 text-sm text-red-700 flex items-center gap-3">
          <Icon name="error" className="text-[20px]" />
          {errorText(error, 'This register could not be loaded.')}
          <button type="button" className={`${btn.ghost} ml-auto`} onClick={() => navigate('/student-attendance')}>
            Back to attendance
          </button>
        </Card>
      ) : !reg.day.schoolDay ? (
        <ClosedDay day={reg.day} />
      ) : (
        <>
          {/* ---- Summary strip ---- */}
          <Rise>
            <Card className="p-5 flex flex-col gap-4">
              <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                <div className="flex items-center gap-3">
                  <span className={`w-10 h-10 rounded-xl flex items-center justify-center ${reg.taken ? 'bg-teal-50 text-teal-700' : 'bg-amber-50 text-amber-800'}`}>
                    <Icon name={reg.taken ? 'task_alt' : 'pending_actions'} className="text-[22px]" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{reg.taken ? 'Register taken' : 'Not taken yet'}</p>
                    <p className="text-xs text-slate-500">
                      {reg.taken
                        ? `By ${formatPersonName(reg.takenBy ?? '')} · ${fmtDateTime(reg.takenAt)}${reg.updatedBy ? ` · corrected by ${formatPersonName(reg.updatedBy)} ${fmtDateTime(reg.updatedAt)}` : ''}`
                        : approved
                          ? `Everyone starts as present, except ${approved} with an approved absence. Check them, mark the other exceptions, then save.`
                          : 'Everyone starts as present. Mark only the exceptions, then save.'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 ml-auto flex-wrap">
                  {STATUSES.map((s) => (
                    <span key={s} className={`inline-flex items-center gap-1.5 pl-2 pr-2.5 py-1 rounded-full text-xs font-semibold ${STATUS_META[s].soft} ${STATUS_META[s].text}`}>
                      <Icon name={STATUS_META[s].icon} className="text-[15px]" />
                      <span className="tabular-nums">
                        <CountUp value={counts[s.toLowerCase() as 'present']} />
                      </span>
                      {STATUS_META[s].label}
                    </span>
                  ))}
                  <span className={`text-sm font-bold ml-1 ${rateTone(counts.rate).text}`}>{counts.rate === null ? '' : `${counts.rate}%`}</span>
                </div>
              </div>
              <StatusBar counts={counts} className="h-2.5" />
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative">
                  <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-slate-400" />
                  <input
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="Find a learner"
                    className="pl-9 pr-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-sm w-60 focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
                  />
                </div>
                {editable && (
                  <button type="button" className={btn.ghost} onClick={() => setMarks(Object.fromEntries(reg.rows.map((r) => [r.studentId, startMark(r)])))}>
                    <Icon name="done_all" className="text-[18px]" />
                    {approved ? 'Mark the rest present' : 'Mark all present'}
                  </button>
                )}
                {editable && (
                  <p className="text-[11px] text-slate-400 ml-auto hidden lg:flex items-center gap-1">
                    <Icon name="keyboard" className="text-[15px]" />
                    Click a row, then press <Kbd>P</Kbd> <Kbd>L</Kbd> <Kbd>A</Kbd> <Kbd>E</Kbd>. <Kbd>↑</Kbd> <Kbd>↓</Kbd> move.
                  </p>
                )}
                {reg.notifiesGuardians && reg.day.today && (
                  <p className="text-[11px] text-slate-500 flex items-center gap-1">
                    <Icon name="mail" className="text-[15px]" />
                    Guardians are emailed when their child is marked absent.
                  </p>
                )}
              </div>
            </Card>
          </Rise>

          {!editable && reg.readOnlyReason && (
            <div className="rounded-xl bg-amber-50 ring-1 ring-amber-200 px-4 py-3 text-sm text-amber-900 flex items-center gap-2 att-rise">
              <Icon name="lock" className="text-[18px]" />
              {reg.readOnlyReason}
            </div>
          )}

          {/* ---- Students ---- */}
          <Card className="overflow-hidden">
            {reg.rows.length === 0 ? (
              <p className="px-5 py-12 text-center text-sm text-slate-500">No learners are in this class yet. Enrol learners into {reg.arm} to take its register.</p>
            ) : rows.length === 0 ? (
              <p className="px-5 py-12 text-center text-sm text-slate-500">No learner matches “{q}”.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {rows.map((row, i) => {
                  const m = marks[row.studentId] ?? { status: 'PRESENT' as AttendanceStatus, reason: '' }
                  const meta = STATUS_META[m.status]
                  const needReason = tried && m.status === 'EXCUSED' && !m.reason.trim()
                  return (
                    <div
                      key={row.studentId}
                      ref={(el) => (rowRefs.current[i] = el)}
                      tabIndex={0}
                      onKeyDown={(e) => onRowKey(e, i, row)}
                      className="att-rise px-5 py-3 outline-none focus:bg-blue-50/50 transition-colors"
                      style={{ '--d': `${Math.min(i, 15) * 25}ms` } as CSSProperties}
                    >
                      <div className="flex items-center gap-4">
                        <span className="w-6 text-right text-xs text-slate-400 tabular-nums">{i + 1}</span>
                        <span className="relative">
                          <Initials name={`${row.firstName} ${row.lastName}`} className="w-10 h-10 text-sm" />
                          <span
                            className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full ring-2 ring-white flex items-center justify-center transition-colors"
                            style={{ background: meta.hex }}
                            aria-hidden="true"
                          >
                            <Icon name={meta.icon} className="text-[11px] text-white" />
                          </span>
                        </span>
                        <button type="button" onClick={() => setStudent(row.studentId)} className="min-w-0 flex-1 text-left group">
                          <p className="text-sm font-semibold text-slate-900 truncate group-hover:text-blue-700">
                            {formatPersonName(row.lastName)}, {formatPersonName(row.firstName)}
                          </p>
                          <p className="text-xs text-slate-500 truncate">
                            {row.admissionNumber}
                            {row.termRate !== null && (
                              <>
                                {' · '}term <span className={rateTone(row.termRate).text}>{row.termRate}%</span>
                              </>
                            )}
                            {row.guardianNotified && (
                              <span className="ml-2 inline-flex items-center gap-0.5 text-slate-400">
                                <Icon name="mark_email_read" className="text-[13px]" />
                                guardian emailed
                              </span>
                            )}
                          </p>
                        </button>
                        {row.approvedAway && (
                          <span title={`Request #${row.approvedAway.requestNumber}, approved by the school`} className={`hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold whitespace-nowrap ${STATUS_META.EXCUSED.soft} ${STATUS_META.EXCUSED.text}`}>
                            <Icon name="verified" className="text-[13px]" />
                            Absence approved
                          </span>
                        )}
                        {row.approvedAway && row.status === 'ABSENT' && m.status === 'ABSENT' && editable && (
                          <button type="button" onClick={() => setStatus(row.studentId, 'EXCUSED')} className="text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap">
                            Mark excused
                          </button>
                        )}
                        <StatusToggle value={m.status} disabled={!editable} onChange={(s) => setStatus(row.studentId, s)} />
                      </div>
                      {m.status !== 'PRESENT' && (editable || m.reason) && (
                        <div className="att-slide pl-[88px] pr-1 pt-2">
                          {editable ? (
                            <input
                              value={m.reason}
                              maxLength={300}
                              onChange={(e) => setReason(row.studentId, e.target.value)}
                              placeholder={REASON_HINT[m.status]}
                              className={`w-full max-w-xl px-3 py-1.5 rounded-lg text-sm border focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 ${
                                needReason ? 'border-red-400 bg-red-50' : 'border-slate-200 bg-slate-50'
                              }`}
                            />
                          ) : (
                            <p className="text-xs text-slate-600">“{m.reason}”</p>
                          )}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </Card>

          {/* room for the save bar */}
          {editable && <div className="h-36" />}
          {editable && reg.rows.length > 0 && (
            <div
              className={`fixed bottom-0 left-72 right-0 z-30 transition-transform duration-300 ease-out ${dirty || justSaved ? 'translate-y-0' : 'translate-y-full'}`}
            >
              <div className="mx-8 mb-24 rounded-2xl bg-slate-900 text-white shadow-2xl px-5 py-3 flex items-center gap-4">
                <Icon name={reg.taken ? 'edit_note' : 'fact_check'} className="text-[22px] text-blue-300" />
                <p className="text-sm flex-1">
                  {justSaved ? (
                    <span className="font-semibold">Saved</span>
                  ) : reg.taken ? (
                    <>
                      <b>
                        {changed} change{changed === 1 ? '' : 's'}
                      </b>{' '}
                      not saved yet
                    </>
                  ) : (
                    <>
                      <b>{reg.rows.length} learner{reg.rows.length === 1 ? '' : 's'}</b> · {counts.absent} absent, {counts.late} late, {counts.excused} excused
                    </>
                  )}
                </p>
                {reg.taken && changed > 0 && !justSaved && (
                  <button type="button" className="px-3 py-2 rounded-lg text-sm font-semibold text-slate-300 hover:text-white hover:bg-white/10" onClick={() => setMarks(saved)}>
                    Undo
                  </button>
                )}
                <button
                  type="button"
                  disabled={save.isPending || justSaved}
                  onClick={submit}
                  className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-sm font-bold flex items-center gap-2 transition-colors disabled:opacity-70"
                >
                  {justSaved ? (
                    <Icon name="check_circle" className="text-[20px] att-pop" />
                  ) : save.isPending ? (
                    <span className="w-4 h-4 rounded-full border-2 border-white/40 border-t-white animate-spin" />
                  ) : (
                    <Icon name="save" className="text-[18px]" />
                  )}
                  {justSaved ? 'Saved' : reg.taken ? 'Save changes' : 'Save register'}
                </button>
              </div>
            </div>
          )}
        </>
      )}
      {student && <StudentRecordDialog studentId={student} onClose={() => setStudent(null)} />}
    </AttendanceShell>
  )
}


function Kbd({ children }: { children: string }) {
  return <kbd className="px-1.5 py-0.5 rounded bg-slate-100 ring-1 ring-slate-200 text-[10px] font-bold text-slate-600">{children}</kbd>
}
