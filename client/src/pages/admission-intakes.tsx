// ============================================================================
// ADMISSIONS - INTAKES
// ============================================================================
// An intake is one admission round for a session, e.g. "2027/2028 First
// Intake": which tiers it covers, when it opens and closes, and optionally how
// many seats each class has. Passed applicants wait for a seat on a waiting
// list ranked by score; freed seats can be offered automatically.
// Applicants and entrance test papers belong to an intake.
// Data: /api/v1/admissions/intakes and /intakes/seats.
// ============================================================================

import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useAuth } from '@/store'
import { AdmissionsShell, Card, Dialog, EmptyState, FieldError, Icon, Pill, Req, btn, inputCls, labelCls } from '@/components/admissions/ui'
import { useApplications, useIntakeSeats, useIntakes, usePapers, useSaveIntake } from '@/hooks/use-admissions'
import { CLASS_LEVELS, SECTIONS, SECTION_LABEL, admissionsPermissions, errorText, fmtDate, type ClassSeats, type Intake } from '@/lib/admissions/meta'

const STATUS_CLS: Record<Intake['status'], string> = { DRAFT: 'bg-slate-200 text-slate-700', OPEN: 'bg-green-100 text-green-700', CLOSED: 'bg-slate-100 text-slate-500' }

export default function AdmissionIntakesPage() {
  const { data: intakes = [], isLoading, error } = useIntakes()
  const { data: applications = [] } = useApplications()
  const { data: papers = [] } = usePapers()
  const { data: seatData = [] } = useIntakeSeats()
  const navigate = useNavigate()
  const { user } = useAuth()
  const perms = admissionsPermissions(user?.roleName)
  const [editing, setEditing] = useState<Intake | null>(null)

  const year = new Date().getFullYear() + 1
  const blank = (): Intake => ({ id: '', name: '', session: `${year}/${year + 1}`, sections: [], opensOn: '', closesOn: '', status: 'DRAFT', seats: {}, autoOffer: false })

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
              <SeatTable classes={seatData.find((d) => d.intakeId === i.id)?.classes ?? []} autoOffer={i.autoOffer} />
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

/** Seats per class: taken / limit, free and waiting. Only classes with a limit or applicants are listed. */
function SeatTable({ classes, autoOffer }: { classes: ClassSeats[]; autoOffer: boolean }) {
  const limited = classes.filter((c) => c.seats !== null)
  if (limited.length === 0) {
    return <p className="text-xs text-slate-500">No seat limits: offers can be issued to every applicant who passes.</p>
  }
  return (
    <div className="rounded-lg ring-1 ring-slate-200 overflow-hidden">
      <table className="w-full text-xs">
        <thead>
          <tr className="text-left text-slate-500 uppercase tracking-wide bg-slate-50">
            <th className="px-3 py-2">Class</th>
            <th className="px-3 py-2">Seats taken</th>
            <th className="px-3 py-2 text-right">Free</th>
            <th className="px-3 py-2 text-right">Waiting</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {limited.map((c) => {
            const pct = c.seats ? Math.min(100, Math.round((c.taken / c.seats) * 100)) : 0
            return (
              <tr key={c.level}>
                <td className="px-3 py-2 font-semibold text-slate-900">{c.level}</td>
                <td className="px-3 py-2">
                  <div className="flex items-center gap-2">
                    <div className="h-1.5 w-20 rounded-full bg-slate-100 overflow-hidden">
                      <div className={`h-full ${pct >= 100 ? 'bg-amber-500' : 'bg-blue-600'}`} style={{ width: `${pct}%` }} />
                    </div>
                    <span className="tabular-nums text-slate-700">
                      {c.taken} / {c.seats}
                    </span>
                  </div>
                </td>
                <td className={`px-3 py-2 text-right tabular-nums font-semibold ${c.free === 0 ? 'text-amber-700' : 'text-slate-900'}`}>{c.free}</td>
                <td className="px-3 py-2 text-right tabular-nums text-slate-700">{c.waiting}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="px-3 py-2 text-[11px] text-slate-500 bg-slate-50 border-t border-slate-100 flex items-center gap-1.5">
        <Icon name={autoOffer ? 'bolt' : 'touch_app'} className="text-[14px]" />
        {autoOffer ? 'Freed seats are offered to the top of the waiting list automatically.' : 'Freed seats are offered by staff, in waiting-list order.'}
      </p>
    </div>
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
  const seats = i.seats ?? {}
  // Only seats for the tiers this intake accepts are kept
  const levels = i.sections.flatMap((sec) => CLASS_LEVELS[sec])
  const keptSeats = Object.fromEntries(Object.entries(seats).filter(([level]) => levels.includes(level)))
  if (Object.values(keptSeats).some((n) => !Number.isInteger(n) || n < 0 || n > 5000)) errors.seats = 'Seats must be whole numbers from 0 to 5000'
  const setSeat = (level: string, raw: string) => {
    const next = { ...seats }
    if (raw.trim() === '') delete next[level]
    else next[level] = Number(raw)
    set({ seats: next })
  }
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
                { id: id || undefined, input: { ...input, name: input.name.trim(), seats: keptSeats } },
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
      {i.sections.length > 0 && (
        <div>
          <label className={labelCls}>Seats per class (optional)</label>
          <p className="text-xs text-slate-500 mb-2">
            Leave a class blank for no limit. Accepted and enrolled applicants, and offers waiting for an answer, take a seat. When a class is full, applicants who
            pass wait on a list ranked by score.
          </p>
          <div className="flex flex-col gap-3">
            {SECTIONS.filter((sec) => i.sections.includes(sec)).map((sec) => (
              <div key={sec}>
                <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide mb-1.5">{SECTION_LABEL[sec]}</p>
                <div className="grid grid-cols-3 gap-2">
                  {CLASS_LEVELS[sec].map((level) => (
                    <label key={level} className="flex items-center gap-2 rounded-lg ring-1 ring-slate-200 px-2.5 py-1.5">
                      <span className="text-xs font-medium text-slate-700 flex-1 truncate">{level}</span>
                      <input
                        type="number"
                        min={0}
                        max={5000}
                        inputMode="numeric"
                        value={seats[level] ?? ''}
                        onChange={(e) => setSeat(level, e.target.value)}
                        placeholder="—"
                        className="w-16 px-2 py-1 rounded-md bg-slate-50 border border-slate-200 text-sm text-right tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
                        aria-label={`Seats for ${level}`}
                      />
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <FieldError msg={err('seats')} />
          <label className={`mt-3 flex items-start gap-3 p-3 rounded-lg ring-1 cursor-pointer ${i.autoOffer ? 'ring-blue-600 bg-blue-50/50' : 'ring-slate-200'}`}>
            <input type="checkbox" checked={i.autoOffer} onChange={(e) => set({ autoOffer: e.target.checked })} className="w-4 h-4 mt-0.5 accent-blue-600" />
            <span>
              <span className="block text-sm font-medium text-slate-900">Offer freed seats automatically</span>
              <span className="block text-xs text-slate-500">
                When an offer is declined, lapses or is withdrawn, the seat is offered to the top of the waiting list and the guardian is emailed straight away.
              </span>
            </span>
          </label>
        </div>
      )}
    </Dialog>
  )
}
