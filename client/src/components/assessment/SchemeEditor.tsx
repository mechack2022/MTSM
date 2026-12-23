// ============================================================================
// ASSESSMENT SCHEME EDITOR
// ============================================================================
// One section's rules: the score components (adding up to 100), the grades,
// the pass mark, and for Early Years the choice of descriptive ratings.
// Used by the Tenant Admin (the group's version) and the School Admin (the
// school's own). The same checks as the server run while editing.
// ============================================================================

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Card, btn, inputCls } from '@/components/admissions/ui'
import { Icon } from '@/components/subjects/ui'
import { problems, type AssessmentMode, type Band, type Component, type RatingLevel, type Scheme, type SchemeRequest } from '@/lib/assessment/types'

interface Draft {
  mode: AssessmentMode
  passMark: number
  components: Component[]
  bands: Band[]
  ratingLevels: RatingLevel[]
}

const draftOf = (s: Scheme): Draft => ({
  mode: s.mode,
  passMark: s.passMark,
  components: s.components.map((c) => ({ ...c })),
  bands: [...s.bands].sort((a, b) => b.min - a.min).map((b) => ({ ...b })),
  ratingLevels: s.ratingLevels.map((l) => ({ ...l })),
})

const num = (v: string) => (v === '' ? 0 : Math.max(0, Math.min(100, Math.round(Number(v) || 0))))
const small = `${inputCls} py-1.5 text-sm`

export function SchemeEditor(props: {
  scheme: Scheme
  editable: boolean
  busy: boolean
  onSave: (body: SchemeRequest) => void
  /** Shown above the save bar, e.g. the lock switch or "Use the group's" */
  extra?: ReactNode
  saveLabel?: string
}) {
  const { scheme, editable } = props
  const key = JSON.stringify(scheme)
  const [d, setD] = useState<Draft>(() => draftOf(scheme))
  useEffect(() => setD(draftOf(scheme)), [key]) // eslint-disable-line react-hooks/exhaustive-deps

  const base = useMemo(() => JSON.stringify(draftOf(scheme)), [key]) // eslint-disable-line react-hooks/exhaustive-deps
  const dirty = JSON.stringify(d) !== base
  const issues = problems(d)
  const total = d.components.reduce((n, c) => n + (Number(c.maxScore) || 0), 0)

  const setComponent = (i: number, c: Partial<Component>) => setD({ ...d, components: d.components.map((x, j) => (j === i ? { ...x, ...c } : x)) })
  const setBand = (i: number, b: Partial<Band>) => setD({ ...d, bands: d.bands.map((x, j) => (j === i ? { ...x, ...b } : x)) })
  const setLevel = (i: number, l: Partial<RatingLevel>) => setD({ ...d, ratingLevels: d.ratingLevels.map((x, j) => (j === i ? { ...x, ...l } : x)) })

  const save = () =>
    props.onSave({
      mode: d.mode,
      passMark: d.passMark,
      components: d.components.map((c) => ({ ...c, name: c.name.trim() })),
      bands: d.bands.map((b) => ({ ...b, grade: b.grade.trim(), remark: b.remark.trim() })),
      ratingLevels: d.ratingLevels.map((l) => ({ ...l, label: l.label.trim(), description: l.description?.trim() || null })),
    })

  return (
    <div className="flex flex-col gap-4">
      {scheme.ratingsAllowed && (
        <Card className="p-5">
          <h3 className="text-sm font-bold text-slate-900">How {scheme.sectionLabel} is assessed</h3>
          <div className="mt-3 grid sm:grid-cols-2 gap-3">
            {([
              ['RATINGS', 'Descriptive ratings', 'A rating for each learning area (e.g. Developing, Secure) and a teacher comment. No scores or grades.'],
              ['SCORES', 'Scores and grades', 'CA and exam scores out of 100 and a grade, like Primary.'],
            ] as const).map(([mode, title, body]) => (
              <label key={mode} className={`rounded-lg p-3 ring-1 flex gap-3 ${d.mode === mode ? 'ring-blue-500 bg-blue-50/50' : 'ring-slate-200'} ${editable ? 'cursor-pointer' : ''}`}>
                <input type="radio" name={`mode-${scheme.section}`} className="mt-1" checked={d.mode === mode} disabled={!editable} onChange={() => setD({ ...d, mode })} />
                <span>
                  <span className="block text-sm font-semibold text-slate-900">{title}</span>
                  <span className="block text-xs text-slate-600 mt-0.5">{body}</span>
                </span>
              </label>
            ))}
          </div>
        </Card>
      )}

      {d.mode === 'RATINGS' ? (
        <Card className="p-5">
          <h3 className="text-sm font-bold text-slate-900">Rating levels</h3>
          <p className="text-xs text-slate-600 mt-0.5">From the lowest to the highest. Teachers pick one for each learning area.</p>
          <div className="mt-3 flex flex-col gap-2">
            {d.ratingLevels.map((l, i) => (
              <div key={i} className="grid grid-cols-[2rem_minmax(0,12rem)_minmax(0,1fr)_2.5rem] gap-2 items-center">
                <span className="text-xs font-bold text-slate-400 text-center">{i + 1}</span>
                <input aria-label={`Rating ${i + 1} name`} className={small} value={l.label} disabled={!editable} maxLength={30} onChange={(e) => setLevel(i, { label: e.target.value })} />
                <input aria-label={`Rating ${i + 1} meaning`} className={small} value={l.description ?? ''} disabled={!editable} maxLength={120} placeholder="What it means" onChange={(e) => setLevel(i, { description: e.target.value })} />
                {editable && d.ratingLevels.length > 2 && (
                  <button type="button" className={btn.ghost} aria-label={`Remove ${l.label || 'rating'}`} onClick={() => setD({ ...d, ratingLevels: d.ratingLevels.filter((_, j) => j !== i) })}>
                    <Icon name="close" className="text-[16px]" />
                  </button>
                )}
              </div>
            ))}
          </div>
          {editable && d.ratingLevels.length < 6 && (
            <button type="button" className={`${btn.ghost} mt-2`} onClick={() => setD({ ...d, ratingLevels: [...d.ratingLevels, { code: null, label: '', description: '' }] })}>
              <Icon name="add" className="text-[16px]" /> Add a level
            </button>
          )}
        </Card>
      ) : (
        <div className="grid lg:grid-cols-2 gap-4 items-start">
          <Card className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Assessments each term</h3>
                <p className="text-xs text-slate-600 mt-0.5">Each is marked out of its own total. Together they make 100.</p>
              </div>
              <span className={`text-xs font-bold px-2 py-1 rounded-md ${total === 100 ? 'bg-teal-50 text-teal-800' : 'bg-amber-50 text-amber-800'}`}>
                {total} / 100
              </span>
            </div>
            <div className="mt-3 flex flex-col gap-2">
              <div className="grid grid-cols-[minmax(0,1fr)_6rem_2.5rem] gap-2 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                <span>Name</span><span>Out of</span><span />
              </div>
              {d.components.map((c, i) => (
                <div key={i} className="grid grid-cols-[minmax(0,1fr)_6rem_2.5rem] gap-2 items-center">
                  <input aria-label={`Assessment ${i + 1} name`} className={small} value={c.name} disabled={!editable} maxLength={40} onChange={(e) => setComponent(i, { name: e.target.value })} />
                  <input aria-label={`${c.name || 'Assessment'} marked out of`} type="number" min={1} max={100} className={small} value={c.maxScore} disabled={!editable} onChange={(e) => setComponent(i, { maxScore: num(e.target.value) })} />
                  {editable && d.components.length > 1 && (
                    <button type="button" className={btn.ghost} aria-label={`Remove ${c.name || 'assessment'}`} onClick={() => setD({ ...d, components: d.components.filter((_, j) => j !== i) })}>
                      <Icon name="close" className="text-[16px]" />
                    </button>
                  )}
                </div>
              ))}
            </div>
            {editable && d.components.length < 6 && (
              <button type="button" className={`${btn.ghost} mt-2`} onClick={() => setD({ ...d, components: [...d.components, { code: null, name: '', maxScore: 10 }] })}>
                <Icon name="add" className="text-[16px]" /> Add an assessment
              </button>
            )}
            <div className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-[minmax(0,1fr)_6rem] gap-2 items-center">
              <label htmlFor={`pass-${scheme.section}`} className="text-sm text-slate-700">
                <span className="font-semibold text-slate-900">Pass mark</span>
                <span className="block text-xs text-slate-500">A learner passes a subject at this total or above.</span>
              </label>
              <input id={`pass-${scheme.section}`} type="number" min={1} max={100} className={small} value={d.passMark} disabled={!editable} onChange={(e) => setD({ ...d, passMark: num(e.target.value) })} />
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="text-sm font-bold text-slate-900">Grades</h3>
            <p className="text-xs text-slate-600 mt-0.5">From the total out of 100. Every mark from 0 to 100 needs one grade.</p>
            <div className="mt-3 flex flex-col gap-2">
              <div className="grid grid-cols-[4rem_4.5rem_4.5rem_minmax(0,1fr)_2.5rem] gap-2 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                <span>Grade</span><span>From</span><span>To</span><span>Remark</span><span />
              </div>
              {d.bands.map((b, i) => (
                <div key={i} className={`grid grid-cols-[4rem_4.5rem_4.5rem_minmax(0,1fr)_2.5rem] gap-2 items-center`}>
                  <input aria-label={`Grade ${i + 1}`} className={`${small} font-semibold`} value={b.grade} disabled={!editable} maxLength={5} onChange={(e) => setBand(i, { grade: e.target.value.toUpperCase() })} />
                  <input aria-label={`${b.grade || 'Grade'} from`} type="number" min={0} max={100} className={small} value={b.min} disabled={!editable} onChange={(e) => setBand(i, { min: num(e.target.value) })} />
                  <input aria-label={`${b.grade || 'Grade'} to`} type="number" min={0} max={100} className={small} value={b.max} disabled={!editable} onChange={(e) => setBand(i, { max: num(e.target.value) })} />
                  <input aria-label={`${b.grade || 'Grade'} remark`} className={small} value={b.remark} disabled={!editable} maxLength={40} onChange={(e) => setBand(i, { remark: e.target.value })} />
                  {editable && d.bands.length > 2 && (
                    <button type="button" className={btn.ghost} aria-label={`Remove grade ${b.grade}`} onClick={() => setD({ ...d, bands: d.bands.filter((_, j) => j !== i) })}>
                      <Icon name="close" className="text-[16px]" />
                    </button>
                  )}
                </div>
              ))}
            </div>
            {editable && (
              <button type="button" className={`${btn.ghost} mt-2`} onClick={() => setD({ ...d, bands: [...d.bands, { grade: '', min: 0, max: 0, remark: '' }] })}>
                <Icon name="add" className="text-[16px]" /> Add a grade
              </button>
            )}
          </Card>
        </div>
      )}

      {(props.extra || editable) && (
        <Card className="p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex-1 min-w-[240px]">
            {editable && dirty && issues.length > 0 ? (
              <ul className="text-xs text-amber-800 space-y-0.5">
                {issues.slice(0, 3).map((x) => (
                  <li key={x} className="flex items-start gap-1"><Icon name="warning" className="text-[14px] mt-px" /> {x}</li>
                ))}
              </ul>
            ) : (
              props.extra
            )}
          </div>
          {editable && (
            <div className="flex gap-2">
              <button type="button" className={btn.secondary} disabled={!dirty || props.busy} onClick={() => setD(draftOf(scheme))}>Discard</button>
              <button type="button" className={btn.primary} disabled={!dirty || issues.length > 0 || props.busy} onClick={save}>
                <Icon name="save" className="text-[18px]" /> {props.busy ? 'Saving…' : props.saveLabel ?? 'Save'}
              </button>
            </div>
          )}
        </Card>
      )}
    </div>
  )
}
