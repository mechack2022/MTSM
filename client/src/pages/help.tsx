// Help & Support for school and tenant admins: the requests they sent to the platform admin.
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AdmissionsShell, Card, CardHeader, EmptyState, Icon, btn, inputCls } from '@/components/admissions/ui'
import { LoadFailed } from '@/components/platform/ui'
import { CategoryIcon, Conversation, NewTicketDialog, Screenshot, TicketPill, useScreenshotUpload } from '@/components/support/ui'
import { TablePager, usePagination } from '@/components/table/TablePager'
import { useMyTicket, useMyTickets, useReplyTicket, useSolveTicket } from '@/hooks/use-support'
import { ago, fullTime } from '@/lib/platform/meta'
import { CATEGORY } from '@/lib/support/meta'

export default function HelpPage() {
  const { id } = useParams()
  return id ? <Request key={id} id={id} /> : <Requests />
}

function Requests() {
  const { data, isError, refetch } = useMyTickets()
  const [asking, setAsking] = useState(false)
  const pager = usePagination(data ?? [], { pageSize: 10 })
  const ask = <button onClick={() => setAsking(true)} className={btn.primary}><Icon name="add" className="text-[18px]" />Ask for help</button>
  return (
    <AdmissionsShell title="Help & Support" subtitle="Ask the platform team about anything you can’t solve yourself. Answers come here and by email." actions={ask}>
      {!data ? (isError ? <LoadFailed what="Your requests" onRetry={refetch} /> : <div className="h-64 rounded-xl bg-slate-200/70 animate-pulse" aria-label="Loading" />) : (
        <Card className="overflow-hidden">
          {data.length === 0 ? <EmptyState icon="support_agent" title="You haven’t asked for help yet" body="Send a request and it stays here with every answer." action={ask} /> : (
            <>
              <ul className="divide-y divide-slate-100">
                {pager.pageRows.map((t) => (
                  <li key={t.id}>
                    <Link to={`/help/${t.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50">
                      <CategoryIcon category={t.category} />
                      <span className="flex-1 min-w-0">
                        <span className={`block text-sm truncate ${t.unread ? 'font-bold text-slate-900' : 'font-semibold text-slate-800'}`}>{t.subject}</span>
                        <span className="block text-xs text-slate-500">#{t.id} · {CATEGORY[t.category].label}</span>
                      </span>
                      {t.unread && <span className="text-xs font-bold text-blue-700">New reply</span>}
                      <TicketPill status={t.status} side="mine" />
                      <time title={fullTime(t.lastMessageAt)} className="w-24 text-right text-xs text-slate-500">{ago(t.lastMessageAt)}</time>
                    </Link>
                  </li>
                ))}
              </ul>
              <TablePager pager={pager} noun="requests" />
            </>
          )}
        </Card>
      )}
      {asking && <NewTicketDialog onClose={() => setAsking(false)} />}
    </AdmissionsShell>
  )
}

function Request({ id }: { id: string }) {
  const { data, isError, refetch } = useMyTicket(id)
  const reply = useReplyTicket(id)
  const solve = useSolveTicket(id)
  const { store, uploading } = useScreenshotUpload()
  const [text, setText] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const t = data?.ticket
  const busy = reply.isPending || uploading
  const send = async () => {
    if (!text.trim() || busy) return
    try {
      await reply.mutateAsync({ body: text.trim(), imageKey: await store(file) })
      setText('')
      setFile(null)
    } catch {
      // Already said; the text stays
    }
  }
  return (
    <AdmissionsShell title={t?.subject ?? `Request #${id}`} subtitle={t ? `#${t.id} · ${CATEGORY[t.category].label} · sent ${ago(t.createdAt).toLowerCase()}` : undefined}
      crumbs={[{ label: 'Help & Support', to: '/help' }, { label: `#${id}` }]}
      actions={t && <>
        <TicketPill status={t.status} side="mine" />
        {t.status !== 'SOLVED' && t.status !== 'CLOSED' && <button onClick={() => solve.mutate()} disabled={solve.isPending} className={btn.secondary}>It’s solved</button>}
      </>}>
      {!data || !t ? (isError ? <LoadFailed what="This request" onRetry={refetch} /> : <div className="h-64 rounded-xl bg-slate-200/70 animate-pulse" aria-label="Loading" />) : (
        <Card className="overflow-hidden">
          <CardHeader icon="forum" title="Conversation" subtitle={t.status === 'NEW' ? 'Your request has arrived. You get an email when it is answered.' : t.status === 'WAITING' ? 'Platform support needs an answer from you.' : undefined} />
          <Conversation messages={data.messages} viewer="mine" />
          {t.status === 'CLOSED' ? <p className="px-5 py-4 border-t border-slate-100 text-sm text-slate-600">This request is closed. If it came back, send a new one and mention #{t.id}.</p> : (
            <div className="px-5 py-4 border-t border-slate-100 space-y-3">
              {t.status === 'SOLVED' && <p className="text-sm text-slate-600">Not solved after all? Write below and it opens again.</p>}
              <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={5000} aria-label="Your reply" placeholder="Write a reply" className={inputCls} />
              <div className="flex items-center justify-between gap-3">
                <Screenshot file={file} onChange={setFile} />
                <button onClick={send} disabled={!text.trim() || busy} className={btn.primary}><Icon name="send" className="text-[18px]" />{busy ? 'Sending…' : 'Send'}</button>
              </div>
            </div>
          )}
        </Card>
      )}
    </AdmissionsShell>
  )
}
