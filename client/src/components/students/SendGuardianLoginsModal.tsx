// Learner Directory › Send guardian logins: emails the logins held back by a learner import.
// Pick everyone, whole classes or single learners; each parent gets one email, however many
// of their children are picked.

import { useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { Icon } from '@/components/config-inheritance/ConfigInheritance'
import { TablePager, usePagination } from '@/components/table/TablePager'
import { useSendGuardianLogins, type GuardianLoginsSent } from '@/hooks/use-students'
import type { Student } from '@/types/student'
import { formatFullName, formatPersonName } from '@/lib/format-name'

/** The learner's guardians whose login hasn't been emailed yet. */
export const pendingGuardians = (s: Student) => (s.guardians ?? []).filter((g) => g.loginPending && !g.unlinkedAt)

export function SendGuardianLoginsModal({ students, onClose }: { students: Student[]; onClose: () => void }) {
  const waiting = useMemo(
    () =>
      students
        .filter((s) => s.status === 'ACTIVE' && pendingGuardians(s).length > 0)
        .sort((a, b) => (a.classArmName ?? '').localeCompare(b.classArmName ?? '', undefined, { numeric: true }) || a.lastName.localeCompare(b.lastName)),
    [students]
  )
  const classes = useMemo(() => [...new Set(waiting.map((s) => s.classArmName ?? 'No class'))], [waiting])
  // null = everyone waiting (so learners an import just added are picked once the list refreshes)
  const [chosen, setPicked] = useState<Set<string> | null>(null)
  const picked = useMemo(() => chosen ?? new Set(waiting.map((s) => s.id)), [chosen, waiting])
  const [classFilter, setClassFilter] = useState('all')
  const [result, setResult] = useState<GuardianLoginsSent | null>(null)
  const send = useSendGuardianLogins()

  const shown = classFilter === 'all' ? waiting : waiting.filter((s) => (s.classArmName ?? 'No class') === classFilter)
  const pager = usePagination(shown, { pageSize: 10, resetOn: [classFilter] })
  const parents = useMemo(() => {
    const emails = new Set<string>()
    for (const s of waiting) if (picked.has(s.id)) for (const g of pendingGuardians(s)) emails.add(g.email.toLowerCase())
    return emails.size
  }, [waiting, picked])

  const toggle = (ids: string[], on: boolean) =>
    setPicked(() => {
      const next = new Set(picked)
      for (const id of ids) {
        if (on) next.add(id)
        else next.delete(id)
      }
      return next
    })
  const allShown = shown.length > 0 && shown.every((s) => picked.has(s.id))

  const run = () =>
    send.mutate([...picked], {
      onSuccess: (r) => {
        setResult(r)
        if (r.sent) toast.success(`${r.sent} login${r.sent === 1 ? '' : 's'} emailed`)
        if (r.failed.length) toast.error(`${r.failed.length} could not be sent`)
      },
    })

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div className="relative px-7 py-6 bg-gradient-to-br from-amber-600 via-orange-600 to-rose-600 text-white">
          <button onClick={onClose} className="absolute right-4 top-4 p-1.5 rounded-lg hover:bg-white/15" aria-label="Close">
            <Icon name="close" className="text-[20px]" />
          </button>
          <p className="text-xs font-bold uppercase tracking-widest text-amber-100">Learner Directory</p>
          <h2 className="text-2xl font-bold mt-1 flex items-center gap-2">
            <Icon name="schedule_send" className="text-[28px]" /> Send guardian logins
          </h2>
          <p className="text-sm text-amber-50 mt-1 max-w-2xl">
            These parents' accounts were made by an import but they haven't been sent their login. Each parent gets one
            email with a temporary password, however many of their children you pick.
          </p>
        </div>

        <div className="flex-1 overflow-y-auto p-7 flex flex-col gap-4">
          {result ? (
            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-3 gap-3">
                {(
                  [
                    ['Emailed', result.sent, 'text-emerald-700'],
                    ['Already had theirs', result.alreadyHad, 'text-slate-700'],
                    ['Not sent', result.failed.length, 'text-red-700'],
                  ] as const
                ).map(([label, value, cls]) => (
                  <div key={label} className="rounded-xl border border-slate-200 p-4">
                    <p className="text-xs font-semibold text-slate-500">{label}</p>
                    <p className={`text-3xl font-bold mt-1 ${cls}`}>{value}</p>
                  </div>
                ))}
              </div>
              {result.failed.length > 0 && (
                <ul className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 space-y-1">
                  {result.failed.map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
              )}
            </div>
          ) : waiting.length === 0 ? (
            <div className="text-center py-10 text-slate-600">
              <Icon name="mark_email_read" className="text-[40px] text-emerald-600" />
              <p className="font-semibold mt-2">Every guardian has been sent their login.</p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <select
                  value={classFilter}
                  onChange={(e) => setClassFilter(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white"
                >
                  <option value="all">All classes ({waiting.length} learners)</option>
                  {classes.map((c) => (
                    <option key={c} value={c}>
                      {c} ({waiting.filter((s) => (s.classArmName ?? 'No class') === c).length})
                    </option>
                  ))}
                </select>
                <div className="flex gap-2 text-sm font-semibold">
                  <button onClick={() => toggle(shown.map((s) => s.id), !allShown)} className="px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700">
                    {allShown ? 'Untick' : 'Tick'} {classFilter === 'all' ? 'everyone' : classFilter}
                  </button>
                  {picked.size > 0 && (
                    <button onClick={() => setPicked(new Set())} className="px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700">
                      Clear
                    </button>
                  )}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-left text-xs font-bold uppercase tracking-wide text-slate-600">
                    <tr>
                      <th className="px-4 py-2.5 w-10">
                        <input type="checkbox" checked={allShown} onChange={(e) => toggle(shown.map((s) => s.id), e.target.checked)} aria-label="Tick all shown" />
                      </th>
                      <th className="px-4 py-2.5">Learner</th>
                      <th className="px-4 py-2.5">Class</th>
                      <th className="px-4 py-2.5">Guardian(s) waiting</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pager.pageRows.map((s) => (
                      <tr key={s.id} className={picked.has(s.id) ? 'bg-amber-50/40' : ''}>
                        <td className="px-4 py-3">
                          <input type="checkbox" checked={picked.has(s.id)} onChange={(e) => toggle([s.id], e.target.checked)} aria-label={`Pick ${s.fullName}`} />
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-slate-900">{formatPersonName(s.fullName) || formatFullName(s.firstName, s.lastName)}</p>
                          <p className="text-xs text-slate-500">{s.admissionNumber}</p>
                        </td>
                        <td className="px-4 py-3 text-slate-700">{s.classArmName ?? '—'}</td>
                        <td className="px-4 py-3 text-slate-700">
                          {pendingGuardians(s).map((g) => (
                            <p key={g.linkId} className="break-all">
                              {formatPersonName(g.fullName)} <span className="text-xs text-slate-500">{g.email}</span>
                            </p>
                          ))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <TablePager pager={pager} noun="learners" />
              </div>
            </>
          )}
        </div>

        <div className="px-7 py-4 border-t border-slate-100 bg-slate-50 flex items-center justify-between gap-4 flex-wrap">
          <span className="text-xs text-slate-500">
            {result ? 'Parents sign in with the email and the temporary password in it.' : `${picked.size} learner${picked.size === 1 ? '' : 's'} picked · ${parents} parent${parents === 1 ? '' : 's'} to email`}
          </span>
          <div className="flex gap-2">
            <button onClick={onClose} className="px-4 py-2.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-sm font-semibold text-slate-700">
              {result ? 'Done' : 'Cancel'}
            </button>
            {!result && waiting.length > 0 && (
              <button
                onClick={run}
                disabled={picked.size === 0 || send.isPending}
                className="px-5 py-2.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold shadow disabled:opacity-50 flex items-center gap-2"
              >
                <Icon name={send.isPending ? 'hourglass_top' : 'send'} className="text-[18px]" />
                {send.isPending ? `Emailing ${parents} parents…` : `Email ${parents} login${parents === 1 ? '' : 's'}`}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
