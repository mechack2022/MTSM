// "Subjects I can teach" on a staff profile.
// Leaders (School Admin, Principal, Head Teacher): edit the list, add the job title's
// suggestions, answer the teacher's requests. The teacher (their own profile): see the list
// and ask for a subject to be added.

import { useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { Icon } from '@/components/config-inheritance/ConfigInheritance'
import {
  SOURCE_LABEL,
  useDecideProposal,
  useMySubjects,
  useProposeSubject,
  useSetStaffSubjects,
  useStaffSubjects,
  useWithdrawProposal,
  type SubjectRef,
  type TeacherSubjectsProfile,
} from '@/hooks/use-teacher-subjects'

const SECTION_ORDER = ['EARLY_YEARS', 'PRIMARY', 'JUNIOR_SECONDARY', 'SENIOR_SECONDARY']

function bySection(list: SubjectRef[]) {
  const groups = new Map<string, { label: string; items: SubjectRef[] }>()
  for (const s of list) {
    const g = groups.get(s.section) ?? { label: s.sectionLabel, items: [] }
    g.items.push(s)
    groups.set(s.section, g)
  }
  return [...groups.entries()].sort((a, b) => SECTION_ORDER.indexOf(a[0]) - SECTION_ORDER.indexOf(b[0])).map(([, g]) => g)
}

/** Leaders, on /edit-staff/:id. */
export function TeacherSubjectsCard({ staffId }: { staffId: string }) {
  const q = useStaffSubjects(staffId)
  return <Shell q={q} mode="leader" staffId={staffId} />
}

/** The teacher, on their own profile. */
export function MySubjectsCard() {
  const q = useMySubjects()
  return <Shell q={q} mode="mine" />
}

function Shell({ q, mode, staffId }: { q: { data?: TeacherSubjectsProfile; isLoading: boolean; isError: boolean }; mode: 'leader' | 'mine'; staffId?: string }) {
  const p = q.data
  return (
    <div className="bg-white rounded-xl p-5 shadow-sm border border-gray-100">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wide flex items-center gap-2">
            <Icon name="menu_book" className="text-[18px] text-blue-700" /> Subjects {mode === 'mine' ? 'I can teach' : 'they can teach'}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {mode === 'mine'
              ? 'Leaders give you classes in these subjects. Ask for one to be added if you can teach it.'
              : 'Teaching assignments offer these subjects first; anything else needs a reason.'}
          </p>
        </div>
        {p && <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-xs font-bold">{p.subjects.length}</span>}
      </div>
      {q.isLoading ? (
        <p className="text-sm text-slate-500">Loading…</p>
      ) : q.isError || !p ? (
        <p className="text-sm text-slate-500">{mode === 'mine' ? 'Your login has no staff record at this school.' : "Couldn't load the subjects."}</p>
      ) : mode === 'leader' ? (
        <LeaderView p={p} staffId={staffId!} />
      ) : (
        <MineView p={p} />
      )}
    </div>
  )
}

function SubjectChips({ p, onRemove, busy }: { p: TeacherSubjectsProfile; onRemove?: (id: string) => void; busy?: boolean }) {
  if (p.subjects.length === 0) {
    return <p className="text-sm text-amber-700 bg-amber-50 px-3 py-2 rounded-lg">No subjects on the list yet.</p>
  }
  return (
    <div className="flex flex-col gap-2">
      {bySection(p.subjects.map((l) => l.subject)).map((g) => (
        <div key={g.label}>
          <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-1">{g.label}</p>
          <div className="flex flex-wrap gap-1.5">
            {g.items.map((s) => {
              const l = p.subjects.find((x) => x.subject.subjectId === s.subjectId)!
              return (
                <span key={s.subjectId} title={l.source ? SOURCE_LABEL[l.source] ?? l.source : undefined}
                  className="inline-flex items-center gap-1 pl-2.5 pr-1.5 py-1 rounded-full bg-teal-50 text-teal-800 text-xs font-medium">
                  {s.name}
                  {onRemove && (
                    <button type="button" disabled={busy} onClick={() => onRemove(s.subjectId)} aria-label={`Remove ${s.name}`}
                      className="w-4 h-4 rounded-full hover:bg-teal-100 flex items-center justify-center">
                      <Icon name="close" className="text-[12px]" />
                    </button>
                  )}
                </span>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}

function SubjectPicker({ options, value, onChange, placeholder }: { options: SubjectRef[]; value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)}
      className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
      <option value="">{placeholder}</option>
      {bySection(options).map((g) => (
        <optgroup key={g.label} label={g.label}>
          {g.items.map((s) => <option key={s.subjectId} value={s.subjectId}>{s.name}</option>)}
        </optgroup>
      ))}
    </select>
  )
}

function LeaderView({ p, staffId }: { p: TeacherSubjectsProfile; staffId: string }) {
  const set = useSetStaffSubjects(staffId)
  const decide = useDecideProposal()
  const [adding, setAdding] = useState('')
  const [declining, setDeclining] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const ids = p.subjects.map((l) => l.subject.subjectId)
  const notOn = useMemo(() => p.offered.filter((s) => !ids.includes(s.subjectId)), [p.offered, ids])
  const pending = p.proposals.filter((x) => x.status === 'PROPOSED')

  const save = (next: string[], msg: string) => set.mutate(next, { onSuccess: () => toast.success(msg) })

  return (
    <div className="flex flex-col gap-4">
      <SubjectChips p={p} busy={set.isPending} onRemove={(id) => save(ids.filter((x) => x !== id), 'Subject removed')} />

      {p.suggestions.length > 0 && (
        <div className="p-3 rounded-lg bg-blue-50/60 border border-blue-100">
          <p className="text-xs font-semibold text-blue-900 mb-1.5">Suggested for a {p.jobTitle ?? 'teacher'}</p>
          <div className="flex flex-wrap gap-1.5">
            {p.suggestions.map((s) => (
              <button key={s.subjectId} type="button" disabled={set.isPending} onClick={() => save([...ids, s.subjectId], `${s.name} added`)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-blue-200 text-xs text-blue-800 hover:bg-blue-100">
                <Icon name="add" className="text-[14px]" /> {s.name}
              </button>
            ))}
            {p.suggestions.length > 1 && (
              <button type="button" disabled={set.isPending} onClick={() => save([...ids, ...p.suggestions.map((s) => s.subjectId)], 'Suggested subjects added')}
                className="px-2.5 py-1 rounded-full text-xs font-semibold text-blue-700 hover:underline">Add all</button>
            )}
          </div>
        </div>
      )}

      <div className="flex gap-2">
        <SubjectPicker options={notOn} value={adding} onChange={setAdding} placeholder="Add a subject…" />
        <button type="button" disabled={!adding || set.isPending} onClick={() => { save([...ids, adding], 'Subject added'); setAdding('') }}
          className="px-3 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold disabled:opacity-50">Add</button>
      </div>

      {pending.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-xs font-bold uppercase tracking-wide text-violet-800">Asked by {p.staffName.split(' ')[0]}</p>
          {pending.map((x) => (
            <div key={x.id} className="p-3 rounded-lg bg-violet-50 border border-violet-100">
              <p className="text-sm font-semibold text-slate-900">{x.subject.name} <span className="text-xs font-normal text-slate-500">· {x.subject.sectionLabel}</span></p>
              {x.note && <p className="text-xs text-slate-700 mt-0.5">"{x.note}"</p>}
              {declining === x.id ? (
                <div className="mt-2 flex gap-2">
                  <input autoFocus value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder="Why not, so they know"
                    className="flex-1 min-w-0 px-3 py-1.5 rounded-lg border border-slate-300 text-sm" />
                  <button type="button" className="text-xs text-slate-600" onClick={() => setDeclining(null)}>Cancel</button>
                  <button type="button" disabled={!note.trim() || decide.isPending}
                    onClick={() => decide.mutate({ id: x.id, approve: false, note }, { onSuccess: () => { setDeclining(null); toast.success('Request declined') } })}
                    className="px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-semibold disabled:opacity-50">Decline</button>
                </div>
              ) : (
                <div className="mt-2 flex gap-2">
                  <button type="button" disabled={decide.isPending} onClick={() => decide.mutate({ id: x.id, approve: true }, { onSuccess: () => toast.success(`${x.subject.name} added`) })}
                    className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold">Approve</button>
                  <button type="button" onClick={() => { setDeclining(x.id); setNote('') }} className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700">Decline</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function MineView({ p }: { p: TeacherSubjectsProfile }) {
  const propose = useProposeSubject()
  const withdraw = useWithdrawProposal()
  const [subjectId, setSubjectId] = useState('')
  const [note, setNote] = useState('')
  const asked = new Set(p.proposals.filter((x) => x.status === 'PROPOSED').map((x) => x.subject.subjectId))
  const options = p.offered.filter((s) => !p.subjects.some((l) => l.subject.subjectId === s.subjectId) && !asked.has(s.subjectId))

  return (
    <div className="flex flex-col gap-4">
      <SubjectChips p={p} />
      <div className="flex flex-col gap-2 p-3 rounded-lg bg-slate-50">
        <p className="text-xs font-semibold text-slate-700">Ask to add a subject</p>
        <SubjectPicker options={options} value={subjectId} onChange={setSubjectId} placeholder="Choose a subject you can teach…" />
        {subjectId && (
          <input value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder="Why you can teach it (e.g. B.Sc Chemistry, taught it for 3 years)"
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm" />
        )}
        <button type="button" disabled={!subjectId || propose.isPending}
          onClick={() => propose.mutate({ subjectId, note: note.trim() || undefined }, { onSuccess: () => { setSubjectId(''); setNote(''); toast.success('Sent to your school leaders') } })}
          className="self-start px-3 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold disabled:opacity-50">Send request</button>
      </div>
      {p.proposals.length > 0 && (
        <ul className="flex flex-col gap-2">
          {p.proposals.map((x) => (
            <li key={x.id} className={`p-3 rounded-lg text-sm ${x.status === 'DECLINED' ? 'bg-red-50' : 'bg-violet-50'}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-900">{x.subject.name} <span className="text-xs font-normal text-slate-500">· {x.subject.sectionLabel}</span></span>
                {x.status === 'PROPOSED' ? (
                  <button type="button" className="text-xs text-slate-600 hover:underline" disabled={withdraw.isPending} onClick={() => withdraw.mutate(x.id)}>Withdraw</button>
                ) : (
                  <button type="button" className="text-xs text-slate-600 hover:underline" disabled={withdraw.isPending} onClick={() => withdraw.mutate(x.id)}>Dismiss</button>
                )}
              </div>
              <p className={`text-xs mt-0.5 ${x.status === 'DECLINED' ? 'text-red-700' : 'text-violet-800'}`}>
                {x.status === 'DECLINED' ? `Declined${x.decisionNote ? `: ${x.decisionNote}` : ''}` : 'Waiting for a leader'}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
