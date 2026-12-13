// ============================================================================
// ADMISSIONS - INTAKES
// ============================================================================
// An intake is one admission round for a session, e.g. "2027/2028 First
// Intake": which tiers it covers and when it opens and closes. Applicants and
// entrance test papers belong to an intake.
// Data: /api/v1/admissions/intakes.
// ============================================================================

import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useAuth } from '@/store'
import { AdmissionsShell, Card, Dialog, EmptyState, FieldError, Icon, Pill, Req, btn, inputCls, labelCls } from '@/components/admissions/ui'
import { useApplications, useIntakes, usePapers, useSaveIntake } from '@/hooks/use-admissions'
import { SECTIONS, SECTION_LABEL, admissionsPermissions, errorText, fmtDate, type Intake } from '@/lib/admissions/meta'

const STATUS_CLS: Record<Intake['status'], string> = { DRAFT: 'bg-slate-200 text-slate-700', OPEN: 'bg-green-100 text-green-700', CLOSED: 'bg-slate-100 text-slate-500' }

export default function AdmissionIntakesPage() {
  const { data: intakes = [], isLoading, error } = useIntakes()
  const { data: applications = [] } = useApplications()
  const { data: papers = [] } = usePapers()
  const navigate = useNavigate()
  const { user } = useAuth()
  const perms = admissionsPermissions(user?.roleName)
  const [editing, setEditing] = useState<Intake | null>(null)

  const year = new Date().getFullYear() + 1
  const blank = (): Intake => ({ id: '', name: '', session: `${year}/${year + 1}`, sections: [], opensOn: '', closesOn: '', status: 'DRAFT' })

  return (
    <AdmissionsShell
      title="Intakes"
      subtitle="Each intake is one admission round: the session it is for, the tiers it accepts and when applications open and close."
      crumbs={[{ label: 'Admissions', to: '/admissions-enrollment' }, { label: 'Intakes' }]}
      actions={
        perms.canManage && (
          <button type="button" className={btn.primary} onClick={() => setEditing(blank())}>
            <Icon name="add" className="text-[18px]" />
            New intake
          </button>
        )
      }
    >
      {(isLoading || error || intakes.length === 0) && (
        <Card>
          <EmptyState
            icon={error ? 'error' : 'event_note'}
            title={error ? 'Could not load intakes' : isLoading ? 'Loading intakes…' : 'No intakes yet'}
            body={error ? errorText(error) : isLoading ? undefined : 'Create an intake to start registering applicants.'}
          />
        </Card>
      )}
      <div className="grid md:grid-cols-2 gap-4">
        {intakes.map((i) => {
          const apps = applications.filter((a) => a.intakeId === i.id)
          const intakePapers = papers.filter((p) => p.intakeId === i.id)
          return (
            <Card key={i.id} className="p-5 flex flex-col gap-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-slate-500">{i.session} session</p>
                  <h2 className="text-lg font-bold text-slate-900">{i.name}</h2>
                </div>
                <Pill cls={STATUS_CLS[i.status]}>{i.status === 'OPEN' ? 'Open' : i.status === 'CLOSED' ? 'Closed' : 'Draft'}</Pill>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {i.sections.map((s) => (
                  <Pill key={s} cls="bg-blue-50 text-blue-700">
                    {SECTION_LABEL[s]}
                  </Pill>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-3 text-sm">
                <div>
                  <p className="text-xs text-slate-500">Applications</p>
                  <p className="font-semibold text-slate-900">
                    {fmtDate(i.opensOn)} – {fmtDate(i.closesOn)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Applicants</p>
                  <p className="font-semibold text-slate-900">{apps.length}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Test papers</p>
                  <p className="font-semibold text-slate-900">{intakePapers.length}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 pt-3 border-t border-slate-100">
                <button type="button" className={btn.ghost} onClick={() => navigate('/admissions-enrollment')}>
                  <Icon name="groups" className="text-[18px]" />
                  Applicants
                </button>
                <button type="button" className={btn.ghost} onClick={() => navigate('/admissions/tests')}>
                  <Icon name="quiz" className="text-[18px]" />
                  Test papers
                </button>
                {perms.canManage && (
                  <button type="button" className={`${btn.ghost} ml-auto`} onClick={() => setEditing(i)}>
                    <Icon name="edit" className="text-[18px]" />
                    Edit
                  </button>
                )}
              </div>
            </Card>
          )
        })}
      </div>
      {editing && <IntakeDialog intake={editing} isNew={!editing.id} onClose={() => setEditing(null)} />}
    </AdmissionsShell>
  )
}

function IntakeDialog({ intake, isNew, onClose }: { intake: Intake; isNew: boolean; onClose: () => void }) {
  const [i, setI] = useState<Intake>(intake)
  const [tried, setTried] = useState(false)
  const set = (p: Partial<Intake>) => setI((x) => ({ ...x, ...p }))
  const save = useSaveIntake()
  const errors: Record<string, string> = {}
  if (!i.name.trim()) errors.name = 'Enter a name'
  const years = i.session.split('/').map(Number)
  if (!/^\d{4}\/\d{4}$/.test(i.session)) errors.session = 'Use the format 2027/2028'
  else if (years[1] !== years[0] + 1) errors.session = 'Use two consecutive years, e.g. 2027/2028'
  if (i.sections.length === 0) errors.sections = 'Pick at least one tier'
  if (!i.opensOn) errors.opens = 'Enter the opening date'
  if (!i.closesOn) errors.closes = 'Enter the closing date'
  else if (i.opensOn && i.closesOn < i.opensOn) errors.closes = 'Closing date must be after the opening date'
  const err = (k: string) => (tried ? errors[k] : undefined)

  return (
    <Dialog
      title={isNew ? 'New intake' : 'Edit intake'}
      icon="event_note"
      onClose={onClose}
      footer={
        <>
          <button type="button" className={btn.secondary} onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className={btn.primary}
            disabled={save.isPending}
            onClick={() => {
              setTried(true)
              if (Object.keys(errors).length) return
              const { id, ...input } = i
              save.mutate(
                { id: id || undefined, input: { ...input, name: input.name.trim() } },
                {
                  onSuccess: () => {
                    toast.success(isNew ? 'Intake created' : 'Intake updated')
                    onClose()
                  },
                  onError: (e) => toast.error(errorText(e, 'Could not save the intake')),
                },
              )
            }}
          >
            {save.isPending ? 'Saving…' : 'Save intake'}
          </button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <label className={labelCls}>
            Name <Req />
          </label>
          <input value={i.name} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. 2027/2028 First Intake" className={inputCls} />
          <FieldError msg={err('name')} />
        </div>
        <div>
          <label className={labelCls}>
            Session <Req />
          </label>
          <input value={i.session} onChange={(e) => set({ session: e.target.value })} className={inputCls} />
          <FieldError msg={err('session')} />
        </div>
        <div>
          <label className={labelCls}>Status</label>
          <select value={i.status} onChange={(e) => set({ status: e.target.value as Intake['status'] })} className={inputCls}>
            <option value="DRAFT">Draft (not accepting)</option>
            <option value="OPEN">Open</option>
            <option value="CLOSED">Closed</option>
          </select>
        </div>
        <div>
          <label className={labelCls}>
            Opens <Req />
          </label>
          <input type="date" value={i.opensOn} onChange={(e) => set({ opensOn: e.target.value })} className={inputCls} />
          <FieldError msg={err('opens')} />
        </div>
        <div>
          <label className={labelCls}>
            Closes <Req />
          </label>
          <input type="date" value={i.closesOn} min={i.opensOn || undefined} onChange={(e) => set({ closesOn: e.target.value })} className={inputCls} />
          <FieldError msg={err('closes')} />
        </div>
      </div>
      <div>
        <label className={labelCls}>
          Tiers accepted <Req />
        </label>
        <div className="grid grid-cols-2 gap-2">
          {SECTIONS.map((s) => (
            <label key={s} className={`flex items-center gap-2 p-2.5 rounded-lg ring-1 cursor-pointer ${i.sections.includes(s) ? 'ring-blue-600 bg-blue-50/50' : 'ring-slate-200'}`}>
              <input
                type="checkbox"
                checked={i.sections.includes(s)}
                onChange={(e) => set({ sections: e.target.checked ? [...i.sections, s] : i.sections.filter((x) => x !== s) })}
                className="w-4 h-4 accent-blue-600"
              />
              <span className="text-sm font-medium">{SECTION_LABEL[s]}</span>
            </label>
          ))}
        </div>
        <FieldError msg={err('sections')} />
      </div>
    </Dialog>
  )
}
