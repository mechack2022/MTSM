// ============================================================================
// ADMISSIONS - SHARED UI PIECES
// ============================================================================
// Page shell, badges, stage stepper and form styles used by every admissions,
// entrance-test and question-bank screen. Dialog / Icon / btn come from the
// configuration-inheritance kit so the look matches the settings pages.
// ============================================================================

import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { UnifiedSidebar } from '@/components/layout/UnifiedSidebar'
import { PageHeader } from '@/components/layout/PageHeader'
import { PageFooter } from '@/components/layout/PageFooter'
import { Icon, btn, Dialog } from '@/components/config-inheritance/ConfigInheritance'
import {
  APPLICATION_STATUS_META,
  STAGE_TYPE_META,
  type ApplicationStatus,
  type PaperStatus,
  type PipelineStage,
  type QuestionStatus,
} from '@/lib/admissions/meta'

export { Icon, btn, Dialog }

export const inputCls =
  'w-full px-3.5 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 disabled:opacity-60'
export const labelCls = 'block text-xs font-semibold text-slate-700 mb-1.5'
export const Req = () => <span className="text-red-600">*</span>

export function FieldError({ msg }: { msg?: string }) {
  if (!msg) return null
  return (
    <p className="text-xs font-medium text-red-600 mt-1.5 flex items-center gap-1" role="alert">
      <Icon name="error" className="text-[14px]" />
      {msg}
    </p>
  )
}

/** Sidebar + shared header + footer, with a page title block. */
export function AdmissionsShell(props: {
  title: string
  subtitle?: string
  crumbs?: { label: string; to?: string }[]
  actions?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="min-h-screen bg-slate-50">
      <UnifiedSidebar />
      <div className="pl-72 pt-16">
        <PageHeader />
        <main className="px-8 py-6">
          <div className="max-w-7xl mx-auto flex flex-col gap-6">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div>
                {props.crumbs && (
                  <nav className="flex items-center gap-1.5 text-xs text-slate-500 mb-2">
                    {props.crumbs.map((c, i) => (
                      <span key={i} className="flex items-center gap-1.5">
                        {i > 0 && <Icon name="chevron_right" className="text-[14px]" />}
                        {c.to ? (
                          <Link to={c.to} className="hover:text-blue-700">
                            {c.label}
                          </Link>
                        ) : (
                          <span className="text-slate-700 font-medium">{c.label}</span>
                        )}
                      </span>
                    ))}
                  </nav>
                )}
                <h1 className="text-2xl font-bold tracking-tight text-slate-900">{props.title}</h1>
                {props.subtitle && <p className="text-sm text-slate-600 mt-1 max-w-3xl">{props.subtitle}</p>}
              </div>
              {props.actions && <div className="flex items-center gap-2 flex-wrap">{props.actions}</div>}
            </div>
            {props.children}
          </div>
        </main>
        <PageFooter />
      </div>
    </div>
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`bg-white rounded-xl shadow-sm ring-1 ring-slate-200/70 ${className}`}>{children}</section>
}

export function CardHeader({ icon, title, subtitle, right }: { icon: string; title: string; subtitle?: string; right?: ReactNode }) {
  return (
    <div className="px-5 py-4 border-b border-slate-100 flex items-start justify-between gap-4">
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
          <Icon name={icon} className="text-[20px]" />
        </div>
        <div>
          <h2 className="text-sm font-bold text-slate-900">{title}</h2>
          {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
        </div>
      </div>
      {right}
    </div>
  )
}

export function Stat({ icon, label, value, hint, tone = 'blue' }: { icon: string; label: string; value: ReactNode; hint?: string; tone?: 'blue' | 'teal' | 'amber' | 'red' | 'slate' }) {
  const tones = {
    blue: 'bg-blue-50 text-blue-700',
    teal: 'bg-teal-50 text-teal-700',
    amber: 'bg-amber-50 text-amber-700',
    red: 'bg-red-50 text-red-700',
    slate: 'bg-slate-100 text-slate-700',
  }
  return (
    <Card className="p-4 flex items-start gap-3">
      <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${tones[tone]}`}>
        <Icon name={icon} className="text-[22px]" />
      </div>
      <div className="min-w-0">
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">{label}</p>
        <p className="text-2xl font-bold text-slate-900 leading-tight">{value}</p>
        {hint && <p className="text-xs text-slate-500 mt-0.5">{hint}</p>}
      </div>
    </Card>
  )
}

export function Pill({ children, cls }: { children: ReactNode; cls: string }) {
  return <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold whitespace-nowrap ${cls}`}>{children}</span>
}

export const StatusPill = ({ status }: { status: ApplicationStatus }) => <Pill cls={APPLICATION_STATUS_META[status].cls}>{APPLICATION_STATUS_META[status].label}</Pill>

const PAPER_META: Record<PaperStatus, { label: string; cls: string; icon: string }> = {
  DRAFT: { label: 'Draft', cls: 'bg-slate-200 text-slate-700', icon: 'edit_note' },
  PUBLISHED: { label: 'Scheduled', cls: 'bg-blue-100 text-blue-700', icon: 'event' },
  IN_PROGRESS: { label: 'Sitting open', cls: 'bg-amber-100 text-amber-800', icon: 'timer' },
  CLOSED: { label: 'Closed · marking', cls: 'bg-violet-100 text-violet-700', icon: 'rate_review' },
  RESULTS_PUBLISHED: { label: 'Results final', cls: 'bg-green-100 text-green-700', icon: 'lock' },
}
export const PaperStatusPill = ({ status }: { status: PaperStatus }) => (
  <Pill cls={PAPER_META[status].cls}>
    <Icon name={PAPER_META[status].icon} className="text-[13px]" />
    {PAPER_META[status].label}
  </Pill>
)

const Q_META: Record<QuestionStatus, { label: string; cls: string }> = {
  DRAFT: { label: 'Draft', cls: 'bg-slate-200 text-slate-700' },
  PENDING: { label: 'Awaiting approval', cls: 'bg-amber-100 text-amber-800' },
  APPROVED: { label: 'Approved', cls: 'bg-green-100 text-green-700' },
  RETIRED: { label: 'Retired', cls: 'bg-slate-100 text-slate-500' },
}
export const QuestionStatusPill = ({ status }: { status: QuestionStatus }) => <Pill cls={Q_META[status].cls}>{Q_META[status].label}</Pill>

/** Horizontal stage stepper for one applicant. */
export function StageStepper({ stages, currentId, done }: { stages: PipelineStage[]; currentId: string; done?: boolean }) {
  const idx = stages.findIndex((s) => s.id === currentId)
  return (
    <ol className="flex items-start gap-0 w-full overflow-x-auto pb-1">
      {stages.map((s, i) => {
        const state = done || i < idx ? 'done' : i === idx ? 'current' : 'todo'
        return (
          <li key={s.id} className="flex-1 min-w-[110px] flex flex-col items-center text-center relative">
            {i > 0 && <span className={`absolute top-4 right-1/2 w-full h-0.5 ${state === 'todo' ? 'bg-slate-200' : 'bg-blue-600'}`} />}
            <span
              className={`relative z-10 w-8 h-8 rounded-full flex items-center justify-center ring-4 ring-white ${
                state === 'done' ? 'bg-blue-600 text-white' : state === 'current' ? 'bg-white text-blue-700 ring-blue-100 border-2 border-blue-600' : 'bg-slate-100 text-slate-400'
              }`}
            >
              <Icon name={state === 'done' ? 'check' : STAGE_TYPE_META[s.type].icon} className="text-[16px]" />
            </span>
            <span className={`mt-2 text-xs font-semibold ${state === 'todo' ? 'text-slate-400' : 'text-slate-800'}`}>{s.name}</span>
          </li>
        )
      })}
      <li className="flex-1 min-w-[110px] flex flex-col items-center text-center relative">
        <span className={`absolute top-4 right-1/2 w-full h-0.5 ${done ? 'bg-green-600' : 'bg-slate-200'}`} />
        <span className={`relative z-10 w-8 h-8 rounded-full flex items-center justify-center ring-4 ring-white ${done ? 'bg-green-600 text-white' : 'bg-slate-100 text-slate-400'}`}>
          <Icon name="school" className="text-[16px]" />
        </span>
        <span className={`mt-2 text-xs font-semibold ${done ? 'text-green-700' : 'text-slate-400'}`}>Enrolled</span>
      </li>
    </ol>
  )
}

export function EmptyState({ icon, title, body, action }: { icon: string; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-14 px-6">
      <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mb-3">
        <Icon name={icon} className="text-[28px]" />
      </div>
      <p className="font-semibold text-slate-900">{title}</p>
      {body && <p className="text-sm text-slate-500 mt-1 max-w-md">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function Tabs<T extends string>({ value, onChange, tabs }: { value: T; onChange: (v: T) => void; tabs: { id: T; label: string; icon?: string; count?: number }[] }) {
  return (
    <div className="flex items-center gap-1 border-b border-slate-200 overflow-x-auto">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => onChange(t.id)}
          className={`px-4 py-2.5 text-sm font-semibold flex items-center gap-1.5 border-b-2 -mb-px whitespace-nowrap ${
            value === t.id ? 'border-blue-600 text-blue-700' : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          {t.icon && <Icon name={t.icon} className="text-[18px]" />}
          {t.label}
          {t.count !== undefined && <span className={`px-1.5 rounded-full text-[11px] ${value === t.id ? 'bg-blue-100' : 'bg-slate-100'}`}>{t.count}</span>}
        </button>
      ))}
    </div>
  )
}
