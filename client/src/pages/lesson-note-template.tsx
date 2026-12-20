// ============================================================================
// LESSON NOTE TEMPLATE (LEADERS)
// ============================================================================
// The sections every lesson note has, which must be filled before a note can be
// submitted, and when notes are due. Notes already started keep the sections
// they started with.
// ============================================================================

import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { AttendanceShell as AdmissionsShell, Card, CardHeader, EmptyState, Icon, Rise, btn, inputCls, labelCls } from '@/components/attendance/ui'
import { useLessonNoteSettings, useSaveLessonNoteSettings } from '@/hooks/use-lesson-notes'
import { errorText } from '@/lib/admissions/meta'
import { DUE_RULES, type DueRule, type Section } from '@/lib/lessonnote/types'

export default function LessonNoteTemplatePage() {
  const q = useLessonNoteSettings()
  const s = q.data
  return (
    <AdmissionsShell
      title="Lesson note template"
      subtitle="The parts every teacher's lesson note has, and when notes are due. Notes already started keep the parts they started with."
      crumbs={[{ label: 'Lesson Notes' }, { label: 'Template' }]}
    >
      {q.isError && !s ? (
        <Card><EmptyState icon="event_busy" title="Can't show the template" body={errorText(q.error)} action={<button className={btn.primary} onClick={() => q.refetch()}>Try again</button>} /></Card>
      ) : !s ? (
        <Card className="p-10 text-center text-sm text-slate-500">Loading…</Card>
      ) : (
        <Form key={s.updatedAt ?? 'default'} sections={s.sections} dueRule={s.dueRule} defaults={s.defaults} canEdit={s.canEdit} updated={s.updatedBy ? `Last changed by ${s.updatedBy} on ${new Date(s.updatedAt!).toLocaleDateString('en-GB', { dateStyle: 'medium' })}` : 'Using the standard template'} />
      )}
    </AdmissionsShell>
  )
}

function Form(props: { sections: Section[]; dueRule: DueRule; defaults: Section[]; canEdit: boolean; updated: string }) {
  const [sections, setSections] = useState<Section[]>(props.sections)
  const [dueRule, setDueRule] = useState<DueRule>(props.dueRule)
  const save = useSaveLessonNoteSettings()
  const dirty = JSON.stringify(sections) !== JSON.stringify(props.sections) || dueRule !== props.dueRule
  const ro = !props.canEdit

  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const set = (i: number, patch: Partial<Section>) => setSections((l) => l.map((x, j) => (j === i ? { ...x, ...patch } : x)))
  const move = (i: number, d: -1 | 1) => setSections((l) => { const n = [...l]; [n[i], n[i + d]] = [n[i + d], n[i]]; return n })
  const blank = sections.some((x) => !x.label.trim())

  return (
    <div className="grid xl:grid-cols-5 gap-6 pb-24 items-start">
    <div className="xl:col-span-3 flex flex-col gap-6">
      <Rise>
      <Card>
        <CardHeader icon="event" title="When notes are due" subtitle="Late notes are still accepted, and marked late." />
        <div className="p-5 grid gap-3">
          {(Object.keys(DUE_RULES) as DueRule[]).map((k) => (
            <label key={k} className={`flex items-center gap-3 rounded-xl border-2 px-4 py-3 text-sm cursor-pointer transition-colors focus-within:ring-2 focus-within:ring-blue-300 ${dueRule === k ? 'border-blue-500 bg-blue-50 text-blue-900' : 'border-slate-200 text-slate-700 hover:border-slate-300'} ${ro ? 'cursor-default opacity-80' : ''}`}>
              <input type="radio" name="due" checked={dueRule === k} disabled={ro} onChange={() => setDueRule(k)} className="sr-only" />
              <span className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${dueRule === k ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-500'}`}>
                <Icon name={{ FRIDAY_BEFORE: 'event_upcoming', MONDAY_OF_WEEK: 'today', NONE: 'event_busy' }[k]} className="text-[20px]" />
              </span>
              <span><span className="block font-semibold">{DUE_RULES[k]}</span><span className="block text-xs opacity-75">{{ FRIDAY_BEFORE: 'The usual rule: ready before the week starts', MONDAY_OF_WEEK: 'On the first day of the week it covers', NONE: 'Never marked late' }[k]}</span></span>
            </label>
          ))}
        </div>
      </Card>
      </Rise>

      <Rise i={1}>
      <Card>
        <CardHeader icon="list_alt" title="Parts of a lesson note" subtitle={`${sections.length} parts · ${props.updated}`}
          right={!ro && <button className={btn.ghost} onClick={() => setSections(props.defaults)}><Icon name="restart_alt" className="text-[18px]" /> Use the standard template</button>} />
        <ol className="divide-y divide-slate-100">
          {sections.map((x, i) => (
            <li key={i} className="p-4 grid grid-cols-[auto_1fr_1fr_auto_auto] gap-3 items-center">
              <span className="w-7 h-7 rounded-full bg-slate-100 text-slate-600 text-xs font-bold flex items-center justify-center">{i + 1}</span>
              <div>
                <label className="sr-only" htmlFor={`sec-${i}`}>Part {i + 1} name</label>
                <input id={`sec-${i}`} className={`${inputCls} ${!x.label.trim() ? 'border-red-400' : ''}`} value={x.label} maxLength={60} disabled={ro} onChange={(e) => set(i, { label: e.target.value })} placeholder="Name, e.g. Evaluation" />
              </div>
              <div>
                <label className="sr-only" htmlFor={`hint-${i}`}>Part {i + 1} hint</label>
                <input id={`hint-${i}`} className={inputCls} value={x.hint ?? ''} maxLength={200} disabled={ro} onChange={(e) => set(i, { hint: e.target.value || null })} placeholder="Hint for teachers (optional)" />
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-700 whitespace-nowrap">
                <input type="checkbox" checked={x.required} disabled={ro} onChange={(e) => set(i, { required: e.target.checked })} className="accent-blue-600" /> Must fill
              </label>
              {ro ? <span /> : (
                <div className="flex items-center">
                  <button className="p-1.5 rounded hover:bg-slate-100 disabled:opacity-30" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${x.label || 'part'} up`}><Icon name="arrow_upward" className="text-[18px]" /></button>
                  <button className="p-1.5 rounded hover:bg-slate-100 disabled:opacity-30" disabled={i === sections.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${x.label || 'part'} down`}><Icon name="arrow_downward" className="text-[18px]" /></button>
                  <button className="p-1.5 rounded hover:bg-red-50 text-slate-500 hover:text-red-600 disabled:opacity-30" disabled={sections.length <= 1} onClick={() => setSections((l) => l.filter((_, j) => j !== i))} aria-label={`Remove ${x.label || 'part'}`}><Icon name="delete" className="text-[18px]" /></button>
                </div>
              )}
            </li>
          ))}
        </ol>
        {!ro && sections.length < 15 && (
          <div className="p-4 border-t border-slate-100">
            <button className={btn.ghost} onClick={() => setSections((l) => [...l, { code: null, label: '', hint: null, required: false }])}><Icon name="add" className="text-[18px]" /> Add a part</button>
          </div>
        )}
        <p className={`${labelCls} px-5 pb-4 font-normal text-slate-500`}>Every note also has a Topic (always required) and a Sub-topic.</p>
      </Card>
      </Rise>
    </div>

    <aside className="xl:col-span-2 xl:sticky xl:top-20">
      <Rise i={2}><Preview sections={sections} dueRule={dueRule} /></Rise>
    </aside>

      {!ro && (
        <div className="fixed bottom-0 left-72 right-0 z-30 bg-white/95 backdrop-blur border-t border-slate-200 pl-8 pr-64 py-3 flex items-center gap-3">
          <span className="text-sm text-slate-600 mr-auto">{blank ? 'Every part needs a name.' : dirty ? 'You have unsaved changes.' : 'No changes'}</span>
          <button className={btn.secondary} disabled={!dirty} onClick={() => { setSections(props.sections); setDueRule(props.dueRule) }}>Undo changes</button>
          <button className={btn.primary} disabled={!dirty || blank || save.isPending} onClick={() => save.mutate({ sections, dueRule }, { onSuccess: () => toast.success('Template saved') })}>Save</button>
        </div>
      )}
    </div>
  )
}

/** How a teacher's note will look with these parts. */
function Preview({ sections, dueRule }: { sections: Section[]; dueRule: DueRule }) {
  const req = sections.filter((x) => x.required).length + 1
  return (
    <Card className="overflow-hidden">
      <div className="px-5 py-3 bg-slate-900 text-white flex items-center gap-2">
        <Icon name="visibility" className="text-[18px]" />
        <span className="text-sm font-semibold">What teachers see</span>
        <span className="ml-auto text-[11px] text-slate-300">{sections.length + 2} parts · {req} required</span>
      </div>
      <div className="p-5 bg-slate-50 flex flex-col gap-3 max-h-[70vh] overflow-y-auto">
        <div className="rounded-lg bg-white border border-slate-200 p-3 flex items-center gap-3">
          <span className="w-10 h-10 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center"><Icon name="calculate" className="text-[22px]" /></span>
          <div className="flex-1">
            <p className="text-sm font-semibold text-slate-900">Mathematics · JSS 2</p>
            <p className="text-xs text-slate-500">Week 3 · {dueRule === 'NONE' ? 'no due date' : dueRule === 'FRIDAY_BEFORE' ? 'due the Friday before' : 'due on Monday'}</p>
          </div>
        </div>
        <div className="rounded-lg bg-blue-50 border border-blue-100 px-3 py-2 text-xs text-blue-900"><b>Scheme of work, week 3:</b> Fractions</div>
        <div className="grid grid-cols-2 gap-2">
          <Fake label="Topic" required value="Fractions" />
          <Fake label="Sub-topic" />
        </div>
        {sections.map((x, i) => (
          <div key={i} className="rounded-lg bg-white border border-slate-200 p-3">
            <p className="text-xs font-semibold text-slate-700 flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold flex items-center justify-center">{i + 1}</span>
              {x.label || <span className="text-red-600 italic">No name yet</span>} {x.required && <span className="text-red-600">*</span>}
            </p>
            <div className={`mt-2 rounded-md border border-dashed border-slate-200 px-2 py-1.5 text-[11px] text-slate-400 ${x.code === 'PRESENTATION' ? 'h-14' : 'h-8'}`}>{x.hint ?? ''}</div>
          </div>
        ))}
      </div>
    </Card>
  )
}

function Fake({ label, value, required }: { label: string; value?: string; required?: boolean }) {
  return (
    <div className="rounded-lg bg-white border border-slate-200 p-2.5">
      <p className="text-[11px] font-semibold text-slate-700">{label} {required && <span className="text-red-600">*</span>}</p>
      <p className="text-xs text-slate-800 mt-0.5 h-4">{value ?? ''}</p>
    </div>
  )
}
