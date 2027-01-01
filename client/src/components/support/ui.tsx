// Pieces the school's Help pages and the platform admin's Help Desk share.
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Dialog, Icon, Pill, btn, inputCls, labelCls } from '@/components/admissions/ui'
import { IMAGE_ACCEPT, useUploadImage, validateImageFile } from '@/hooks/use-files'
import { useDeskSummary, useSendTicket, useUnreadHelp } from '@/hooks/use-support'
import { formatPersonName } from '@/lib/format-name'
import { dayTitle, fullTime, timeOf } from '@/lib/platform/meta'
import { CATEGORIES, CATEGORY, PRIORITY, STATUS } from '@/lib/support/meta'
import type { Category, Priority, TicketMessage, TicketStatus } from '@/lib/support/types'

export const TicketPill = ({ status, side }: { status: TicketStatus; side: 'mine' | 'desk' }) => (
  <Pill cls={STATUS[status].cls}><Icon name={STATUS[status].icon} className="text-[13px]" />{STATUS[status][side]}</Pill>
)
export const PriorityPill = ({ priority }: { priority: Priority }) => <Pill cls={PRIORITY[priority].cls}><Icon name={PRIORITY[priority].icon} className="text-[13px]" />{PRIORITY[priority].label}</Pill>
export const CategoryIcon = ({ category }: { category: Category }) => (
  <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${CATEGORY[category].box}`} title={CATEGORY[category].label}><Icon name={CATEGORY[category].icon} className="text-[19px]" /></span>
)

/** The conversation, oldest first. `viewer` decides whose messages sit on the right. */
export function Conversation({ messages, viewer }: { messages: TicketMessage[]; viewer: 'mine' | 'desk' }) {
  const end = useRef<HTMLDivElement>(null)
  const seen = useRef(messages.length)
  useEffect(() => {
    if (messages.length > seen.current) end.current?.scrollIntoView({ block: 'nearest' })
    seen.current = messages.length
  }, [messages.length])
  return (
    <div className="px-5 py-5 space-y-4">
      {messages.map((m, i) => {
        const own = m.fromSupport === (viewer === 'desk')
        const newDay = i === 0 || dayTitle(messages[i - 1].sentAt) !== dayTitle(m.sentAt)
        const look = m.note ? 'bg-amber-50 ring-1 ring-amber-200 text-slate-900' : own ? 'bg-blue-700 text-white' : 'bg-slate-100 text-slate-900'
        return (
          <div key={m.id}>
            {newDay && <p className="text-center text-xs font-semibold text-slate-500 mb-4">{dayTitle(m.sentAt)}</p>}
            <div className={`flex flex-col ${own ? 'items-end' : 'items-start'}`}>
              <p className="text-xs text-slate-500 mb-1 px-1">{m.note ? 'Private note' : own ? 'You' : m.fromSupport ? m.authorName : formatPersonName(m.authorName)} · <time dateTime={m.sentAt} title={fullTime(m.sentAt)}>{timeOf(m.sentAt)}</time></p>
              <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap break-words ${look} ${own ? 'rounded-br-md' : 'rounded-bl-md'}`}>
                {m.body}
                {m.imageUrl && <a href={m.imageUrl} target="_blank" rel="noreferrer" className="block mt-2"><img src={m.imageUrl} alt="Screenshot, opens full size" className="max-h-56 rounded-lg ring-1 ring-black/10" /></a>}
              </div>
            </div>
          </div>
        )
      })}
      <div ref={end} />
    </div>
  )
}

/** Choose, preview and remove one screenshot. It is uploaded only when the message is sent. */
export function Screenshot({ file, onChange }: { file: File | null; onChange: (f: File | null) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!file) return setUrl(null)
    const u = URL.createObjectURL(file)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [file])
  const pick = (f?: File) => {
    if (input.current) input.current.value = ''
    if (!f) return
    const problem = validateImageFile(f)
    problem ? toast.error(problem) : onChange(f)
  }
  return (
    <div>
      <input ref={input} type="file" accept={IMAGE_ACCEPT} className="hidden" aria-label="Screenshot" onChange={(e) => pick(e.target.files?.[0])} />
      {file && url ? (
        <div className="inline-flex items-center gap-3 rounded-lg ring-1 ring-slate-200 p-2 pr-3">
          <img src={url} alt="" className="w-14 h-10 object-cover rounded" />
          <span className="text-xs text-slate-700 max-w-[180px] truncate">{file.name}</span>
          <button type="button" onClick={() => onChange(null)} className="text-xs font-semibold text-red-700 hover:underline">Remove</button>
        </div>
      ) : (
        <button type="button" onClick={() => input.current?.click()} className={btn.ghost}><Icon name="add_photo_alternate" className="text-[18px]" />Add a screenshot</button>
      )}
    </div>
  )
}

export function useScreenshotUpload() {
  const upload = useUploadImage()
  /** The stored picture's key; null when none was chosen. Throws, after saying why, when it can't be stored. */
  const store = async (file: File | null) => {
    if (!file) return null
    try {
      return (await upload.mutateAsync({ file, category: 'SUPPORT' })).key
    } catch (e: any) {
      toast.error(e?.message || 'The screenshot could not be uploaded. Remove it or try again.')
      throw e
    }
  }
  return { store, uploading: upload.isPending }
}

export function NewTicketDialog({ onClose }: { onClose: () => void }) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const send = useSendTicket()
  const { store, uploading } = useScreenshotUpload()
  const [category, setCategory] = useState<Category | null>(null)
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [cannotWork, setCannotWork] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const busy = send.isPending || uploading
  const ready = category && subject.trim() && body.trim()

  const submit = async () => {
    if (!category || !ready || busy) return
    try {
      const imageKey = await store(file)
      const d = await send.mutateAsync({ category, subject: subject.trim(), body: body.trim(), cannotWork, page: pathname, imageKey })
      toast.success(`Sent. Your request is #${d.ticket.id}.`)
      onClose()
      navigate(`/help/${d.ticket.id}`)
    } catch {
      // Already said; what they typed stays in the form
    }
  }

  // Outside the top bar: its blur would otherwise trap the dialog inside it
  return createPortal(
    <Dialog title="Ask platform support" icon="support_agent" wide onClose={onClose}
      footer={<><button onClick={onClose} className={btn.secondary}>Cancel</button><button onClick={submit} disabled={!ready || busy} className={btn.primary}>{busy ? 'Sending…' : 'Send'}</button></>}>
      <div role="radiogroup" aria-label="What is it about?" className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-0.5">
        {CATEGORIES.map((c) => (
          <button key={c} type="button" role="radio" aria-checked={category === c} onClick={() => setCategory(c)}
            className={`flex items-start gap-3 text-left rounded-xl p-3 ring-1 transition-colors ${category === c ? 'ring-2 ring-blue-600 bg-blue-50' : 'ring-slate-200 hover:bg-slate-50'}`}>
            <CategoryIcon category={c} />
            <span><span className="block text-sm font-semibold text-slate-900">{CATEGORY[c].label}</span><span className="block text-xs text-slate-600">{CATEGORY[c].hint}</span></span>
          </button>
        ))}
      </div>
      <label><span className={labelCls}>Title</span><input value={subject} maxLength={150} onChange={(e) => setSubject(e.target.value)} placeholder="e.g. The JSS 1 results won’t publish" className={inputCls} /></label>
      <label><span className={labelCls}>What happened?</span><textarea value={body} maxLength={5000} rows={5} onChange={(e) => setBody(e.target.value)} placeholder="What were you doing, and what did you see?" className={inputCls} /></label>
      <Screenshot file={file} onChange={setFile} />
      <label className="flex items-start gap-3 rounded-lg bg-slate-50 p-3 cursor-pointer">
        <input type="checkbox" checked={cannotWork} onChange={(e) => setCannotWork(e.target.checked)} className="mt-0.5 w-4 h-4 accent-red-600" />
        <span><span className="block text-sm font-semibold text-slate-900">We can’t work until this is fixed</span><span className="block text-xs text-slate-600">It is marked urgent and answered first.</span></span>
      </label>
      <p className="text-xs text-slate-500">Your name, school, this page and your browser are sent too. Please don’t write passwords here.</p>
    </Dialog>,
    document.body,
  )
}

/** The top bar's Help button: school and tenant admins ask from any page; the platform admin sees what waits. */
export function HelpButton({ role }: { role: string }) {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const asks = role === 'SCHOOL_ADMIN' || role === 'TENANT_ADMIN'
  const desk = role === 'PLATFORM_ADMIN'
  const { data: unread = 0 } = useUnreadHelp(asks)
  const { data: summary } = useDeskSummary(desk)
  if (!asks && !desk) return null
  const n = desk ? summary?.ourTurn ?? 0 : unread
  const label = desk ? (n ? `Help Desk: ${n} to answer` : 'Help Desk') : n ? `Help: ${n} new ${n === 1 ? 'reply' : 'replies'}` : 'Help'
  return (
    <>
      <button onClick={() => (desk ? navigate('/platform/help-desk') : n ? navigate('/help') : setOpen(true))} title={label} aria-label={label}
        className="relative flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-100">
        <Icon name="support_agent" className="text-[20px]" />Help
        {n > 0 && <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[11px] font-bold flex items-center justify-center">{n > 99 ? '99+' : n}</span>}
      </button>
      {open && <NewTicketDialog onClose={() => setOpen(false)} />}
    </>
  )
}
