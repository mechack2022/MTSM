// ============================================================================
// ANNOUNCEMENTS (SCHOOL ADMIN / PRINCIPAL / HEAD TEACHER)
// ============================================================================
// Notices to parents: for the whole school, chosen sections or chosen classes,
// in the parent pages and, if wanted, by email. Shows how many opened each one.
// ============================================================================

import { useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { AttendanceShell, Card, CardHeader, CountUp, Dialog, EmptyState, Icon, Rise, btn, inputCls, labelCls } from '@/components/attendance/ui'
import { ProgressRing } from '@/components/lessonnotes/ui'
import { TablePager, usePagination } from '@/components/table/TablePager'
import { stillEmailing, useAnnouncements, useEditAnnouncement, usePublishAnnouncement, useReach, useWithdrawAnnouncement } from '@/hooks/use-announcements'
import { useClassArms } from '@/hooks/use-class-arms'
import { useSchoolTiers } from '@/hooks/use-schools'
import { SECTION_LABEL, errorText } from '@/lib/admissions/meta'
import { KIND, KINDS, type AnnouncementKind, type Audience, type SchoolAnnouncement } from '@/lib/announcements/types'
import { ago, fullTime } from '@/lib/platform/meta'

const SECTIONS = ['EARLY_YEARS', 'PRIMARY', 'JUNIOR_SECONDARY', 'SENIOR_SECONDARY'] as const
const parents = (n: number) => `${n} ${n === 1 ? 'parent' : 'parents'}`
const pill = (on: boolean) => `px-3.5 py-1.5 rounded-full text-sm font-semibold flex items-center gap-1.5 ${on ? 'bg-slate-900 text-white' : 'bg-white ring-1 ring-slate-200 text-slate-600 hover:bg-slate-50'}`

export default function AnnouncementsPage() {
  const q = useAnnouncements()
  const [writing, setWriting] = useState(false)
  const write = <button className={btn.primary} onClick={() => setWriting(true)}><Icon name="edit" className="text-[18px]" />New announcement</button>
  return (
    <AttendanceShell title="Announcements" subtitle="Tell parents what they need to know, and see how many have read it." actions={write}>
      {q.isLoading ? (
        <div className="flex flex-col gap-6" aria-label="Loading"><div className="h-44 rounded-xl bg-slate-200/60 animate-pulse" /><div className="h-72 rounded-xl bg-slate-200/60 animate-pulse" /></div>
      ) : !q.data ? (
        <Card><EmptyState icon="error" title="Can’t show the announcements" body={errorText(q.error)} action={<button className={btn.primary} onClick={() => q.refetch()}>Try again</button>} /></Card>
      ) : <Body rows={q.data} write={write} />}
      {writing && <Compose onClose={() => setWriting(false)} />}
    </AttendanceShell>
  )
}

function Body({ rows, write }: { rows: SchoolAnnouncement[]; write: React.ReactNode }) {
  const everyone = useReach('SCHOOL', [])
  const [kind, setKind] = useState<AnnouncementKind | 'ALL'>('ALL')
  const [open, setOpen] = useState<string | null>(rows[0]?.id ?? null)
  const [editing, setEditing] = useState<SchoolAnnouncement | null>(null)
  const [withdrawing, setWithdrawing] = useState<SchoolAnnouncement | null>(null)
  const withdraw = useWithdrawAnnouncement()
  const shown = rows.filter((a) => kind === 'ALL' || a.kind === kind)
  const pager = usePagination(shown, { pageSize: 10, resetOn: [kind] })
  const recent = rows.filter((a) => Date.now() - new Date(a.publishedAt).getTime() < 30 * 86_400_000)
  const reached = recent.reduce((n, a) => n + a.reach, 0)
  const read = recent.reduce((n, a) => n + a.read, 0)
  const r = everyone.data

  return (
    <>
      <Rise>
        <Card className="overflow-hidden">
          <div className="relative bg-gradient-to-br from-blue-700 via-blue-600 to-indigo-600 text-white px-7 py-6 flex flex-wrap items-center gap-8">
            <div className="absolute inset-0 opacity-[0.12]" style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '22px 22px' }} />
            <div className="relative rounded-full bg-white p-2 text-slate-900"><ProgressRing done={read} total={reached} size={92} stroke={9} label="Opened by parents" /></div>
            <div className="relative flex-1 min-w-[220px]">
              <p className="text-blue-100 text-sm font-medium">Last 30 days</p>
              <h2 className="text-2xl font-bold mt-0.5">{!recent.length ? 'Nothing sent yet' : !reached ? 'No parents to read them' : `${Math.round((read / reached) * 100)}% opened by parents`}</h2>
              <p className="text-blue-100 text-sm mt-1">Counted when a parent opens the notice in the app. Reading only the email isn’t counted.</p>
            </div>
            <div className="relative flex gap-3">
              {[['Sent', recent.length], ['Pinned now', rows.filter((a) => a.pinned).length], ['Parents linked', r?.parents ?? null]].map(([label, n]) => (
                <div key={label} className="rounded-xl bg-white/10 ring-1 ring-white/20 px-5 py-3 text-center min-w-[104px]">
                  <p className="text-3xl font-bold tabular-nums leading-none"><CountUp value={n as number | null} /></p>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-blue-100 mt-1.5">{label}</p>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </Rise>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 items-start">
        <div className="xl:col-span-2 flex flex-col gap-4">
          {rows.length === 0 ? (
            <Card><EmptyState icon="campaign" title="No announcements yet" body="Write the first one: a resumption date, an event, a reminder. Parents see it in their pages and can get it by email." action={write} /></Card>
          ) : (
            <>
              <div className="flex flex-wrap gap-2">
                <button onClick={() => setKind('ALL')} className={pill(kind === 'ALL')}>All · {rows.length}</button>
                {KINDS.map((k) => {
                  const n = rows.filter((a) => a.kind === k).length
                  return n ? <button key={k} onClick={() => setKind(k)} className={pill(kind === k)}><Icon name={KIND[k].icon} className="text-[16px]" />{KIND[k].label} · {n}</button> : null
                })}
              </div>
              {pager.pageRows.map((a, i) => (
                <Rise key={a.id} i={i + 1}>
                  <Item a={a} open={open === a.id} toggle={() => setOpen(open === a.id ? null : a.id)} edit={() => setEditing(a)} withdraw={() => setWithdrawing(a)} />
                </Rise>
              ))}
              <TablePager pager={pager} noun="announcements" inset={false} />
            </>
          )}
        </div>
        <Rise i={2}>
          <Card>
            <CardHeader icon="group" title="Who you can reach" subtitle="Parents linked to learners in your school" />
            {everyone.isError ? <p className="px-5 py-4 text-sm text-slate-500">This didn’t load. <button className="font-semibold text-blue-700" onClick={() => everyone.refetch()}>Try again</button></p> : (
              <ul className="px-5 py-2 divide-y divide-slate-100 text-sm">
                <Line icon="family_restroom" label="Parents linked" n={r?.parents} />
                <Line icon="mail" label="Get announcements by email" n={r?.byEmail} />
                <Line icon="notifications_off" label="Turned these emails off" hint="Important ones still reach them" n={r?.emailsOff} />
                <Line icon="key_off" label="Login email not sent yet" hint={r?.noLoginYet ? <Link to="/student-directory" className="font-semibold text-blue-700 hover:underline">Send it from the Learner Directory</Link> : 'They get no email until you send it'} n={r?.noLoginYet} />
              </ul>
            )}
          </Card>
        </Rise>
      </div>

      {editing && <Compose edit={editing} onClose={() => setEditing(null)} />}
      {withdrawing && (
        <Dialog title="Withdraw this announcement?" icon="undo" onClose={() => setWithdrawing(null)}
          footer={<><button className={btn.secondary} onClick={() => setWithdrawing(null)}>Keep it</button>
            <button className={btn.danger} disabled={withdraw.isPending} onClick={() => withdraw.mutate(withdrawing.id, { onSuccess: () => { toast.success('Withdrawn. Parents no longer see it.'); setWithdrawing(null) } })}>{withdraw.isPending ? 'Withdrawing…' : 'Withdraw'}</button></>}>
          <p className="text-sm text-slate-700">Parents will no longer see “{withdrawing.title}”.{withdrawing.emailToo ? ' Emails already sent can’t be taken back.' : ''}</p>
        </Dialog>
      )}
    </>
  )
}

function Line({ icon, label, hint, n }: { icon: string; label: string; hint?: React.ReactNode; n?: number }) {
  return (
    <li className="py-3 flex items-center gap-3">
      <span className="w-9 h-9 rounded-lg bg-slate-50 text-slate-500 flex items-center justify-center shrink-0"><Icon name={icon} className="text-[19px]" /></span>
      <span className="flex-1 min-w-0"><span className="block font-semibold text-slate-800">{label}</span>{hint && <span className="block text-xs text-slate-500">{hint}</span>}</span>
      <b className="text-lg tabular-nums text-slate-900">{n ?? '—'}</b>
    </li>
  )
}

function Item({ a, open, toggle, edit, withdraw }: { a: SchoolAnnouncement; open: boolean; toggle: () => void; edit: () => void; withdraw: () => void }) {
  const k = KIND[a.kind]
  const rate = a.reach ? Math.round((a.read / a.reach) * 100) : 0
  const mail = !a.emailToo ? 'Not emailed' : a.emailsSent !== null ? `${a.emailsSent} emailed` : stillEmailing(a) ? 'Sending emails…' : 'Emails not confirmed'
  return (
    <Card className={`overflow-hidden flex ${a.pinned ? 'ring-2 ring-red-200' : ''}`}>
      <span className={`w-1.5 shrink-0 ${k.bar}`} />
      <div className="flex-1 min-w-0">
        <button onClick={toggle} aria-expanded={open} className="w-full text-left px-5 py-4 flex items-start gap-4">
          <span className={`w-10 h-10 rounded-xl ${k.cls} flex items-center justify-center shrink-0`}><Icon name={a.pinned ? 'push_pin' : k.icon} className="text-[20px]" /></span>
          <span className="flex-1 min-w-0">
            <span className="flex flex-wrap items-center gap-2"><b className="text-sm text-slate-900">{a.title}</b><span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${k.cls}`}>{k.label}</span></span>
            <span className="block text-xs text-slate-500 mt-0.5" title={fullTime(a.publishedAt)}>{a.audience === 'SCHOOL' ? 'Whole school' : a.audienceLabels.join(', ')} · {ago(a.publishedAt)} · {mail}</span>
          </span>
          <span className="w-28 shrink-0 text-right">
            <span className="text-sm font-bold text-slate-900 tabular-nums">{a.read} of {a.reach}</span><span className="text-xs text-slate-500"> read</span>
            <span className="block h-1.5 rounded-full bg-slate-100 mt-1.5 overflow-hidden"><span className="block h-full rounded-full bg-blue-600" style={{ width: `${rate}%` }} /></span>
          </span>
          <Icon name={open ? 'expand_less' : 'expand_more'} className="text-slate-400" />
        </button>
        {open && (
          <div className="px-5 pb-5 pl-[76px]">
            <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line break-words">{a.body}</p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <p className="flex-1 min-w-[180px] text-xs text-slate-500">{a.authorName}, {a.authorTitle}{a.editedAt && ` · changed ${ago(a.editedAt).toLowerCase()}`}</p>
              <button onClick={edit} className={btn.ghost}><Icon name="edit" className="text-[18px]" />Edit</button>
              <button onClick={withdraw} className={btn.ghost}><Icon name="undo" className="text-[18px]" />Withdraw</button>
            </div>
          </div>
        )}
      </div>
    </Card>
  )
}

/** Writes a new one, or corrects one already sent (who it is for can't change then). */
function Compose({ edit, onClose }: { edit?: SchoolAnnouncement; onClose: () => void }) {
  const [kind, setKind] = useState<AnnouncementKind>(edit?.kind ?? 'GENERAL')
  const [title, setTitle] = useState(edit?.title ?? '')
  const [body, setBody] = useState(edit?.body ?? '')
  const [pinned, setPinned] = useState(edit?.pinned ?? false)
  const [emailToo, setEmailToo] = useState(true)
  const [audience, setAudience] = useState<Audience>('SCHOOL')
  const [targets, setTargets] = useState<string[]>([])
  const tiers = useSchoolTiers()
  const arms = useClassArms()
  const reach = useReach(audience, targets)
  const publish = usePublishAnnouncement()
  const save = useEditAnnouncement()
  const busy = publish.isPending || save.isPending
  const chosen = audience === 'SCHOOL' || targets.length > 0
  const r = chosen ? reach.data : undefined
  const ready = !!title.trim() && !!body.trim() && (edit || (chosen && !!r?.parents))
  const choices = audience === 'SECTIONS' ? tiers.pick(SECTIONS).map((s) => ({ id: s as string, label: SECTION_LABEL[s] }))
    : [...(arms.data ?? [])].sort((a, b) => a.fullName.localeCompare(b.fullName, undefined, { numeric: true })).map((c) => ({ id: c.id, label: c.fullName }))
  const emails = r ? (kind === 'URGENT' ? r.byEmail + r.emailsOff : r.byEmail) : 0

  const submit = () => {
    if (!ready || busy) return
    const v = { kind, title: title.trim(), body: body.trim(), pinned }
    if (edit) return save.mutate({ id: edit.id, ...v }, { onSuccess: () => { toast.success('Saved. Parents see the new version.'); onClose() } })
    publish.mutate({ ...v, audience, targets, emailToo }, { onSuccess: () => { toast.success(`Sent to ${parents(r!.parents)}.`); onClose() } })
  }

  return (
    <Dialog title={edit ? 'Edit announcement' : 'New announcement'} icon="campaign" wide onClose={onClose}
      footer={<><button onClick={onClose} className={btn.secondary}>Cancel</button><button onClick={submit} disabled={!ready || busy} className={btn.primary}>{busy ? (edit ? 'Saving…' : 'Sending…') : edit ? 'Save' : r?.parents ? `Send to ${parents(r.parents)}` : 'Send'}</button></>}>
      <div className="flex flex-col gap-5">
        <div>
          <p className={labelCls}>What is it about?</p>
          <div className="flex flex-wrap gap-2">{KINDS.map((k) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={pill(kind === k)}><Icon name={KIND[k].icon} className="text-[16px]" />{KIND[k].label}</button>)}</div>
        </div>
        <div><label htmlFor="an-title" className={labelCls}>Title</label><input id="an-title" value={title} maxLength={150} onChange={(e) => setTitle(e.target.value)} className={inputCls} placeholder="e.g. Second Term begins on Monday 11 January" /></div>
        <div><label htmlFor="an-body" className={labelCls}>Message</label><textarea id="an-body" value={body} maxLength={5000} rows={6} onChange={(e) => setBody(e.target.value)} className={inputCls} /></div>
        {!edit && (
          <div>
            <p className={labelCls}>Who is it for?</p>
            <div className="flex flex-wrap gap-2">
              {([['SCHOOL', 'Whole school'], ['SECTIONS', 'Sections'], ['CLASSES', 'Classes']] as [Audience, string][]).map(([id, label]) => (
                <button key={id} type="button" aria-pressed={audience === id} onClick={() => { setAudience(id); setTargets([]) }} className={pill(audience === id)}>{label}</button>
              ))}
            </div>
            {audience !== 'SCHOOL' && (
              <div className="mt-3 max-h-44 overflow-y-auto rounded-lg ring-1 ring-slate-200 p-3 grid grid-cols-2 sm:grid-cols-3 gap-2">
                {choices.length === 0 && <p className="text-sm text-slate-500 col-span-full">{arms.isLoading ? 'Loading classes…' : arms.isError ? 'The classes didn’t load. Close this and try again.' : 'No classes yet.'}</p>}
                {choices.map((c) => (
                  <label key={c.id} className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={targets.includes(c.id)} onChange={() => setTargets((t) => (t.includes(c.id) ? t.filter((x) => x !== c.id) : [...t, c.id]))} />{c.label}</label>
                ))}
              </div>
            )}
            <p className="mt-3 text-sm text-slate-600" role="status">
              {!chosen ? `Choose at least one ${audience === 'SECTIONS' ? 'section' : 'class'}.` : reach.isError ? errorText(reach.error) : !r ? 'Counting parents…'
                : !r.parents ? 'No parent is linked to these learners yet, so nobody would get it.'
                  : `Reaches ${parents(r.parents)} of ${r.learners} ${r.learners === 1 ? 'learner' : 'learners'}${emailToo ? `, ${emails} by email` : ''}.`}
            </p>
          </div>
        )}
        <div className="flex flex-col gap-2 text-sm text-slate-700">
          {!edit && <label className="flex items-center gap-2"><input type="checkbox" checked={emailToo} onChange={() => setEmailToo(!emailToo)} />Email it too</label>}
          <label className="flex items-center gap-2"><input type="checkbox" checked={pinned} onChange={() => setPinned(!pinned)} />Pin it to the top for parents</label>
        </div>
        {edit && <p className="text-xs text-slate-500">Parents see the new version in the app. It isn’t emailed again, and who it is for stays the same.</p>}
      </div>
    </Dialog>
  )
}
