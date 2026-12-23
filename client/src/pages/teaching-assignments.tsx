// ============================================================================
// TEACHING ASSIGNMENTS
// ============================================================================
// Who teaches each subject to each class arm, term by term. What an arm needs
// comes from Subjects per Class (its level's list, for its stream in SSS).
// The School Admin, Principal and Head Teacher assign; teachers see their own
// under My Teaching. A term that has ended is shown as it was.
// ============================================================================

import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { AdmissionsShell, Card, EmptyState, Pill, Stat, btn, inputCls } from '@/components/admissions/ui'
import { CodeChip, ConfirmDialog, Icon, periodsText } from '@/components/subjects/ui'
import { TablePager, usePagination } from '@/components/table/TablePager'
import { useAssignTeacher, useCopyPreviousTerm, useTeachingOverview } from '@/hooks/use-teaching'
import { errorText } from '@/lib/admissions/meta'
import { SECTION_META, SECTION_ORDER } from '@/lib/subjects/types'
import { TERM_STATUS_LABEL, statusLabel, type ArmPlan, type OutsideReason, type Slot, type TeacherLoad, type TeachingOverview } from '@/lib/teaching/types'
import { ReasonDialog, SubjectCover, SubjectFitBar } from '@/components/teaching/SubjectFit'

type Tab = 'class' | 'teacher' | 'subject'

export default function TeachingAssignmentsPage() {
  const [termId, setTermId] = useState<string | null>(null)
  const [tab, setTab] = useState<Tab>(() => {
    const t = new URLSearchParams(window.location.search).get('tab')
    return t === 'teacher' || t === 'subject' ? t : 'class'
  })
  const [outsideOnly, setOutsideOnly] = useState(false)
  const [armId, setArmId] = useState<string | null>(null)
  const [openOnly, setOpenOnly] = useState(false)
  const [copying, setCopying] = useState(false)
  const q = useTeachingOverview(termId)
  const copy = useCopyPreviousTerm()
  const o = q.data

  const arms = useMemo(
    () =>
      (o?.arms ?? [])
        .filter((a) => !openOnly || a.open > 0 || a.needsStream)
        .filter((a) => !outsideOnly || a.slots.some((s) => s.outside)),
    [o, openOnly, outsideOnly]
  )
  useEffect(() => {
    if (o && (!armId || !o.arms.some((a) => a.armId === armId)) && o.arms.length) setArmId(o.arms[0].armId)
  }, [o, armId])
  const arm = o?.arms.find((a) => a.armId === armId) ?? null

  const canCopy = !!o && o.editable && !!o.previous && o.previousCount > 0 && o.totals.open > 0

  return (
    <AdmissionsShell
      title="Teaching assignments"
      subtitle={o ? `${o.session} session · Who teaches each subject to each class, term by term.` : 'Who teaches each subject to each class, term by term.'}
      crumbs={[{ label: 'Staff Management' }, { label: 'Teaching assignments' }]}
      actions={
        o && (
          <>
            <label className="sr-only" htmlFor="ta-term">Term</label>
            <select id="ta-term" className="px-3 py-2.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500" value={o.term.id} onChange={(e) => setTermId(e.target.value)}>
              {o.terms.map((t) => (
                <option key={t.id} value={t.id}>{t.name} ({TERM_STATUS_LABEL[t.status]})</option>
              ))}
            </select>
            {canCopy && (
              <button type="button" className={btn.secondary + ' flex items-center gap-2'} onClick={() => setCopying(true)}>
                <Icon name="content_copy" className="text-[18px]" /> Copy from {o.previous!.name}
              </button>
            )}
          </>
        )
      }
    >
      {q.isError && !o ? (
        <Card>
          <EmptyState icon="event_busy" title="Can't show the teaching assignments" body={errorText(q.error)} action={<button className={btn.primary} onClick={() => q.refetch()}>Try again</button>} />
        </Card>
      ) : !o ? (
        <Card className="p-10 text-center text-sm text-slate-500">Loading…</Card>
      ) : o.arms.length === 0 ? (
        <Card>
          <EmptyState icon="meeting_room" title="No classes yet" body="Create your class arms first (Classes, Streams & Arms), then choose their subjects in Subjects per Class." />
        </Card>
      ) : (
        <div className="flex flex-col gap-6">
          {!o.editable && o.readOnlyReason && (
            <Card className="p-4 flex items-center gap-3 bg-slate-50">
              <Icon name="lock" className="text-[20px] text-slate-500" />
              <p className="text-sm text-slate-700">{o.readOnlyReason}</p>
            </Card>
          )}
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
            <Stat icon="assignment" label="Places to fill" value={o.totals.slots} hint="Each subject each class takes" />
            <Stat icon="how_to_reg" label="Assigned" tone="teal" value={o.totals.assigned} hint={o.totals.slots ? `${Math.round((o.totals.assigned * 100) / o.totals.slots)}% covered` : undefined} />
            <Stat icon="pending_actions" label="No teacher yet" tone={o.totals.open ? 'amber' : 'slate'} value={o.totals.open} hint={o.totals.needsAttention ? `${o.totals.needsAttention} more need attention` : 'Subjects without a teacher'} />
            <Stat icon="groups" label="Teachers teaching" tone={o.totals.overloaded ? 'red' : 'blue'} value={o.totals.teachers}
              hint={o.totals.overloaded ? `${o.totals.overloaded} over ${o.maxTeacherPeriods} periods a week` : `Up to ${o.maxTeacherPeriods} periods a week each`} />
          </div>

          <SubjectFitBar overview={o} outsideOnly={outsideOnly} onOutsideOnly={(v) => { setOutsideOnly(v); if (v) setTab('class') }} />

          <div className="flex gap-1 p-1 rounded-lg bg-slate-100 w-fit" role="tablist">
            {([['class', 'By class', 'meeting_room'], ['teacher', 'By teacher', 'person'], ['subject', 'By subject', 'menu_book']] as const).map(([id, label, icon]) => (
              <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
                className={`px-4 py-1.5 rounded-md text-sm font-semibold flex items-center gap-1.5 ${tab === id ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}>
                <Icon name={icon} className="text-[18px]" /> {label}
              </button>
            ))}
          </div>

          {tab === 'class' ? (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              <div className="xl:col-span-4 flex flex-col gap-4">
                <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer w-fit">
                  <input type="checkbox" className="w-4 h-4 rounded" checked={openOnly} onChange={(e) => setOpenOnly(e.target.checked)} />
                  Only classes with subjects to fill
                </label>
                {SECTION_ORDER.map((section) => {
                  const inSection = arms.filter((a) => a.section === section)
                  if (!inSection.length) return null
                  return (
                    <Card key={section} className="overflow-hidden">
                      <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-2">
                        <Icon name={SECTION_META[section].icon} className="text-[18px] text-blue-700" />
                        <h2 className="text-xs font-bold uppercase tracking-wide text-slate-600">{SECTION_META[section].title}</h2>
                      </div>
                      <ul className="divide-y divide-slate-100">
                        {inSection.map((a) => (
                          <li key={a.armId}><ArmButton arm={a} active={a.armId === armId} onClick={() => setArmId(a.armId)} /></li>
                        ))}
                      </ul>
                    </Card>
                  )
                })}
                {arms.length === 0 && <Card className="p-6 text-center text-sm text-slate-500">Every class has a teacher for each subject.</Card>}
              </div>
              <div className="xl:col-span-8">{arm && <ArmPanel key={arm.armId + o.term.id} arm={arm} overview={o} outsideOnly={outsideOnly} />}</div>
            </div>
          ) : tab === 'teacher' ? (
            <TeacherTable overview={o} />
          ) : (
            <SubjectCover overview={o} />
          )}
        </div>
      )}

      {copying && o?.previous && (
        <ConfirmDialog
          title={`Copy from ${o.previous.name}?`}
          body={
            <p>
              This fills the subjects in {o.term.name} that have no teacher yet with the teacher from {o.previous.name}
              {o.previous.session !== o.term.session ? ` (${o.previous.session})` : ''}, where the class still takes the subject and the teacher is still at the school.
              Subjects that already have a teacher are left as they are.
            </p>
          }
          confirm="Copy"
          busy={copy.isPending}
          onClose={() => setCopying(false)}
          onConfirm={() =>
            copy.mutate(o.term.id, {
              onSuccess: (r) => {
                setCopying(false)
                setTermId(r.overview.term.id)
                toast.success(r.copied ? `${r.copied} copied${r.skipped ? `, ${r.skipped} left out` : ''}` : 'Nothing to copy: those places are filled or no longer fit')
              },
            })
          }
        />
      )}
    </AdmissionsShell>
  )
}

function ArmButton({ arm, active, onClick }: { arm: ArmPlan; active: boolean; onClick: () => void }) {
  const filled = arm.slots.length - arm.open
  return (
    <button type="button" onClick={onClick} aria-current={active ? 'true' : undefined}
      className={`w-full text-left px-4 py-3 flex items-center gap-3 transition-colors ${active ? 'bg-blue-50' : 'hover:bg-slate-50'}`}>
      <div className="flex-1 min-w-0">
        <p className={`text-sm font-semibold ${active ? 'text-blue-800' : 'text-slate-900'}`}>
          {arm.name}
          {arm.streamLabel && <span className="ml-1.5 text-xs font-medium text-slate-500">{arm.streamLabel}</span>}
        </p>
        {arm.needsStream ? (
          <p className="text-xs text-amber-700 flex items-center gap-1"><Icon name="warning" className="text-[14px]" /> Needs a stream first</p>
        ) : arm.slots.length === 0 ? (
          <p className="text-xs text-amber-700">No subjects chosen</p>
        ) : (
          <p className={`text-xs ${arm.open ? 'text-amber-700' : 'text-slate-500'}`}>
            {filled} of {arm.slots.length} subjects have a teacher
          </p>
        )}
      </div>
      {!arm.needsStream && arm.slots.length > 0 && arm.open === 0 && <Icon name="check_circle" className="text-[18px] text-teal-600" />}
      <Icon name="chevron_right" className={`text-[18px] ${active ? 'text-blue-700' : 'text-slate-300'}`} />
    </button>
  )
}

function ArmPanel({ arm, overview, outsideOnly }: { arm: ArmPlan; overview: TeachingOverview; outsideOnly: boolean }) {
  const assign = useAssignTeacher()
  const [busy, setBusy] = useState<string | null>(null)
  const [asking, setAsking] = useState<{ slot: Slot; teacher: TeacherLoad } | null>(null)
  const slots = useMemo(() => (outsideOnly ? arm.slots.filter((s) => s.outside) : arm.slots), [arm.slots, outsideOnly])
  const pager = usePagination(slots, { pageSize: 20, resetOn: [arm.armId, outsideOnly] })
  const teachers = useMemo(() => new Map(overview.teachers.map((t) => [t.staffId, t])), [overview.teachers])
  const choices = overview.teachers.filter((t) => t.assignable)

  const save = (s: Slot, staffId: string | null, reason?: OutsideReason, note?: string) => {
    setBusy(s.subjectId)
    assign.mutate(
      { termId: overview.term.id, armId: arm.armId, subjectId: s.subjectId, staffId, reason, note },
      {
        onSuccess: () => {
          setAsking(null)
          toast.success(staffId ? `${teachers.get(staffId)?.name} now teaches ${arm.name} ${s.name}` : `${arm.name} ${s.name} has no teacher now`)
        },
        onSettled: () => setBusy(null),
      },
    )
  }

  // A teacher without the subject on their list: ask why first
  const pick = (s: Slot, staffId: string | null) => {
    const t = staffId ? teachers.get(staffId) : undefined
    if (t && !t.subjectIds.includes(s.subjectId)) return setAsking({ slot: s, teacher: t })
    save(s, staffId)
  }

  return (
    <Card className="overflow-hidden">
      <div className="p-5 border-b border-slate-100">
        <h2 className="text-lg font-bold text-slate-900">{arm.name}</h2>
        <p className="text-xs text-slate-500">
          {arm.sectionLabel}
          {arm.streamLabel ? ` · ${arm.streamLabel} stream` : ''} · {overview.term.name}, {overview.term.session}
          {' · '}Class teacher: {arm.classTeacher ?? 'none yet'}
        </p>
      </div>
      {arm.needsStream ? (
        <EmptyState icon="call_split" title={`${arm.name} needs a stream`}
          body="Senior Secondary classes take the subjects of their stream. Put this class in Science, Arts or Commercial first."
          action={<Link to="/class-subjects" className={btn.primary}>Open Subjects per Class</Link>} />
      ) : arm.slots.length === 0 ? (
        <EmptyState icon="library_books" title="No subjects chosen for this class"
          body={`Choose what ${arm.levelLabel} takes in Subjects per Class, then come back to give each subject a teacher.`}
          action={<Link to="/class-subjects" className={btn.primary}>Open Subjects per Class</Link>} />
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] font-bold uppercase tracking-wide text-slate-500 bg-slate-50 border-b border-slate-100">
                  <th className="px-5 py-2.5">Subject</th>
                  <th className="px-3 py-2.5">Load</th>
                  <th className="px-5 py-2.5 w-[300px]">Teacher</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pager.pageRows.map((s) => {
                  const t = s.staffId ? teachers.get(s.staffId) : undefined
                  const left = !!s.staffId && !t?.assignable
                  return (
                    <tr key={s.subjectId} className={s.staffId ? '' : 'bg-amber-50/30'}>
                      <td className="px-5 py-2.5">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
                            <Icon name={s.icon || 'menu_book'} className="text-[18px]" />
                          </span>
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 flex items-center gap-2 flex-wrap">{s.name} <CodeChip code={s.code} /></p>
                            <Pill cls={s.compulsory ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-600'}>{s.compulsory ? 'Compulsory' : 'Elective'}</Pill>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-xs text-slate-700 whitespace-nowrap">{periodsText(s.periodsPerWeek)}</td>
                      <td className="px-5 py-2.5">
                        <label className="sr-only" htmlFor={`t-${s.subjectId}`}>Teacher for {s.name}</label>
                        <select id={`t-${s.subjectId}`} className={`${inputCls} py-1.5 text-sm`} value={s.staffId ?? ''}
                          disabled={!overview.editable || busy !== null} onChange={(e) => pick(s, e.target.value || null)}>
                          <option value="">No teacher yet</option>
                          {left && <option value={s.staffId!} disabled>{s.staffName} (left)</option>}
                          <optgroup label={`Can teach ${s.name}`}>
                            {choices.filter((c) => c.subjectIds.includes(s.subjectId)).sort((a, b) => a.periods - b.periods).map((c) => (
                              <option key={c.staffId} value={c.staffId}>
                                ✓ {c.name} · {c.periods} periods{c.status === 'ON_LEAVE' ? ' · on leave' : ''}
                              </option>
                            ))}
                          </optgroup>
                          <optgroup label={overview.subjectPolicy === 'STRICT' ? "Not on their subjects (add it first)" : 'Not on their subjects (needs a reason)'}>
                            {choices.filter((c) => !c.subjectIds.includes(s.subjectId)).map((c) => (
                              <option key={c.staffId} value={c.staffId}>
                                {c.name} · {c.role ?? 'staff'}{c.status === 'ON_LEAVE' ? ' · on leave' : ''}
                              </option>
                            ))}
                          </optgroup>
                        </select>
                        {s.outside && (
                          <p className="mt-1 text-xs text-amber-800 flex items-start gap-1">
                            <Icon name="rule" className="text-[14px] mt-px" />
                            <span>Outside their subjects · {s.outsideReason}{s.outsideNote ? ` — ${s.outsideNote}` : ''}</span>
                          </p>
                        )}
                        {busy === s.subjectId && <p className="mt-1 text-xs text-slate-500">Saving…</p>}
                        {left && <p className="mt-1 text-xs text-red-700">{s.staffName} is no longer active here ({statusLabel(s.staffStatus)}). Choose another teacher.</p>}
                        {t?.status === 'ON_LEAVE' && <p className="mt-1 text-xs text-amber-700">{t.name} is on leave.</p>}
                        {t && t.assignable && t.periods > overview.maxTeacherPeriods && (
                          <p className="mt-1 text-xs text-amber-700">{t.name} teaches {t.periods} periods a week (more than {overview.maxTeacherPeriods}).</p>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <TablePager pager={pager} noun="subjects" />
        </>
      )}
      {asking && (
        <ReasonDialog teacher={asking.teacher} subject={asking.slot.name} className={arm.name} strict={overview.subjectPolicy === 'STRICT'}
          busy={busy !== null} onClose={() => setAsking(null)} onConfirm={(reason, note) => save(asking.slot, asking.teacher.staffId, reason, note)} />
      )}
    </Card>
  )
}

function TeacherTable({ overview }: { overview: TeachingOverview }) {
  const [search, setSearch] = useState('')
  const [teachingOnly, setTeachingOnly] = useState(false)
  const rows = useMemo(() => {
    const term = search.trim().toLowerCase()
    return overview.teachers
      .filter((t) => !teachingOnly || t.periods > 0)
      .filter((t) => !term || `${t.name} ${t.staffNumber ?? ''} ${t.role ?? ''}`.toLowerCase().includes(term))
      .sort((a, b) => b.periods - a.periods || a.name.localeCompare(b.name))
  }, [overview.teachers, search, teachingOnly])
  const pager = usePagination(rows, { pageSize: 10, resetOn: [search, teachingOnly, overview.term.id] })

  return (
    <Card className="overflow-hidden">
      <div className="p-4 border-b border-slate-100 flex flex-wrap items-center gap-4">
        <div className="relative flex-1 min-w-[220px]">
          <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-slate-400" />
          <label className="sr-only" htmlFor="ta-search">Search staff</label>
          <input id="ta-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name, staff number or role" className={`${inputCls} pl-10`} />
        </div>
        <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
          <input type="checkbox" className="w-4 h-4 rounded" checked={teachingOnly} onChange={(e) => setTeachingOnly(e.target.checked)} />
          Only staff with classes
        </label>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[11px] font-bold uppercase tracking-wide text-slate-500 bg-slate-50 border-b border-slate-100">
              <th className="px-5 py-2.5 min-w-[220px]">Staff member</th>
              <th className="px-3 py-2.5">Teaches</th>
              <th className="px-5 py-2.5 text-right">Periods a week</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {pager.pageRows.map((t) => <TeacherRow key={t.staffId} t={t} max={overview.maxTeacherPeriods} />)}
          </tbody>
        </table>
        {rows.length === 0 && <p className="px-5 py-8 text-center text-sm text-slate-500">No staff match.</p>}
      </div>
      <TablePager pager={pager} noun="staff" />
    </Card>
  )
}

function TeacherRow({ t, max }: { t: TeacherLoad; max: number }) {
  const over = t.periods > max
  return (
    <tr className="align-top">
      <td className="px-5 py-3">
        <Link to={`/edit-staff/${t.staffId}`} className="font-semibold text-slate-900 hover:text-blue-700">{t.name}</Link>
        <p className="text-xs text-slate-500">{[t.role, t.staffNumber].filter(Boolean).join(' · ')}</p>
        <p className={`text-xs ${t.subjectIds.length ? 'text-slate-500' : 'text-amber-700'}`}>
          {t.subjectIds.length ? `Can teach ${t.subjectIds.length} subject${t.subjectIds.length === 1 ? '' : 's'}` : 'No subjects on their list yet'}
        </p>
        {t.status !== 'ACTIVE' && (
          <Pill cls={t.assignable ? 'bg-amber-50 text-amber-800' : 'bg-red-50 text-red-700'}>{statusLabel(t.status)}</Pill>
        )}
      </td>
      <td className="px-3 py-3">
        {t.lines.length === 0 ? (
          <span className="text-xs text-slate-400">No classes this term</span>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {t.lines.map((l) => (
              <span key={l.armId + l.subjectId} className="px-2 py-0.5 rounded-md bg-slate-100 text-xs text-slate-700 whitespace-nowrap">
                <b className="font-semibold">{l.armName}</b> {l.subjectName}
              </span>
            ))}
          </div>
        )}
      </td>
      <td className="px-5 py-3 text-right whitespace-nowrap">
        <span className={`font-semibold ${over ? 'text-amber-800' : 'text-slate-900'}`}>
          {over && <Icon name="warning" className="text-[14px] align-[-2px] mr-1" />}
          {t.periods}
        </span>
        {over && <p className="text-xs text-amber-700">more than {max}</p>}
      </td>
    </tr>
  )
}
