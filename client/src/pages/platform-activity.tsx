// Platform admin: every change anyone makes, in any tenant, newest first. Read only.
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Card, EmptyState, Icon, inputCls } from '@/components/attendance/ui'
import { ActivityDialog, ActivityRow, Hero, LiveBadge, LoadFailed, PlatformShell } from '@/components/platform/ui'
import { TablePager, useServerPagination } from '@/components/table/TablePager'
import { useActivityFilters, usePlatformActivity } from '@/hooks/use-platform'
import { formatOrgName } from '@/lib/format-name'
import { dayOf, dayTitle } from '@/lib/platform/meta'
import type { Activity, Show } from '@/lib/platform/types'

const SHOW: { id: Show; label: string; icon: string }[] = [
  { id: 'all', label: 'Everything', icon: 'list' },
  { id: 'attention', label: 'Worth a look', icon: 'flag' },
  { id: 'refused', label: 'Refused', icon: 'block' },
  { id: 'errors', label: 'App errors', icon: 'error' },
]
const KEYS = ['q', 'tenantId', 'schoolId', 'area', 'show', 'from', 'to'] as const
type Key = (typeof KEYS)[number]

export default function PlatformActivityPage() {
  // The filters live in the address, so the dashboard can link to them and Back works
  const [params, setParams] = useSearchParams()
  const get = (k: Key) => params.get(k) ?? ''
  const set = (changes: Partial<Record<Key, string>>) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)))
      return next
    }, { replace: true })

  const [text, setText] = useState(get('q'))
  useEffect(() => {
    const id = setTimeout(() => { if (text.trim() !== get('q')) set({ q: text.trim() }) }, 350)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text])

  const filters = Object.fromEntries(KEYS.map((k) => [k, get(k) || undefined])) as Partial<Record<Key, string>>
  const paging = useServerPagination({ pageSize: 20, resetOn: [params.toString()] })
  const { data, isError, isPlaceholderData, refetch, dataUpdatedAt } = usePlatformActivity({ ...filters, show: (filters.show as Show) ?? 'all', page: paging.apiPage, size: paging.pageSize })
  const { data: options } = useActivityFilters()
  const [open, setOpen] = useState<Activity | null>(null)

  const schools = (options?.schools ?? []).filter((s) => !get('tenantId') || s.tenantId === get('tenantId'))
  const show = (get('show') || 'all') as Show
  const filtered = KEYS.some((k) => get(k))
  const today = dayOf(Date.now())
  const back = (days: number) => dayOf(Date.now() - days * 86_400_000)
  const ranges = [['Today', today], ['7 days', back(6)], ['30 days', back(29)]] as const

  const days = useMemo(() => {
    const out: { title: string; rows: Activity[] }[] = []
    for (const a of data?.rows ?? []) {
      const title = dayTitle(a.at)
      if (out[out.length - 1]?.title === title) out[out.length - 1].rows.push(a)
      else out.push({ title, rows: [a] })
    }
    return out
  }, [data])

  const select = `${inputCls} !py-2 !w-auto min-w-[150px] max-w-[230px]`
  return (
    <PlatformShell>
      <Hero>
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Platform Activity</h1>
            <p className="text-sm text-white/70 mt-0.5 max-w-2xl">Every change people make, in every tenant and school. Nobody can edit or delete this list, and passwords and medical details are never kept in it.</p>
          </div>
          <LiveBadge updatedAt={dataUpdatedAt} failed={isError} />
        </div>
      </Hero>

      <Card className="p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[240px]">
            <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-[19px] text-slate-400" />
            <input value={text} onChange={(e) => setText(e.target.value)} aria-label="Search activity" placeholder="Search a person, an action, a learner or a class" className={`${inputCls} !py-2 !pl-10`} />
          </div>
          <select aria-label="Tenant" value={get('tenantId')} onChange={(e) => set({ tenantId: e.target.value, schoolId: '' })} className={select}>
            <option value="">All tenants</option>{options?.tenants.map((t) => <option key={t.id} value={t.id}>{formatOrgName(t.label)}</option>)}
          </select>
          <select aria-label="School" value={get('schoolId')} onChange={(e) => set({ schoolId: e.target.value })} className={select}>
            <option value="">All schools</option>{schools.map((s) => <option key={s.id} value={s.id}>{formatOrgName(s.name)}</option>)}
          </select>
          <select aria-label="Part of the app" value={get('area')} onChange={(e) => set({ area: e.target.value })} className={select}>
            <option value="">All parts of the app</option>{options?.areas.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
          </select>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <div className="flex rounded-lg bg-slate-100 p-1" role="group" aria-label="Which actions">
            {SHOW.map((s) => (
              <button key={s.id} aria-pressed={show === s.id} onClick={() => set({ show: s.id === 'all' ? '' : s.id })}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 ${show === s.id ? 'bg-white shadow-sm text-blue-700' : 'text-slate-600 hover:text-slate-900'}`}>
                <Icon name={s.icon} className="text-[15px]" />{s.label}
              </button>
            ))}
          </div>
          <span className="flex-1" />
          {ranges.map(([label, from]) => {
            const on = get('from') === from && get('to') === today
            return <button key={label} aria-pressed={on} onClick={() => set(on ? { from: '', to: '' } : { from, to: today })} className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${on ? 'bg-blue-700 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>{label}</button>
          })}
          <input type="date" aria-label="From" value={get('from')} max={get('to') || today} onChange={(e) => set({ from: e.target.value })} className={`${inputCls} !py-1.5 !w-auto`} />
          <span className="text-slate-500">to</span>
          <input type="date" aria-label="To" value={get('to')} min={get('from') || undefined} max={today} onChange={(e) => set({ to: e.target.value })} className={`${inputCls} !py-1.5 !w-auto`} />
          {filtered && <button onClick={() => { setText(''); setParams({}, { replace: true }) }} className="px-2 py-1.5 text-xs font-semibold text-blue-700 hover:underline">Clear filters</button>}
        </div>
      </Card>

      {!data ? (isError ? <LoadFailed what="The activity list" onRetry={refetch} /> : <div className="h-96 rounded-xl bg-slate-200/70 animate-pulse" aria-label="Loading" />) : (
        <Card className={`overflow-hidden transition-opacity ${isPlaceholderData ? 'opacity-60' : ''}`}>
          {days.length === 0 ? (
            <EmptyState icon="search_off" title={filtered ? 'Nothing matches these filters' : 'Nothing recorded yet'} body={filtered ? 'Try another date, school or word.' : 'Actions appear here as people use the app.'} />
          ) : days.map((g) => (
            <section key={g.title}>
              <h2 className="px-5 py-2 bg-slate-50 border-y border-slate-100 text-xs font-bold text-slate-600">{g.title}</h2>
              <div className="divide-y divide-slate-100">{g.rows.map((a) => <ActivityRow key={a.id} a={a} onOpen={setOpen} />)}</div>
            </section>
          ))}
          <TablePager pager={paging.pagerFor(data.total)} noun="actions" />
        </Card>
      )}
      {open && <ActivityDialog a={open} onClose={() => setOpen(null)} />}
    </PlatformShell>
  )
}
