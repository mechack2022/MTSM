// ============================================================================
// PARENT MEETINGS (TEACHERS AND SCHOOL LEADERS)
// ============================================================================
// Meetings parents asked for. Teachers answer their own; the School Admin,
// Principal and Head Teacher see everyone's and can answer for a colleague.
// ============================================================================

import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { AttendanceShell, Card, CountUp, EmptyState, Icon, Rise, btn, inputCls, labelCls } from '@/components/attendance/ui'
import { ProgressRing } from '@/components/lessonnotes/ui'
import { TimePicker } from '@/components/meetings/TimePicker'
import { TablePager, usePagination } from '@/components/table/TablePager'
import { accessScopeOf } from '@/config/route-access'
import { useAnswerMeeting, useMeetings, useMeetingTimes } from '@/hooks/use-meetings'
import { errorText } from '@/lib/admissions/meta'
import { formatPersonName } from '@/lib/format-name'
import { clock, hostName, modeOf, seesEveryMeeting, type MeetingAction, type MeetingStatus, type SchoolMeeting, type Slot } from '@/lib/meetings/types'
import { ago } from '@/lib/platform/meta'
import { useAppStore } from '@/store'

const STATUS: Record<MeetingStatus, { label: string; cls: string; icon: string }> = {
  REQUESTED: { label: 'To answer', cls: 'bg-amber-50 text-amber-800', icon: 'hourglass_top' },
  PROPOSED: { label: 'Waiting for the parent', cls: 'bg-blue-50 text-blue-700', icon: 'update' },
  CONFIRMED: { label: 'Confirmed', cls: 'bg-teal-50 text-teal-700', icon: 'event_available' },
  DONE: { label: 'Done', cls: 'bg-slate-100 text-slate-600', icon: 'task_alt' },
  DECLINED: { label: 'Declined', cls: 'bg-red-50 text-red-700', icon: 'event_busy' },
  CANCELLED: { label: 'Cancelled', cls: 'bg-red-50 text-red-700', icon: 'event_busy' },
  MISSED: { label: 'Not agreed in time', cls: 'bg-slate-100 text-slate-600', icon: 'history' },
}
type Show = 'ask' | 'next' | 'past' | 'all'
const SHOW: { id: Show; label: string; in: (m: SchoolMeeting) => boolean; empty: string }[] = [
  { id: 'ask', label: 'To answer', in: (m) => m.status === 'REQUESTED', empty: 'No parent is waiting for an answer' },
  { id: 'next', label: 'Coming up', in: (m) => m.status === 'CONFIRMED' || m.status === 'PROPOSED', empty: 'No meetings coming up' },
  { id: 'past', label: 'Earlier', in: (m) => !m.open, empty: 'No earlier meetings' },
  { id: 'all', label: 'All', in: () => true, empty: 'No meetings yet' },
]
const pill = (on: boolean) => `px-3.5 py-1.5 rounded-full text-sm font-semibold flex items-center gap-1.5 ${on ? 'bg-slate-900 text-white' : 'bg-white ring-1 ring-slate-200 text-slate-600 hover:bg-slate-50'}`
const day = (iso: string) => new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })

export default function MeetingsPage() {
  const q = useMeetings()
  return (
    <AttendanceShell title="Parent Meetings" subtitle="Parents choose a time you are free. Nothing is fixed until you confirm it.">
      {q.isLoading ? <div className="flex flex-col gap-6" aria-label="Loading"><div className="h-44 rounded-xl bg-slate-200/60 animate-pulse" /><div className="h-72 rounded-xl bg-slate-200/60 animate-pulse" /></div> : !q.data ? (
        <Card><EmptyState icon="error" title="Can’t show the meetings" body={errorText(q.error)} action={<button className={btn.primary} onClick={() => q.refetch()}>Try again</button>} /></Card>
      ) : <List all={q.data} />}
    </AttendanceShell>
  )
}

function List({ all }: { all: SchoolMeeting[] }) {
  const everyone = seesEveryMeeting(accessScopeOf(useAppStore((s) => s.user)))
  const [params] = useSearchParams()
  const [open, setOpen] = useState<number | null>(Number(params.get('open')) || null)
  const [mineOnly, setMineOnly] = useState(false)
  const [show, setShow] = useState<Show>(() => (open ? 'all' : !all.length || all.some(SHOW[0].in) ? 'ask' : all.some(SHOW[1].in) ? 'next' : 'all'))
  const [search, setSearch] = useState('')
  const rows = mineOnly ? all.filter((m) => m.mine) : all
  const tab = SHOW.find((s) => s.id === show)!
  const words = search.trim().toLowerCase()
  const shown = rows.filter((m) => tab.in(m) && (!words || `${m.learner} ${m.parent} ${m.with} ${m.classArm ?? ''} #${m.id}`.toLowerCase().includes(words)))
  // The soonest first; what is over, the latest first
  if (show === 'past' || show === 'all') shown.reverse()
  // The one an email linked to comes first, wherever it would have been
  const linked = Number(params.get('open'))
  if (linked && show === 'all') shown.sort((a, b) => Number(b.id === linked) - Number(a.id === linked))
  const pager = usePagination(shown, { pageSize: 10, resetOn: [show, words, mineOnly] })
  const asks = rows.filter(SHOW[0].in).length
  const next = rows.find((m) => m.status === 'CONFIRMED')
  const answered = rows.length - asks

  return (
    <>
      <Rise>
        <Card className="overflow-hidden">
          <div className="relative bg-gradient-to-br from-blue-700 via-blue-600 to-indigo-600 text-white px-7 py-6 flex flex-wrap items-center gap-8">
            <div className="absolute inset-0 opacity-[0.12]" style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '22px 22px' }} />
            <div className="relative rounded-full bg-white p-2 text-slate-900"><ProgressRing done={answered} total={rows.length} size={92} stroke={9} label="Meetings answered" /></div>
            <div className="relative flex-1 min-w-[220px]">
              <h2 className="text-2xl font-bold">{!rows.length ? 'No meetings yet' : !asks ? 'Every parent has an answer' : `${asks} ${asks === 1 ? 'meeting is' : 'meetings are'} waiting for an answer`}</h2>
              <p className="text-blue-100 text-sm mt-1">{next ? `Next: ${formatPersonName(next.parent)}${next.mine ? '' : ` with ${hostName(next.with)}`}, ${day(next.date)} at ${clock(next.time)}.` : 'Parents see your answer in their pages, and by email unless they turned that off.'}</p>
            </div>
            <div className="relative flex gap-3">
              {SHOW.slice(0, 3).map((s) => (
                <div key={s.id} className="rounded-xl bg-white/10 ring-1 ring-white/20 px-5 py-3 text-center min-w-[104px]">
                  <p className="text-3xl font-bold tabular-nums leading-none"><CountUp value={rows.filter(s.in).length} /></p>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-blue-100 mt-1.5">{s.label}</p>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </Rise>
      <Rise i={1}>
        <Card>
          <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center gap-2">
            {SHOW.map((s) => <button key={s.id} aria-pressed={show === s.id} onClick={() => setShow(s.id)} className={pill(show === s.id)}>{s.label} · {rows.filter(s.in).length}</button>)}
            {everyone && <label className="ml-auto flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" checked={mineOnly} onChange={(e) => setMineOnly(e.target.checked)} className="rounded border-slate-300 text-blue-700" />Only mine</label>}
            <input value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search meetings" placeholder={everyone ? 'Learner, parent, teacher or class' : 'Learner, parent or class'} className={`${inputCls} !w-72 ${everyone ? '' : 'ml-auto'}`} />
          </div>
          {shown.length === 0 ? <EmptyState icon="event" title={words ? 'Nothing matches your search' : tab.empty} body={rows.length ? 'Look under another tab.' : 'When a parent asks to meet, it shows here.'} /> : (
            <>
              <ul className="divide-y divide-slate-100">
                {pager.pageRows.map((m) => {
                  const s = STATUS[m.status]
                  const isOpen = open === m.id
                  return (
                    <li key={m.id}>
                      <button onClick={() => setOpen(isOpen ? null : m.id)} aria-expanded={isOpen} className="w-full text-left px-5 py-4 flex items-center gap-4 hover:bg-slate-50/70">
                        <span className="w-10 h-10 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center shrink-0"><Icon name={modeOf(m.mode).icon} className="text-[20px]" /></span>
                        <span className="flex-1 min-w-0">
                          <span className="block text-sm font-semibold text-slate-900 truncate">{day(m.date)}, {clock(m.time)} · {formatPersonName(m.parent)}</span>
                          <span className="block text-xs text-slate-500 truncate">{m.mine ? '' : `With ${hostName(m.with)} · `}{m.topic}</span>
                        </span>
                        <span className="hidden md:block w-48 min-w-0"><span className="block text-sm text-slate-800 truncate">{formatPersonName(m.learner)}</span><span className="block text-xs text-slate-500">{m.classArm ?? 'No class'}</span></span>
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold whitespace-nowrap ${s.cls}`}><Icon name={s.icon} className="text-[13px]" />{s.label}</span>
                        <Icon name={isOpen ? 'expand_less' : 'expand_more'} className="text-slate-400" />
                      </button>
                      {isOpen && <Detail key={m.status} m={m} everyone={everyone} />}
                    </li>
                  )
                })}
              </ul>
              <TablePager pager={pager} noun="meetings" />
            </>
          )}
        </Card>
      </Rise>
    </>
  )
}

const DO: Record<MeetingAction, { label: string; icon: string; send: string; done: string }> = {
  CONFIRM: { label: 'Confirm', icon: 'event_available', send: 'Confirm the meeting', done: 'Confirmed. The parent sees it now.' },
  SUGGEST: { label: 'Suggest another time', icon: 'update', send: 'Suggest this time', done: 'Sent. The parent has to accept it.' },
  DECLINE: { label: 'Decline', icon: 'event_busy', send: 'Decline', done: 'Declined. The parent sees your reason.' },
  CANCEL: { label: 'Cancel the meeting', icon: 'event_busy', send: 'Cancel the meeting', done: 'Cancelled. The parent sees your reason.' },
  NOTES: { label: 'Share notes', icon: 'sticky_note_2', send: 'Share the notes', done: 'Shared with the parent.' },
}

function Detail({ m, everyone }: { m: SchoolMeeting; everyone: boolean }) {
  const parent = formatPersonName(m.parent)
  return (
    <div className="att-slide px-5 pb-5 md:pl-[76px] flex flex-col gap-4">
      <div className="text-sm text-slate-700 bg-slate-50 rounded-lg px-4 py-3 flex flex-col gap-2">
        <p className="whitespace-pre-line break-words"><b className="text-slate-900">{parent} wants to talk{m.mine ? '' : ` to ${hostName(m.with)}`} about:</b> {m.topic}</p>
        <p className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-600">
          <span>#{m.id} · asked {ago(m.createdAt).toLowerCase()}</span>
          <span>{m.minutes} minutes, {modeOf(m.mode).label.toLowerCase()}</span>
          {m.place && (m.mode === 'VIDEO' ? <a href={m.place} target="_blank" rel="noopener noreferrer" className="font-semibold text-blue-700 hover:underline">Open the video call</a> : <span>{m.place}</span>)}
          {m.parentPhone && <a href={`tel:${m.parentPhone}`} className="font-semibold text-blue-700 hover:underline">{m.parentPhone}</a>}
          {everyone && <Link to={`/students/${m.learnerId}`} className="font-semibold text-blue-700 hover:underline">Learner’s profile</Link>}
        </p>
        {!m.stillLinked && <p className="text-xs text-red-700">{parent} is no longer linked to this learner, so your answer doesn’t reach them.</p>}
      </div>
      {m.schoolMessage && <p className="text-sm text-slate-700 whitespace-pre-line break-words"><b>Message to the parent:</b> {m.schoolMessage}</p>}
      {m.answeredBy && <p className="text-xs text-slate-500 -mt-2">Last answered by {formatPersonName(m.answeredBy)}</p>}
      {m.actions.length > 0 && <AnswerBox m={m} parent={parent} />}
    </div>
  )
}

function AnswerBox({ m, parent }: { m: SchoolMeeting; parent: string }) {
  const answer = useAnswerMeeting(m.id)
  // A confirmed meeting needs nothing: don't open on "change" or "cancel"
  const [act, setAct] = useState<MeetingAction | null>(m.status === 'REQUESTED' ? 'CONFIRM' : m.status === 'DONE' ? 'NOTES' : null)
  const [place, setPlace] = useState(m.place ?? '')
  const [message, setMessage] = useState('')
  const [notes, setNotes] = useState(m.notes ?? '')
  const [slot, setSlot] = useState<Slot | null>(null)
  const times = useMeetingTimes(m.id, act === 'SUGGEST')
  const id = `mt-${m.id}`
  const video = m.mode === 'VIDEO'
  const agrees = act === 'CONFIRM' || act === 'SUGGEST'
  const reason = act === 'DECLINE' || act === 'CANCEL'
  const text = act === 'NOTES' ? notes : message
  const ready = !!act && (!agrees || !video || /^https:\/\/\S+$/.test(place.trim())) && (act !== 'SUGGEST' || !!slot) && (!(reason || act === 'NOTES') || !!text.trim())
  const submit = () => {
    if (!ready || answer.isPending) return
    answer.mutate({ action: act!, ...(act === 'SUGGEST' ? slot! : {}), place: agrees ? place.trim() || null : null, message: text.trim() || null },
      { onSuccess: () => { toast.success(DO[act!].done); setMessage(''); setSlot(null) }, onError: () => setSlot(null) })
  }
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="What do you want to do?">
        {m.actions.map((a) => <button key={a} type="button" aria-pressed={act === a} onClick={() => setAct(a)} className={pill(act === a)}><Icon name={DO[a].icon} className="text-[16px]" />{a === 'NOTES' && m.notes ? 'Change the notes' : DO[a].label}</button>)}
      </div>
      {act === 'SUGGEST' && <div><p className={labelCls}>{m.mine ? 'Times you are both free' : `Times ${hostName(m.with)} and the parent are free`}</p><TimePicker q={times} slot={slot} onPick={setSlot} /></div>}
      {agrees && m.mode !== 'PHONE' && (
        <div>
          <label htmlFor={`${id}-place`} className={labelCls}>{video ? 'Link for the video call' : 'Where (optional)'}</label>
          <input id={`${id}-place`} value={place} maxLength={300} onChange={(e) => setPlace(e.target.value)} className={inputCls} placeholder={video ? 'https://meet.google.com/…' : 'For example: Staff room, first floor'} />
          {video && <p className="text-xs text-slate-500 mt-1">Make it in Google Meet, Zoom or WhatsApp and paste it here.</p>}
        </div>
      )}
      {act === 'CONFIRM' && m.mode === 'PHONE' && <p className="text-sm text-slate-600">{m.mine ? 'You call' : `${hostName(m.with)} calls`} {parent}{m.parentPhone ? ` on ${m.parentPhone}` : ''}.</p>}
      {act && (
        <>
          <div>
            <label htmlFor={`${id}-text`} className={labelCls}>{act === 'NOTES' ? 'What you agreed' : reason ? 'Reason' : 'Message (optional)'}</label>
            <textarea id={`${id}-text`} rows={3} maxLength={act === 'NOTES' ? 2000 : 1000} value={text} onChange={(e) => (act === 'NOTES' ? setNotes : setMessage)(e.target.value)} className={inputCls} />
            <p className="text-xs text-slate-500 mt-1">{parent} sees this.</p>
          </div>
          <button onClick={submit} disabled={!ready || answer.isPending} className={`${reason ? btn.danger : btn.primary} self-end`}>{answer.isPending ? 'Saving…' : DO[act].send}</button>
        </>
      )}
    </div>
  )
}
