// ============================================================================
// PARENT & GUARDIAN - COMMUNICATION
// ============================================================================
// Messages, Announcements, Meetings & Appointments, Requests & Applications.
// Announcements, Meetings and Requests are real. Messages is sample data for
// now; sending only changes the screen.
// ============================================================================

import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useFamilyAnnouncements, useMarkRead } from '@/hooks/use-announcements'
import { useChosenChild } from '@/hooks/use-family'
import { IMAGE_ACCEPT, useUploadImage, validateImageFile } from '@/hooks/use-files'
import { useAcceptMeeting, useAskForMeeting, useCancelMeeting, useChangeMeeting, useFreeTimes, useMeetingPeople, useMyMeetings } from '@/hooks/use-meetings'
import { TimePicker } from '@/components/meetings/TimePicker'
import { MODES, addToCalendar, clock, hostName, modeOf, type MeetingMode, type MeetingStatus, type MyMeeting, type Slot } from '@/lib/meetings/types'
import { useCancelRequest, useMyRequests, useRequestSeen, useSendRequest, useWriteOnRequest } from '@/hooks/use-requests'
import { formatPersonName } from '@/lib/format-name'
import { dayOf } from '@/lib/platform/meta'
import { REQUEST_STATUS, REQUEST_TYPES, isDated, typeOf, type MyRequest, type RequestType } from '@/lib/requests/types'
import { KIND, KINDS, type AnnouncementKind, type FamilyAnnouncement } from '@/lib/announcements/types'
import { Card, Dialog, EmptyState, Icon, Rise, btn, inputCls, labelCls } from '@/components/attendance/ui'
import { TablePager, usePagination } from '@/components/table/TablePager'
import { ChildAvatar, FamilyShell, LIVE_TONES, SampleNotice, Tag, daysFrom, fmt } from '@/components/family/ui'
import {
  CHILDREN, THREADS, childById,
  type Thread,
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

export function FamilyAnnouncementsPage() {
  const q = useFamilyAnnouncements()
  const all = q.data ?? []
  const mark = useMarkRead()
  const [params] = useSearchParams()
  const [kind, setKind] = useState<AnnouncementKind | 'ALL'>('ALL')
  const [open, setOpen] = useState<string | null>(params.get('open'))
  const rows = all.filter((a) => kind === 'ALL' || a.kind === kind)
  const pinned = rows.filter((a) => a.pinned)
  const rest = rows.filter((a) => !a.pinned)
  const pager = usePagination(rest, { pageSize: 10, resetOn: [kind] })
  const unread = all.filter((a) => !a.read)
  const manySchools = new Set(all.map((a) => a.schoolName)).size > 1

  // One opened from the dashboard counts as read too
  const opened = all.find((a) => a.id === open)
  const { mutate } = mark
  useEffect(() => { if (opened && !opened.read) mutate([opened.id]) }, [opened, mutate])

  const item = (a: FamilyAnnouncement) => {
    const k = KIND[a.kind]
    const isOpen = open === a.id
    return (
      <Card className={`overflow-hidden flex ${a.pinned ? 'ring-2 ring-red-200' : ''}`}>
        <span className={`w-1.5 shrink-0 ${k.bar}`} />
        <div className="flex-1 min-w-0">
          <button onClick={() => setOpen(isOpen ? null : a.id)} aria-expanded={isOpen} className="w-full text-left px-5 py-4 flex items-start gap-4">
            <span className={`w-10 h-10 rounded-xl ${k.cls} flex items-center justify-center shrink-0`}><Icon name={a.pinned ? 'push_pin' : k.icon} className="text-[20px]" /></span>
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                {!a.read && <span className="w-2 h-2 rounded-full bg-blue-600" role="img" aria-label="Unread" />}
                <p className={`text-sm ${a.read ? 'font-semibold' : 'font-bold'} text-slate-900`}>{a.title}</p>
                <Tag cls={k.cls}>{k.label}</Tag>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">{[manySchools && a.schoolName, a.authorTitle, fmt.long(a.publishedAt), a.children.length ? a.children.join(', ') : 'All families', a.editedAt && 'updated'].filter(Boolean).join(' · ')}</p>
              {!isOpen && <p className="text-sm text-slate-600 mt-1 line-clamp-1">{a.body}</p>}
            </div>
            <Icon name={isOpen ? 'expand_less' : 'expand_more'} className="text-slate-400" />
          </button>
          {isOpen && (
            <div className="att-slide px-5 pb-5 pl-[76px]">
              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line break-words">{a.body}</p>
              <p className="text-xs text-slate-500 mt-3">{a.authorName}, {a.authorTitle}{a.schoolName && ` · ${a.schoolName}`}</p>
            </div>
          )}
        </div>
      </Card>
    )
  }

  return (
    <FamilyShell title="Announcements" subtitle="News and notices from the school.">
      {q.isLoading ? (
        <Card className="p-10 flex items-center justify-center text-sm text-slate-500 gap-2"><Icon name="progress_activity" className="animate-spin text-[20px]" />Loading announcements…</Card>
      ) : !q.data ? (
        <Card><EmptyState icon="error" title="We couldn’t load the announcements" body="Check your connection and try again. If it keeps happening, contact the school." action={<button onClick={() => q.refetch()} className={btn.primary}>Try again</button>} /></Card>
      ) : all.length === 0 ? (
        <Card><EmptyState icon="campaign" title="No announcements yet" body="News and notices from your children’s schools show here." /></Card>
      ) : (
        <>
          <Rise>
            <div className="flex flex-wrap items-center gap-2">
              <button onClick={() => setKind('ALL')} className={`px-3.5 py-1.5 rounded-full text-sm font-semibold ${kind === 'ALL' ? 'bg-slate-900 text-white' : 'bg-white ring-1 ring-slate-200 text-slate-600 hover:bg-slate-50'}`}>All · {all.length}</button>
              {KINDS.map((k) => {
                const n = all.filter((a) => a.kind === k).length
                return n ? <button key={k} onClick={() => setKind(k)} className={`px-3.5 py-1.5 rounded-full text-sm font-semibold flex items-center gap-1.5 ${kind === k ? 'bg-slate-900 text-white' : 'bg-white ring-1 ring-slate-200 text-slate-600 hover:bg-slate-50'}`}><Icon name={KIND[k].icon} className="text-[16px]" />{KIND[k].label} · {n}</button> : null
              })}
              {unread.length > 0 && <button onClick={() => mark.mutate(unread.map((a) => a.id))} className="ml-auto text-sm font-semibold text-blue-700 hover:underline flex items-center gap-1"><Icon name="done_all" className="text-[18px]" />Mark all read</button>}
            </div>
          </Rise>
          {pinned.map((a, i) => <Rise key={a.id} i={i + 1}>{item(a)}</Rise>)}
          <div className="flex flex-col gap-3">
            {pager.pageRows.map((a, i) => <Rise key={a.id} i={i + 2}>{item(a)}</Rise>)}
          </div>
          {rest.length > 0 && <TablePager pager={pager} noun="announcements" inset={false} />}
        </>
      )}
    </FamilyShell>
  )
}

// ================================================================ Meetings & Appointments

const MEET: Record<MeetingStatus, { label: string; cls: string; icon: string }> = {
  CONFIRMED: { label: 'Confirmed', cls: 'bg-teal-50 text-teal-700', icon: 'event_available' },
  REQUESTED: { label: 'Waiting for an answer', cls: 'bg-amber-50 text-amber-800', icon: 'hourglass_top' },
  PROPOSED: { label: 'New time suggested', cls: 'bg-blue-50 text-blue-700', icon: 'update' },
  DONE: { label: 'Done', cls: 'bg-slate-100 text-slate-600', icon: 'task_alt' },
  DECLINED: { label: 'Declined', cls: 'bg-red-50 text-red-700', icon: 'event_busy' },
  CANCELLED: { label: 'Cancelled', cls: 'bg-red-50 text-red-700', icon: 'event_busy' },
  MISSED: { label: 'Not agreed in time', cls: 'bg-slate-100 text-slate-600', icon: 'history' },
}
const smallBtn = 'px-3 py-1.5 rounded-lg ring-1 ring-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50'

export function FamilyMeetingsPage() {
  const q = useMyMeetings()
  const { children, list } = useChosenChild()
  const accept = useAcceptMeeting()
  const [booking, setBooking] = useState(false)
  const [changing, setChanging] = useState<MyMeeting | null>(null)
  const today = dayOf(Date.now())
  const all = q.data ?? []
  // One the school called off stays on top until its day has passed, so it isn't missed
  const ahead = (m: MyMeeting) => m.open || (m.endedBySchool && m.date >= today)
  const upcoming = all.filter(ahead)
  const past = all.filter((m) => !ahead(m)).reverse()
  const pager = usePagination(past, { pageSize: 10 })
  const who = (id: string) => {
    const i = list.findIndex((c) => c.id === id)
    return i < 0 ? null : { ...list[i], tone: LIVE_TONES[i % LIVE_TONES.length] }
  }
  return (
    <FamilyShell title="Meetings & Appointments" subtitle="Book time with a teacher or the school leadership." actions={<button onClick={() => setBooking(true)} disabled={list.length === 0} className={btn.primary}><Icon name="add" className="text-[18px]" />Book a meeting</button>}>
      {q.isLoading || children.isLoading ? (
        <Card className="p-10 flex items-center justify-center text-sm text-slate-500 gap-2"><Icon name="progress_activity" className="animate-spin text-[20px]" />Loading your meetings…</Card>
      ) : !q.data || children.isError ? (
        <Card><EmptyState icon="error" title="We couldn’t load your meetings" body="Check your connection and try again. If it keeps happening, contact the school." action={<button onClick={() => { q.refetch(); children.refetch() }} className={btn.primary}>Try again</button>} /></Card>
      ) : list.length === 0 ? (
        <Card><EmptyState icon="family_restroom" title="No children linked to your account yet" body="The school links children to your account. Ask the school office." /></Card>
      ) : (
        <>
          {upcoming.length === 0 ? (
            <Rise><Card><EmptyState icon="event" title="No meetings coming up" body="Choose a teacher and a time that suits you. They confirm it, or suggest another." action={<button onClick={() => setBooking(true)} className={btn.primary}>Book a meeting</button>} /></Card></Rise>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {upcoming.map((m, i) => {
                const s = MEET[m.status]
                const c = who(m.childId)
                const d = new Date(m.date + 'T00:00')
                const days = daysFrom(today, m.date)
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
                          <p className="font-bold text-slate-900 break-words line-clamp-3">{m.topic}</p>
                          <p className="text-sm text-slate-600">{hostName(m.with)}</p>
                          <p className="text-xs text-slate-500">{m.role}</p>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2 text-xs text-slate-600">
                        <span className="flex items-center gap-1"><Icon name="schedule" className="text-[15px] text-slate-400" />{clock(m.time)}</span>
                        <span className="flex items-center gap-1"><Icon name={modeOf(m.mode).icon} className="text-[15px] text-slate-400" />{m.mode === 'IN_PERSON' && m.place ? m.place : modeOf(m.mode).label}</span>
                        {m.open && <span className="flex items-center gap-1"><Icon name="hourglass_empty" className="text-[15px] text-slate-400" />{days <= 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`}</span>}
                      </div>
                      {m.schoolMessage && <p className="text-sm text-slate-700 bg-slate-50 rounded-lg px-3 py-2 flex gap-2"><Icon name="reply" className="text-[18px] text-slate-400" /><span className="min-w-0 whitespace-pre-line break-words">{m.schoolMessage}</span></p>}
                      <div className="mt-auto flex flex-wrap items-center gap-2">
                        <Tag cls={s.cls}><Icon name={s.icon} className="text-[13px]" />{s.label}</Tag>
                        {c && <span className="flex items-center gap-1 text-xs text-slate-500"><ChildAvatar child={c} size="xs" />{c.firstName}</span>}
                        {m.open && (
                          <div className="ml-auto flex gap-1">
                            {m.status === 'CONFIRMED' && m.mode === 'VIDEO' && m.place && <a href={m.place} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold">Join</a>}
                            {m.status === 'PROPOSED' && <button onClick={() => accept.mutate(m.id, { onSuccess: () => { toast.success('Agreed. The school knows you are coming.') } })} disabled={accept.isPending} className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold disabled:opacity-60">Accept</button>}
                            {m.status === 'CONFIRMED' && <button onClick={() => addToCalendar(m)} className={smallBtn}>Add to calendar</button>}
                            <button onClick={() => setChanging(m)} className={smallBtn}>Change</button>
                          </div>
                        )}
                      </div>
                    </Card>
                  </Rise>
                )
              })}
            </div>
          )}
          {past.length > 0 && (
            <Rise i={4}>
              <Card>
                <div className="px-5 py-4 border-b border-slate-100"><h3 className="text-sm font-bold text-slate-900">Earlier meetings</h3><p className="text-xs text-slate-500">With notes the teacher shared afterwards</p></div>
                <ul className="divide-y divide-slate-100">
                  {pager.pageRows.map((m) => {
                    const c = who(m.childId)
                    return (
                      <li key={m.id} className="px-5 py-4 flex gap-4">
                        <span className="w-10 h-10 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center shrink-0"><Icon name={modeOf(m.mode).icon} className="text-[20px]" /></span>
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2"><p className="font-semibold text-slate-900 text-sm break-words min-w-0">{m.topic}</p>{c && <Tag><ChildAvatar child={c} size="xs" />{c.firstName}</Tag>}{m.status !== 'DONE' && <Tag cls={MEET[m.status].cls}>{MEET[m.status].label}</Tag>}<span className="ml-auto text-xs text-slate-500">{fmt.dayYear(m.date)}</span></div>
                          <p className="text-xs text-slate-500">{hostName(m.with)} · {modeOf(m.mode).label}</p>
                          {m.notes && <p className="mt-2 text-sm text-slate-700 bg-slate-50 rounded-lg px-3 py-2 flex gap-2"><Icon name="sticky_note_2" className="text-[18px] text-amber-500" /><span className="min-w-0 whitespace-pre-line break-words">{m.notes}</span></p>}
                        </div>
                      </li>
                    )
                  })}
                </ul>
                <TablePager pager={pager} noun="meetings" />
              </Card>
            </Rise>
          )}
        </>
      )}
      {booking && list.length > 0 && <BookDialog onClose={() => setBooking(false)} />}
      {changing && <ChangeDialog m={changing} onClose={() => setChanging(null)} />}
    </FamilyShell>
  )
}

function BookDialog({ onClose }: { onClose: () => void }) {
  const { list, child: current } = useChosenChild()
  const [childId, setChildId] = useState(current?.id ?? '')
  const people = useMeetingPeople(childId)
  // By place in the list: the school's leaders have no staff id. The class teacher comes first.
  const [pick, setPick] = useState(0)
  const person = people.data?.[pick]
  const times = useFreeTimes(childId, person?.staffId)
  const [slot, setSlot] = useState<Slot | null>(null)
  const [mode, setMode] = useState<MeetingMode>('IN_PERSON')
  const [topic, setTopic] = useState('')
  const ask = useAskForMeeting()
  const ready = !!person && !!slot && !!topic.trim()
  const submit = () => {
    if (!ready || ask.isPending) return
    ask.mutate({ childId, staffId: person!.staffId, ...slot!, mode, topic: topic.trim() }, {
      onSuccess: () => { toast.success('Sent. You will see here when it is confirmed.'); onClose() },
      onError: () => setSlot(null),
    })
  }
  return (
    <Dialog title="Book a meeting" icon="event" wide onClose={onClose} footer={<><button className={btn.secondary} onClick={onClose}>Cancel</button><button className={btn.primary} disabled={!ready || ask.isPending} onClick={submit}><Icon name="send" className="text-[18px]" />{ask.isPending ? 'Sending…' : 'Ask for this time'}</button></>}>
      <div className="flex flex-col gap-5">
        <div>
          <p className={labelCls}>About</p>
          <div className="flex flex-wrap gap-2">{list.map((x, i) => <button key={x.id} type="button" aria-pressed={childId === x.id} onClick={() => { setChildId(x.id); setPick(0); setSlot(null) }} className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold ring-1 ${childId === x.id ? 'ring-2 ring-blue-600 bg-blue-50 text-blue-800' : 'ring-slate-200 text-slate-600'}`}><ChildAvatar child={{ ...x, tone: LIVE_TONES[i % LIVE_TONES.length] }} size="xs" />{x.firstName}</button>)}</div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="mt-with" className={labelCls}>With</label>
            <select id="mt-with" className={inputCls} value={pick} disabled={!people.data} onChange={(e) => { setPick(Number(e.target.value)); setSlot(null) }}>
              {people.data ? people.data.map((p, i) => <option key={p.staffId ?? 'leaders'} value={i}>{hostName(p.name)} ({p.role})</option>) : <option>{people.isError ? 'Didn’t load' : 'Loading…'}</option>}
            </select>
            {people.isError && <button type="button" onClick={() => people.refetch()} className="mt-1 text-xs font-semibold text-blue-700 hover:underline">Try again</button>}
          </div>
          <div><p className={labelCls}>How</p><div className="flex gap-1.5">{MODES.map((m) => <button key={m.id} type="button" aria-pressed={mode === m.id} onClick={() => setMode(m.id)} className={`flex-1 py-2 rounded-lg text-xs font-semibold flex flex-col items-center gap-0.5 ring-1 ${mode === m.id ? 'ring-2 ring-blue-600 bg-blue-50 text-blue-700' : 'ring-slate-200 text-slate-600'}`}><Icon name={m.icon} className="text-[18px]" />{m.label}</button>)}</div></div>
        </div>
        {person && (
          <div>
            <p className={labelCls}>Free times ({hostName(person.name)})</p>
            <TimePicker q={times} slot={slot} onPick={setSlot} />
          </div>
        )}
        <div><label htmlFor="mt-topic" className={labelCls}>What would you like to talk about?</label><textarea id="mt-topic" rows={3} maxLength={500} value={topic} onChange={(e) => setTopic(e.target.value)} className={inputCls} placeholder="A short note helps the teacher prepare." /></div>
      </div>
    </Dialog>
  )
}

function ChangeDialog({ m, onClose }: { m: MyMeeting; onClose: () => void }) {
  const people = useMeetingPeople(m.childId)
  // Whoever it was may have left: then it can only be cancelled
  const person = people.data?.find((p) => p.staffId === m.staffId)
  const times = useFreeTimes(m.childId, person?.staffId)
  const [slot, setSlot] = useState<Slot | null>(null)
  const [sure, setSure] = useState(false)
  const change = useChangeMeeting()
  const cancel = useCancelMeeting()
  const busy = change.isPending || cancel.isPending
  return (
    <Dialog title="Change this meeting" icon="event" wide onClose={onClose} footer={
      <>
        {sure ? (
          <span className="mr-auto flex items-center gap-2 text-sm text-slate-600">Cancel this meeting?
            <button disabled={busy} onClick={() => cancel.mutate(m.id, { onSuccess: () => { toast.success('Cancelled. The school knows.') }, onSettled: onClose })} className="font-semibold text-red-700 hover:underline">{cancel.isPending ? 'Cancelling…' : 'Yes, cancel it'}</button>
            <button onClick={() => setSure(false)} className="font-semibold text-slate-600 hover:underline">Keep it</button>
          </span>
        ) : <button className={`${btn.ghost} mr-auto`} onClick={() => setSure(true)}>Cancel the meeting</button>}
        <button className={btn.secondary} onClick={onClose}>Close</button>
        <button className={btn.primary} disabled={!slot || busy} onClick={() => change.mutate({ id: m.id, ...slot! }, { onSuccess: () => { toast.success('Sent. The school has to confirm the new time.'); onClose() }, onError: () => setSlot(null) })}>{change.isPending ? 'Sending…' : 'Ask for this time'}</button>
      </>
    }>
      <div className="flex flex-col gap-4">
        <p className="text-sm text-slate-600">{hostName(m.with)}, {fmt.weekday(m.date)} at {clock(m.time)}. Choose another time below; it has to be confirmed again.</p>
        {people.data && !person ? <p className="text-sm text-slate-500">{hostName(m.with)} can’t be booked any more. Cancel this meeting and book someone else.</p>
          : <TimePicker q={{ ...times, isLoading: people.isLoading || times.isLoading, isError: people.isError || times.isError, refetch: () => (people.isError ? people.refetch() : times.refetch()) }} slot={slot} onPick={setSlot} />}
      </div>
    </Dialog>
  )
}

// ================================================================ Requests & Applications

/** What has happened, then what is still to come. */
function stepsOf(r: MyRequest): { label: string; date: string | null; by?: string }[] {
  const done = r.entries.filter((e) => e.status).map((e) => ({ label: REQUEST_STATUS[e.status!].label, date: e.at, by: e.fromSchool ? e.authorTitle ?? 'The school' : undefined }))
  const last = isDated(r.type) ? 'Answer' : 'Done'
  const next = r.status === 'SUBMITTED' ? ['Being handled', last] : r.status === 'IN_REVIEW' ? [last] : r.status === 'APPROVED' && !isDated(r.type) ? ['Done'] : []
  return [...done, ...next.map((label) => ({ label, date: null }))]
}

export function FamilyRequestsPage() {
  const q = useMyRequests()
  const all = q.data ?? []
  const { children, list } = useChosenChild()
  const [params] = useSearchParams()
  const [newType, setNewType] = useState<RequestType | null>(() => REQUEST_TYPES.find((t) => t.id === params.get('new'))?.id ?? null)
  const [open, setOpen] = useState<number | null>(Number(params.get('open')) || null)
  const pager = usePagination(all, { pageSize: 10 })
  const active = all.filter((r) => r.open).length

  // An answer counts as read once its request is opened
  const opened = all.find((r) => r.id === open)
  const { mutate: seen } = useRequestSeen()
  useEffect(() => { if (opened?.unread) seen(opened.id) }, [opened?.id, opened?.unread, seen])

  return (
    <FamilyShell title="Requests & Applications" subtitle="Ask the school for something and follow it until it’s done.">
      <Rise>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {REQUEST_TYPES.map((t) => (
            <button key={t.id} onClick={() => setNewType(t.id)} disabled={list.length === 0} className="group text-left bg-white rounded-xl ring-1 ring-slate-200/70 shadow-sm p-4 flex gap-3 hover:ring-blue-300 hover:shadow-md transition-all disabled:opacity-60 disabled:pointer-events-none">
              <span className="w-10 h-10 rounded-xl bg-slate-100 text-slate-600 group-hover:bg-blue-600 group-hover:text-white flex items-center justify-center shrink-0 transition-colors"><Icon name={t.icon} className="text-[20px]" /></span>
              <div className="min-w-0"><p className="text-sm font-semibold text-slate-900">{t.label}</p><p className="text-xs text-slate-500 line-clamp-2">{t.hint}</p></div>
            </button>
          ))}
        </div>
      </Rise>
      <Rise i={1}>
        <Card>
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between"><div><h3 className="text-sm font-bold text-slate-900">Your requests</h3><p className="text-xs text-slate-500">{q.data ? `${active} still open` : 'Only you and the school’s leaders see them'}</p></div></div>
          {q.isLoading || children.isLoading ? (
            <p className="p-10 flex items-center justify-center text-sm text-slate-500 gap-2"><Icon name="progress_activity" className="animate-spin text-[20px]" />Loading your requests…</p>
          ) : !q.data || children.isError ? (
            <EmptyState icon="error" title="We couldn’t load your requests" body="Check your connection and try again. If it keeps happening, contact the school." action={<button onClick={() => { q.refetch(); children.refetch() }} className={btn.primary}>Try again</button>} />
          ) : list.length === 0 ? (
            <EmptyState icon="family_restroom" title="No children linked to your account yet" body="The school links children to your account. Ask the school office." />
          ) : all.length === 0 ? (
            <EmptyState icon="inbox" title="No requests yet" body="Choose above what you need. The school’s answer shows here." />
          ) : (
            <>
              <ul className="divide-y divide-slate-100">
                {pager.pageRows.map((r) => {
                  const t = typeOf(r.type)
                  const s = REQUEST_STATUS[r.status]
                  const place = list.findIndex((c) => c.id === r.childId)
                  const c = list[place]
                  const isOpen = open === r.id
                  return (
                    <li key={r.id}>
                      <button onClick={() => setOpen(isOpen ? null : r.id)} aria-expanded={isOpen} className="w-full text-left px-5 py-4 flex items-center gap-4 hover:bg-slate-50/70">
                        <span className="w-10 h-10 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center shrink-0"><Icon name={t.icon} className="text-[20px]" /></span>
                        <div className="flex-1 min-w-0"><p className={`text-sm ${r.unread ? 'font-bold' : 'font-semibold'} text-slate-900 truncate`}>{r.unread && <span className="inline-block w-2 h-2 rounded-full bg-blue-600 mr-2 align-middle" role="img" aria-label="New answer" />}{r.title}</p><p className="text-xs text-slate-500">#{r.id} · {t.label} · sent {fmt.dayYear(r.createdAt)}</p></div>
                        {c && <span className="hidden md:flex items-center gap-1.5 text-xs text-slate-600 w-24"><ChildAvatar child={{ ...c, tone: LIVE_TONES[place % LIVE_TONES.length] }} size="xs" /><span className="truncate">{c.firstName}</span></span>}
                        <Tag cls={s.cls}><Icon name={s.icon} className="text-[13px]" />{s.label}</Tag>
                        <Icon name={isOpen ? 'expand_less' : 'expand_more'} className="text-slate-400" />
                      </button>
                      {isOpen && <RequestDetail r={r} />}
                    </li>
                  )
                })}
              </ul>
              <TablePager pager={pager} noun="requests" />
            </>
          )}
        </Card>
      </Rise>
      {newType && list.length > 0 && <NewRequestDialog type={newType} onClose={() => setNewType(null)} onSent={setOpen} />}
    </FamilyShell>
  )
}

function RequestDetail({ r }: { r: MyRequest }) {
  const write = useWriteOnRequest()
  const cancel = useCancelRequest()
  const [draft, setDraft] = useState('')
  const [sure, setSure] = useState(false)
  const steps = stepsOf(r)
  const send = () => { if (draft.trim() && !write.isPending) write.mutate({ id: r.id, body: draft.trim() }, { onSuccess: () => setDraft('') }) }
  return (
    <div className="att-slide px-5 pb-5 pl-[76px] flex flex-col gap-4">
      <ol className="flex items-start">
        {steps.map((st, i) => {
          const done = !!st.date
          const bad = (r.status === 'DECLINED' || r.status === 'CANCELLED') && i === steps.length - 1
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
      <div className="flex flex-col gap-2">
        <Said icon="person" who="You" at={r.createdAt} text={r.details}>{r.imageUrl && <a href={r.imageUrl} target="_blank" rel="noreferrer" className="block mt-1.5 text-blue-700 font-semibold hover:underline">Open what you attached</a>}</Said>
        {r.entries.filter((e) => e.body).map((e) => <Said key={e.id} icon={e.fromSchool ? 'reply' : 'person'} who={e.fromSchool ? `${formatPersonName(e.authorName)}, ${e.authorTitle ?? 'the school'}` : 'You'} at={e.at} text={e.body!} />)}
      </div>
      {r.open && (
        <div className="flex flex-wrap items-end gap-2">
          <textarea value={draft} maxLength={3000} rows={1} onChange={(e) => setDraft(e.target.value)} aria-label="Message to the school" placeholder="Write to the school about this…" className="flex-1 min-w-[220px] resize-y px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:bg-white" />
          <button onClick={send} disabled={!draft.trim() || write.isPending} className={btn.primary}><Icon name="send" className="text-[18px]" />{write.isPending ? 'Sending…' : 'Send'}</button>
          {sure ? (
            <span className="flex items-center gap-2 text-sm text-slate-600">Cancel this request?
              <button onClick={() => cancel.mutate(r.id)} disabled={cancel.isPending} className="font-semibold text-red-700 hover:underline">{cancel.isPending ? 'Cancelling…' : 'Yes, cancel it'}</button>
              <button onClick={() => setSure(false)} className="font-semibold text-slate-600 hover:underline">Keep it</button>
            </span>
          ) : <button onClick={() => setSure(true)} className={btn.ghost}>Cancel request</button>}
        </div>
      )}
    </div>
  )
}

function Said({ icon, who, at, text, children }: { icon: string; who: string; at: string; text: string; children?: React.ReactNode }) {
  return (
    <div className="text-sm text-slate-700 bg-slate-50 rounded-lg px-3 py-2.5 flex gap-2">
      <Icon name={icon} className="text-[18px] text-slate-400" />
      <div className="min-w-0"><p className="text-[11px] font-semibold text-slate-500">{who} · {fmt.day(at)}, {fmt.time(at)}</p><p className="whitespace-pre-line break-words">{text}</p>{children}</div>
    </div>
  )
}

function NewRequestDialog({ type, onClose, onSent }: { type: RequestType; onClose: () => void; onSent: (id: number) => void }) {
  const t = typeOf(type)
  const { list, child: current } = useChosenChild()
  const [childId, setChildId] = useState(current?.id ?? '')
  const today = dayOf(Date.now())
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [time, setTime] = useState('')
  const [details, setDetails] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const send = useSendRequest()
  const upload = useUploadImage()
  const busy = send.isPending || upload.isPending
  const absence = type === 'ABSENCE'
  const ready = !!childId && !!details.trim() && (!isDated(type) || (!!from && (absence ? !!to && to >= from : !!time)))
  const school = list.find((c) => c.id === childId)?.schoolName ?? 'the school'

  const pick = (f?: File) => {
    if (!f) return
    const problem = validateImageFile(f)
    problem ? toast.error(problem) : setFile(f)
  }
  const submit = async () => {
    if (!ready || busy) return
    let imageKey: string | null = null
    if (file) {
      try { imageKey = (await upload.mutateAsync({ file, category: 'FAMILY_REQUEST' })).key } catch (e) {
        toast.error((e as { message?: string })?.message || 'The picture could not be uploaded. Remove it or try again.')
        return
      }
    }
    send.mutate({ childId, type, details: details.trim(), from: from || null, to: absence ? to : null, time: time || null, imageKey },
      { onSuccess: (r) => { toast.success(`Sent to ${school}. Your request is #${r.id}.`); onSent(r.id); onClose() } })
  }

  return (
    <Dialog title={t.label} icon={t.icon} onClose={onClose} footer={<><button className={btn.secondary} onClick={onClose}>Cancel</button><button className={btn.primary} disabled={!ready || busy} onClick={submit}><Icon name="send" className="text-[18px]" />{busy ? 'Sending…' : 'Send request'}</button></>}>
      <div className="flex flex-col gap-4">
        <p className="text-sm text-slate-500">{t.hint}.</p>
        <div><p className={labelCls}>For</p><div className="flex flex-wrap gap-2">{list.map((x, i) => <button key={x.id} type="button" aria-pressed={childId === x.id} onClick={() => setChildId(x.id)} className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold ring-1 ${childId === x.id ? 'ring-2 ring-blue-600 bg-blue-50 text-blue-800' : 'ring-slate-200 text-slate-600'}`}><ChildAvatar child={{ ...x, tone: LIVE_TONES[i % LIVE_TONES.length] }} size="xs" />{x.firstName}</button>)}</div></div>
        {isDated(type) && (
          <div className="grid grid-cols-2 gap-4">
            <div><label htmlFor="rq-from" className={labelCls}>{absence ? 'From' : 'Date'}</label><input id="rq-from" type="date" min={today} value={from} onChange={(e) => { setFrom(e.target.value); if (!to || to < e.target.value) setTo(e.target.value) }} className={inputCls} /></div>
            <div><label htmlFor="rq-to" className={labelCls}>{absence ? 'To' : 'Time'}</label>{absence ? <input id="rq-to" type="date" min={from || today} value={to} onChange={(e) => setTo(e.target.value)} className={inputCls} /> : <input id="rq-to" type="time" value={time} onChange={(e) => setTime(e.target.value)} className={inputCls} />}</div>
          </div>
        )}
        <div><label htmlFor="rq-details" className={labelCls}>Details</label><textarea id="rq-details" rows={4} maxLength={3000} value={details} onChange={(e) => setDetails(e.target.value)} className={inputCls} placeholder={absence ? 'Why will your child be away?' : 'Tell the school what you need.'} /></div>
        {type === 'TRANSFER' && <p className="text-xs text-slate-500">Already decided? You can tell the school and take your child’s record with you from <Link to="/family/children" className="font-semibold text-blue-700 hover:underline">My Children</Link>.</p>}
        <label className="rounded-lg border-2 border-dashed border-slate-200 px-4 py-5 text-center text-sm text-slate-500 cursor-pointer hover:border-blue-300 focus-within:border-blue-600">
          <input type="file" accept={IMAGE_ACCEPT} className="sr-only" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = '' }} />
          <Icon name={file ? 'image' : 'upload_file'} className="text-[24px] text-slate-400" /><p className="break-all">{file ? file.name : 'Attach a photo of a letter or document (optional)'}</p>
        </label>
        {file && <button type="button" onClick={() => setFile(null)} className="self-start -mt-2 text-xs font-semibold text-red-700 hover:underline">Remove the photo</button>}
      </div>
    </Dialog>
  )
}
