// The platform admin's Help Desk: every request from school and tenant admins, and one request in full.
import { useEffect, useState, type ReactNode } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Card, CardHeader, CountUp, EmptyState, Icon, inputCls } from '@/components/attendance/ui'
import { btn } from '@/components/admissions/ui'
import { roleLabel } from '@/components/layout/PageHeader'
import { ActivityDialog, Hero, LiveBadge, LoadFailed, PlatformShell, actionText } from '@/components/platform/ui'
import { CategoryIcon, Conversation, PriorityPill, TicketPill } from '@/components/support/ui'
import { TablePager, useServerPagination } from '@/components/table/TablePager'
import { useActivityFilters } from '@/hooks/use-platform'
import { useDeskReply, useDeskSummary, useDeskTicket, useDeskTickets, useDeskUpdate } from '@/hooks/use-support'
import { formatOrgName, formatPersonName } from '@/lib/format-name'
import { ago, areaMeta, deviceName, fullTime } from '@/lib/platform/meta'
import type { Activity } from '@/lib/platform/types'
import { CATEGORIES, CATEGORY, PRIORITY, howLong } from '@/lib/support/meta'
import type { DeskDetail, DeskShow, DeskTicket, Priority } from '@/lib/support/types'

const DESK = '/platform/help-desk'
const SHOW: { id: DeskShow; label: string; empty: string }[] = [
  { id: 'ours', label: 'To answer', empty: 'Nobody is waiting for you' },
  { id: 'theirs', label: 'Waiting for them', empty: 'You aren’t waiting for anybody' },
  { id: 'solved', label: 'Solved', empty: 'Nothing solved yet' },
  { id: 'all', label: 'All', empty: 'No help requests yet' },
]
const from = (t: DeskTicket) => (t.school ? formatOrgName(t.school) : t.tenant ? `${formatOrgName(t.tenant)} (tenant)` : 'Unknown')

export default function PlatformHelpDeskPage() {
  const { id } = useParams()
  return <PlatformShell>{id ? <Ticket key={id} id={id} /> : <Inbox />}</PlatformShell>
}

function Inbox() {
  const [params, setParams] = useSearchParams()
  const get = (k: string) => params.get(k) ?? ''
  const set = (k: string, v: string) => setParams((prev) => { const n = new URLSearchParams(prev); v ? n.set(k, v) : n.delete(k); return n }, { replace: true })
  const show = (get('show') || 'ours') as DeskShow
  const [text, setText] = useState(get('q'))
  useEffect(() => {
    const t = setTimeout(() => { if (text.trim() !== get('q')) set('q', text.trim()) }, 350)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text])
  const paging = useServerPagination({ pageSize: 20, resetOn: [params.toString()] })
  const { data, isError, isPlaceholderData, refetch, dataUpdatedAt } = useDeskTickets({
    show, q: get('q') || undefined, category: get('category') || undefined, schoolId: get('schoolId') || undefined, page: paging.apiPage, size: paging.pageSize,
  })
  const { data: s } = useDeskSummary()
  const { data: options } = useActivityFilters()
  const filtered = !!(get('q') || get('category') || get('schoolId'))
  const select = `${inputCls} !py-2 !w-auto max-w-[170px]`
  return (
    <>
      <Hero>
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Help Desk</h1>
            <p className="text-sm text-white/70 mt-0.5">Requests from school and tenant admins. Urgent and longest waiting come first.</p>
          </div>
          <LiveBadge updatedAt={dataUpdatedAt} failed={isError} />
        </div>
        <dl className="mt-5 grid grid-cols-2 md:grid-cols-5 gap-4">
          {([['To answer', s?.ourTurn], ['Open', s?.open], ['Urgent', s?.urgent], ['Solved this week', s?.solvedThisWeek]] as const).map(([label, v]) => (
            <div key={label}><dd className="text-3xl font-bold"><CountUp value={v ?? null} /></dd><dt className="text-xs text-white/70">{label}</dt></div>
          ))}
          <div><dd className="text-3xl font-bold whitespace-nowrap">{howLong(s?.firstReplyMinutes ?? null)}</dd><dt className="text-xs text-white/70">Average first reply, 30 days</dt></div>
        </dl>
      </Hero>
      <Card className={`overflow-hidden transition-opacity ${isPlaceholderData ? 'opacity-60' : ''}`}>
        <div className="px-5 py-3 border-b border-slate-100 flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg bg-slate-100 p-1" role="group" aria-label="Which requests">
            {SHOW.map((x) => (
              <button key={x.id} aria-pressed={show === x.id} onClick={() => set('show', x.id === 'ours' ? '' : x.id)} className={`px-3 py-1.5 rounded-md text-xs font-semibold ${show === x.id ? 'bg-white shadow-sm text-blue-700' : 'text-slate-600 hover:text-slate-900'}`}>{x.label}</button>
            ))}
          </div>
          <span className="flex-1" />
          <input value={text} onChange={(e) => setText(e.target.value)} aria-label="Search requests" placeholder="Search title, person or #" className={`${inputCls} !py-2 !w-56`} />
          <select aria-label="About" value={get('category')} onChange={(e) => set('category', e.target.value)} className={select}><option value="">About anything</option>{CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY[c].label}</option>)}</select>
          <select aria-label="School" value={get('schoolId')} onChange={(e) => set('schoolId', e.target.value)} className={select}><option value="">All schools</option>{options?.schools.map((x) => <option key={x.id} value={x.id}>{formatOrgName(x.name)}</option>)}</select>
        </div>
        {!data ? (isError ? <LoadFailed what="The help desk" onRetry={refetch} /> : <div className="h-72 bg-slate-100 animate-pulse" aria-label="Loading" />) : data.rows.length === 0 ? (
          <EmptyState icon={filtered ? 'search_off' : 'task_alt'} title={filtered ? 'Nothing matches' : SHOW.find((x) => x.id === show)!.empty} body={filtered ? 'Try another word or school, or look under All.' : undefined} />
        ) : (
          <>
            <ul className="divide-y divide-slate-100">
              {data.rows.map((t) => (
                <li key={t.id}>
                  <Link to={`${DESK}/${t.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50">
                    <CategoryIcon category={t.category} />
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm font-semibold text-slate-900 truncate">{t.subject}</span>
                      <span className="block text-xs text-slate-500 truncate">#{t.id} · {formatPersonName(t.openedByName)} · {from(t)}</span>
                    </span>
                    {t.priority !== 'NORMAL' && <PriorityPill priority={t.priority} />}
                    <TicketPill status={t.status} side="desk" />
                    <time title={fullTime(t.lastMessageAt)} className="w-32 text-right text-xs text-slate-500">{t.ourTurn ? `Waiting ${ago(t.lastMessageAt).replace(' ago', '').toLowerCase()}` : ago(t.lastMessageAt)}</time>
                  </Link>
                </li>
              ))}
            </ul>
            <TablePager pager={paging.pagerFor(data.total)} noun="requests" />
          </>
        )}
      </Card>
    </>
  )
}

function Ticket({ id }: { id: string }) {
  const { data: d, isError, refetch } = useDeskTicket(id)
  const [open, setOpen] = useState<Activity | null>(null)
  const back = <Link to={DESK} className="inline-flex items-center gap-1 text-sm font-semibold text-blue-700 hover:underline"><Icon name="arrow_back" className="text-[16px]" />Help Desk</Link>
  if (!d) return <>{back}{isError ? <LoadFailed what="This request" onRetry={refetch} /> : <div className="h-96 rounded-xl bg-slate-200/70 animate-pulse" aria-label="Loading" />}</>
  const t = d.ticket
  return (
    <>
      <div>
        {back}
        <div className="mt-2 flex items-start justify-between gap-4 flex-wrap">
          <div className="min-w-0"><h1 className="text-2xl font-bold tracking-tight text-slate-900 break-words">{t.subject}</h1><p className="text-sm text-slate-600 mt-0.5">#{t.id} · {CATEGORY[t.category].label} · sent {ago(t.createdAt).toLowerCase()}</p></div>
          <div className="flex items-center gap-2"><PriorityPill priority={t.priority} /><TicketPill status={t.status} side="desk" /></div>
        </div>
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 items-start">
        <Card className="xl:col-span-2 overflow-hidden min-w-0">
          <CardHeader icon="forum" title="Conversation" />
          <Conversation messages={d.messages} viewer="desk" />
          <Answer d={d} />
        </Card>
        <div className="flex flex-col gap-5 min-w-0">
          <Manage d={d} />
          <Sender d={d} />
          <Recent rows={d.recentActivity} onOpen={setOpen} />
        </div>
      </div>
      {open && <ActivityDialog a={open} onClose={() => setOpen(null)} />}
    </>
  )
}

function Answer({ d }: { d: DeskDetail }) {
  const reply = useDeskReply(String(d.ticket.id))
  const [note, setNote] = useState(false)
  const [waiting, setWaiting] = useState(false)
  const [text, setText] = useState('')
  const send = () => {
    if (!text.trim() || reply.isPending) return
    reply.mutate({ body: text.trim(), note, waiting: waiting && !note }, { onSuccess: () => { setText(''); setWaiting(false) } })
  }
  return (
    <div className={`px-5 py-4 border-t border-slate-100 space-y-3 ${note ? 'bg-amber-50/60' : ''}`}>
      <div className="flex gap-1 rounded-lg bg-slate-100 p-1 w-fit" role="group" aria-label="Who can read it">
        {([[false, 'Reply'], [true, 'Private note']] as const).map(([v, label]) => <button key={label} aria-pressed={note === v} onClick={() => setNote(v)} className={`px-3 py-1.5 rounded-md text-xs font-semibold ${note === v ? 'bg-white shadow-sm text-blue-700' : 'text-slate-600'}`}>{label}</button>)}
      </div>
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} maxLength={5000} aria-label={note ? 'Private note' : 'Your reply'} placeholder={note ? 'Only you can read this' : `Write to ${formatPersonName(d.ticket.openedByName)}`} className={inputCls} />
      <div className="flex items-center justify-between gap-3">
        {note ? <span className="text-xs text-slate-600">The school never sees notes.</span> : (
          <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer"><input type="checkbox" checked={waiting} onChange={(e) => setWaiting(e.target.checked)} className="w-4 h-4 accent-blue-600" />I need an answer from them</label>
        )}
        <button onClick={send} disabled={!text.trim() || reply.isPending} className={btn.primary}><Icon name={note ? 'sticky_note_2' : 'send'} className="text-[18px]" />{reply.isPending ? 'Saving…' : note ? 'Save note' : 'Send reply'}</button>
      </div>
    </div>
  )
}

function Manage({ d }: { d: DeskDetail }) {
  const update = useDeskUpdate(String(d.ticket.id))
  const done = d.ticket.status === 'SOLVED' || d.ticket.status === 'CLOSED'
  return (
    <Card className="p-5 space-y-3">
      {done ? <button onClick={() => update.mutate({ status: 'IN_PROGRESS' })} disabled={update.isPending} className={`${btn.secondary} w-full`}>Open it again</button>
        : <button onClick={() => update.mutate({ status: 'SOLVED' })} disabled={update.isPending} className={`${btn.primary} w-full justify-center`}><Icon name="check_circle" className="text-[18px]" />Mark as solved</button>}
      <label className="flex items-center justify-between gap-3 text-sm text-slate-700">How urgent
        <select value={d.ticket.priority} disabled={update.isPending} onChange={(e) => update.mutate({ priority: e.target.value as Priority })} className={`${inputCls} !py-2 !w-auto`}>{(Object.keys(PRIORITY) as Priority[]).map((p) => <option key={p} value={p}>{PRIORITY[p].label}</option>)}</select>
      </label>
      {done && d.solvedAt && <p className="text-xs text-slate-500">Solved {ago(d.solvedAt).toLowerCase()}. The school can answer for 7 days, then it closes.</p>}
    </Card>
  )
}

function Sender({ d }: { d: DeskDetail }) {
  const t = d.ticket
  const rows: [string, ReactNode][] = [
    ['Role', roleLabel(t.openedByRole)],
    ['School', t.school ? <Link to={`/platform/activity?schoolId=${t.schoolId}`} className="text-blue-700 hover:underline">{formatOrgName(t.school)}</Link> : 'All the tenant’s schools'],
    ['Tenant', formatOrgName(t.tenant ?? '')],
    ['Email', d.email ? <a href={`mailto:${d.email}`} className="text-blue-700 hover:underline break-all">{d.email}</a> : 'None'],
    ['Page they were on', d.openedFromPage ?? 'Not known'],
    ['Device', deviceName(d.device) ?? 'Not known'],
  ]
  return (
    <Card className="overflow-hidden">
      <CardHeader icon="person" title={formatPersonName(t.openedByName)} subtitle="Who asked" />
      <dl className="px-5 py-3 space-y-2">{rows.map(([k, v]) => <div key={k} className="flex justify-between gap-4 text-sm"><dt className="text-slate-500 shrink-0">{k}</dt><dd className="text-slate-900 text-right min-w-0 break-words">{v}</dd></div>)}</dl>
    </Card>
  )
}

/** What this person did in the app lately: often shows the very error they are writing about. */
function Recent({ rows, onOpen }: { rows: Activity[]; onOpen: (a: Activity) => void }) {
  return (
    <Card className="overflow-hidden">
      <CardHeader icon="history" title="What they did lately" subtitle="From the activity log" />
      {!rows.length ? <p className="px-5 py-4 text-sm text-slate-600">Nothing recorded for this person yet.</p> : (
        <ul className="divide-y divide-slate-100">
          {rows.map((a) => (
            <li key={a.id}>
              <button onClick={() => onOpen(a)} className="w-full text-left px-5 py-2.5 flex gap-3 hover:bg-slate-50">
                <Icon name={a.outcome === 'DONE' ? areaMeta(a.area).icon : 'error'} className={`text-[18px] mt-0.5 ${a.outcome === 'DONE' ? 'text-slate-500' : 'text-red-700'}`} />
                <span className="min-w-0"><span className="block text-sm font-semibold text-slate-900">{actionText(a)}</span><span className="block text-xs text-slate-500 truncate">{[a.outcome === 'DONE' ? a.target : a.note, ago(a.at)].filter(Boolean).join(' · ')}</span></span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
