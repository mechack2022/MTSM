// ============================================================================
// RESULTS FROM OUTSIDE THIS APP (learner profile)
// ============================================================================
// A transferred learner's old report cards, or terms brought over from the
// school's previous system. The School Admin types them in; every subject is
// turned into a mark out of 100 and graded with this school's grades. A grade
// with no mark counts at the middle of the matching grade ("estimated").
// ============================================================================

import { useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { Dialog, btn, inputCls, labelCls } from '@/components/admissions/ui'
import { ConfirmDialog, Icon } from '@/components/subjects/ui'
import { useOutsideAction, useOutsideResults } from '@/hooks/use-outside-results'
import { uploadImage, validateImageFile } from '@/hooks/use-files'
import api from '@/lib/api-client'
import { fmt } from '@/lib/result/types'
import { TERM_LABEL, gradeFor, rowMark, type LearnerOutside, type OutsideRequest, type OutsideSource, type OutsideView } from '@/lib/result/outside'

export function OutsideResultsCard({ studentId }: { studentId: string }) {
  const q = useOutsideResults(studentId)
  const action = useOutsideAction(studentId)
  const [editing, setEditing] = useState<OutsideView | 'new' | null>(null)
  const [removing, setRemoving] = useState<OutsideView | null>(null)
  const d = q.data

  return (
    <section className="bg-white rounded-xl shadow-sm p-6 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-xs font-bold text-gray-900 uppercase tracking-wider">Results from outside this app</h2>
          <p className="text-xs text-gray-500 mt-1">From a previous school, or brought over from the school's previous system. They count in the annual average.</p>
        </div>
        {d?.canEdit && (
          <button type="button" className="shrink-0 whitespace-nowrap px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 flex items-center gap-1" onClick={() => setEditing('new')}>
            <Icon name="add" className="text-[16px]" /> Add a term
          </button>
        )}
      </div>
      {q.isError ? (
        <p className="text-sm text-gray-500">Not available.</p>
      ) : !d ? (
        <p className="text-sm text-gray-500">Loading…</p>
      ) : d.results.length === 0 ? (
        <p className="text-sm text-gray-500">None. {d.canEdit ? 'If this learner joined from another school, add their old report cards here.' : ''}</p>
      ) : (
        <div className="space-y-4">
          {d.results.map((r) => <OutsideTerm key={r.id} r={r} canEdit={d.canEdit} onEdit={() => setEditing(r)} onRemove={() => setRemoving(r)} />)}
        </div>
      )}
      {d && editing && <OutsideDialog d={d} initial={editing === 'new' ? null : editing} busy={action.isPending} onClose={() => setEditing(null)}
        onSave={(body) => action.mutate(editing === 'new' ? { kind: 'create', body } : { kind: 'update', id: editing.id, body },
          { onSuccess: () => { toast.success('Result saved'); setEditing(null) } })} />}
      {removing && (
        <ConfirmDialog title={`Remove ${removing.termLabel} ${removing.sessionName}?`} confirm="Remove" busy={action.isPending}
          body={<p>This outside result is removed from the learner's record. The removal is kept in the audit log.</p>}
          onClose={() => setRemoving(null)}
          onConfirm={() => action.mutate({ kind: 'delete', id: removing.id }, { onSuccess: () => { toast.success('Removed'); setRemoving(null) } })} />
      )}
    </section>
  )
}

function OutsideTerm({ r, canEdit, onEdit, onRemove }: { r: OutsideView; canEdit: boolean; onEdit: () => void; onRemove: () => void }) {
  const openScan = async () => {
    try {
      const res = await api.get<{ url: string }>('/files/url', { params: { key: r.attachmentKey } })
      window.open(res.data!.url, '_blank', 'noopener')
    } catch { toast.error('The scan could not be opened.') }
  }
  return (
    <div className="rounded-lg ring-1 ring-gray-200 overflow-hidden">
      <div className="px-4 py-3 bg-gray-50 flex flex-wrap items-center gap-x-4 gap-y-1">
        <p className="text-sm font-semibold text-gray-900">{r.termLabel}, {r.sessionName}</p>
        <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${r.source === 'PREVIOUS_SCHOOL' ? 'bg-violet-50 text-violet-800 ring-1 ring-violet-200' : 'bg-slate-100 text-slate-700 ring-1 ring-slate-200'}`}>{r.sourceLabel}</span>
        <span className="text-xs text-gray-600">{[r.schoolName, r.className].filter(Boolean).join(' · ')}</span>
        <span className="flex-1" />
        <span className="text-xs text-gray-700">Average <b>{fmt(r.average)}</b> over {r.counted} subject{r.counted === 1 ? '' : 's'}{r.estimated ? ` (${r.estimated} estimated)` : ''}</span>
        {r.attachmentKey && <button type="button" onClick={openScan} className="text-xs font-semibold text-blue-700 hover:underline flex items-center gap-1"><Icon name="image" className="text-[14px]" /> Report card</button>}
        {canEdit && <>
          <button type="button" onClick={onEdit} className="text-xs font-semibold text-blue-700 hover:underline">Edit</button>
          <button type="button" onClick={onRemove} className="text-xs font-semibold text-red-700 hover:underline">Remove</button>
        </>}
      </div>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-[11px] font-bold uppercase tracking-wide text-gray-500 border-b border-gray-100">
            <th className="px-4 py-2">Subject</th>
            <th className="px-3 py-2">As written</th>
            <th className="px-3 py-2 text-center">Mark /100</th>
            <th className="px-3 py-2 text-center">Grade here</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {r.lines.map((l, i) => (
            <tr key={i}>
              <td className="px-4 py-1.5 text-gray-900">{l.subjectName}{!l.matched && <span className="ml-1 text-[11px] text-gray-400">(not offered here)</span>}</td>
              <td className="px-3 py-1.5 text-gray-600">{[l.score != null ? `${fmt(l.score)}${l.outOf != null ? ` / ${fmt(l.outOf)}` : ''}` : null, l.gradeText].filter(Boolean).join(' · ') || (l.estimated ? `Grade ${l.grade}` : '–')}</td>
              <td className="px-3 py-1.5 text-center font-semibold">
                {l.counted ? <>{fmt(l.mark)}{l.estimated && <span className="ml-1 text-[10px] font-semibold text-amber-700" title="Worked out from a grade, at the middle of that grade">est.</span>}</> : <span className="text-xs font-normal text-gray-400">not counted</span>}
              </td>
              <td className={`px-3 py-1.5 text-center font-bold ${l.passed === false ? 'text-red-700' : 'text-gray-900'}`}>{l.grade ?? '–'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {(r.remarks || r.createdBy) && (
        <div className="px-4 py-2 border-t border-gray-100 text-xs text-gray-500 flex flex-wrap gap-x-4">
          {r.remarks && <span className="text-gray-700">“{r.remarks}”</span>}
          <span>Entered by {r.createdBy}{r.updatedBy ? ` · changed by ${r.updatedBy}` : ''}</span>
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------- the form

interface Row { key: number; subjectId: string; other: string; score: string; outOf: string; gradeText: string; grade: string }
let seq = 0
const blankRow = (subjectId = ''): Row => ({ key: ++seq, subjectId, other: '', score: '', outOf: '', gradeText: '', grade: '' })
const OTHER = '__other'

function currentSession() {
  const d = new Date()
  const y = d.getMonth() >= 8 ? d.getFullYear() : d.getFullYear() - 1
  return `${y}/${y + 1}`
}

function OutsideDialog({ d, initial, busy, onClose, onSave }: { d: LearnerOutside; initial: OutsideView | null; busy: boolean; onClose: () => void; onSave: (b: OutsideRequest) => void }) {
  const [source, setSource] = useState<OutsideSource>(initial?.source ?? 'PREVIOUS_SCHOOL')
  const [session, setSession] = useState(initial?.sessionName ?? currentSession())
  const [term, setTerm] = useState(initial?.termNumber ?? 1)
  const [school, setSchool] = useState(initial?.schoolName ?? '')
  const [klass, setKlass] = useState(initial?.className ?? '')
  const [remarks, setRemarks] = useState(initial?.remarks ?? '')
  const [scan, setScan] = useState<string | null>(initial?.attachmentKey ?? null)
  const [uploading, setUploading] = useState(false)
  const [rows, setRows] = useState<Row[]>(() => initial
    ? initial.lines.map((l) => ({ key: ++seq, subjectId: l.subjectId ?? OTHER, other: l.subjectId ? '' : l.subjectName,
        score: l.score != null ? String(l.score) : '', outOf: l.outOf != null ? String(l.outOf) : '', gradeText: l.gradeText ?? '', grade: l.estimated ? (l.grade ?? '') : '' }))
    : [blankRow()])

  const set = (key: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)))
  const used = new Set(rows.map((r) => r.subjectId).filter((x) => x && x !== OTHER))
  const live = rows.map((r) => rowMark(r.score, r.outOf, r.grade, d.bands))
  const counted = live.filter((x) => x.mark != null).map((x) => x.mark!)
  const avg = counted.length ? Math.round((counted.reduce((a, b) => a + b, 0) / counted.length) * 10) / 10 : null
  const problems = useMemo(() => {
    const p: string[] = []
    if (!/^\s*\d{4}\s*[/-]\s*\d{2,4}\s*$/.test(session)) p.push('Write the session like 2025/2026.')
    if (rows.length === 0) p.push('Add at least one subject.')
    rows.forEach((r, i) => {
      if (!r.subjectId || (r.subjectId === OTHER && !r.other.trim())) p.push(`Row ${i + 1}: choose the subject.`)
      else if (!r.score.trim() && !r.grade && !r.gradeText.trim()) p.push(`Row ${i + 1}: give the score, or the grade.`)
      if (live[i].error) p.push(`Row ${i + 1}: ${live[i].error}.`)
    })
    return p
  }, [rows, session, live])

  const addAll = () => {
    const missing = d.subjects.filter((s) => !used.has(s.id)).map((s) => blankRow(s.id))
    setRows((rs) => [...rs.filter((r) => r.subjectId), ...missing])
  }
  const upload = async (f: File | undefined) => {
    if (!f) return
    const err = validateImageFile(f)
    if (err) { toast.error(err); return }
    setUploading(true)
    try { setScan((await uploadImage(f, 'RESULT_SCAN')).key); toast.success('Report card attached') }
    catch (e: any) { toast.error(e?.message || 'Upload failed') }
    finally { setUploading(false) }
  }
  const save = () => onSave({
    source, sessionName: session.trim(), termNumber: term, schoolName: school.trim() || null, className: klass.trim() || null,
    remarks: remarks.trim() || null, attachmentKey: scan,
    lines: rows.map((r) => ({
      subjectId: r.subjectId === OTHER ? null : r.subjectId, subjectName: r.subjectId === OTHER ? r.other.trim() : null,
      score: r.score.trim() ? Number(r.score) : null, outOf: r.outOf.trim() ? Number(r.outOf) : null,
      gradeText: r.gradeText.trim() || null, grade: r.score.trim() ? null : r.grade || null,
    })),
  })

  return (
    <Dialog title={initial ? `Edit ${initial.termLabel}, ${initial.sessionName}` : `Add a term for ${d.name}`} icon="history_edu" tone="violet" wide onClose={onClose}
      footer={<>
        <span className="text-xs text-slate-600 mr-auto">{counted.length} subject{counted.length === 1 ? '' : 's'} counted · average <b>{fmt(avg)}</b></span>
        <button type="button" className={btn.secondary} onClick={onClose} disabled={busy}>Cancel</button>
        <button type="button" className={btn.primary} disabled={busy || uploading || problems.length > 0} onClick={save} title={problems[0]}>{busy ? 'Saving…' : 'Save'}</button>
      </>}>
      <div className="space-y-4 max-h-[65vh] overflow-y-auto pr-1">
        <div className="flex gap-2">
          {(['PREVIOUS_SCHOOL', 'PREVIOUS_SYSTEM'] as const).map((s) => (
            <button key={s} type="button" onClick={() => setSource(s)}
              className={`flex-1 px-3 py-2 rounded-lg text-sm font-semibold ring-1 ${source === s ? 'bg-blue-50 ring-blue-300 text-blue-800' : 'ring-slate-200 text-slate-600 hover:bg-slate-50'}`}>
              {s === 'PREVIOUS_SCHOOL' ? 'From previous school' : "From this school's old system"}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className={labelCls} htmlFor="or-session">Session</label><input id="or-session" className={inputCls} value={session} onChange={(e) => setSession(e.target.value)} placeholder="2025/2026" /></div>
          <div><label className={labelCls} htmlFor="or-term">Term</label>
            <select id="or-term" className={inputCls} value={term} onChange={(e) => setTerm(Number(e.target.value))}>
              {[1, 2, 3].map((n) => <option key={n} value={n}>{TERM_LABEL[n]}</option>)}
            </select></div>
          {source === 'PREVIOUS_SCHOOL' && <div><label className={labelCls} htmlFor="or-school">School</label><input id="or-school" className={inputCls} value={school} maxLength={200} onChange={(e) => setSchool(e.target.value)} placeholder="Name of the previous school" /></div>}
          <div><label className={labelCls} htmlFor="or-class">Class there</label><input id="or-class" className={inputCls} value={klass} maxLength={60} onChange={(e) => setKlass(e.target.value)} placeholder="e.g. JSS 1" /></div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <p className={labelCls + ' mb-0'}>Subjects, as on the report card</p>
            <button type="button" className="text-xs font-semibold text-blue-700 hover:underline" onClick={addAll}>Add all {d.sectionLabel} subjects</button>
          </div>
          <p className="text-xs text-slate-500 mb-2">Type the score and what it was out of (e.g. 45 out of 60). If the card has only a grade, choose the matching grade of this school: it counts as the middle of that grade, marked estimated.</p>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[10px] font-bold uppercase tracking-wide text-slate-500">
                <th className="pb-1">Subject</th><th className="pb-1 w-16">Score</th><th className="pb-1 w-16">Out of</th><th className="pb-1 w-20">Their grade</th><th className="pb-1 w-28">Our grade</th><th className="pb-1 w-14 text-center">/100</th><th className="w-6" />
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => {
                const m = live[i]
                const g = gradeFor(m.mark, d.bands)
                const cell = 'w-full px-2 py-1.5 rounded-md border border-slate-300 text-sm'
                return (
                  <tr key={r.key} className="align-top">
                    <td className="pr-1.5 py-1">
                      <select aria-label={`Subject, row ${i + 1}`} className={cell} value={r.subjectId} onChange={(e) => set(r.key, { subjectId: e.target.value })}>
                        <option value="">Choose…</option>
                        {d.subjects.filter((s) => s.id === r.subjectId || !used.has(s.id)).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                        <option value={OTHER}>Another subject…</option>
                      </select>
                      {r.subjectId === OTHER && <input aria-label={`Subject name, row ${i + 1}`} className={cell + ' mt-1'} value={r.other} onChange={(e) => set(r.key, { other: e.target.value })} placeholder="As written on the card" />}
                    </td>
                    <td className="pr-1.5 py-1"><input aria-label={`Score, row ${i + 1}`} inputMode="decimal" className={`${cell} ${m.error ? 'border-red-400 bg-red-50' : ''}`} value={r.score} onChange={(e) => set(r.key, { score: e.target.value })} /></td>
                    <td className="pr-1.5 py-1"><input aria-label={`Out of, row ${i + 1}`} inputMode="decimal" className={cell} value={r.outOf} placeholder="100" onChange={(e) => set(r.key, { outOf: e.target.value })} /></td>
                    <td className="pr-1.5 py-1"><input aria-label={`Their grade, row ${i + 1}`} className={cell} value={r.gradeText} maxLength={30} placeholder="e.g. B3" onChange={(e) => set(r.key, { gradeText: e.target.value })} /></td>
                    <td className="pr-1.5 py-1">
                      <select aria-label={`Our grade, row ${i + 1}`} className={cell} value={r.grade} disabled={!!r.score.trim()} onChange={(e) => set(r.key, { grade: e.target.value })}
                        title={r.score.trim() ? 'Worked out from the score' : 'Only when the card has no score'}>
                        <option value="">{r.score.trim() ? (g?.grade ?? '–') : '–'}</option>
                        {!r.score.trim() && d.bands.map((b) => <option key={b.grade} value={b.grade}>{b.grade} ({b.min}–{b.max})</option>)}
                      </select>
                    </td>
                    <td className="py-1 text-center pt-2.5 font-semibold text-slate-800">
                      {m.mark == null ? <span className="text-slate-300">–</span> : <>{fmt(m.mark)}{m.estimated && <span className="block text-[10px] text-amber-700">est.</span>}</>}
                    </td>
                    <td className="py-1 pt-2">
                      <button type="button" aria-label={`Remove row ${i + 1}`} className="text-slate-400 hover:text-red-600" onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}><Icon name="close" className="text-[18px]" /></button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          <button type="button" className="mt-1 text-xs font-semibold text-blue-700 hover:underline flex items-center gap-1" onClick={() => setRows((rs) => [...rs, blankRow()])}><Icon name="add" className="text-[14px]" /> Add a subject</button>
        </div>

        <div><label className={labelCls} htmlFor="or-remarks">Remarks on the card (optional)</label><input id="or-remarks" className={inputCls} value={remarks} maxLength={600} onChange={(e) => setRemarks(e.target.value)} /></div>
        <div className="flex items-center gap-3">
          <label className={`${btn.secondary} cursor-pointer flex items-center gap-2`}>
            <Icon name="upload" className="text-[18px]" /> {uploading ? 'Uploading…' : scan ? 'Replace report card photo' : 'Attach a photo of the report card'}
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => upload(e.target.files?.[0])} />
          </label>
          {scan && <><span className="text-xs text-teal-700 flex items-center gap-1"><Icon name="check_circle" className="text-[16px]" /> Attached</span>
            <button type="button" className="text-xs text-red-700 hover:underline" onClick={() => setScan(null)}>Remove</button></>}
        </div>
        {problems.length > 0 && <p className="text-xs text-amber-800">{problems[0]}</p>}
      </div>
    </Dialog>
  )
}
