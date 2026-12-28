// ============================================================================
// EDIT A CLASS ARM: name, capacity, room and class teacher, in one dialog
// ============================================================================
// Opened from an arm's card (Edit, or "Assign class teacher" when it has none),
// so it works the same on any screen size. Saves through PUT /class-arms/{id}.
// ============================================================================

import { useState } from 'react'
import { Dialog, Icon, btn, inputCls, labelCls } from '@/components/admissions/ui'
import { useUpdateClassArm } from '@/hooks/use-class-arms'
import { formatPersonName } from '@/lib/format-name'
import type { ArmName, ClassArm, EligibleLead } from '@/types/class-arm'

const titleCase = (v: string) =>
  v
    .replace(/_/g, ' ')
    .split(' ')
    .map((w) => w.charAt(0) + w.slice(1).toLowerCase())
    .join(' ')

export function EditArmDialog(props: {
  arm: ClassArm
  armNames: ArmName[]
  staff: EligibleLead[]
  staffLabel: string
  /** The tier's guidance, e.g. 35 for Junior Secondary. */
  standardCapacity: number
  /** Start with the class teacher picker in view (opened from "Assign class teacher"). */
  focusTeacher?: boolean
  onClose: () => void
}) {
  const { arm, armNames, staff, staffLabel, standardCapacity, onClose } = props
  const update = useUpdateClassArm()
  const [armName, setArmName] = useState<ArmName>(arm.armName)
  const [capacity, setCapacity] = useState(String(arm.capacity))
  const [room, setRoom] = useState(arm.room ?? '')
  const [lead, setLead] = useState(arm.leadCaregiverId ?? '')

  const free = staff.filter((s) => !s.leadsArmId || s.leadsArmId === arm.id)
  const busy = staff.filter((s) => s.leadsArmId && s.leadsArmId !== arm.id)
  const picked = staff.find((s) => s.id === lead)
  const cap = Number(capacity)
  const capProblem = !/^\d+$/.test(capacity) || cap < 1 || cap > 60
    ? 'Between 1 and 60 learners'
    : cap < arm.currentEnrollment
    ? `It already has ${arm.currentEnrollment} learner${arm.currentEnrollment === 1 ? '' : 's'}`
    : null
  const removing = !lead && !!arm.leadCaregiverId
  const names = armNames.includes(arm.armName) ? armNames : [arm.armName, ...armNames]

  const label = (s: EligibleLead) =>
    `${formatPersonName(s.fullName)}${s.primaryRoleDisplay ? ` (${s.primaryRoleDisplay})` : ''}${s.onLeave ? ' · on leave' : ''}${
      s.signedIn ? '' : " · hasn't signed in yet"
    }`

  const save = () =>
    update.mutate(
      {
        id: arm.id,
        data: {
          armName,
          capacity: cap,
          room: room.trim(),
          leadCaregiverId: lead || null,
          removeLeadCaregiver: removing,
        },
      },
      { onSuccess: onClose },
    )

  return (
    <Dialog
      title={`Edit ${arm.fullName}`}
      icon="edit"
      onClose={onClose}
      footer={
        <>
          <button type="button" className={btn.secondary} onClick={onClose}>
            Cancel
          </button>
          <button type="button" className={btn.primary} disabled={!!capProblem || update.isPending} onClick={save}>
            <Icon name="save" className="text-[18px]" />
            {update.isPending ? 'Saving…' : 'Save changes'}
          </button>
        </>
      }
    >
      <div>
        <label className={labelCls}>Arm name</label>
        <select value={armName} onChange={(e) => setArmName(e.target.value as ArmName)} className={inputCls}>
          {names.map((n) => (
            <option key={n} value={n}>
              {arm.classNameDisplay} {titleCase(n)}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className={labelCls}>Capacity</label>
          <input value={capacity} onChange={(e) => setCapacity(e.target.value.replace(/\D/g, '').slice(0, 2))} inputMode="numeric" className={inputCls} />
          <p className={`text-xs mt-1 ${capProblem ? 'text-red-700' : 'text-slate-500'}`}>
            {capProblem ?? `${arm.currentEnrollment} enrolled · guidance ${standardCapacity}`}
          </p>
        </div>
        <div>
          <label className={labelCls}>Room / venue</label>
          <input value={room} maxLength={120} onChange={(e) => setRoom(e.target.value)} placeholder="e.g. Room J-204" className={inputCls} />
        </div>
      </div>

      <div className={`rounded-xl p-4 ${props.focusTeacher ? 'bg-blue-50/60 ring-1 ring-blue-100' : 'bg-slate-50'}`}>
        <label className={labelCls}>{staffLabel}</label>
        <select value={lead} onChange={(e) => setLead(e.target.value)} className={inputCls} autoFocus={props.focusTeacher}>
          <option value="">— Assign later (no {staffLabel.toLowerCase()}) —</option>
          <optgroup label={`Available (${free.length})`}>
            {free.map((s) => (
              <option key={s.id} value={s.id}>
                {label(s)}
              </option>
            ))}
          </optgroup>
          {busy.length > 0 && (
            <optgroup label="Already lead a class (one class each)">
              {busy.map((s) => (
                <option key={s.id} value={s.id} disabled>
                  {label(s)} · leads {s.leadsArm}
                </option>
              ))}
            </optgroup>
          )}
        </select>
        {removing ? (
          <p className="text-xs text-amber-700 mt-1.5">
            Saving takes {formatPersonName(arm.leadCaregiverName ?? '')} off this class. Only school leaders can take its register until someone is assigned.
          </p>
        ) : picked && !picked.signedIn ? (
          <p className="text-xs text-amber-700 mt-1.5">{formatPersonName(picked.fullName)} hasn't signed in yet: they can take the register once they do.</p>
        ) : picked?.onLeave ? (
          <p className="text-xs text-amber-700 mt-1.5">{formatPersonName(picked.fullName)} is on leave: school leaders take the register until they return.</p>
        ) : (
          <p className="text-xs text-slate-500 mt-1.5">Takes the class's daily register. A teacher leads one class.</p>
        )}
        {staff.length === 0 && <p className="text-xs text-slate-500 mt-1.5">No active staff in this section yet.</p>}
      </div>
    </Dialog>
  )
}
