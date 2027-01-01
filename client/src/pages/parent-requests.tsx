// ============================================================================
// PARENT REQUESTS (SCHOOL ADMIN / PRINCIPAL / HEAD TEACHER)
// ============================================================================
// What parents asked the school for: absences, early pick-ups, letters, changes
// of details. The list shows whose turn it is; one request shows the whole story
// with the answer box. Private notes never reach the parent.
// ============================================================================

import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { AttendanceShell, Card, CardHeader, CountUp, EmptyState, Icon, Rise, btn, inputCls, labelCls } from '@/components/attendance/ui'
import { ProgressRing } from '@/components/lessonnotes/ui'
import { TablePager, usePagination } from '@/components/table/TablePager'
import { useAnswerRequest, useParentRequest, useParentRequests } from '@/hooks/use-requests'
import { errorText } from '@/lib/admissions/meta'
import { formatPersonName } from '@/lib/format-name'
import { ago, fullTime } from '@/lib/platform/meta'
import { REQUEST_STATUS, isDated, typeOf, type RequestStatus, type SchoolRequest, type SchoolRequestDetail } from '@/lib/requests/types'

type Show = 'ours' | 'open' | 'finished' | 'all'
const SHOW: { id: Show; label: string; in: (r: SchoolRequest) => boolean; empty: string }[] = [
  { id: 'ours', label: 'To answer', in: (r) => r.ourTurn, empty: 'No parent is waiting for an answer' },
  { id: 'open', label: 'Being handled', in: (r) => r.open && !r.ourTurn, empty: 'Nothing is being handled' },
  { id: 'finished', label: 'Finished', in: (r) => !r.open, empty: 'Nothing finished yet' },
  { id: 'all', label: 'All', in: () => true, empty: 'No requests yet' },
]
const pill = (on: boolean) => `px-3.5 py-1.5 rounded-full text-sm font-semibold flex items-center gap-1.5 ${on ? 'bg-slate-900 text-white' : 'bg-white ring-1 ring-slate-200 text-slate-600 hover:bg-slate-50'}`
const StatusTag = ({ status }: { status: RequestStatus }) => {
  const s = REQUEST_STATUS[status]
  return <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold whitespace-nowrap ${s.cls}`}><Icon name={s.icon} className="text-[13px]" />{s.label}</span>
}
const Loading = () => <div className="flex flex-col gap-6" aria-label="Loading"><div className="h-44 rounded-xl bg-slate-200/60 animate-pulse" /><div className="h-72 rounded-xl bg-slate-200/60 animate-pulse" /></div>

export default function ParentRequestsPage() {
  const { id } = useParams()
  return id ? <One key={id} id={id} /> : <Inbox />
}

function Inbox() {
  const q = useParentRequests()
  return (
    <AttendanceShell title="Parent Requests" subtitle="What parents asked the school for in the last 12 months.">
      {q.isLoading ? <Loading /> : !q.data ? (
        <Card><EmptyState icon="error" title="Can’t show the requests" body={errorText(q.error)} action={<button className={btn.primary} onClick={() => q.refetch()}>Try again</button>} /></Card>
      ) : <List rows={q.data} />}
    </AttendanceShell>
  )
}

function List({ rows }: { rows: SchoolRequest[] }) {
  const ours = rows.filter((r) => r.ourTurn)
  const [show, setShow] = useState<Show>(ours.length || !rows.length ? 'ours' : 'all')
  const [search, setSearch] = useState('')
  const tab = SHOW.find((s) => s.id === show)!
  const words = search.trim().toLowerCase()
  // Whoever has waited longest comes first among those to answer
  const shown = rows.filter((r) => tab.in(r) && (!words || `${r.learner} ${r.parent} ${r.title} ${r.classArm ?? ''} #${r.id}`.toLowerCase().includes(words)))
  if (show === 'ours') shown.sort((a, b) => a.lastActivityAt.localeCompare(b.lastActivityAt))
  const pager = usePagination(shown, { pageSize: 10, resetOn: [show, words] })
  const finished = rows.filter((r) => !r.open).length

  return (
    <>
      <Rise>
        <Card className="overflow-hidden">
          <div className="relative bg-gradient-to-br from-blue-700 via-blue-600 to-indigo-600 text-white px-7 py-6 flex flex-wrap items-center gap-8">
            <div className="absolute inset-0 opacity-[0.12]" style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '22px 22px' }} />
            <div className="relative rounded-full bg-white p-2 text-slate-900"><ProgressRing done={finished} total={rows.length} size={92} stroke={9} label="Requests finished" /></div>
            <div className="relative flex-1 min-w-[220px]">
              <h2 className="text-2xl font-bold">{!rows.length ? 'No requests yet' : !ours.length ? 'Every parent has an answer' : `${ours.length} ${ours.length === 1 ? 'request is' : 'requests are'} waiting for you`}</h2>
              <p className="text-blue-100 text-sm mt-1">Parents follow each request in their pages, and get your answers by email unless they turned that off.</p>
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
            <input value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search requests" placeholder="Learner, parent, class or number" className={`${inputCls} ml-auto !w-72`} />
          </div>
          {shown.length === 0 ? <EmptyState icon="inbox" title={words ? 'Nothing matches your search' : tab.empty} body={rows.length ? 'Look under another tab.' : 'When a parent sends a request, it shows here.'} /> : (
            <>
              <ul className="divide-y divide-slate-100">
                {pager.pageRows.map((r) => (
                  <li key={r.id}>
                    <Link to={`/parent-requests/${r.id}`} className="px-5 py-4 flex items-center gap-4 hover:bg-slate-50/70">
                      <span className="w-10 h-10 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center shrink-0"><Icon name={typeOf(r.type).icon} className="text-[20px]" /></span>
                      <span className="flex-1 min-w-0">
                        <span className="block text-sm font-semibold text-slate-900 truncate">{r.title}</span>
                        <span className="block text-xs text-slate-500 truncate">#{r.id} · {typeOf(r.type).label} · from {formatPersonName(r.parent)}</span>
                      </span>
                      <span className="hidden md:block w-48 min-w-0"><span className="block text-sm text-slate-800 truncate">{formatPersonName(r.learner)}</span><span className="block text-xs text-slate-500">{r.classArm ?? 'No class'}</span></span>
                      <span className="w-32 text-right"><StatusTag status={r.status} /><span className="block text-[11px] text-slate-500 mt-1" title={fullTime(r.lastActivityAt)}>{ago(r.lastActivityAt)}</span></span>
                      <Icon name="chevron_right" className="text-slate-400" />
                    </Link>
                  </li>
                ))}
              </ul>
              <TablePager pager={pager} noun="requests" />
            </>
          )}
        </Card>
      </Rise>
    </>
  )
}

function One({ id }: { id: string }) {
  const q = useParentRequest(id)
  const d = q.data
  return (
    <AttendanceShell title={d ? d.request.title : 'Parent request'} subtitle={d ? `#${id} · ${typeOf(d.request.type).label} · sent ${ago(d.request.createdAt).toLowerCase()}` : undefined}
      crumbs={[{ label: 'Parent Requests', to: '/parent-requests' }, { label: `#${id}` }]}>
      {q.isLoading ? <Loading /> : !d ? (
        <Card><EmptyState icon="error" title="Can’t show this request" body={errorText(q.error)} action={<Link to="/parent-requests" className={btn.primary}>All requests</Link>} /></Card>
      ) : <Detail d={d} id={id} />}
    </AttendanceShell>
  )
}

function Detail({ d, id }: { d: SchoolRequestDetail; id: string }) {
  const r = d.request
  const parent = formatPersonName(r.parent)
  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 items-start">
      <div className="xl:col-span-2 flex flex-col gap-5">
        <Rise>
          <Card>
            <CardHeader icon={typeOf(r.type).icon} title={typeOf(r.type).label} subtitle={`From ${parent}`} right={<StatusTag status={r.status} />} />
            <div className="px-5 py-5 flex flex-col gap-4">
              <Bubble who={parent} at={r.createdAt} body={d.details}>
                {d.imageUrl && <a href={d.imageUrl} target="_blank" rel="noreferrer" className="block mt-2"><img src={d.imageUrl} alt="What the parent attached, opens full size" className="max-h-56 rounded-lg ring-1 ring-black/10" /></a>}
              </Bubble>
              {d.entries.slice(1).map((e) => (
                <div key={e.id} className="flex flex-col gap-3">
                  {e.body && <Bubble who={e.fromSchool ? `${formatPersonName(e.authorName)}, ${e.authorTitle}` : parent} at={e.at} body={e.body} own={e.fromSchool} note={e.note} />}
                  {e.status && <p className="text-center text-xs text-slate-500" title={fullTime(e.at)}><b className="text-slate-700">{REQUEST_STATUS[e.status].label}</b> · {e.fromSchool ? formatPersonName(e.authorName) : parent} · {ago(e.at)}</p>}
                </div>
              ))}
            </div>
          </Card>
        </Rise>
        {r.status !== 'CANCELLED' && <Rise i={1}><AnswerBox key={r.status} d={d} id={id} /></Rise>}
      </div>
      <Rise i={2}>
        <div className="flex flex-col gap-5">
          <Card>
            <CardHeader icon="school" title="Learner" />
            <div className="px-5 py-4 text-sm flex flex-col gap-1">
              <p className="font-semibold text-slate-900">{formatPersonName(r.learner)}</p>
              <p className="text-slate-600">{[r.classArm ?? 'No class', d.admissionNumber].filter(Boolean).join(' · ')}</p>
              <Link to={`/students/${r.learnerId}`} className="mt-2 font-semibold text-blue-700 hover:underline">Open the learner’s profile</Link>
            </div>
          </Card>
          <Card>
            <CardHeader icon="family_restroom" title="Parent" />
            <div className="px-5 py-4 text-sm flex flex-col gap-1.5">
              <p className="font-semibold text-slate-900">{parent}</p>
              {!d.stillLinked ? <p className="text-slate-600">No longer linked to this learner, so your answers don’t reach them.</p> : (
                <>
                  {d.parentPhone && <a href={`tel:${d.parentPhone}`} className="text-blue-700 hover:underline">{d.parentPhone}</a>}
                  {d.parentEmail && <a href={`mailto:${d.parentEmail}`} className="text-blue-700 hover:underline break-all">{d.parentEmail}</a>}
                </>
              )}
            </div>
          </Card>
          {r.from && (
            <Card>
              <CardHeader icon="event" title={r.type === 'EARLY_PICKUP' ? 'Pick-up' : 'Days away'} />
              <div className="px-5 py-4 text-sm">
                <p className="font-semibold text-slate-900">{day(r.from)}{r.to && r.to !== r.from && ` to ${day(r.to)}`}{d.time && `, ${d.time.slice(0, 5)}`}</p>
                {r.type === 'ABSENCE' && <p className="text-xs text-slate-500 mt-1">Once approved, these days start as Excused on the class register, and the class teacher confirms them. A register already taken has to be corrected.</p>}
              </div>
            </Card>
          )}
        </div>
      </Rise>
    </div>
  )
}

const day = (iso: string) => new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })

function Bubble({ who, at, body, own = false, note = false, children }: { who: string; at: string; body: string; own?: boolean; note?: boolean; children?: React.ReactNode }) {
  const look = note ? 'bg-amber-50 ring-1 ring-amber-200 text-slate-900' : own ? 'bg-blue-700 text-white' : 'bg-slate-100 text-slate-900'
  return (
    <div className={`flex flex-col ${own ? 'items-end' : 'items-start'}`}>
      <p className="text-xs text-slate-500 mb-1 px-1">{note && 'Private note · '}{who} · <time dateTime={at} title={fullTime(at)}>{ago(at)}</time></p>
      <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap break-words ${look} ${own ? 'rounded-br-md' : 'rounded-bl-md'}`}>{body}{children}</div>
    </div>
  )
}

type Choice = RequestStatus | 'MESSAGE' | 'NOTE'
const DO: Partial<Record<Choice, { label: string; icon: string; send: string; done: string }>> = {
  MESSAGE: { label: 'Send a message', icon: 'chat', send: 'Send message', done: 'Sent to the parent.' },
  IN_REVIEW: { label: 'Being handled', icon: 'hourglass_top', send: 'Mark as being handled', done: 'The parent sees it is being handled.' },
  APPROVED: { label: 'Approve', icon: 'check_circle', send: 'Approve', done: 'Approved. The parent sees it now.' },
  COMPLETED: { label: 'Done', icon: 'task_alt', send: 'Mark as done', done: 'Done. The parent sees it now.' },
  DECLINED: { label: 'Decline', icon: 'cancel', send: 'Decline', done: 'Declined. The parent sees your reason.' },
  NOTE: { label: 'Private note', icon: 'lock', send: 'Save note', done: 'Note saved. Only the school sees it.' },
}
const ORDER: Choice[] = ['MESSAGE', 'IN_REVIEW', 'APPROVED', 'COMPLETED', 'DECLINED', 'NOTE']

function AnswerBox({ d, id }: { d: SchoolRequestDetail; id: string }) {
  const answer = useAnswerRequest(id)
  const [choice, setChoice] = useState<Choice>('MESSAGE')
  const [body, setBody] = useState('')
  const parent = formatPersonName(d.request.parent)
  const choices = ORDER.filter((c) => c === 'MESSAGE' || c === 'NOTE' || d.next.includes(c))
  const must = choice === 'MESSAGE' || choice === 'NOTE' || choice === 'DECLINED'
  const hint = choice === 'NOTE' ? 'Only the school’s leaders see this.' : choice === 'DECLINED' ? `Tell ${parent} why.`
    : must ? `${parent} sees this in their pages.` : choice === 'APPROVED' && !isDated(d.request.type) ? 'Optional. Mark it Done once it is finished.' : 'Optional: anything the parent should know.'
  const ready = !must || !!body.trim()
  const submit = () => {
    if (!ready || answer.isPending) return
    answer.mutate({ status: choice === 'MESSAGE' || choice === 'NOTE' ? null : choice, body: body.trim() || null, note: choice === 'NOTE' },
      { onSuccess: () => { toast.success(DO[choice]!.done); setBody(''); setChoice('MESSAGE') } })
  }
  return (
    <Card>
      <CardHeader icon="reply" title="Your answer" />
      <div className="px-5 py-5 flex flex-col gap-4">
        <div className="flex flex-wrap gap-2" role="group" aria-label="What do you want to do?">
          {choices.map((c) => <button key={c} type="button" aria-pressed={choice === c} onClick={() => setChoice(c)} className={pill(choice === c)}><Icon name={DO[c]!.icon} className="text-[16px]" />{DO[c]!.label}</button>)}
        </div>
        <div>
          <label htmlFor="pr-body" className={labelCls}>{choice === 'NOTE' ? 'Note' : choice === 'DECLINED' ? 'Reason' : 'Message'}</label>
          <textarea id="pr-body" rows={4} maxLength={3000} value={body} onChange={(e) => setBody(e.target.value)} className={inputCls} aria-describedby="pr-hint" />
          <p id="pr-hint" className="text-xs text-slate-500 mt-1">{hint}</p>
        </div>
        <button onClick={submit} disabled={!ready || answer.isPending} className={`${choice === 'DECLINED' ? btn.danger : btn.primary} self-end`}>{answer.isPending ? 'Saving…' : DO[choice]!.send}</button>
      </div>
    </Card>
  )
}
