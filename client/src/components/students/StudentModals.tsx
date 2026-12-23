// ============================================================================
// LEARNER RECORD ACTION MODALS
// ============================================================================
// Change class arm, archive, restore and delete. Each one calls its own endpoint;
// the server keeps arm seat counts, guardian access and the history in step.
// ============================================================================

import { useState, type ReactNode } from 'react'
import toast from 'react-hot-toast'
import { CodeSetSelect } from '@/components/code-sets/CodeSetField'
import { useClassArms } from '@/hooks/use-class-arms'
import { useArchiveStudent, useChangeStudentArm, useDeleteStudent, useRestoreStudent } from '@/hooks/use-students'
import type { Student } from '@/types/student'
import { formatPersonName } from '@/lib/format-name'

export const fieldCls =
  'w-full px-4 py-3 rounded-xl bg-gray-50 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:opacity-60'
export const labelCls = 'block text-xs font-bold text-gray-600 uppercase tracking-wider mb-1.5'

export function Modal(props: {
  title: string
  subtitle?: string
  tone?: 'default' | 'danger' | 'warning'
  onClose: () => void
  children: ReactNode
  footer: ReactNode
  wide?: boolean
}) {
  const accent = props.tone === 'danger' ? 'bg-red-600' : props.tone === 'warning' ? 'bg-orange-500' : 'bg-blue-600'
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 p-4" onClick={props.onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={props.title}
        className={`w-full ${props.wide ? 'max-w-2xl' : 'max-w-lg'} bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={`h-1.5 ${accent}`} />
        <div className="px-6 pt-5 pb-3 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-gray-900">{props.title}</h2>
            {props.subtitle && <p className="text-sm text-gray-600 mt-0.5">{props.subtitle}</p>}
          </div>
          <button onClick={props.onClose} className="p-1 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100" aria-label="Close">
            ✕
          </button>
        </div>
        <div className="px-6 pb-4 space-y-4 overflow-y-auto">{props.children}</div>
        <div className="px-6 py-4 bg-gray-50 flex justify-end gap-2">{props.footer}</div>
      </div>
    </div>
  )
}

export function ModalButtons(props: {
  onCancel: () => void
  onConfirm: () => void
  confirmLabel: string
  busyLabel?: string
  busy?: boolean
  disabled?: boolean
  tone?: 'default' | 'danger' | 'warning'
}) {
  const cls =
    props.tone === 'danger'
      ? 'bg-red-600 hover:bg-red-700'
      : props.tone === 'warning'
        ? 'bg-orange-500 hover:bg-orange-600'
        : 'bg-blue-600 hover:bg-blue-700'
  return (
    <>
      <button onClick={props.onCancel} className="px-4 py-2.5 rounded-lg bg-white text-gray-700 font-medium hover:bg-gray-100 shadow-sm">
        Cancel
      </button>
      <button
        onClick={props.onConfirm}
        disabled={props.busy || props.disabled}
        className={`px-5 py-2.5 rounded-lg text-white font-semibold shadow-md disabled:opacity-50 ${cls}`}
      >
        {props.busy ? props.busyLabel ?? 'Saving…' : props.confirmLabel}
      </button>
    </>
  )
}

/** Arms of the learner's tier with free seats, for class change / restore. */
function useArmChoices(student: Student, excludeCurrent: boolean) {
  const { data: arms = [], isLoading } = useClassArms({ section: student.schoolSection })
  const choices = arms
    .filter((a) => a.isActive && (!excludeCurrent || a.id !== student.classArmId))
    .sort((a, b) => a.fullName.localeCompare(b.fullName))
  return { choices, isLoading }
}

// ----------------------------------------------------------------------------

export function ChangeClassModal({ student, onClose }: { student: Student; onClose: () => void }) {
  const { choices, isLoading } = useArmChoices(student, true)
  const [armId, setArmId] = useState('')
  const [reason, setReason] = useState('')
  const change = useChangeStudentArm(student.id)

  const submit = () =>
    change.mutate(
      { classArmId: armId, reason: reason.trim() || undefined },
      {
        onSuccess: (s) => {
          toast.success(`${formatPersonName(s.fullName)} moved to ${s.classArmName}`)
          onClose()
        },
        onError: (err: any) => toast.error(err?.message || 'Could not change class'),
      }
    )

  return (
    <Modal
      title="Change Class / Arm"
      subtitle={`${formatPersonName(student.fullName)} is in ${student.classArmName ?? 'no arm'}. Moving to another tier is a promotion, not a class change.`}
      onClose={onClose}
      footer={<ModalButtons onCancel={onClose} onConfirm={submit} confirmLabel="Move Learner" busy={change.isPending} disabled={!armId} />}
    >
      <div>
        <label className={labelCls}>New arm</label>
        <select value={armId} onChange={(e) => setArmId(e.target.value)} className={fieldCls} disabled={isLoading}>
          <option value="">{isLoading ? 'Loading arms…' : choices.length ? 'Select an arm' : 'No other active arms in this tier'}</option>
          {choices.map((a) => (
            <option key={a.id} value={a.id} disabled={a.isFull}>
              {a.fullName} ({a.currentEnrollment}/{a.capacity}){a.isFull ? ' • Full' : ''}
              {a.leadCaregiverName ? ` • ${a.leadCaregiverName}` : ''}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className={labelCls}>Reason (optional)</label>
        <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} maxLength={500} className={fieldCls} placeholder="e.g. Rebalancing arm sizes" />
      </div>
    </Modal>
  )
}

// ----------------------------------------------------------------------------

export function ArchiveModal({ student, onClose, defaultReason = '' }: { student: Student; onClose: () => void; defaultReason?: string }) {
  const [reason, setReason] = useState(defaultReason)
  const [note, setNote] = useState('')
  const archive = useArchiveStudent(student.id)

  const submit = () =>
    archive.mutate(
      { reason, note: note.trim() || undefined },
      {
        onSuccess: (s) => {
          toast.success(`${formatPersonName(s.fullName)} archived`)
          onClose()
        },
        onError: (err: any) => toast.error(err?.message || 'Could not archive learner'),
      }
    )

  return (
    <Modal
      title="Archive Learner"
      subtitle="For learners who have left: graduated, transferred or withdrawn."
      tone="warning"
      onClose={onClose}
      footer={
        <ModalButtons onCancel={onClose} onConfirm={submit} confirmLabel="Archive" busy={archive.isPending} disabled={!reason} tone="warning" />
      }
    >
      <ul className="text-sm text-gray-700 bg-orange-50 rounded-xl p-4 space-y-1 list-disc pl-8">
        <li>All records and history are kept. You can restore the learner later.</li>
        <li>Their seat in {student.classArmName ?? 'the class arm'} is freed.</li>
        <li>Guardians lose portal access unless they have another active child in this school.</li>
      </ul>
      <div>
        <label className={labelCls}>Reason</label>
        <CodeSetSelect codeSet="EXIT_REASON" value={reason} onChange={setReason} required placeholder="Why is the learner leaving?" className={fieldCls} />
      </div>
      <div>
        <label className={labelCls}>Note (optional)</label>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={500} className={fieldCls} placeholder="e.g. Moving to Abuja with family" />
      </div>
    </Modal>
  )
}

// ----------------------------------------------------------------------------

export function RestoreModal({ student, onClose }: { student: Student; onClose: () => void }) {
  const { choices, isLoading } = useArmChoices(student, false)
  const original = choices.find((a) => a.id === student.classArmId)
  const [armId, setArmId] = useState<string>('')
  const selected = armId || (original && !original.isFull ? original.id : '')
  const [note, setNote] = useState('')
  const restore = useRestoreStudent(student.id)

  const submit = () =>
    restore.mutate(
      { classArmId: selected || undefined, note: note.trim() || undefined },
      {
        onSuccess: (s) => {
          toast.success(`${formatPersonName(s.fullName)} restored to ${s.classArmName}`)
          onClose()
        },
        onError: (err: any) => toast.error(err?.message || 'Could not restore learner'),
      }
    )

  return (
    <Modal
      title="Restore Learner"
      subtitle="Makes the learner active again and gives their guardians back portal access."
      onClose={onClose}
      footer={<ModalButtons onCancel={onClose} onConfirm={submit} confirmLabel="Restore" busy={restore.isPending} disabled={!selected} />}
    >
      <div>
        <label className={labelCls}>Class arm</label>
        <select value={selected} onChange={(e) => setArmId(e.target.value)} className={fieldCls} disabled={isLoading}>
          <option value="">{isLoading ? 'Loading arms…' : 'Select an arm'}</option>
          {choices.map((a) => (
            <option key={a.id} value={a.id} disabled={a.isFull}>
              {a.fullName} ({a.currentEnrollment}/{a.capacity}){a.isFull ? ' • Full' : ''}
              {a.id === student.classArmId ? ' • Previous arm' : ''}
            </option>
          ))}
        </select>
        {original?.isFull && <p className="text-xs text-orange-700 mt-1">The previous arm is full. Choose another arm.</p>}
        {!isLoading && !original && <p className="text-xs text-orange-700 mt-1">The previous arm is no longer active. Choose another arm.</p>}
      </div>
      <div>
        <label className={labelCls}>Note (optional)</label>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={500} className={fieldCls} placeholder="e.g. Returned after relocation" />
      </div>
    </Modal>
  )
}

// ----------------------------------------------------------------------------

export function DeleteStudentModal({ student, onClose, onDeleted }: { student: Student; onClose: () => void; onDeleted: () => void }) {
  const [reason, setReason] = useState('')
  const [confirmText, setConfirmText] = useState('')
  const del = useDeleteStudent(student.id)
  const confirmed = confirmText.trim().toUpperCase() === student.admissionNumber.toUpperCase()

  const submit = () =>
    del.mutate(
      { reason: reason.trim() },
      {
        onSuccess: () => {
          toast.success(`${formatPersonName(student.fullName)}'s record was deleted`)
          onDeleted()
        },
        onError: (err: any) => toast.error(err?.message || 'Could not delete learner'),
      }
    )

  return (
    <Modal
      title="Delete Learner Record"
      subtitle="Only for learners enrolled by mistake. For learners who left, use Archive."
      tone="danger"
      onClose={onClose}
      footer={
        <ModalButtons
          onCancel={onClose}
          onConfirm={submit}
          confirmLabel="Delete Record"
          busyLabel="Deleting…"
          busy={del.isPending}
          disabled={!confirmed || !reason.trim()}
          tone="danger"
        />
      }
    >
      <ul className="text-sm text-gray-700 bg-red-50 rounded-xl p-4 space-y-1 list-disc pl-8">
        <li>The learner disappears from the directory and their arm seat is freed.</li>
        <li>Guardian links are removed; guardians with no other active child lose portal access.</li>
        <li>Refused once attendance, grades or other records exist for the learner.</li>
      </ul>
      <div>
        <label className={labelCls}>Reason</label>
        <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} maxLength={500} className={fieldCls} placeholder="e.g. Duplicate enrolment" />
      </div>
      <div>
        <label className={labelCls}>
          Type <span className="font-mono normal-case text-gray-900">{student.admissionNumber}</span> to confirm
        </label>
        <input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} className={`${fieldCls} font-mono`} autoComplete="off" />
      </div>
    </Modal>
  )
}
