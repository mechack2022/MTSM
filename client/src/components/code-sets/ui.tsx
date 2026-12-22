// Small shared UI pieces for the code set management screens.

import type { CodeAttributes, CodeSetKind, CodeSetStatus } from '@/types'

export const pill = 'text-[11px] font-bold tracking-wide'

export function Icon({ name, className = '' }: { name: string; className?: string }) {
  return (
    <span className={`material-symbols-outlined leading-none ${className}`} aria-hidden="true">
      {name}
    </span>
  )
}

const STATUS_STYLE: Record<CodeSetStatus, { cls: string; dot: string; label: string }> = {
  PUBLISHED: { cls: 'bg-teal-50 text-teal-800', dot: 'bg-teal-600', label: 'Published' },
  DRAFT: { cls: 'bg-amber-50 text-amber-800', dot: 'bg-amber-500', label: 'Draft' },
  ARCHIVED: { cls: 'bg-slate-100 text-slate-600', dot: 'bg-slate-400', label: 'Archived' },
}

export function StatusBadge({ status }: { status: CodeSetStatus }) {
  const s = STATUS_STYLE[status]
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full whitespace-nowrap ${s.cls} ${pill}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} /> {s.label}
    </span>
  )
}

const KIND_STYLE: Record<CodeSetKind, { cls: string; icon: string; label: string; title: string }> = {
  SYSTEM: {
    cls: 'bg-violet-50 text-violet-800',
    icon: 'lock',
    label: 'System',
    title: 'Application logic depends on these codes: values can be relabelled and reordered only',
  },
  DEFAULT: { cls: 'bg-blue-50 text-blue-800', icon: 'verified', label: 'Default', title: 'Seeded from the platform template' },
  CUSTOM: { cls: 'bg-slate-100 text-slate-700', icon: 'edit_note', label: 'Custom', title: 'Created by your trust' },
}

export function KindBadge({ kind }: { kind: CodeSetKind }) {
  const k = KIND_STYLE[kind]
  return (
    <span title={k.title} className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md whitespace-nowrap ${k.cls} ${pill}`}>
      <Icon name={k.icon} className="text-[13px]" /> {k.label}
    </span>
  )
}

/** A general list: kept by the platform, the same in every school. */
export function GeneralBadge() {
  return (
    <span
      title="General list: kept by the platform and the same in every school"
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md whitespace-nowrap bg-emerald-50 text-emerald-800 ${pill}`}
    >
      <Icon name="public" className="text-[13px]" /> General
    </span>
  )
}

export function CodeChip({ code, muted = false }: { code: string; muted?: boolean }) {
  return (
    <code
      className={`px-1.5 py-0.5 rounded font-mono text-[11px] font-semibold whitespace-nowrap ${
        muted ? 'bg-slate-100 text-slate-400 line-through' : 'bg-slate-100 text-slate-800'
      }`}
    >
      {code}
    </code>
  )
}

/** "points: 50" per line ⇄ { points: 50 }. Numbers and true/false are typed. */
export function attributesToText(attrs: CodeAttributes | null | undefined): string {
  if (!attrs) return ''
  return Object.entries(attrs)
    .map(([k, v]) => `${k}: ${v ?? ''}`)
    .join('\n')
}

export function textToAttributes(text: string): CodeAttributes | null {
  const out: CodeAttributes = {}
  for (const line of text.split('\n')) {
    const idx = line.indexOf(':')
    if (idx <= 0) continue
    const key = line.slice(0, idx).trim()
    const raw = line.slice(idx + 1).trim()
    if (!key) continue
    if (raw === 'true' || raw === 'false') out[key] = raw === 'true'
    else if (raw !== '' && !Number.isNaN(Number(raw))) out[key] = Number(raw)
    else out[key] = raw
  }
  return Object.keys(out).length ? out : null
}

export function errorMessage(err: unknown, fallback = 'Something went wrong'): string {
  if (err && typeof err === 'object' && 'message' in err && typeof (err as { message: unknown }).message === 'string') {
    return (err as { message: string }).message
  }
  return fallback
}

export const fmtDate = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'
