// Pieces the Platform Dashboard and Platform Activity pages share.
import { useState, type ReactNode } from 'react'
import { UnifiedSidebar } from '@/components/layout/UnifiedSidebar'
import { PageHeader, roleLabel } from '@/components/layout/PageHeader'
import { PageFooter } from '@/components/layout/PageFooter'
import { Dialog, Icon, Pill, btn } from '@/components/admissions/ui'
import { formatOrgName, formatPersonName } from '@/lib/format-name'
import { OUTCOME, ago, areaMeta, deviceName, fullTime, timeOf } from '@/lib/platform/meta'
import type { Activity } from '@/lib/platform/types'

export function PlatformShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-50">
      <UnifiedSidebar />
      <div className="pl-72 pt-16">
        <PageHeader />
        <main className="px-8 py-6"><div className="max-w-7xl mx-auto flex flex-col gap-5">{children}</div></main>
        <PageFooter />
      </div>
    </div>
  )
}

export function Hero({ children }: { children: ReactNode }) {
  return (
    <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-blue-950 to-blue-800 text-white px-7 py-6 shadow-lg">
      <div className="absolute -right-20 -top-24 w-72 h-72 rounded-full bg-white/5" />
      <div className="absolute right-1/3 -bottom-32 w-64 h-64 rounded-full bg-teal-400/10" />
      <div className="relative">{children}</div>
    </section>
  )
}

export function LiveBadge({ updatedAt, failed }: { updatedAt: number; failed: boolean }) {
  return (
    <span className="inline-flex items-center gap-2 text-[11px] font-semibold bg-white/10 ring-1 ring-white/15 px-2.5 py-1 rounded-full">
      <span className={`w-2 h-2 rounded-full ${failed ? 'bg-amber-400' : 'bg-emerald-400 animate-pulse motion-reduce:animate-none'}`} />
      {failed ? 'Could not refresh' : updatedAt ? `Updated ${timeOf(new Date(updatedAt).toISOString())}, refreshes every minute` : 'Loading'}
    </span>
  )
}

export function LoadFailed({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <div className="bg-white rounded-xl ring-1 ring-slate-200 py-14 text-center" role="alert">
      <Icon name="cloud_off" className="text-[36px] text-amber-600" />
      <p className="mt-2 text-sm font-bold text-slate-900">{what} didn’t load</p>
      <p className="text-sm text-slate-600">Check that the server is running, then try again.</p>
      <button onClick={onRetry} className={`${btn.primary} mt-4 mx-auto`}>Try again</button>
    </div>
  )
}

export const personName = (a: Activity) => (a.userRole === 'VISITOR' || a.source === 'SYSTEM' ? a.userName : formatPersonName(a.userName))
export const placeOf = (a: Activity) => (a.school ? formatOrgName(a.school) : a.tenant ? formatOrgName(a.tenant) : a.userRole === 'PLATFORM_ADMIN' ? 'Whole platform' : 'School not known')
/** An action that didn't go through must not read as if it had. */
export const actionText = (a: Activity) => (a.outcome === 'DONE' ? a.action : `Not done: ${a.action}`)
export const roleName = (role: string) => (role === 'VISITOR' ? 'No account' : role === 'NO_ROLE' ? 'No role' : role === 'SYSTEM' ? 'The system' : roleLabel(role))
const roleOf = (a: Activity) => roleName(a.userRole)

/** One action as a line: who did what, to whom, where and when. */
export function ActivityRow({ a, onOpen, relative = false }: { a: Activity; onOpen: (a: Activity) => void; relative?: boolean }) {
  const area = areaMeta(a.area)
  const o = OUTCOME[a.outcome]
  return (
    <button onClick={() => onOpen(a)} className="group w-full text-left flex items-center gap-3 px-5 py-2.5 hover:bg-slate-50 focus-visible:bg-blue-50 focus:outline-none transition-colors">
      <span className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${area.box}`} title={a.areaLabel}><Icon name={area.icon} className="text-[19px]" /></span>
      <span className="flex-1 min-w-0">
        <span className="block text-sm text-slate-900 truncate">
          <b className="font-semibold">{actionText(a)}</b>
          {a.target && <span className="text-slate-600"> · {a.target}</span>}
        </span>
        <span className="block text-xs text-slate-500 truncate">{personName(a)} ({roleOf(a)}) · {placeOf(a)}</span>
      </span>
      {a.outcome !== 'DONE' ? <Pill cls={o.cls}><Icon name={o.icon} className="text-[13px]" />{o.label}</Pill>
        : a.important && <Pill cls="bg-amber-50 text-amber-900"><Icon name="flag" className="text-[13px]" />Important</Pill>}
      <time dateTime={a.at} title={fullTime(a.at)} className="text-xs text-slate-500 tabular-nums whitespace-nowrap w-20 text-right">{relative ? ago(a.at) : timeOf(a.at)}</time>
      <Icon name="chevron_right" className="text-[18px] text-slate-300 group-hover:text-slate-500" />
    </button>
  )
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-semibold text-slate-500">{label}</dt>
      <dd className="text-sm text-slate-900 break-words">{children}</dd>
    </div>
  )
}

export function ActivityDialog({ a, onClose }: { a: Activity; onClose: () => void }) {
  const o = OUTCOME[a.outcome]
  const [raw, setRaw] = useState(false)
  return (
    <Dialog title={actionText(a)} icon={areaMeta(a.area).icon} onClose={onClose} footer={<button onClick={onClose} className={btn.secondary}>Close</button>}>
      <div className="space-y-4">
        {a.target && <p className="text-sm font-semibold text-slate-700">{a.target}</p>}
        <div className={`rounded-lg px-4 py-3 flex gap-3 ${o.cls}`}>
          <Icon name={o.icon} className="text-[20px]" />
          <div className="text-sm"><b>{o.label}.</b> {o.meaning}{a.note && <p className="mt-0.5">“{a.note}”</p>}</div>
        </div>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3">
          <Fact label="Who">{personName(a)}</Fact>
          <Fact label="Role">{roleOf(a)}</Fact>
          <Fact label="School">{a.school ? formatOrgName(a.school) : 'Not tied to one school'}</Fact>
          <Fact label="Tenant">{a.tenant ? formatOrgName(a.tenant) : 'Not tied to a tenant'}</Fact>
          <Fact label="When">{fullTime(a.at)}</Fact>
          <Fact label="Part of the app">{a.areaLabel}</Fact>
          <Fact label="Internet address (IP)">{a.ip ?? 'Not recorded'}</Fact>
          <Fact label="Device">{deviceName(a.device) ?? 'Not recorded'}</Fact>
        </dl>
        {a.details.map((d, i) => (
          <div key={i} className="rounded-lg border border-slate-200 p-4 text-sm">
            <p className="font-semibold text-slate-900">{d.title}</p>
            {d.description && <p className="text-slate-600 mt-0.5">{d.description}</p>}
            {(d.from || d.to) && (
              <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                <div className="rounded-lg bg-slate-100 px-3 py-2 min-w-0 break-words"><p className="text-[11px] font-semibold text-slate-500">Before</p>{d.from ?? 'Nothing'}</div>
                <Icon name="arrow_forward" className="text-[18px] text-slate-400" />
                <div className="rounded-lg bg-blue-50 px-3 py-2 min-w-0 break-words"><p className="text-[11px] font-semibold text-blue-700">After</p>{d.to ?? 'Nothing'}</div>
              </div>
            )}
            {d.reason && <p className="mt-2 text-slate-600"><b className="text-slate-800">Reason:</b> {d.reason}</p>}
          </div>
        ))}
        {a.source === 'HISTORY' && <p className="text-xs text-slate-500">Copied from the older audit log, so some details were never recorded.</p>}
        {a.device && (
          <div className="text-xs text-slate-500">
            <button onClick={() => setRaw((v) => !v)} className="font-semibold text-blue-700 hover:underline">{raw ? 'Hide' : 'Show'} technical details</button>
            {raw && <p className="mt-1 break-words">{a.device}{a.durationMs !== null && ` · took ${a.durationMs} ms`} · record {a.id}</p>}
          </div>
        )}
      </div>
    </Dialog>
  )
}
