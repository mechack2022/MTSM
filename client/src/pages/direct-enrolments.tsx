// Direct enrolments: learners who joined without going through Admissions (existing learners,
// transfers, government placements, returning, special placements). They are active straight
// away, so leaders and the group review them here and spot unusual numbers.

import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AdmissionsShell, Icon, inputCls, labelCls } from '@/components/admissions/ui'
import { TablePager, usePagination } from '@/components/table/TablePager'
import { useSessionOptions } from '@/hooks/use-academic-calendar'
import { useDirectEnrolments } from '@/hooks/use-direct-enrolments'
import { useAuth } from '@/store'
import { accessScopeOf } from '@/config/route-access'
import { formatPersonName } from '@/lib/format-name'

const ROUTE_STYLE: Record<string, { icon: string; tone: string }> = {
  MIGRATED: { icon: 'move_down', tone: 'bg-slate-100 text-slate-700' },
  TRANSFER: { icon: 'swap_horiz', tone: 'bg-blue-50 text-blue-700' },
  GOVERNMENT_PLACEMENT: { icon: 'account_balance', tone: 'bg-indigo-50 text-indigo-700' },
  RETURNING: { icon: 'undo', tone: 'bg-teal-50 text-teal-700' },
  SPECIAL_PLACEMENT: { icon: 'star', tone: 'bg-amber-50 text-amber-800' },
  NOT_RECORDED: { icon: 'help', tone: 'bg-gray-100 text-gray-600' },
}

const iso = (d: Date) => d.toISOString().slice(0, 10)
const day = (s: string) => new Date(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

interface Period {
  key: string
  label: string
  from: string
  to: string
}

export default function DirectEnrolmentsPage() {
  const { user } = useAuth()
  const groupWide = accessScopeOf(user) === 'TENANT'
  const { sessions, currentTerm, currentSession } = useSessionOptions()

  // Periods: each term counts from the day after the previous term ended (holiday enrolments
  // belong to the term they join), each session as a whole, plus custom dates.
  const periods = useMemo<Period[]>(() => {
    const out: Period[] = []
    for (const s of sessions) {
      const terms = [...(s.terms ?? [])].sort((a, b) => a.sequence - b.sequence)
      terms.forEach((t, i) => {
        const prevEnd = i > 0 ? terms[i - 1].endDate : null
        const from = prevEnd ? iso(new Date(new Date(prevEnd).getTime() + 86_400_000)) : s.startDate
        out.push({ key: `t:${t.id}`, label: `${s.name} · ${t.name}`, from, to: t.endDate })
      })
      out.push({ key: `s:${s.id}`, label: `${s.name} · whole session`, from: s.startDate, to: s.endDate })
    }
    return out
  }, [sessions])

  const [periodKey, setPeriodKey] = useState('')
  const [custom, setCustom] = useState({ from: iso(new Date(Date.now() - 90 * 86_400_000)), to: iso(new Date()) })
  useEffect(() => {
    if (periodKey || periods.length === 0) return
    const preferred = currentTerm ? `t:${currentTerm.id}` : currentSession ? `s:${currentSession.id}` : null
    setPeriodKey(preferred && periods.some((p) => p.key === preferred) ? preferred : 'custom')
  }, [periods, periodKey, currentTerm, currentSession])

  const period = periods.find((p) => p.key === periodKey)
  const from = period?.from ?? custom.from
  const to = period?.to ?? custom.to
  const report = useDirectEnrolments(from, to)

  const [routeFilter, setRouteFilter] = useState<string | null>(null)
  const [schoolFilter, setSchoolFilter] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (report.data?.rows ?? []).filter(
      (r) =>
        (!routeFilter || r.route === routeFilter) &&
        (!schoolFilter || r.schoolId === schoolFilter) &&
        (!q || r.name.toLowerCase().includes(q) || r.admissionNumber.toLowerCase().includes(q) || (r.note ?? '').toLowerCase().includes(q)),
    )
  }, [report.data, routeFilter, schoolFilter, search])
  const pager = usePagination(rows, { resetOn: [routeFilter, schoolFilter, search, from, to] })

  const data = report.data
  const special = data?.byRoute.find((c) => c.key === 'SPECIAL_PLACEMENT')?.count ?? 0
  const notRecorded = data?.byRoute.find((c) => c.key === 'NOT_RECORDED')?.count ?? 0
  const maxRoute = Math.max(1, ...(data?.byRoute.map((c) => c.count) ?? [1]))

  return (
    <AdmissionsShell
      title="Direct enrolments"
      subtitle={`Learners who joined without going through Admissions. They are active from the moment they are enrolled, so ${groupWide ? 'every school in the group is' : 'your school is'} shown here with how each one joined and who enrolled them.`}
      crumbs={[{ label: groupWide ? 'Group' : 'Learners', to: groupWide ? '/tenant-admin/dashboard' : '/student-directory' }, { label: 'Direct enrolments' }]}
    >
      {/* Period */}
      <section className="bg-white rounded-2xl ring-1 ring-slate-200 p-5 flex flex-wrap items-end gap-4">
        <div className="min-w-[260px]">
          <label className={labelCls}>Enrolled during</label>
          <select value={periodKey} onChange={(e) => setPeriodKey(e.target.value)} className={inputCls}>
            {periods.map((p) => (
              <option key={p.key} value={p.key}>
                {p.label}
              </option>
            ))}
            <option value="custom">Custom dates…</option>
          </select>
        </div>
        {periodKey === 'custom' ? (
          <>
            <div>
              <label className={labelCls}>From</label>
              <input type="date" value={custom.from} max={custom.to} onChange={(e) => setCustom({ ...custom, from: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>To</label>
              <input type="date" value={custom.to} min={custom.from} onChange={(e) => setCustom({ ...custom, to: e.target.value })} className={inputCls} />
            </div>
          </>
        ) : (
          <p className="text-sm text-slate-600 pb-2.5">
            {day(from)} – {day(to)}
          </p>
        )}
      </section>

      {report.isLoading && <div className="h-40 rounded-2xl bg-white ring-1 ring-slate-200 animate-pulse" />}
      {report.isError && <p className="text-sm text-red-700">Could not load the report. {(report.error as Error)?.message}</p>}

      {data && (
        <>
          {/* Summary */}
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="rounded-2xl p-6 bg-gradient-to-br from-blue-600 to-indigo-700 text-white shadow-sm">
              <p className="text-sm text-blue-100">Direct enrolments</p>
              <p className="text-5xl font-bold mt-1 tabular-nums">{data.total}</p>
              <p className="text-sm text-blue-100 mt-2">
                {day(data.from)} – {day(data.to)}
              </p>
              {(special > 0 || notRecorded > 0) && (
                <div className="mt-4 space-y-1.5 text-sm">
                  {special > 0 && (
                    <p className="flex items-center gap-1.5">
                      <Icon name="star" className="text-[16px]" /> {special} special placement{special === 1 ? '' : 's'}: check the reasons
                    </p>
                  )}
                  {notRecorded > 0 && (
                    <p className="flex items-center gap-1.5 text-blue-100">
                      <Icon name="help" className="text-[16px]" /> {notRecorded} enrolled before the route was recorded
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="lg:col-span-2 bg-white rounded-2xl ring-1 ring-slate-200 p-5">
              <h2 className="text-sm font-semibold text-slate-900">How they joined</h2>
              <p className="text-xs text-slate-500">Click a row to show only those learners.</p>
              <div className="mt-3 space-y-2">
                {data.byRoute.map((c) => {
                  const st = ROUTE_STYLE[c.key] ?? ROUTE_STYLE.NOT_RECORDED
                  const on = routeFilter === c.key
                  return (
                    <button
                      key={c.key}
                      type="button"
                      disabled={c.count === 0}
                      onClick={() => setRouteFilter(on ? null : c.key)}
                      className={`w-full flex items-center gap-3 rounded-lg px-2 py-1.5 text-left transition ${on ? 'bg-blue-50 ring-1 ring-blue-300' : 'hover:bg-slate-50'} disabled:opacity-50 disabled:hover:bg-transparent`}
                    >
                      <span className={`w-8 h-8 rounded-lg flex items-center justify-center ${st.tone}`}>
                        <Icon name={st.icon} className="text-[18px]" />
                      </span>
                      <span className="w-56 text-sm text-slate-800 truncate">{c.label}</span>
                      <span className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                        <span className="block h-full rounded-full bg-blue-500 transition-all duration-500" style={{ width: `${(c.count / maxRoute) * 100}%` }} />
                      </span>
                      <span className="w-10 text-right text-sm font-semibold tabular-nums text-slate-900">{c.count}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          </section>

          {groupWide && data.bySchool.length > 0 && (
            <section className="bg-white rounded-2xl ring-1 ring-slate-200 p-5">
              <h2 className="text-sm font-semibold text-slate-900">By school</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {data.bySchool.map((c) => {
                  const on = schoolFilter === c.key
                  return (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => setSchoolFilter(on ? null : c.key)}
                      className={`px-3 py-1.5 rounded-full text-sm ring-1 transition ${on ? 'bg-blue-600 text-white ring-blue-600' : 'bg-white text-slate-700 ring-slate-200 hover:ring-blue-300'}`}
                    >
                      {c.label} <span className="font-semibold tabular-nums">{c.count}</span>
                    </button>
                  )
                })}
              </div>
            </section>
          )}

          {/* Learners */}
          <section className="bg-white rounded-2xl ring-1 ring-slate-200 overflow-hidden">
            <div className="p-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">
                Learners {(routeFilter || schoolFilter) && <span className="font-normal text-slate-500">(filtered)</span>}
              </h2>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, admission no. or note"
                className={`${inputCls} max-w-xs`}
              />
            </div>
            {rows.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-600">
                <Icon name="task_alt" className="text-[32px] text-teal-600" />
                <p className="mt-2">{data.total === 0 ? 'No learners joined without Admissions in this period.' : 'No learners match the filters.'}</p>
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="text-left px-4 py-2.5">Learner</th>
                    {groupWide && <th className="text-left px-4 py-2.5">School</th>}
                    <th className="text-left px-4 py-2.5">Class</th>
                    <th className="text-left px-4 py-2.5">How they joined</th>
                    <th className="text-left px-4 py-2.5">Enrolled</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pager.pageRows.map((r) => {
                    const st = ROUTE_STYLE[r.route] ?? ROUTE_STYLE.NOT_RECORDED
                    return (
                      <tr key={r.studentId} className="hover:bg-slate-50">
                        <td className="px-4 py-3">
                          {groupWide ? (
                            <span className="font-medium text-slate-900">{formatPersonName(r.name)}</span>
                          ) : (
                            <Link to={`/students/${r.studentId}`} className="font-medium text-blue-700 hover:underline">
                              {formatPersonName(r.name)}
                            </Link>
                          )}
                          <span className="block text-xs text-slate-500">
                            {r.admissionNumber}
                            {r.status !== 'ACTIVE' && ` · ${r.status.toLowerCase()}`}
                          </span>
                        </td>
                        {groupWide && <td className="px-4 py-3 text-slate-700">{r.schoolName ?? '—'}</td>}
                        <td className="px-4 py-3 text-slate-700">{r.className ?? '—'}</td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${st.tone}`}>
                            <Icon name={st.icon} className="text-[14px]" /> {r.routeLabel}
                          </span>
                          {r.note && <span className="block text-xs text-slate-600 mt-1">{r.note}</span>}
                        </td>
                        <td className="px-4 py-3 text-slate-700">
                          {day(r.enrolledAt)}
                          {r.enrolledBy && <span className="block text-xs text-slate-500">by {formatPersonName(r.enrolledBy)}</span>}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
            {rows.length > 0 && <TablePager pager={pager} noun="learners" />}
          </section>
        </>
      )}
    </AdmissionsShell>
  )
}
