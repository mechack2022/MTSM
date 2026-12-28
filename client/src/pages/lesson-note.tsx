// ============================================================================
// ONE LESSON NOTE
// ============================================================================
// Teachers: /lesson-notes/:termId/:className/:subjectId/:week — write the
// week's note from the school's template (topic filled in from the scheme of
// work), start from an earlier note, save, submit, take back.
// Leaders: /lesson-notes/view/:id — read it, approve it or return it.
// The side panel shows how complete the note is, where it stands, and the
// scheme of work around this week.
// ============================================================================

import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { AttendanceShell, Card, CardHeader, Dialog, EmptyState, Icon, Initials, Rise, btn, inputCls, labelCls } from '@/components/attendance/ui'
import { Req } from '@/components/admissions/ui'
import { DueBadge, NoteStatusPill, ProgressRing, SubjectTile } from '@/components/lessonnotes/ui'
import { fetchNote, useEarlierNotes, useMyNote, useNoteAction, useNoteById, useReviewAction } from '@/hooks/use-lesson-notes'
import { errorText } from '@/lib/admissions/meta'
import { notePath, schemePath, weekRange, type Note, type NoteRequest } from '@/lib/lessonnote/types'

export function MyLessonNotePage() {
  const { termId = '', className = '', subjectId = '', week = '1' } = useParams()
  const q = useMyNote(termId, className, subjectId, Number(week))
  return <Frame q={q} mode="teacher" />
}

export function ViewLessonNotePage() {
  const { id = '' } = useParams()
  const q = useNoteById(id)
  return <Frame q={q} mode="view" />
}

const when = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

function Frame({ q, mode }: { q: { data?: Note; isLoading?: boolean; isError: boolean; error: unknown; refetch: () => void }; mode: 'teacher' | 'view' }) {
  const n = q.data
  const back = mode === 'teacher' ? { label: 'My lesson notes', to: '/lesson-notes' } : { label: 'Review lesson notes', to: n ? `/lesson-notes/review?term=${n.term.id}&week=${n.week}` : '/lesson-notes/review' }
  return (
    <AttendanceShell
      title={n ? `${n.subjectName} · Week ${n.week}` : 'Lesson note'}
      subtitle={n ? `${n.levelLabel}${n.arms.length ? ` (${n.arms.join(', ')})` : ''} · ${n.term.name}, ${n.term.session} · ${weekRange({ start: n.weekStart, end: n.weekEnd })}` : undefined}
      crumbs={[{ label: back.label, to: back.to }, { label: n ? `${n.subjectName} · Week ${n.week}` : 'Lesson note' }]}
      actions={n && mode === 'teacher' && (
        <div className="flex items-center gap-1">
          {n.week > 1 && <Link to={notePath(n.term.id, n.className, n.subjectId, n.week - 1)} className={btn.ghost} aria-label="Previous week"><Icon name="chevron_left" className="text-[20px]" /> W{n.week - 1}</Link>}
          {n.week < n.weeksInTerm && <Link to={notePath(n.term.id, n.className, n.subjectId, n.week + 1)} className={btn.ghost} aria-label="Next week">W{n.week + 1} <Icon name="chevron_right" className="text-[20px]" /></Link>}
        </div>
      )}
    >
      {q.isLoading && !n ? (
        <div className="grid lg:grid-cols-3 gap-6"><div className="lg:col-span-2 h-96 rounded-xl bg-slate-200/60 animate-pulse" /><div className="h-96 rounded-xl bg-slate-200/60 animate-pulse" /></div>
      ) : q.isError && !n ? (
        <Card><EmptyState icon="event_busy" title="Can't open this lesson note" body={errorText(q.error)} action={<button className={btn.primary} onClick={() => q.refetch()}>Try again</button>} /></Card>
      ) : !n ? null : (
        <Editor key={`${n.id ?? 'new'}-${n.week}-${n.status}-${n.updatedAt}`} note={n} />
      )}
    </AttendanceShell>
  )
}

function Editor({ note: n }: { note: Note }) {
  // A note without a topic starts with the scheme's, as real text the teacher may change
  const startTopic = n.topic ?? (n.canEdit ? n.schemeTopic : null) ?? ''
  const [topic, setTopic] = useState(startTopic)
  const [subTopic, setSubTopic] = useState(n.subTopic ?? '')
  const [content, setContent] = useState<Record<string, string>>(n.content ?? {})
  const [picking, setPicking] = useState(false)
  const [reviewing, setReviewing] = useState<'approve' | 'return' | null>(null)
  const action = useNoteAction()
  const editable = n.canEdit
  // The scheme may be written while this page is already open or cached: fill a topic still empty
  useEffect(() => {
    if (startTopic) setTopic((t) => (t.trim() ? t : startTopic))
  }, [startTopic])

  const body: NoteRequest = { topic: topic.trim() || null, subTopic: subTopic.trim() || null, content }
  const dirty = useMemo(() => {
    if (startTopic !== topic || (n.subTopic ?? '') !== subTopic) return true
    const keys = new Set([...Object.keys(n.content ?? {}), ...Object.keys(content)])
    return [...keys].some((k) => (n.content?.[k] ?? '').trim() !== (content[k] ?? '').trim())
  }, [n, startTopic, topic, subTopic, content])

  useEffect(() => {
    if (!dirty || !editable) return
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty, editable])

  const filled = (code: string) => !!(content[code] ?? '').trim()
  const required = n.sections.filter((s) => s.required)
  const missing = [!topic.trim() && 'Topic', ...required.filter((s) => !filled(s.code!)).map((s) => s.label)].filter(Boolean) as string[]
  const doneCount = (topic.trim() ? 1 : 0) + n.sections.filter((s) => filled(s.code!)).length
  const ids = { termId: n.term.id, className: n.className, subjectId: n.subjectId, week: n.week }
  const save = () => action.mutate({ ...ids, kind: 'save', body }, { onSuccess: () => toast.success('Lesson note saved') })
  const submit = () => action.mutate({ ...ids, kind: 'submit', body }, { onSuccess: (d) => toast.success(d.late ? 'Submitted (after the due date)' : 'Submitted for review') })
  const withdraw = () => action.mutate({ ...ids, kind: 'withdraw' }, { onSuccess: () => toast.success('Taken back. You can change it now.') })
  const jump = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'center' })

  const useEarlier = async (id: string) => {
    try {
      const e = await fetchNote(id)
      const codes = new Set(n.sections.map((s) => s.code))
      const c: Record<string, string> = {}
      for (const [k, v] of Object.entries(e.content)) if (codes.has(k)) c[k] = v
      setContent(c)
      if (!topic.trim() && e.topic) setTopic(e.topic)
      if (!subTopic.trim() && e.subTopic) setSubTopic(e.subTopic)
      setPicking(false)
      toast.success('Copied. Change what you need, then save.')
    } catch (err) {
      toast.error(errorText(err))
    }
  }

  return (
    <div className="grid lg:grid-cols-3 gap-6 pb-24 items-start">
      {/* ---------------------------------------------------------------- the note */}
      <div className="lg:col-span-2 flex flex-col gap-5">
        <Rise>
          <Card className="p-5 flex items-center gap-4 flex-wrap">
            <SubjectTile icon={n.subjectIcon} name={n.subjectName} size="lg" />
            <div className="flex-1 min-w-[200px]">
              <p className="text-lg font-bold text-slate-900">{n.subjectName} <span className="font-medium text-slate-500">· {n.levelLabel}</span></p>
              <p className="text-sm text-slate-600">Week {n.week} of {n.weeksInTerm}{n.teacherName ? ` · ${n.teacherName}` : ''}</p>
            </div>
            <div className="flex flex-col items-end gap-1.5">
              <NoteStatusPill status={n.status} late={n.late} label={n.status ? undefined : 'Not started'} />
              {!n.submittedAt && <DueBadge due={n.due} />}
            </div>
          </Card>
        </Rise>

        {n.reviewComment && (
          <Rise i={1}>
            <div className={`rounded-xl border p-4 text-sm flex gap-3 ${n.status === 'RETURNED' ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-teal-200 bg-teal-50 text-teal-900'}`}>
              <Initials name={n.reviewedBy ?? '?'} className="w-9 h-9 text-xs bg-white/70" />
              <div>
                <div className="font-semibold">{n.status === 'RETURNED' ? 'Returned' : 'Comment'} from {n.reviewedBy}{n.reviewedAt && <span className="font-normal opacity-75"> · {when(n.reviewedAt)}</span>}</div>
                <p className="mt-0.5 whitespace-pre-wrap">{n.reviewComment}</p>
              </div>
            </div>
          </Rise>
        )}
        {n.readOnlyReason && !n.reviewComment && (
          <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-700 flex gap-3"><Icon name="lock" className="text-[20px] text-slate-400" /> {n.readOnlyReason}</div>
        )}

        <Rise i={1}>
          <Card className="p-5 flex flex-col gap-4">
            <div className="grid md:grid-cols-2 gap-4">
              <div id="sec-topic">
                <label className={labelCls} htmlFor="ln-topic">Topic <Req /></label>
                {editable ? <input id="ln-topic" className={inputCls} value={topic} onChange={(e) => setTopic(e.target.value)} maxLength={300} placeholder="What this week is about" />
                  : <p className="text-sm font-semibold text-slate-900 py-1">{topic || '—'}</p>}
              </div>
              <div>
                <label className={labelCls} htmlFor="ln-sub">Sub-topic</label>
                {editable ? <input id="ln-sub" className={inputCls} value={subTopic} onChange={(e) => setSubTopic(e.target.value)} maxLength={300} />
                  : <p className="text-sm text-slate-800 py-1">{subTopic || '—'}</p>}
              </div>
            </div>
            {editable && (
              <div className="flex flex-wrap items-center gap-2">
                <button className={btn.ghost} onClick={() => setPicking(true)}><Icon name="content_copy" className="text-[18px]" /> Start from an earlier note</button>
                {n.schemeTopic && topic.trim() !== n.schemeTopic && (
                  <button className={btn.ghost} onClick={() => setTopic(n.schemeTopic!)}><Icon name="bookmark" className="text-[18px]" /> Use the scheme's topic</button>
                )}
              </div>
            )}
          </Card>
        </Rise>

        {n.sections.map((s, i) => {
          const v = content[s.code!] ?? ''
          const ok = filled(s.code!)
          return (
            <Rise key={s.code} i={i + 2}>
              <Card className={`p-5 transition-shadow ${editable ? 'focus-within:ring-2 focus-within:ring-blue-200' : ''}`}>
                <div id={`sec-${s.code}`} className="flex items-center gap-3 mb-2 scroll-mt-24">
                  <span className={`w-7 h-7 rounded-full text-xs font-bold flex items-center justify-center shrink-0 transition-colors ${ok ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
                    {ok ? <Icon name="check" className="text-[16px]" /> : i + 1}
                  </span>
                  <label className="text-sm font-semibold text-slate-900 flex-1" htmlFor={`ln-${s.code}`}>{s.label} {s.required && <Req />}</label>
                  {editable && v.length > 0 && <span className="text-[11px] text-slate-400 tabular-nums">{v.length}/4000</span>}
                </div>
                {editable ? (
                  <textarea id={`ln-${s.code}`} rows={s.code === 'PRESENTATION' ? 9 : s.code === 'DURATION' ? 1 : 4} className={`${inputCls} resize-y`}
                    placeholder={s.hint ?? ''} value={v} maxLength={4000} onChange={(e) => setContent((c) => ({ ...c, [s.code!]: e.target.value }))} />
                ) : (
                  <p className={`text-sm whitespace-pre-wrap pl-10 ${v ? 'text-slate-800' : 'text-slate-400 italic'}`}>{v || 'Not filled in'}</p>
                )}
              </Card>
            </Rise>
          )
        })}
      </div>

      {/* ---------------------------------------------------------------- side panel */}
      <aside className="flex flex-col gap-5 lg:sticky lg:top-20">
        <Rise i={1}>
          <Card>
            <CardHeader icon="checklist" title={editable ? 'Getting it ready' : 'What it covers'} />
            <div className="px-5 pt-4 flex items-center gap-4">
              <ProgressRing done={doneCount} total={n.sections.length + 1} size={64} stroke={6} label="Parts filled in" />
              <p className="text-sm text-slate-600">
                {editable ? (missing.length ? <>Fill in <b className="text-slate-900">{missing.length}</b> more required part{missing.length === 1 ? '' : 's'} to submit.</> : <span className="text-teal-700 font-semibold">Ready to submit.</span>)
                  : `${doneCount} of ${n.sections.length + 1} parts filled in.`}
              </p>
            </div>
            <ul className="px-3 py-3">
              {[{ code: 'topic', label: 'Topic', required: true, ok: !!topic.trim() }, ...n.sections.map((s) => ({ code: s.code!, label: s.label, required: s.required, ok: filled(s.code!) }))].map((x) => (
                <li key={x.code}>
                  <button onClick={() => jump(`sec-${x.code}`)} className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-sm text-left hover:bg-slate-50">
                    <Icon name={x.ok ? 'check_circle' : 'radio_button_unchecked'} className={`text-[18px] ${x.ok ? 'text-teal-600' : x.required ? 'text-slate-400' : 'text-slate-300'}`} />
                    <span className={x.ok ? 'text-slate-800' : 'text-slate-600'}>{x.label}</span>
                    {x.required && !x.ok && <span className="ml-auto text-[10px] font-bold uppercase text-red-600">Required</span>}
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        </Rise>

        <Rise i={2}>
          <Card>
            <CardHeader icon="timeline" title="Where it stands" />
            <ol className="px-5 py-4 flex flex-col gap-4">
              <Step done={!!n.id} icon="edit_note" title="Started" text={n.id ? (n.updatedAt ? `Last saved ${when(n.updatedAt)}` : 'Saved') : 'Not saved yet'} />
              <Step done={!!n.submittedAt} icon="send" title="Submitted" text={n.submittedAt ? `${when(n.submittedAt)}${n.late ? ' · after the due date' : ''}` : n.due ? `Due ${new Date(n.due + 'T00:00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' })}` : 'No due date'} warn={n.late} />
              <Step done={n.status === 'APPROVED' || n.status === 'RETURNED'} icon={n.status === 'RETURNED' ? 'undo' : 'task_alt'}
                title={n.status === 'RETURNED' ? 'Returned' : n.status === 'APPROVED' ? 'Approved' : 'Reviewed'}
                text={n.reviewedAt ? `${n.reviewedBy} · ${when(n.reviewedAt)}` : 'By the Head Teacher or Principal'} warn={n.status === 'RETURNED'} last />
            </ol>
          </Card>
        </Rise>

        <Rise i={3}>
          <Card>
            <CardHeader icon="view_list" title="Scheme of work" right={<Link to={schemePath(n.term.id, n.className, n.subjectId)} className="text-xs font-semibold text-blue-700 hover:underline">Open</Link>} />
            <ul className="px-5 py-3 flex flex-col gap-2 text-sm">
              {n.week > 1 && <SchemeLine week={n.week - 1} topic={n.previousTopic} />}
              <SchemeLine week={n.week} topic={n.schemeTopic} details={n.schemeDetails} current />
              {n.week < n.weeksInTerm && <SchemeLine week={n.week + 1} topic={n.nextTopic} />}
            </ul>
          </Card>
        </Rise>
      </aside>

      {(editable || n.canWithdraw || n.canReview) && (
        <div className="fixed bottom-0 left-72 right-0 z-30 bg-white/95 backdrop-blur border-t border-slate-200 pl-8 pr-64 py-3 flex items-center gap-3">
          <span className="text-sm text-slate-600 mr-auto flex items-center gap-2">
            {editable && dirty && <span className="w-2 h-2 rounded-full bg-amber-500 att-breathe" />}
            {editable ? (dirty ? 'Unsaved changes' : missing.length ? `To submit, fill in: ${missing.join(', ')}` : 'Ready to submit.') : n.canReview ? `Sent by ${n.teacherName}${n.submittedAt ? ` · ${when(n.submittedAt)}` : ''}` : 'Waiting for the Head Teacher or Principal.'}
          </span>
          {editable && <button className={btn.secondary} onClick={save} disabled={action.isPending || !dirty}>Save draft</button>}
          {editable && <button className={btn.primary} onClick={submit} disabled={action.isPending || missing.length > 0}><Icon name="send" className="text-[18px]" /> Submit for review</button>}
          {n.canWithdraw && <button className={btn.secondary} onClick={withdraw} disabled={action.isPending}><Icon name="undo" className="text-[18px]" /> Take it back</button>}
          {n.canReview && <button className={btn.warn} onClick={() => setReviewing('return')}><Icon name="undo" className="text-[18px]" /> Return</button>}
          {n.canReview && <button className={btn.primary} onClick={() => setReviewing('approve')}><Icon name="task_alt" className="text-[18px]" /> Approve</button>}
        </div>
      )}

      {picking && <EarlierPicker note={n} onPick={useEarlier} onClose={() => setPicking(false)} />}
      {reviewing && n.id && <ReviewDialog id={n.id} kind={reviewing} teacher={n.teacherName ?? 'the teacher'} onClose={() => setReviewing(null)} />}
    </div>
  )
}

function Step({ done, icon, title, text, warn, last }: { done: boolean; icon: string; title: string; text: string; warn?: boolean; last?: boolean }) {
  return (
    <li className="relative flex gap-3">
      {!last && <span className={`absolute left-[15px] top-8 bottom-[-16px] w-0.5 ${done ? 'bg-teal-200' : 'bg-slate-100'}`} aria-hidden="true" />}
      <span className={`relative w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${done ? (warn ? 'bg-amber-100 text-amber-700' : 'bg-teal-100 text-teal-700') : 'bg-slate-100 text-slate-400'}`}>
        <Icon name={icon} className="text-[17px]" />
      </span>
      <div className="min-w-0">
        <p className={`text-sm font-semibold ${done ? 'text-slate-900' : 'text-slate-500'}`}>{title}</p>
        <p className={`text-xs ${warn ? 'text-amber-700' : 'text-slate-500'}`}>{text}</p>
      </div>
    </li>
  )
}

function SchemeLine({ week, topic, details, current }: { week: number; topic: string | null; details?: string | null; current?: boolean }) {
  return (
    <li className={`rounded-lg px-3 py-2 ${current ? 'bg-blue-50 border border-blue-100' : ''}`}>
      <p className={`text-[11px] font-bold uppercase tracking-wide ${current ? 'text-blue-700' : 'text-slate-400'}`}>Week {week}{current ? ' · this note' : ''}</p>
      <p className={topic ? (current ? 'text-slate-900 font-semibold' : 'text-slate-700') : 'text-slate-400 italic'}>{topic ?? 'No topic set'}</p>
      {current && details && <p className="text-xs text-slate-600 mt-0.5">{details}</p>}
    </li>
  )
}

function EarlierPicker({ note, onPick, onClose }: { note: Note; onPick: (id: string) => void; onClose: () => void }) {
  const q = useEarlierNotes(note.subjectId)
  const list = (q.data ?? []).filter((e) => e.id !== note.id)
  return (
    <Dialog title="Start from an earlier note" icon="content_copy" onClose={onClose} footer={<button className={btn.secondary} onClick={onClose}>Close</button>}>
      <p className="text-sm text-slate-600 mb-3">Your earlier {note.subjectName} notes. The parts are copied in; nothing is saved until you save.</p>
      {q.isLoading ? <p className="text-sm text-slate-500">Loading…</p> : list.length === 0 ? (
        <div className="py-6 text-center text-sm text-slate-500"><Icon name="inventory_2" className="text-[32px] text-slate-300 block mx-auto mb-1" />You have no earlier {note.subjectName} notes yet.</div>
      ) : (
        <ul className="divide-y divide-slate-100 border border-slate-200 rounded-lg max-h-80 overflow-y-auto">
          {list.map((e) => (
            <li key={e.id}>
              <button className="w-full text-left px-4 py-3 hover:bg-slate-50 flex items-center gap-3" onClick={() => onPick(e.id)}>
                <SubjectTile icon={note.subjectIcon} name={note.subjectName} size="sm" />
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-slate-900 truncate">{e.topic ?? 'No topic'}</div>
                  <div className="text-xs text-slate-500">{e.levelLabel} · {e.termName} {e.session} · week {e.week}</div>
                </div>
                <NoteStatusPill status={e.status} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  )
}

function ReviewDialog({ id, kind, teacher, onClose }: { id: string; kind: 'approve' | 'return'; teacher: string; onClose: () => void }) {
  const [comment, setComment] = useState('')
  const review = useReviewAction()
  const ok = kind === 'approve' || comment.trim().length >= 3
  const go = () => review.mutate({ id, kind, comment: comment.trim() || null }, {
    onSuccess: () => { toast.success(kind === 'approve' ? 'Approved' : `Returned to ${teacher}`); onClose() },
  })
  return (
    <Dialog title={kind === 'approve' ? 'Approve this lesson note' : 'Return this lesson note'} icon={kind === 'approve' ? 'task_alt' : 'undo'} tone={kind === 'approve' ? 'teal' : 'amber'} onClose={onClose}
      footer={<>
        <button className={btn.secondary} onClick={onClose}>Cancel</button>
        <button className={kind === 'approve' ? btn.primary : btn.warn} onClick={go} disabled={!ok || review.isPending}>{kind === 'approve' ? 'Approve' : 'Return'}</button>
      </>}>
      <p className="text-sm text-slate-600 mb-3">{kind === 'approve' ? `${teacher} will see that it was approved, with your comment if you add one.` : `${teacher} will see your comment, change the note and send it again.`}</p>
      <label className={labelCls} htmlFor="rv-comment">{kind === 'approve' ? 'Comment (optional)' : <>What should {teacher} change? <Req /></>}</label>
      <textarea id="rv-comment" rows={4} className={inputCls} value={comment} onChange={(e) => setComment(e.target.value)} maxLength={500} autoFocus />
    </Dialog>
  )
}

