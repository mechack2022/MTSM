// ============================================================================
// PARENT & GUARDIAN - COMMUNICATION
// ============================================================================
// Messages, Announcements, Meetings & Appointments, Requests & Applications.
// Sample data for now; sending only changes what is on screen.
// ============================================================================

import { useState } from 'react'
import { Card, Dialog, Icon, Rise, btn, inputCls, labelCls } from '@/components/attendance/ui'
import { TablePager, usePagination } from '@/components/table/TablePager'
import { ChildAvatar, FamilyShell, SampleNotice, Tag, daysFrom, fmt } from '@/components/family/ui'
import {
  ANNOUNCEMENTS, CHILDREN, MEETINGS, REQUESTS, REQUEST_TYPES, SLOTS, THREADS, TODAY, childById,
  type AnnouncementKind, type ChildId, type RequestStatus, type Thread,
} from '@/lib/family/dummy'

const initials = (n: string) => n.replace(/^(Mr|Mrs|Miss|Ms|Dr|Nurse)\.?\s+/, '').split(' ').map((w) => w[0]).slice(0, 2).join('')

// ================================================================ Messages

export function FamilyMessagesPage() {
  const [threads, setThreads] = useState<Thread[]>(() => THREADS.map((t, i) => (i === 0 ? { ...t, unread: 0 } : t)))
  const [openId, setOpenId] = useState(THREADS[0].id)
  const [draft, setDraft] = useState('')
  const [q, setQ] = useState('')
  const [composing, setComposing] = useState(false)
  const open = threads.find((t) => t.id === openId)!
  const list = threads.filter((t) => !q || `${t.with} ${t.subject}`.toLowerCase().includes(q.toLowerCase()))
  const pick = (id: string) => { setOpenId(id); setThreads((ts) => ts.map((t) => (t.id === id ? { ...t, unread: 0 } : t))) }
  const send = () => {
    if (!draft.trim()) return
    setThreads((ts) => ts.map((t) => (t.id === openId ? { ...t, messages: [...t.messages, { from: 'me', text: draft.trim(), at: new Date().toISOString() }] } : t)))
    setDraft('')
  }
  const child = open.child ? childById(open.child) : null

  return (
    <FamilyShell title="Messages" subtitle="Talk to teachers, the clinic and the school office." actions={<><SampleNotice /><button onClick={() => setComposing(true)} className={btn.primary}><Icon name="edit" className="text-[18px]" />New message</button></>}>
      <Rise>
        <Card className="overflow-hidden grid grid-cols-1 md:grid-cols-[340px_1fr] h-[640px]">
          <div className="border-r border-slate-100 flex flex-col min-h-0">
            <div className="p-3 border-b border-slate-100 relative">
              <Icon name="search" className="absolute left-5 top-1/2 -translate-y-1/2 text-[18px] text-slate-400" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search messages" className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/30" />
            </div>
            <ul className="flex-1 overflow-y-auto">
              {list.map((t) => {
                const last = t.messages[t.messages.length - 1]!
                const c = t.child ? childById(t.child) : null
                const on = t.id === openId
                return (
                  <li key={t.id}>
                    <button onClick={() => pick(t.id)} className={`w-full text-left px-4 py-3.5 flex gap-3 border-l-[3px] ${on ? 'bg-blue-50/60 border-blue-600' : 'border-transparent hover:bg-slate-50'}`}>
                      <span className="relative shrink-0">
                        <span className={`w-11 h-11 rounded-full flex items-center justify-center text-sm font-bold ${t.with === 'Bursary' ? 'bg-amber-100 text-amber-800' : t.with.startsWith('Nurse') ? 'bg-rose-100 text-rose-700' : 'bg-slate-100 text-slate-600'}`}>{t.with === 'Bursary' ? <Icon name="account_balance" className="text-[20px]" /> : initials(t.with)}</span>
                        {c && <span className="absolute -bottom-0.5 -right-0.5"><ChildAvatar child={c} size="xs" ring /></span>}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2"><p className={`text-sm truncate flex-1 ${t.unread ? 'font-bold text-slate-900' : 'font-semibold text-slate-800'}`}>{t.with}</p><span className="text-[11px] text-slate-400 shrink-0">{fmt.day(last.at)}</span></div>
                        <p className="text-xs text-slate-500 truncate">{t.subject}</p>
                        <p className={`text-xs truncate ${t.unread ? 'text-slate-800 font-medium' : 'text-slate-400'}`}>{last.from === 'me' ? 'You: ' : ''}{last.text}</p>
                      </div>
                      {t.unread > 0 && <span className="w-5 h-5 rounded-full bg-blue-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-1">{t.unread}</span>}
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
          <div className="flex flex-col min-h-0">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center gap-3">
              <span className="w-10 h-10 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center text-sm font-bold">{open.with === 'Bursary' ? <Icon name="account_balance" className="text-[20px]" /> : initials(open.with)}</span>
              <div className="flex-1 min-w-0"><p className="font-semibold text-slate-900">{open.with}</p><p className="text-xs text-slate-500">{open.role}</p></div>
              {child && <Tag><ChildAvatar child={child} size="xs" />About {child.firstName}</Tag>}
            </div>
            <div className="flex-1 overflow-y-auto px-6 py-5 flex flex-col gap-3 bg-[linear-gradient(180deg,#f8fafc,white)]">
              <p className="text-center text-[11px] font-semibold text-slate-400 uppercase tracking-wider">{open.subject}</p>
              {open.messages.map((m, i) => (
                <div key={i} className={`flex att-rise ${m.from === 'me' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[72%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${m.from === 'me' ? 'bg-blue-600 text-white rounded-br-md' : 'bg-white ring-1 ring-slate-200 text-slate-800 rounded-bl-md'}`}>
                    <p className="whitespace-pre-wrap">{m.text}</p>
                    <p className={`text-[10px] mt-1 text-right ${m.from === 'me' ? 'text-blue-100' : 'text-slate-400'}`}>{fmt.day(m.at)} · {fmt.time(m.at)}{m.from === 'me' && ' · ✓✓'}</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="p-3 border-t border-slate-100 flex items-end gap-2">
              <button className="w-10 h-10 rounded-lg text-slate-500 hover:bg-slate-100 flex items-center justify-center" aria-label="Attach a file"><Icon name="attach_file" /></button>
              <textarea value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }} rows={1} placeholder={`Write to ${open.with}…`} className="flex-1 resize-none px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:bg-white max-h-32" />
              <button onClick={send} disabled={!draft.trim()} className="w-10 h-10 rounded-xl bg-blue-600 text-white hover:bg-blue-700 flex items-center justify-center disabled:opacity-40" aria-label="Send"><Icon name="send" className="text-[20px]" /></button>
            </div>
          </div>
        </Card>
      </Rise>
      {composing && (
        <Dialog title="New message" icon="edit" onClose={() => setComposing(false)} footer={<><button className={btn.secondary} onClick={() => setComposing(false)}>Cancel</button><button className={btn.primary} onClick={() => setComposing(false)}><Icon name="send" className="text-[18px]" />Send</button></>}>
          <div className="flex flex-col gap-4">
            <div><label className={labelCls}>About</label><select className={inputCls}>{CHILDREN.map((c) => <option key={c.id}>{c.firstName} · {c.arm}</option>)}</select></div>
            <div><label className={labelCls}>To</label><select className={inputCls}><option>Class teacher</option><option>A subject teacher</option><option>School clinic</option><option>Bursary</option><option>School office</option></select></div>
            <div><label className={labelCls}>Subject</label><input className={inputCls} placeholder="e.g. Homework question" /></div>
            <div><label className={labelCls}>Message</label><textarea rows={4} className={inputCls} /></div>
          </div>
        </Dialog>
      )}
    </FamilyShell>
  )
}

// ================================================================ Announcements

const ANN: Record<AnnouncementKind, { label: string; icon: string; cls: string; bar: string }> = {
  URGENT: { label: 'Important', icon: 'priority_high', cls: 'bg-red-50 text-red-700', bar: 'bg-red-500' },
  ACADEMIC: { label: 'Academic', icon: 'school', cls: 'bg-blue-50 text-blue-700', bar: 'bg-blue-600' },
  FINANCE: { label: 'Fees', icon: 'payments', cls: 'bg-amber-50 text-amber-800', bar: 'bg-amber-500' },
  EVENT: { label: 'Events', icon: 'celebration', cls: 'bg-violet-50 text-violet-700', bar: 'bg-violet-600' },
  GENERAL: { label: 'General', icon: 'info', cls: 'bg-slate-100 text-slate-700', bar: 'bg-slate-400' },
}

export function FamilyAnnouncementsPage() {
  const [kind, setKind] = useState<AnnouncementKind | 'ALL'>('ALL')
  const [read, setRead] = useState<Set<string>>(new Set(ANNOUNCEMENTS.filter((a) => a.read).map((a) => a.id)))
  const [open, setOpen] = useState<string | null>(ANNOUNCEMENTS[0].id)
  const rows = ANNOUNCEMENTS.filter((a) => kind === 'ALL' || a.kind === kind)
  const pinned = rows.filter((a) => a.pinned)
  const rest = rows.filter((a) => !a.pinned)
  const pager = usePagination(rest, { pageSize: 10, resetOn: [kind] })
  const toggle = (id: string) => { setOpen(open === id ? null : id); setRead((r) => new Set(r).add(id)) }

  const Item = ({ a }: { a: (typeof ANNOUNCEMENTS)[number] }) => {
    const k = ANN[a.kind]
    const isOpen = open === a.id
    const unread = !read.has(a.id)
    return (
      <Card className={`overflow-hidden flex ${a.pinned ? 'ring-2 ring-red-200' : ''}`}>
        <span className={`w-1.5 shrink-0 ${k.bar}`} />
        <div className="flex-1 min-w-0">
          <button onClick={() => toggle(a.id)} className="w-full text-left px-5 py-4 flex items-start gap-4">
            <span className={`w-10 h-10 rounded-xl ${k.cls} flex items-center justify-center shrink-0`}><Icon name={a.pinned ? 'push_pin' : k.icon} className="text-[20px]" /></span>
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                {unread && <span className="w-2 h-2 rounded-full bg-blue-600" />}
                <p className={`text-sm ${unread ? 'font-bold' : 'font-semibold'} text-slate-900`}>{a.title}</p>
                <Tag cls={k.cls}>{k.label}</Tag>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">{a.from} · {fmt.long(a.date)} · {a.for === 'ALL' ? 'All families' : a.for.map((id) => childById(id).firstName).join(', ')}</p>
              {!isOpen && <p className="text-sm text-slate-600 mt-1 line-clamp-1">{a.body}</p>}
            </div>
            <Icon name={isOpen ? 'expand_less' : 'expand_more'} className="text-slate-400" />
          </button>
          {isOpen && (
            <div className="att-slide px-5 pb-5 pl-[76px]">
              <p className="text-sm text-slate-700 leading-relaxed">{a.body}</p>
              {a.attachment && <span className="mt-3 inline-flex items-center gap-2 px-3 py-2 rounded-lg ring-1 ring-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"><Icon name="picture_as_pdf" className="text-red-600 text-[20px]" />{a.attachment}</span>}
            </div>
          )}
        </div>
      </Card>
    )
  }

  return (
    <FamilyShell title="Announcements" subtitle="News and notices from the school." actions={<SampleNotice />}>
      <Rise>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => setKind('ALL')} className={`px-3.5 py-1.5 rounded-full text-sm font-semibold ${kind === 'ALL' ? 'bg-slate-900 text-white' : 'bg-white ring-1 ring-slate-200 text-slate-600 hover:bg-slate-50'}`}>All · {ANNOUNCEMENTS.length}</button>
          {(Object.keys(ANN) as AnnouncementKind[]).map((k) => {
            const n = ANNOUNCEMENTS.filter((a) => a.kind === k).length
            return n ? <button key={k} onClick={() => setKind(k)} className={`px-3.5 py-1.5 rounded-full text-sm font-semibold flex items-center gap-1.5 ${kind === k ? 'bg-slate-900 text-white' : 'bg-white ring-1 ring-slate-200 text-slate-600 hover:bg-slate-50'}`}><Icon name={ANN[k].icon} className="text-[16px]" />{ANN[k].label} · {n}</button> : null
          })}
          <button onClick={() => setRead(new Set(ANNOUNCEMENTS.map((a) => a.id)))} className="ml-auto text-sm font-semibold text-blue-700 hover:underline flex items-center gap-1"><Icon name="done_all" className="text-[18px]" />Mark all read</button>
        </div>
      </Rise>
      {pinned.map((a, i) => <Rise key={a.id} i={i + 1}><Item a={a} /></Rise>)}
      <div className="flex flex-col gap-3">
        {pager.pageRows.map((a, i) => <Rise key={a.id} i={i + 2}><Item a={a} /></Rise>)}
      </div>
      <TablePager pager={pager} noun="announcements" inset={false} />
    </FamilyShell>
  )
}

// ================================================================ Meetings & Appointments

const MEET: Record<(typeof MEETINGS)[number]['status'], { label: string; cls: string; icon: string }> = {
  CONFIRMED: { label: 'Confirmed', cls: 'bg-teal-50 text-teal-700', icon: 'event_available' },
  REQUESTED: { label: 'Waiting for the teacher', cls: 'bg-amber-50 text-amber-800', icon: 'hourglass_top' },
  DONE: { label: 'Done', cls: 'bg-slate-100 text-slate-600', icon: 'task_alt' },
  CANCELLED: { label: 'Cancelled', cls: 'bg-red-50 text-red-700', icon: 'event_busy' },
}
const MODE_ICON = { 'In person': 'location_on', 'Video call': 'videocam', 'Phone call': 'call' } as const

export function FamilyMeetingsPage() {
  const [booking, setBooking] = useState(false)
  const upcoming = MEETINGS.filter((m) => m.date >= TODAY).sort((a, b) => a.date.localeCompare(b.date))
  const past = MEETINGS.filter((m) => m.date < TODAY)
  return (
    <FamilyShell title="Meetings & Appointments" subtitle="Book time with a teacher or the school leadership." actions={<><SampleNotice /><button onClick={() => setBooking(true)} className={btn.primary}><Icon name="add" className="text-[18px]" />Book a meeting</button></>}>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {upcoming.map((m, i) => {
          const s = MEET[m.status]
          const c = m.child ? childById(m.child) : null
          const d = new Date(m.date + 'T00:00')
          return (
            <Rise key={m.id} i={i}>
              <Card className="p-5 h-full flex flex-col gap-4">
                <div className="flex items-start gap-4">
                  <div className="w-16 rounded-xl overflow-hidden ring-1 ring-slate-200 text-center shrink-0">
                    <p className="bg-blue-600 text-white text-[10px] font-bold uppercase py-0.5">{d.toLocaleDateString('en-GB', { month: 'short' })}</p>
                    <p className="text-2xl font-bold text-slate-900 py-1">{d.getDate()}</p>
                    <p className="text-[10px] text-slate-500 pb-1">{d.toLocaleDateString('en-GB', { weekday: 'short' })}</p>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-slate-900">{m.topic}</p>
                    <p className="text-sm text-slate-600">{m.with}</p>
                    <p className="text-xs text-slate-500">{m.role}</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 text-xs text-slate-600">
                  <span className="flex items-center gap-1"><Icon name="schedule" className="text-[15px] text-slate-400" />{m.time}</span>
                  <span className="flex items-center gap-1"><Icon name={MODE_ICON[m.mode]} className="text-[15px] text-slate-400" />{m.mode}</span>
                  <span className="flex items-center gap-1"><Icon name="hourglass_empty" className="text-[15px] text-slate-400" />in {daysFrom(TODAY, m.date)} days</span>
                </div>
                <div className="mt-auto flex items-center gap-2">
                  <Tag cls={s.cls}><Icon name={s.icon} className="text-[13px]" />{s.label}</Tag>
                  {c && <span className="flex items-center gap-1 text-xs text-slate-500"><ChildAvatar child={c} size="xs" />{c.firstName}</span>}
                  <div className="ml-auto flex gap-1">
                    {m.mode === 'Video call' && m.status === 'CONFIRMED' && <button className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold">Join</button>}
                    <button className="px-3 py-1.5 rounded-lg ring-1 ring-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50">{m.child ? 'Change' : 'Add to calendar'}</button>
                  </div>
                </div>
              </Card>
            </Rise>
          )
        })}
      </div>
      <Rise i={4}>
        <Card>
          <div className="px-5 py-4 border-b border-slate-100"><h3 className="text-sm font-bold text-slate-900">Earlier meetings</h3><p className="text-xs text-slate-500">With notes the teacher shared afterwards</p></div>
          <ul className="divide-y divide-slate-100">
            {past.map((m) => {
              const c = m.child ? childById(m.child) : null
              return (
                <li key={m.id} className="px-5 py-4 flex gap-4">
                  <span className="w-10 h-10 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center shrink-0"><Icon name={MODE_ICON[m.mode]} className="text-[20px]" /></span>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2"><p className="font-semibold text-slate-900 text-sm">{m.topic}</p>{c && <Tag><ChildAvatar child={c} size="xs" />{c.firstName}</Tag>}<span className="ml-auto text-xs text-slate-500">{fmt.dayYear(m.date)}</span></div>
                    <p className="text-xs text-slate-500">{m.with} · {m.mode}</p>
                    {m.notes && <p className="mt-2 text-sm text-slate-700 bg-slate-50 rounded-lg px-3 py-2 flex gap-2"><Icon name="sticky_note_2" className="text-[18px] text-amber-500" />{m.notes}</p>}
                  </div>
                </li>
              )
            })}
          </ul>
        </Card>
      </Rise>
      {booking && <BookDialog onClose={() => setBooking(false)} />}
    </FamilyShell>
  )
}

function BookDialog({ onClose }: { onClose: () => void }) {
  const [child, setChild] = useState<ChildId>('tolu')
  const [slot, setSlot] = useState<string | null>(null)
  const [mode, setMode] = useState<'In person' | 'Video call' | 'Phone call'>('In person')
  const c = childById(child)
  return (
    <Dialog title="Book a meeting" icon="event" wide onClose={onClose} footer={<><button className={btn.secondary} onClick={onClose}>Cancel</button><button className={btn.primary} disabled={!slot} onClick={onClose}><Icon name="send" className="text-[18px]" />Ask for this time</button></>}>
      <div className="flex flex-col gap-5">
        <div>
          <p className={labelCls}>About</p>
          <div className="flex gap-2">{CHILDREN.map((x) => <button key={x.id} onClick={() => setChild(x.id)} className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold ring-1 ${child === x.id ? 'ring-2 ring-blue-600 bg-blue-50 text-blue-800' : 'ring-slate-200 text-slate-600'}`}><ChildAvatar child={x} size="xs" />{x.firstName}</button>)}</div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className={labelCls}>With</label><select className={inputCls}><option>{c.classTeacher} (class teacher)</option><option>A subject teacher</option><option>{c.section === 'Junior Secondary' ? 'The Principal' : 'The Head Teacher'}</option><option>School counsellor</option></select></div>
          <div><label className={labelCls}>How</label><div className="flex gap-1.5">{(['In person', 'Video call', 'Phone call'] as const).map((m) => <button key={m} onClick={() => setMode(m)} className={`flex-1 py-2 rounded-lg text-xs font-semibold flex flex-col items-center gap-0.5 ring-1 ${mode === m ? 'ring-2 ring-blue-600 bg-blue-50 text-blue-700' : 'ring-slate-200 text-slate-600'}`}><Icon name={MODE_ICON[m]} className="text-[18px]" />{m}</button>)}</div></div>
        </div>
        <div>
          <p className={labelCls}>Free times ({c.classTeacher})</p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {SLOTS.map((s) => (
              <div key={s.date} className="rounded-lg ring-1 ring-slate-200 p-2.5">
                <p className="text-xs font-bold text-slate-700 mb-2">{fmt.weekday(s.date)}</p>
                <div className="flex flex-col gap-1.5">{s.times.map((t) => { const k = `${s.date} ${t}`; return <button key={k} onClick={() => setSlot(k)} className={`py-1.5 rounded-md text-xs font-semibold ${slot === k ? 'bg-blue-600 text-white' : 'bg-slate-50 text-slate-700 hover:bg-blue-50'}`}>{t}</button> })}</div>
              </div>
            ))}
          </div>
        </div>
        <div><label className={labelCls}>What would you like to talk about?</label><textarea rows={3} className={inputCls} placeholder="A short note helps the teacher prepare." /></div>
      </div>
    </Dialog>
  )
}

// ================================================================ Requests & Applications

const REQ: Record<RequestStatus, { label: string; cls: string; icon: string }> = {
  SUBMITTED: { label: 'Sent', cls: 'bg-blue-50 text-blue-700', icon: 'outbox' },
  IN_REVIEW: { label: 'Being handled', cls: 'bg-amber-50 text-amber-800', icon: 'hourglass_top' },
  APPROVED: { label: 'Approved', cls: 'bg-teal-50 text-teal-700', icon: 'check_circle' },
  DECLINED: { label: 'Declined', cls: 'bg-red-50 text-red-700', icon: 'cancel' },
  COMPLETED: { label: 'Done', cls: 'bg-teal-50 text-teal-700', icon: 'task_alt' },
}

export function FamilyRequestsPage() {
  const [newType, setNewType] = useState<string | null>(null)
  const [open, setOpen] = useState<string | null>(REQUESTS[0].id)
  const pager = usePagination(REQUESTS, { pageSize: 10 })
  const active = REQUESTS.filter((r) => r.status === 'SUBMITTED' || r.status === 'IN_REVIEW').length
  return (
    <FamilyShell title="Requests & Applications" subtitle="Ask the school for something and follow it until it’s done." actions={<SampleNotice />}>
      <Rise>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {REQUEST_TYPES.map((t) => (
            <button key={t.id} onClick={() => setNewType(t.id)} className="group text-left bg-white rounded-xl ring-1 ring-slate-200/70 shadow-sm p-4 flex gap-3 hover:ring-blue-300 hover:shadow-md transition-all">
              <span className="w-10 h-10 rounded-xl bg-slate-100 text-slate-600 group-hover:bg-blue-600 group-hover:text-white flex items-center justify-center shrink-0 transition-colors"><Icon name={t.icon} className="text-[20px]" /></span>
              <div className="min-w-0"><p className="text-sm font-semibold text-slate-900">{t.label}</p><p className="text-xs text-slate-500 line-clamp-2">{t.hint}</p></div>
            </button>
          ))}
        </div>
      </Rise>
      <Rise i={1}>
        <Card>
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between"><div><h3 className="text-sm font-bold text-slate-900">Your requests</h3><p className="text-xs text-slate-500">{active} still open</p></div></div>
          <ul className="divide-y divide-slate-100">
            {pager.pageRows.map((r) => {
              const t = REQUEST_TYPES.find((x) => x.id === r.type)!
              const s = REQ[r.status]
              const c = childById(r.child)
              const isOpen = open === r.id
              return (
                <li key={r.id}>
                  <button onClick={() => setOpen(isOpen ? null : r.id)} className="w-full text-left px-5 py-4 flex items-center gap-4 hover:bg-slate-50/70">
                    <span className="w-10 h-10 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center shrink-0"><Icon name={t.icon} className="text-[20px]" /></span>
                    <div className="flex-1 min-w-0"><p className="text-sm font-semibold text-slate-900 truncate">{r.title}</p><p className="text-xs text-slate-500">{t.label} · sent {fmt.dayYear(r.submitted)}</p></div>
                    <span className="hidden md:flex items-center gap-1.5 text-xs text-slate-600 w-24"><ChildAvatar child={c} size="xs" />{c.firstName}</span>
                    <Tag cls={s.cls}><Icon name={s.icon} className="text-[13px]" />{s.label}</Tag>
                    <Icon name={isOpen ? 'expand_less' : 'expand_more'} className="text-slate-400" />
                  </button>
                  {isOpen && (
                    <div className="att-slide px-5 pb-5 pl-[76px] flex flex-col gap-4">
                      <ol className="flex items-start">
                        {r.steps.map((st, i) => {
                          const done = !!st.date
                          const bad = r.status === 'DECLINED' && i === r.steps.length - 1
                          return (
                            <li key={i} className="flex-1 flex flex-col items-center text-center relative">
                              {i > 0 && <span className={`absolute top-3.5 right-1/2 w-full h-0.5 ${done ? (bad ? 'bg-red-300' : 'bg-teal-500') : 'bg-slate-200'}`} />}
                              <span className={`relative w-7 h-7 rounded-full flex items-center justify-center z-10 ${!done ? 'bg-white ring-2 ring-slate-200 text-slate-300' : bad ? 'bg-red-500 text-white' : 'bg-teal-600 text-white'}`}><Icon name={!done ? 'radio_button_unchecked' : bad ? 'close' : 'check'} className="text-[16px]" /></span>
                              <p className={`text-xs font-semibold mt-1.5 ${done ? 'text-slate-800' : 'text-slate-400'}`}>{st.label}</p>
                              <p className="text-[11px] text-slate-400">{st.date ? fmt.day(st.date) : 'waiting'}{st.by ? ` · ${st.by}` : ''}</p>
                            </li>
                          )
                        })}
                      </ol>
                      {r.reply && <p className="text-sm text-slate-700 bg-slate-50 rounded-lg px-3 py-2.5 flex gap-2"><Icon name="reply" className="text-[18px] text-slate-400" />{r.reply}</p>}
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
          <TablePager pager={pager} noun="requests" />
        </Card>
      </Rise>
      {newType && <NewRequestDialog type={newType} onClose={() => setNewType(null)} />}
    </FamilyShell>
  )
}

function NewRequestDialog({ type, onClose }: { type: string; onClose: () => void }) {
  const t = REQUEST_TYPES.find((x) => x.id === type)!
  const [child, setChild] = useState<ChildId>('tolu')
  const dated = type === 'ABSENCE' || type === 'EARLY_PICKUP'
  return (
    <Dialog title={t.label} icon={t.icon} onClose={onClose} footer={<><button className={btn.secondary} onClick={onClose}>Cancel</button><button className={btn.primary} onClick={onClose}><Icon name="send" className="text-[18px]" />Send request</button></>}>
      <div className="flex flex-col gap-4">
        <p className="text-sm text-slate-500">{t.hint}.</p>
        <div><p className={labelCls}>For</p><div className="flex gap-2">{CHILDREN.map((x) => <button key={x.id} onClick={() => setChild(x.id)} className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold ring-1 ${child === x.id ? 'ring-2 ring-blue-600 bg-blue-50 text-blue-800' : 'ring-slate-200 text-slate-600'}`}><ChildAvatar child={x} size="xs" />{x.firstName}</button>)}</div></div>
        {dated && <div className="grid grid-cols-2 gap-4"><div><label className={labelCls}>{type === 'ABSENCE' ? 'From' : 'Date'}</label><input type="date" className={inputCls} defaultValue="2027-01-11" /></div><div><label className={labelCls}>{type === 'ABSENCE' ? 'To' : 'Time'}</label>{type === 'ABSENCE' ? <input type="date" className={inputCls} defaultValue="2027-01-12" /> : <input type="time" className={inputCls} defaultValue="12:30" />}</div></div>}
        <div><label className={labelCls}>Details</label><textarea rows={4} className={inputCls} placeholder="Tell the school what you need." /></div>
        <div className="rounded-lg border-2 border-dashed border-slate-200 px-4 py-5 text-center text-sm text-slate-500"><Icon name="upload_file" className="text-[24px] text-slate-400" /><p>Attach a letter or document (optional)</p></div>
      </div>
    </Dialog>
  )
}
