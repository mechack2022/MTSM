// ============================================================================
// TENANT CONFIG - DEFAULT ADMISSION PIPELINE
// ============================================================================
// The Tenant Admin designs the admission stages every school inherits.
// Entrance test, offer and placement are always on; other stages can be
// renamed, reordered, switched off or added. Each stage can message the
// guardian when an applicant reaches it (guardians have no account yet).
// Schools inherit or customise through the shared inheritance panel.
// Data: /api/v1/admission-pipeline (each publish is a new version; applicants
// already in progress keep the version they started on).
// ============================================================================

import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { TenantAdminSidebar } from '@/components/layout/TenantAdminSidebar'
import { PageHeader } from '@/components/layout/PageHeader'
import { PageFooter } from '@/components/layout/PageFooter'
import { InheritancePanel } from '@/components/config-inheritance/ConfigInheritance'
import { admissionPipelineSnapshot, inheritanceActions } from '@/components/config-inheritance/store'
import { Card, CardHeader, Dialog, Icon, Pill, StageStepper, btn, inputCls, labelCls } from '@/components/admissions/ui'
import { usePipelineVersions, usePublishPipeline } from '@/hooks/use-admissions'
import {
  LOCKED_STAGE_TYPES,
  STAGE_TYPE_META,
  errorText,
  fmtDateTime,
  type PipelineStage,
  type StageType,
} from '@/lib/admissions/meta'

const ADDABLE: StageType[] = ['DOCUMENT_REVIEW', 'INTERVIEW', 'PAYMENT', 'CUSTOM']

/** Order rules every pipeline must satisfy. Returns problems, empty when valid. */
function pipelineProblems(stages: PipelineStage[]): string[] {
  const active = stages.filter((s) => s.active)
  const pos = (t: StageType) => active.findIndex((s) => s.type === t)
  const out: string[] = []
  for (const t of LOCKED_STAGE_TYPES) if (pos(t) < 0) out.push(`${STAGE_TYPE_META[t].label} must stay on.`)
  if (pos('ENTRANCE_TEST') > pos('OFFER')) out.push('The entrance test must come before the admission offer.')
  if (active[active.length - 1]?.type !== 'PLACEMENT') out.push('Placement & enrolment must be the last stage.')
  if (stages.some((s) => !s.name.trim())) out.push('Every stage needs a name.')
  const pay = active.filter((s) => s.type === 'PAYMENT')
  if (pay.some((p) => active.indexOf(p) < pos('OFFER'))) out.push('Payment stages must come after the admission offer.')
  return out
}

export default function TenantConfigAdmissionPipelinePage() {
  const { data: versions, isLoading, error } = usePipelineVersions()
  const publishMutation = usePublishPipeline()
  const published = versions?.[0]
  const [draft, setDraft] = useState<PipelineStage[]>([])
  // Start editing from the published version (again after each publish)
  useEffect(() => {
    if (published) setDraft(published.stages)
  }, [published])
  const dirty = !!published && JSON.stringify(draft) !== JSON.stringify(published.stages)
  const problems = pipelineProblems(draft)
  const [openId, setOpenId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [note, setNote] = useState('')

  const update = (id: string, patch: Partial<PipelineStage>) => setDraft(draft.map((s) => (s.id === id ? { ...s, ...patch } : s)))
  const move = (i: number, d: -1 | 1) => {
    const j = i + d
    if (j < 0 || j >= draft.length) return
    const next = [...draft]
    ;[next[i], next[j]] = [next[j], next[i]]
    setDraft(next)
  }
  const remove = (id: string) => setDraft(draft.filter((s) => s.id !== id))
  const add = (type: StageType) => {
    const stage: PipelineStage = {
      id: `stg-${Math.random().toString(36).slice(2, 8)}`,
      name: type === 'CUSTOM' ? 'New step' : STAGE_TYPE_META[type].label,
      type,
      active: true,
      notifyGuardian: false,
      message: '{child} has moved to the next admission step at {school}.',
    }
    // New stages go just before placement, which stays last
    const placeAt = draft.findIndex((s) => s.type === 'PLACEMENT')
    const next = [...draft]
    next.splice(placeAt < 0 ? next.length : placeAt, 0, stage)
    setDraft(next)
    setAdding(false)
    setOpenId(stage.id)
  }

  const publish = () => {
    const text = note.trim() || 'Pipeline updated'
    publishMutation.mutate(
      { stages: draft, note: text },
      {
        onSuccess: (v) => {
          // Keep the settings overview / inheritance panel in step
          inheritanceActions.publish('admission-pipeline', admissionPipelineSnapshot(draft.filter((s) => s.active).map((s) => s.name)), text)
          setPublishing(false)
          setNote('')
          toast.success(`Version ${v.version} published. New applications follow it; applicants already in progress keep their version.`)
        },
        onError: (e) => toast.error(errorText(e, 'Could not publish the pipeline')),
      },
    )
  }

  if (isLoading || error || !published) {
    return (
      <div className="min-h-screen bg-slate-50">
        <TenantAdminSidebar />
        <div className="pl-72 pt-16">
          <PageHeader />
          <main className="px-8 py-16 text-center text-sm text-slate-500">
            {error ? errorText(error, 'Could not load the admission pipeline.') : 'Loading admission pipeline…'}
          </main>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <TenantAdminSidebar />
      <div className="pl-72 pt-16">
        <PageHeader />
        <main className="px-8 py-8">
          <div className="max-w-6xl mx-auto flex flex-col gap-6">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div>
                <span className="text-[11px] font-bold tracking-widest uppercase text-blue-700">Tenant Settings</span>
                <h1 className="text-3xl font-bold tracking-tight text-slate-900 mt-1">Admission Pipeline</h1>
                <p className="text-sm text-slate-600 mt-1 max-w-2xl">
                  The steps every applicant goes through, from application to enrolment. Your schools inherit this pipeline unless you allow them to customise it.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {dirty && (
                  <button type="button" className={btn.secondary} onClick={() => setDraft(published.stages)}>
                    Discard changes
                  </button>
                )}
                <button type="button" className={btn.primary} disabled={!dirty || problems.length > 0} onClick={() => setPublishing(true)}>
                  <Icon name="publish" className="text-[18px]" />
                  Publish to schools
                </button>
              </div>
            </div>

            <InheritancePanel moduleKey="admission-pipeline" />

            <Card>
              <CardHeader
                icon="conversion_path"
                title="Applicant journey"
                subtitle={`Published version ${published.version} · ${fmtDateTime(published.publishedAt)} by ${published.publishedByName ?? 'System'}`}
                right={dirty ? <Pill cls="bg-amber-100 text-amber-800">Unpublished changes</Pill> : <Pill cls="bg-green-100 text-green-700">Up to date</Pill>}
              />
              <div className="px-5 py-6">
                <StageStepper stages={draft.filter((s) => s.active)} currentId="__none__" />
              </div>
            </Card>

            {problems.length > 0 && (
              <div className="px-4 py-3 rounded-lg bg-red-50 text-red-800 ring-1 ring-red-200 text-sm">
                <p className="font-semibold flex items-center gap-1.5">
                  <Icon name="error" className="text-[18px]" />
                  Fix these before publishing
                </p>
                <ul className="list-disc ml-7 mt-1 text-xs space-y-0.5">
                  {problems.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              </div>
            )}

            <Card>
              <CardHeader
                icon="list_alt"
                title="Stages"
                subtitle="Order, names and guardian messages. Locked stages cannot be switched off."
                right={
                  <button type="button" className={btn.ghost} onClick={() => setAdding(true)}>
                    <Icon name="add" className="text-[18px]" />
                    Add stage
                  </button>
                }
              />
              <ul className="divide-y divide-slate-100">
                {draft.map((s, i) => {
                  const locked = LOCKED_STAGE_TYPES.includes(s.type)
                  const open = openId === s.id
                  return (
                    <li key={s.id} className={`px-5 py-4 ${s.active ? '' : 'bg-slate-50/70'}`}>
                      <div className="flex items-center gap-3">
                        <div className="flex flex-col">
                          <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)} className="text-slate-400 hover:text-slate-800 disabled:opacity-30">
                            <Icon name="keyboard_arrow_up" className="text-[20px]" />
                          </button>
                          <button type="button" aria-label="Move down" disabled={i === draft.length - 1} onClick={() => move(i, 1)} className="text-slate-400 hover:text-slate-800 disabled:opacity-30">
                            <Icon name="keyboard_arrow_down" className="text-[20px]" />
                          </button>
                        </div>
                        <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${s.active ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-400'}`}>
                          <Icon name={STAGE_TYPE_META[s.type].icon} className="text-[20px]" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <input
                            value={s.name}
                            onChange={(e) => update(s.id, { name: e.target.value })}
                            aria-label="Stage name"
                            className={`w-full bg-transparent font-semibold text-sm focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-600/30 rounded px-1 -ml-1 ${s.active ? 'text-slate-900' : 'text-slate-500'}`}
                          />
                          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                            <span className="text-xs text-slate-500">{STAGE_TYPE_META[s.type].label}</span>
                            {locked && (
                              <Pill cls="bg-slate-100 text-slate-600">
                                <Icon name="lock" className="text-[12px]" />
                                Always on
                              </Pill>
                            )}
                            {s.notifyGuardian && s.active && (
                              <Pill cls="bg-teal-50 text-teal-700">
                                <Icon name="mail" className="text-[12px]" />
                                Messages guardian
                              </Pill>
                            )}
                          </div>
                        </div>
                        <label className={`flex items-center gap-2 text-xs font-semibold ${locked ? 'text-slate-400' : 'text-slate-700 cursor-pointer'}`}>
                          <input type="checkbox" checked={s.active} disabled={locked} onChange={(e) => update(s.id, { active: e.target.checked })} className="w-4 h-4 accent-blue-600" />
                          On
                        </label>
                        <button type="button" className={btn.ghost} onClick={() => setOpenId(open ? null : s.id)}>
                          <Icon name={open ? 'expand_less' : 'tune'} className="text-[18px]" />
                          {open ? 'Close' : 'Settings'}
                        </button>
                        {!locked && (
                          <button type="button" aria-label="Remove stage" className="w-8 h-8 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center" onClick={() => remove(s.id)}>
                            <Icon name="delete" className="text-[18px]" />
                          </button>
                        )}
                      </div>
                      {open && (
                        <div className="mt-4 ml-[4.5rem] grid gap-4 md:grid-cols-[1fr_260px]">
                          <div>
                            <label className={labelCls}>Message to guardian when an applicant reaches this stage</label>
                            <textarea
                              rows={3}
                              value={s.message}
                              onChange={(e) => update(s.id, { message: e.target.value })}
                              disabled={!s.notifyGuardian}
                              className={inputCls}
                            />
                            <p className="text-xs text-slate-500 mt-1">
                              Use <code className="px-1 bg-slate-100 rounded">{'{child}'}</code> for the applicant's first name and{' '}
                              <code className="px-1 bg-slate-100 rounded">{'{school}'}</code> for the school. Sent by email; SMS will follow once a provider is set up.
                            </p>
                          </div>
                          <div className="flex flex-col gap-3">
                            <label className="flex items-start gap-2 text-sm cursor-pointer">
                              <input type="checkbox" checked={s.notifyGuardian} onChange={(e) => update(s.id, { notifyGuardian: e.target.checked })} className="w-4 h-4 mt-0.5 accent-blue-600" />
                              <span>
                                <span className="font-semibold text-slate-900">Message the guardian</span>
                                <span className="block text-xs text-slate-500">Guardians have no portal account until enrolment, so this is how they hear about progress.</span>
                              </span>
                            </label>
                            <p className="text-xs text-slate-500 bg-slate-50 rounded-lg p-3">{STAGE_TYPE_META[s.type].hint}</p>
                          </div>
                        </div>
                      )}
                    </li>
                  )
                })}
                <li className="px-5 py-4 flex items-center gap-3 bg-green-50/50">
                  <div className="w-6" />
                  <div className="w-10 h-10 rounded-lg bg-green-100 text-green-700 flex items-center justify-center">
                    <Icon name="school" className="text-[20px]" />
                  </div>
                  <div>
                    <p className="font-semibold text-sm text-slate-900">Enrolled</p>
                    <p className="text-xs text-slate-500">Final state. The learner record and guardian portal account are created here.</p>
                  </div>
                </li>
              </ul>
            </Card>

            <Card>
              <CardHeader icon="history" title="Published versions" />
              <ul className="divide-y divide-slate-100">
                {(versions ?? []).map((v) => (
                  <li key={v.version} className="px-5 py-3 flex items-start justify-between gap-4 text-sm">
                    <div>
                      <p className="font-semibold text-slate-900">
                        Version {v.version} · <span className="font-normal text-slate-600">{v.note ?? '—'}</span>
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">{v.stages.filter((s) => s.active).map((s) => s.name).join(' → ')} → Enrolled</p>
                    </div>
                    <span className="text-xs text-slate-500 whitespace-nowrap">
                      {fmtDateTime(v.publishedAt)} · {v.publishedByName ?? 'System'}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </main>
        <PageFooter />
      </div>

      {adding && (
        <Dialog
          title="Add a stage"
          icon="add_circle"
          onClose={() => setAdding(false)}
          footer={
            <button type="button" className={btn.secondary} onClick={() => setAdding(false)}>
              Cancel
            </button>
          }
        >
          <p>New stages are placed just before Placement & enrolment. You can move them afterwards.</p>
          <div className="grid gap-2">
            {ADDABLE.map((t) => (
              <button key={t} type="button" onClick={() => add(t)} className="flex items-start gap-3 p-3 rounded-lg ring-1 ring-slate-200 hover:ring-blue-600 hover:bg-blue-50/50 text-left">
                <Icon name={STAGE_TYPE_META[t].icon} className="text-[22px] text-blue-700" />
                <span>
                  <span className="block font-semibold text-slate-900">{STAGE_TYPE_META[t].label}</span>
                  <span className="block text-xs text-slate-500">{STAGE_TYPE_META[t].hint}</span>
                </span>
              </button>
            ))}
          </div>
        </Dialog>
      )}

      {publishing && (
        <Dialog
          title="Publish admission pipeline"
          icon="publish"
          onClose={() => setPublishing(false)}
          footer={
            <>
              <button type="button" className={btn.secondary} onClick={() => setPublishing(false)}>
                Cancel
              </button>
              <button type="button" className={btn.primary} onClick={publish} disabled={publishMutation.isPending}>
                {publishMutation.isPending ? 'Publishing…' : `Publish version ${published.version + 1}`}
              </button>
            </>
          }
        >
          <p>
            Every school uses the new stages for applications registered from now on. Applicants already in progress keep the version they started on, so
            nobody is stranded on a stage that no longer exists.
          </p>
          <div>
            <label className={labelCls}>What changed?</label>
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Added an interview stage after the entrance test" className={inputCls} />
          </div>
        </Dialog>
      )}
    </div>
  )
}
