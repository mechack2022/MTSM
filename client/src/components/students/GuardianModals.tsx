// ============================================================================
// GUARDIAN MODALS
// ============================================================================
// Add, replace, edit and remove a learner's guardians. Guardians are user
// accounts: the server links/unlinks them and handles their portal access.
// ============================================================================

import { useState } from 'react'
import toast from 'react-hot-toast'
import { CodeSetSelect } from '@/components/code-sets/CodeSetField'
import {
  useAddGuardian,
  useRemoveGuardian,
  useReplaceGuardian,
  useUpdateGuardianContact,
  useUpdateGuardianRelationship,
} from '@/hooks/use-students'
import { PhoneInput } from '@/components/forms/PhoneInput'
import { phoneFieldError, toPhoneValue } from '@/lib/validations/phone'
import type { Student, StudentGuardianSummary } from '@/types/student'
import { Modal, ModalButtons, fieldCls, labelCls } from './StudentModals'
import { formatPersonName } from '@/lib/format-name'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

interface GuardianForm {
  firstName: string
  lastName: string
  email: string
  phone: string
  relationship: string
}

const splitName = (full: string | null) => {
  const parts = (full ?? '').trim().split(/\s+/)
  return { firstName: parts[0] ?? '', lastName: parts.slice(1).join(' ') }
}

function GuardianFields({ form, set, hideRelationship }: { form: GuardianForm; set: (f: GuardianForm) => void; hideRelationship?: boolean }) {
  const field = (k: keyof GuardianForm) => ({
    value: form[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => set({ ...form, [k]: e.target.value }),
  })
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <div>
        <label className={labelCls}>First name</label>
        <input {...field('firstName')} maxLength={100} className={fieldCls} />
      </div>
      <div>
        <label className={labelCls}>Surname</label>
        <input {...field('lastName')} maxLength={100} className={fieldCls} />
      </div>
      <div>
        <label className={labelCls}>Email (portal login)</label>
        <input {...field('email')} type="email" className={fieldCls} placeholder="parent@example.com" />
      </div>
      <div>
        <label className={labelCls}>Phone</label>
        <PhoneInput value={form.phone} onChange={(v) => set({ ...form, phone: v })} required label="Phone" className={`${fieldCls} pr-4`} />
      </div>
      {!hideRelationship && (
        <div className="sm:col-span-2">
          <label className={labelCls}>Relationship to learner</label>
          <CodeSetSelect
            codeSet="RELATIONSHIP"
            value={form.relationship}
            onChange={(v) => set({ ...form, relationship: v })}
            required
            placeholder="Select relationship"
            className={fieldCls}
          />
        </div>
      )}
    </div>
  )
}

const formValid = (f: GuardianForm) =>
  f.firstName.trim() && f.lastName.trim() && EMAIL_RE.test(f.email.trim()) && !phoneFieldError(f.phone, { required: true }) && f.relationship

const emptyForm: GuardianForm = { firstName: '', lastName: '', email: '', phone: '', relationship: '' }

const createdToast = (g: StudentGuardianSummary) =>
  g.accountCreated
    ? toast.success(`Guardian account created. A verification email was sent to ${g.email}.`, { duration: 6000 })
    : toast(`Linked to ${formatPersonName(g.fullName)}'s existing account.`, { duration: 5000 })

// ----------------------------------------------------------------------------

export function AddGuardianModal({ student, onClose }: { student: Student; onClose: () => void }) {
  const [form, setForm] = useState<GuardianForm>(emptyForm)
  const [primary, setPrimary] = useState(false)
  const [reason, setReason] = useState('')
  const add = useAddGuardian(student.id)

  const submit = () =>
    add.mutate(
      { guardian: { ...form, email: form.email.trim() }, primary, reason: reason.trim() || undefined },
      {
        onSuccess: (g) => {
          createdToast(g)
          onClose()
        },
        onError: (err: any) => toast.error(err?.message || 'Could not add guardian'),
      }
    )

  return (
    <Modal
      title="Add Guardian"
      subtitle={`An existing account with this email is linked; otherwise a new account is created and a verification email is sent.`}
      onClose={onClose}
      wide
      footer={<ModalButtons onCancel={onClose} onConfirm={submit} confirmLabel="Add Guardian" busy={add.isPending} disabled={!formValid(form)} />}
    >
      <GuardianFields form={form} set={setForm} />
      <label className="flex items-center gap-2 text-sm text-gray-700">
        <input type="checkbox" checked={primary} onChange={(e) => setPrimary(e.target.checked)} className="w-4 h-4 rounded text-blue-600" />
        Make this the primary guardian
      </label>
      <div>
        <label className={labelCls}>Note (optional)</label>
        <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} className={fieldCls} />
      </div>
    </Modal>
  )
}

// ----------------------------------------------------------------------------

export function ReplaceGuardianModal({
  student,
  guardian,
  onClose,
}: {
  student: Student
  guardian: StudentGuardianSummary
  onClose: () => void
}) {
  const [form, setForm] = useState<GuardianForm>(emptyForm)
  const [reason, setReason] = useState('')
  const [notify, setNotify] = useState(false)
  const replace = useReplaceGuardian(student.id)

  const submit = () =>
    replace.mutate(
      { linkId: guardian.linkId, guardian: { ...form, email: form.email.trim() }, reason: reason.trim(), notifyRemovedGuardian: notify },
      {
        onSuccess: (g) => {
          toast.success(`${formatPersonName(guardian.fullName)} replaced by ${formatPersonName(g.fullName)}`)
          createdToast(g)
          onClose()
        },
        onError: (err: any) => toast.error(err?.message || 'Could not replace guardian'),
      }
    )

  return (
    <Modal
      title={`Replace ${formatPersonName(guardian.fullName)}`}
      subtitle={`The new guardian takes over${guardian.primary ? ' as primary guardian' : ''}. ${formatPersonName(guardian.fullName)} loses access to ${formatPersonName(student.firstName)}'s records straight away.`}
      tone="warning"
      onClose={onClose}
      wide
      footer={
        <ModalButtons
          onCancel={onClose}
          onConfirm={submit}
          confirmLabel="Replace Guardian"
          busy={replace.isPending}
          disabled={!formValid(form) || !reason.trim()}
          tone="warning"
        />
      }
    >
      <p className="text-sm text-gray-700 bg-orange-50 rounded-xl p-3">
        {formatPersonName(guardian.fullName)}'s account is not deleted. If they have no other active child in this school, their portal login is disabled.
      </p>
      <GuardianFields form={form} set={setForm} />
      <div>
        <label className={labelCls}>Reason</label>
        <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} maxLength={500} className={fieldCls} placeholder="e.g. Custody change by court order" />
      </div>
      <label className="flex items-start gap-2 text-sm text-gray-700">
        <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} className="w-4 h-4 mt-0.5 rounded text-blue-600" />
        <span>
          Email {formatPersonName(guardian.fullName)} that they no longer have access
          <span className="block text-xs text-gray-500">Off by default. Leave it off in custody or safeguarding cases.</span>
        </span>
      </label>
    </Modal>
  )
}

// ----------------------------------------------------------------------------

export function EditGuardianModal({
  student,
  guardian,
  onClose,
}: {
  student: Student
  guardian: StudentGuardianSummary
  onClose: () => void
}) {
  const initial: GuardianForm = {
    ...splitName(guardian.fullName),
    email: guardian.email ?? '',
    phone: toPhoneValue(guardian.phone),
    relationship: guardian.relationship ?? '',
  }
  const [form, setForm] = useState<GuardianForm>(initial)
  const [reason, setReason] = useState('')
  const contact = useUpdateGuardianContact(student.id)
  const relationship = useUpdateGuardianRelationship(student.id)

  const emailChanged = form.email.trim().toLowerCase() !== initial.email.toLowerCase()
  const contactChanged =
    form.firstName.trim() !== initial.firstName || form.lastName.trim() !== initial.lastName || emailChanged || form.phone.trim() !== initial.phone
  const relationshipChanged = form.relationship !== initial.relationship
  const busy = contact.isPending || relationship.isPending

  const submit = async () => {
    try {
      if (relationshipChanged) await relationship.mutateAsync({ linkId: guardian.linkId, relationship: form.relationship })
      if (contactChanged) {
        await contact.mutateAsync({
          linkId: guardian.linkId,
          firstName: form.firstName,
          lastName: form.lastName,
          email: form.email.trim(),
          phone: form.phone,
          reason: reason.trim() || undefined,
        })
      }
      toast.success(emailChanged ? `Saved. A verification email was sent to ${form.email.trim()}.` : 'Guardian details saved')
      onClose()
    } catch (err: any) {
      toast.error(err?.message || 'Could not save guardian details')
    }
  }

  return (
    <Modal
      title={`Edit ${formatPersonName(guardian.fullName)}`}
      subtitle="Corrects the guardian's own account, which is shared by all their linked children."
      onClose={onClose}
      wide
      footer={
        <ModalButtons
          onCancel={onClose}
          onConfirm={submit}
          confirmLabel="Save"
          busy={busy}
          disabled={!formValid(form) || (!contactChanged && !relationshipChanged) || (emailChanged && !reason.trim())}
        />
      }
    >
      <GuardianFields form={form} set={setForm} />
      {emailChanged && (
        <div className="bg-orange-50 rounded-xl p-3 space-y-2">
          <p className="text-sm text-gray-700">
            The email is the guardian's login. They'll sign in with the new address after confirming it from the verification email; the old
            address stops working.
          </p>
          <div>
            <label className={labelCls}>Reason for changing the login email</label>
            <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} className={fieldCls} />
          </div>
        </div>
      )}
    </Modal>
  )
}

// ----------------------------------------------------------------------------

export function RemoveGuardianModal({
  student,
  guardian,
  onClose,
}: {
  student: Student
  guardian: StudentGuardianSummary
  onClose: () => void
}) {
  const [reason, setReason] = useState('')
  const [notify, setNotify] = useState(false)
  const remove = useRemoveGuardian(student.id)

  const submit = () =>
    remove.mutate(
      { linkId: guardian.linkId, reason: reason.trim(), notifyRemovedGuardian: notify },
      {
        onSuccess: () => {
          toast.success(`${formatPersonName(guardian.fullName)} removed as guardian`)
          onClose()
        },
        onError: (err: any) => toast.error(err?.message || 'Could not remove guardian'),
      }
    )

  return (
    <Modal
      title={`Remove ${formatPersonName(guardian.fullName)}`}
      subtitle={`They lose access to ${formatPersonName(student.firstName)}'s records. The link is kept in the guardian history.`}
      tone="danger"
      onClose={onClose}
      footer={
        <ModalButtons onCancel={onClose} onConfirm={submit} confirmLabel="Remove" busy={remove.isPending} disabled={!reason.trim()} tone="danger" />
      }
    >
      <div>
        <label className={labelCls}>Reason</label>
        <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} maxLength={500} className={fieldCls} />
      </div>
      <label className="flex items-start gap-2 text-sm text-gray-700">
        <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} className="w-4 h-4 mt-0.5 rounded text-blue-600" />
        <span>
          Email {formatPersonName(guardian.fullName)} that they no longer have access
          <span className="block text-xs text-gray-500">Off by default. Leave it off in custody or safeguarding cases.</span>
        </span>
      </label>
    </Modal>
  )
}
