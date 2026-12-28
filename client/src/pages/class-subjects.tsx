// ============================================================================
// SUBJECTS PER CLASS
// ============================================================================
// Which subjects each class level takes this session, compulsory or elective.
// Senior Secondary has one list per stream (Science, Arts, Commercial) and each
// SSS arm is put in a stream. A level starts from last session's list, else
// from its core subjects. The School Admin changes it; leaders can look.
// ============================================================================

import { useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { AdmissionsShell, Card, EmptyState, Pill, btn, inputCls } from '@/components/admissions/ui'
import { CodeChip, ConfirmDialog, Icon, TypePill, periodsText } from '@/components/subjects/ui'
import { TablePager, usePagination } from '@/components/table/TablePager'
import { useClassLevel, useClassSubjectsOverview, useSaveClassLevel, useSetArmStream } from '@/hooks/use-subjects'
import { errorText } from '@/lib/admissions/meta'
import { SECTION_META, SECTION_ORDER, type CellValue, type ClassLevel, type LevelSummary, type StreamCode, type SubjectLine } from '@/lib/subjects/types'
import { useAuth } from '@/store'

type Cells = Record<string, Partial<Record<StreamCode, CellValue>>>

const cellsOf = (level: ClassLevel): Cells => Object.fromEntries(level.subjects.map((s) => [s.subjectId, { ...s.cells }]))
const same = (a: Cells, b: Cells) => JSON.stringify(sortCells(a)) === JSON.stringify(sortCells(b))
const sortCells = (c: Cells) =>
  Object.keys(c).sort().map((k) => [k, Object.entries(c[k]).filter(([, v]) => v).sort()])

export default function ClassSubjectsPage() {
  const { user } = useAuth()
  const canEdit = (user?.roleName ?? '').toUpperCase() === 'SCHOOL_ADMIN'
  const overview = useClassSubjectsOverview()
  const [selected, setSelected] = useState<string | null>(null)
  const [pending, setPending] = useState<string | null>(null)
  const [dirty, setDirty] = useState(false)

  const levels = overview.data?.levels ?? []
  useEffect(() => {
    if (!selected && levels.length) setSelected(levels[0].className)
  }, [levels, selected])

  const pick = (className: string) => {
    if (className === selected) return
    if (dirty) setPending(className)
    else setSelected(className)
  }

  return (
    <AdmissionsShell
      title="Subjects per class"
      subtitle={
        overview.data
          ? `${overview.data.session.name} session · ${canEdit ? 'Choose what each class level takes. Teachers are given these subjects next.' : 'Only the School Admin can change these.'}`
          : 'The subjects each class level takes this session.'
      }
      crumbs={[{ label: 'Subjects', to: '/school-settings/subjects' }, { label: 'Subjects per class' }]}
    >
      {overview.isError ? (
        <Card>
          <EmptyState icon="event_busy" title="Can't show the class subjects" body={errorText(overview.error)} action={<button className={btn.primary} onClick={() => overview.refetch()}>Try again</button>} />
        </Card>
      ) : overview.isLoading ? (
        <Card className="p-10 text-center text-sm text-slate-500">Loading classes…</Card>
      ) : levels.length === 0 ? (
        <Card>
          <EmptyState icon="meeting_room" title="No classes yet" body="Create your class arms first (Classes, Streams & Arms). Each class level you use then appears here." />
        </Card>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-4 flex flex-col gap-4">
            {SECTION_ORDER.map((section) => {
              const inSection = levels.filter((l) => l.section === section)
              if (!inSection.length) return null
              return (
                <Card key={section} className="overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-2">
                    <Icon name={SECTION_META[section].icon} className="text-[18px] text-blue-700" />
                    <h2 className="text-xs font-bold uppercase tracking-wide text-slate-600">{SECTION_META[section].title}</h2>
                  </div>
                  <ul className="divide-y divide-slate-100">
                    {inSection.map((l) => (
                      <li key={l.className}>
                        <LevelButton level={l} max={overview.data!.maxPeriods} active={l.className === selected} onClick={() => pick(l.className)} />
                      </li>
                    ))}
                  </ul>
                </Card>
              )
            })}
          </div>
          <div className="xl:col-span-8">
            {selected && <LevelEditor key={selected} className={selected} canEdit={canEdit} onDirty={setDirty} />}
          </div>
        </div>
      )}

      {pending && (
        <ConfirmDialog
          title="Leave without saving?"
          body={<p>Your changes to this class level haven't been saved. They'll be lost if you open another level.</p>}
          confirm="Discard changes"
          busy={false}
          onClose={() => setPending(null)}
          onConfirm={() => {
            setDirty(false)
            setSelected(pending)
            setPending(null)
          }}
        />
      )}
    </AdmissionsShell>
  )
}

function LevelButton({ level, max, active, onClick }: { level: LevelSummary; max: number; active: boolean; onClick: () => void }) {
  const over = level.streams.some((s) => s.compulsoryPeriods > max)
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'true' : undefined}
      className={`w-full text-left px-4 py-3 flex items-start gap-3 transition-colors ${active ? 'bg-blue-50' : 'hover:bg-slate-50'}`}
    >
      <div className="flex-1 min-w-0">
        <p className={`text-sm font-semibold ${active ? 'text-blue-800' : 'text-slate-900'}`}>{level.label}</p>
        <p className="text-xs text-slate-500">{level.arms.length} arm{level.arms.length === 1 ? '' : 's'}</p>
        <div className="mt-1 flex flex-col gap-0.5">
          {level.streams.map((s) => (
            <p key={s.stream} className="text-xs text-slate-600">
              {s.stream !== 'ALL' && <span className="font-medium text-slate-700">{s.label}: </span>}
              {s.compulsory} compulsory{s.elective ? ` + ${s.elective} elective` : ''} · {s.compulsoryPeriods} periods
            </p>
          ))}
        </div>
        {(level.armsWithoutStream > 0 || over) && (
          <p className="mt-1 text-xs text-amber-700 flex items-center gap-1">
            <Icon name="warning" className="text-[14px]" />
            {level.armsWithoutStream > 0 ? `${level.armsWithoutStream} arm${level.armsWithoutStream === 1 ? '' : 's'} without a stream` : `More than ${max} periods a week`}
          </p>
        )}
      </div>
      <Icon name="chevron_right" className={`text-[18px] mt-0.5 ${active ? 'text-blue-700' : 'text-slate-300'}`} />
    </button>
  )
}

function LevelEditor({ className, canEdit, onDirty }: { className: string; canEdit: boolean; onDirty: (d: boolean) => void }) {
  const q = useClassLevel(className)
  const save = useSaveClassLevel()
  const level = q.data
  const [cells, setCells] = useState<Cells>({})
  const [base, setBase] = useState<Cells>({})
  // This level's own periods a week per subject ('' = the school's)
  const [own, setOwn] = useState<Record<string, string>>({})
  const [ownBase, setOwnBase] = useState<Record<string, string>>({})
  const [search, setSearch] = useState('')
  const [takenOnly, setTakenOnly] = useState(false)

  // Reset the edits only when the saved list itself changes (not when an arm's stream does)
  const savedKey = level ? JSON.stringify(level.subjects) : ''
  useEffect(() => {
    if (level) {
      const c = cellsOf(level)
      setCells(c)
      setBase(c)
      const p = Object.fromEntries(level.subjects.map((s) => [s.subjectId, s.levelPeriods == null ? '' : String(s.levelPeriods)]))
      setOwn(p)
      setOwnBase(p)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedKey])

  const ownDirty = Object.keys(own).some((k) => (own[k] ?? '') !== (ownBase[k] ?? ''))
  const dirty = !!level && (!same(cells, base) || ownDirty || level.subjects.some((s) => !s.offered && Object.keys(s.cells).length > 0))
  useEffect(() => onDirty(dirty), [dirty, onDirty])

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase()
    return (level?.subjects ?? [])
      .filter((s) => !term || `${s.name} ${s.code}`.toLowerCase().includes(term))
      .filter((s) => !takenOnly || Object.values(cells[s.subjectId] ?? {}).some(Boolean))
      .sort((a, b) => Number(b.type === 'CORE') - Number(a.type === 'CORE') || a.name.localeCompare(b.name))
  }, [level, search, takenOnly, cells])
  const pager = usePagination(rows, { pageSize: 20, resetOn: [search, takenOnly, className] })

  if (q.isError) {
    return <Card><EmptyState icon="cloud_off" title="Could not load this class level" body={errorText(q.error)} action={<button className={btn.primary} onClick={() => q.refetch()}>Try again</button>} /></Card>
  }
  if (!level) return <Card className="p-10 text-center text-sm text-slate-500">Loading…</Card>

  const set = (s: SubjectLine, stream: StreamCode, v: CellValue | '') =>
    setCells((prev) => {
      const next = { ...prev, [s.subjectId]: { ...(prev[s.subjectId] ?? {}) } }
      if (v) next[s.subjectId][stream] = v
      else delete next[s.subjectId][stream]
      return next
    })

  const byId = new Map(level.subjects.map((s) => [s.subjectId, s]))
  const loads = level.streams.map((st) => {
    let compulsory = 0, elective = 0, periods = 0
    for (const [id, c] of Object.entries(cells)) {
      const s = byId.get(id)
      if (!s?.offered) continue
      if (c[st.code] === 'COMPULSORY') { compulsory++; periods += periodsOf(s) }
      else if (c[st.code] === 'ELECTIVE') elective++
    }
    return { ...st, compulsory, elective, periods }
  })
  const dropping = level.subjects.filter((s) => !s.offered && Object.keys(s.cells).length > 0)

  function periodsOf(s: SubjectLine) {
    const n = Number(own[s.subjectId])
    return own[s.subjectId] && Number.isInteger(n) && n >= 1 && n <= 20 ? n : s.schoolPeriods
  }
  const badPeriods = level.subjects.filter((s) => {
    const v = own[s.subjectId]
    if (!v) return false
    const n = Number(v)
    return !Number.isInteger(n) || n < 1 || n > 20
  })

  const onSave = () => {
    if (badPeriods.length) return toast.error(`${badPeriods[0].name}: periods a week must be 1 to 20.`)
    const entries = Object.entries(cells).flatMap(([subjectId, c]) =>
      byId.get(subjectId)?.offered
        ? (Object.entries(c) as [StreamCode, CellValue][]).filter(([, v]) => v).map(([stream, v]) => ({
            subjectId, stream, compulsory: v === 'COMPULSORY', periodsPerWeek: own[subjectId] ? Number(own[subjectId]) : null,
          }))
        : [],
    )
    save.mutate({ className, entries }, { onSuccess: () => toast.success(`${level.label} subjects saved`) })
  }
  const discard = () => { setCells(base); setOwn(ownBase) }
  const senior = level.streams[0]?.code !== 'ALL'

  return (
    <div className="flex flex-col gap-4">
      <Card className="p-5">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{level.label}</h2>
            <p className="text-xs text-slate-500">{level.sectionLabel} · {level.session.name} session · {level.arms.map((a) => a.name).join(', ')}</p>
          </div>
          {canEdit && (
            <div className="flex gap-2">
              <button type="button" className={btn.secondary} onClick={discard} disabled={!dirty || save.isPending}>Discard</button>
              <button type="button" className={btn.primary} onClick={onSave} disabled={!dirty || save.isPending}>
                <Icon name="save" className="text-[18px]" /> {save.isPending ? 'Saving…' : 'Save'}
              </button>
            </div>
          )}
        </div>
        <div className={`mt-4 grid gap-3 ${loads.length > 1 ? 'sm:grid-cols-3' : ''}`}>
          {loads.map((l) => {
            const over = l.periods > level.maxPeriods
            return (
              <div key={l.code} className={`rounded-lg p-3 ring-1 ${over ? 'bg-amber-50 ring-amber-200' : 'bg-slate-50 ring-slate-200'}`}>
                <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{senior ? l.label : 'Every arm'}</p>
                <p className="text-sm text-slate-900 mt-0.5">
                  <b>{l.compulsory}</b> compulsory{l.elective ? <> + <b>{l.elective}</b> elective</> : null}
                </p>
                <p className={`text-xs ${over ? 'text-amber-800' : 'text-slate-600'} flex items-center gap-1`}>
                  {over && <Icon name="warning" className="text-[14px]" />}
                  {l.periods} compulsory periods a week{over ? ` (more than ${level.maxPeriods})` : ''}
                </p>
              </div>
            )
          })}
        </div>
        {dropping.length > 0 && (
          <p className="mt-3 text-xs text-amber-800 bg-amber-50 rounded-lg px-3 py-2 ring-1 ring-amber-200">
            {dropNote(dropping.filter((s) => !s.retired), 'no longer offered at this school')}
            {dropNote(dropping.filter((s) => s.retired), 'retired, so no longer offered')}
            {' '}Saving removes {dropping.length === 1 ? 'it' : 'them'} from {level.label}.
          </p>
        )}
      </Card>

      {senior && <StreamsCard level={level} canEdit={canEdit} />}

      <Card className="overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-100 flex items-center gap-3 flex-wrap">
          <label className="relative flex-1 min-w-[220px]">
            <span className="sr-only">Search subjects</span>
            <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-[20px]" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search subjects" className={`${inputCls} pl-10`} />
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
            <input type="checkbox" checked={takenOnly} onChange={(e) => setTakenOnly(e.target.checked)} className="w-4 h-4 rounded" /> Only subjects this level takes
          </label>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] font-bold uppercase tracking-wide text-slate-500 bg-slate-50">
                <th className="px-5 py-2.5">Subject</th>
                {level.streams.map((st) => (
                  <th key={st.code} className="px-2 py-2.5 w-[130px]">{senior ? st.label : `In ${level.label}`}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pager.pageRows.map((s) => (
                <tr key={s.subjectId} className={s.offered ? 'hover:bg-slate-50/60' : 'bg-amber-50/40'}>
                  <td className="px-5 py-2.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
                        <Icon name={s.icon || 'menu_book'} className="text-[18px]" />
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 flex items-center gap-2 flex-wrap">{s.name} <CodeChip code={s.code} /></p>
                        <div className="mt-0.5 flex items-center gap-2 flex-wrap">
                          <TypePill type={s.type} label={s.typeLabel} />
                          {canEdit && s.offered && Object.values(cells[s.subjectId] ?? {}).some(Boolean) ? (
                            <span className="flex items-center gap-1 text-xs text-slate-500 whitespace-nowrap">
                              <label className="sr-only" htmlFor={`pp-${s.subjectId}`}>{s.name} periods a week in {level.label}</label>
                              <input id={`pp-${s.subjectId}`} type="number" min={1} max={20} inputMode="numeric"
                                className={`w-14 px-1.5 py-0.5 rounded border text-xs text-slate-900 ${own[s.subjectId] ? 'border-blue-400 bg-blue-50' : 'border-slate-300'}`}
                                placeholder={String(s.schoolPeriods)} value={own[s.subjectId] ?? ''}
                                onChange={(e) => setOwn((p) => ({ ...p, [s.subjectId]: e.target.value }))} />
                              periods a week{own[s.subjectId] ? ` (school: ${s.schoolPeriods})` : ''}
                            </span>
                          ) : (
                            <span className="text-xs text-slate-500 whitespace-nowrap">
                              {periodsText(s.periodsPerWeek)}{s.levelPeriods != null ? ` in ${level.label}` : ''}
                            </span>
                          )}
                          {!s.offered && <Pill cls="bg-amber-100 text-amber-800">{s.retired ? 'Retired' : 'No longer offered'}</Pill>}
                        </div>
                      </div>
                    </div>
                  </td>
                  {level.streams.map((st) => (
                    <td key={st.code} className="px-2 py-2.5 w-[130px]">
                      <CellSelect
                        value={cells[s.subjectId]?.[st.code] ?? ''}
                        disabled={!canEdit || !s.offered}
                        label={`${s.name}${senior ? `, ${st.label}` : ''}`}
                        onChange={(v) => set(s, st.code, v)}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && <p className="px-5 py-8 text-center text-sm text-slate-500">No subjects match.</p>}
        </div>
        <TablePager pager={pager} noun="subjects" />
      </Card>
    </div>
  )
}

function dropNote(list: SubjectLine[], why: string) {
  if (list.length === 0) return null
  return <>{list.map((s) => s.name).join(', ')} {list.length === 1 ? 'is' : 'are'} {why}. </>
}

function CellSelect({ value, disabled, label, onChange }: { value: CellValue | ''; disabled: boolean; label: string; onChange: (v: CellValue | '') => void }) {
  const tone = value === 'COMPULSORY' ? 'bg-blue-50 border-blue-200 text-blue-800 font-semibold' : value === 'ELECTIVE' ? 'bg-teal-50 border-teal-200 text-teal-800 font-semibold' : 'bg-white border-slate-200 text-slate-500'
  return (
    <select
      aria-label={label}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value as CellValue | '')}
      className={`w-full min-w-[108px] px-2 py-1.5 rounded-lg border text-xs focus:outline-none focus:ring-2 focus:ring-blue-600/30 disabled:opacity-70 ${tone}`}
    >
      <option value="">Not taken</option>
      <option value="COMPULSORY">Compulsory</option>
      <option value="ELECTIVE">Elective</option>
    </select>
  )
}

function StreamsCard({ level, canEdit }: { level: ClassLevel; canEdit: boolean }) {
  const setStream = useSetArmStream()
  const missing = level.arms.filter((a) => !a.stream).length
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Arms and streams</h3>
          <p className="text-xs text-slate-500 mt-0.5">Each {level.label} arm takes the subjects of its stream.</p>
        </div>
        {missing > 0 && (
          <Pill cls="bg-amber-50 text-amber-800"><Icon name="warning" className="text-[13px]" /> {missing} without a stream</Pill>
        )}
      </div>
      <div className="mt-3 grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {level.arms.map((a) => (
          <label key={a.id} className="flex flex-col gap-1 rounded-lg bg-slate-50 ring-1 ring-slate-200 p-3">
            <span className="text-sm font-semibold text-slate-900">{a.name}</span>
            <select
              value={a.stream ?? ''}
              disabled={!canEdit || setStream.isPending}
              onChange={(e) =>
                setStream.mutate(
                  { armId: a.id, stream: (e.target.value || null) as StreamCode | null },
                  { onSuccess: (r) => toast.success(r.streamLabel ? `${r.name} is now ${r.streamLabel}` : `${r.name} has no stream`) },
                )
              }
              className={`px-2.5 py-1.5 rounded-lg border text-sm ${a.stream ? 'bg-white border-slate-200 text-slate-900' : 'bg-amber-50 border-amber-200 text-amber-800'}`}
            >
              <option value="">No stream yet</option>
              {level.streams.map((s) => <option key={s.code} value={s.code}>{s.label}</option>)}
            </select>
          </label>
        ))}
      </div>
    </Card>
  )
}
