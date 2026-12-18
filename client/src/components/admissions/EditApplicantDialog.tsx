// ============================================================================
// ADMISSIONS - EDIT APPLICANT DETAILS
// ============================================================================
// Corrects what was typed on the register form: the child, the guardian and,
// before any test, exemption or offer, the class applied for. Same fields and
// checks as the register form. The intake and documents are changed elsewhere.
// Every change is kept in the history and the audit log (server side).
// Data: PUT /api/v1/admissions/applications/{id}
// ============================================================================

import { useState } from 'react'
import toast from 'react-hot-toast'
import { useIntakes, useUpdateApplicant } from '@/hooks/use-admissions'
import { PhoneInput } from '@/components/forms/PhoneInput'
import { phoneFieldError } from '@/lib/validations/phone'
import { STUDENT_AGE_BANDS, describeAge, dobBounds, dobError } from '@/lib/validations/student-age'
import { CodeSetSelect } from '@/components/code-sets/CodeSetField'
import { Dialog, FieldError, Icon, Req, btn, inputCls, labelCls } from '@/components/admissions/ui'
import { CLASS_LEVELS, SECTION_LABEL, errorText, type Application } from '@/lib/admissions/meta'
import type { SchoolSection } from '@/types/class-arm'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** The class is tied to the test, exemption and offer, so it is fixed once any of them exists. */
export const classLocked = (a: Application) => !!a.sitting || !!a.result || !!a.exemption || a.status !== 'IN_PROGRESS'

export function EditApplicantDialog({ a, onClose }: { a: Application; onClose: () => void }) {
  const { data: intakes = [] } = useIntakes()
  const save = useUpdateApplicant(a.id)
  const intake = intakes.find((i) => i.id === a.intakeId)
  const locked = classLocked(a)
  const [f, setF] = useState({
    section: a.section as SchoolSection,
    level: a.level,
    firstName: a.firstName,
    lastName: a.lastName,
    dateOfBirth: a.dateOfBirth,
    gender: a.gender,
    admissionType: a.admissionType,
    priorSchool: a.priorSchool ?? '',
    gFirst: a.guardian.firstName,
    gLast: a.guardian.lastName,
    relationship: a.guardian.relationship,
    phone: a.guardian.phone,
    email: a.guardian.email,
  })
  const [tried, setTried] = useState(false)
  const set = (patch: Partial<typeof f>) => setF((x) => ({ ...x, ...patch }))

  const errors: Record<string, string> = {}
  if (!f.level) errors.level = 'Select the class applied for'
  if (!f.firstName.trim()) errors.firstName = "Enter the child's first name"
  if (!f.lastName.trim()) errors.lastName = "Enter the child's surname"
  if (!f.dateOfBirth) errors.dateOfBirth = 'Enter the date of birth'
  else {
    const e = dobError(f.section, f.dateOfBirth)
    if (e) errors.dateOfBirth = e
  }
  if (!f.gender) errors.gender = 'Select the gender'
  if (!f.admissionType) errors.admissionType = 'Select the admission type'
  if (!f.gFirst.trim()) errors.gFirst = "Enter the guardian's first name"
  if (!f.gLast.trim()) errors.gLast = "Enter the guardian's surname"
  if (!f.relationship) errors.relationship = 'Select the relationship'
  const pe = phoneFieldError(f.phone, { required: true, label: 'Guardian phone' })
  if (pe) errors.phone = pe
  if (!f.email.trim()) errors.email = "Enter the guardian's email. Admission messages are sent there."
  else if (!EMAIL_RE.test(f.email.trim())) errors.email = 'Enter a valid email address'
  const err = (k: string) => (tried ? errors[k] : undefined)
  const bad = (k: string) => (err(k) ? ' ring-2 ring-red-500 bg-red-50' : '')
  const emailChanged = f.email.trim().toLowerCase() !== a.guardian.email.toLowerCase()
  const bounds = dobBounds(f.section)

  const submit = () => {
    setTried(true)
    const keys = Object.keys(errors)
    if (keys.length) {
      toast.error(keys.length === 1 ? errors[keys[0]] : `${keys.length} fields need attention`)
      return
    }
    save.mutate(
      {
        section: f.section,
        level: f.level,
        firstName: f.firstName.trim(),
        lastName: f.lastName.trim(),
        dateOfBirth: f.dateOfBirth,
        gender: f.gender,
        priorSchool: f.priorSchool.trim(),
        admissionType: f.admissionType,
        guardian: { firstName: f.gFirst.trim(), lastName: f.gLast.trim(), relationship: f.relationship, phone: f.phone, email: f.email.trim() },
      },
      {
        onSuccess: () => {
          toast.success(emailChanged && a.status === 'OFFERED' ? 'Details saved. Send a new offer link to the new email.' : 'Details saved')
          onClose()
        },
        onError: (e) => toast.error(errorText(e, 'Could not save the details')),
      },
    )
  }

  return (
    <Dialog
      title="Edit applicant details"
      icon="edit"
      wide
      onClose={onClose}
      footer={
        <>
          <button type="button" className={btn.secondary} onClick={onClose}>
            Cancel
          </button>
          <button type="button" className={btn.primary} disabled={save.isPending} onClick={submit}>
            <Icon name="save" className="text-[18px]" />
            {save.isPending ? 'Saving…' : 'Save changes'}
          </button>
        </>
      }
    >
      {/* ---- Class applied for ---- */}
      <div>
        <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide mb-2">Class applied for</p>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>
              Tier <Req />
            </label>
            <select
              value={f.section}
              disabled={locked}
              onChange={(e) => set({ section: e.target.value as SchoolSection, level: '' })}
              className={inputCls}
            >
              {(intake?.sections ?? [a.section]).map((s) => (
                <option key={s} value={s}>
                  {SECTION_LABEL[s]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>
              Class <Req />
            </label>
            <select value={f.level} disabled={locked} onChange={(e) => set({ level: e.target.value })} className={inputCls + bad('level')}>
              <option value="">Select class</option>
              {CLASS_LEVELS[f.section].map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
            <FieldError msg={err('level')} />
          </div>
        </div>
        {locked && (
          <p className="text-xs text-slate-500 mt-1.5 flex items-start gap-1">
            <Icon name="lock" className="text-[14px] mt-px" />
            The class is fixed once the applicant is scheduled for a test, exempted or offered a place. To apply for another class, withdraw this application and
            register a new one.
          </p>
        )}
      </div>

      {/* ---- The child ---- */}
      <div>
        <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide mb-2">The child</p>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>
              First & middle name(s) <Req />
            </label>
            <input value={f.firstName} maxLength={100} onChange={(e) => set({ firstName: e.target.value })} className={inputCls + bad('firstName')} />
            <FieldError msg={err('firstName')} />
          </div>
          <div>
            <label className={labelCls}>
              Surname <Req />
            </label>
            <input value={f.lastName} maxLength={100} onChange={(e) => set({ lastName: e.target.value })} className={inputCls + bad('lastName')} />
            <FieldError msg={err('lastName')} />
          </div>
          <div>
            <label className={labelCls}>
              Gender <Req />
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(['MALE', 'FEMALE'] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => set({ gender: g })}
                  className={`py-2.5 rounded-lg text-sm font-semibold ${f.gender === g ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
                >
                  {g === 'MALE' ? 'Male' : 'Female'}
                </button>
              ))}
            </div>
            <FieldError msg={err('gender')} />
          </div>
          <div>
            <label className={labelCls}>
              Date of birth <Req />
            </label>
            <input type="date" value={f.dateOfBirth} min={bounds?.min} max={bounds?.max} onChange={(e) => set({ dateOfBirth: e.target.value })} className={inputCls + bad('dateOfBirth')} />
            {err('dateOfBirth') ? (
              <FieldError msg={err('dateOfBirth')} />
            ) : (
              <p className="text-xs text-slate-500 mt-1">
                {f.dateOfBirth ? describeAge(f.dateOfBirth) + ' old. ' : ''}
                {SECTION_LABEL[f.section]} accepts {STUDENT_AGE_BANDS[f.section].label} old.
                {a.status === 'OFFERED' && f.dateOfBirth !== a.dateOfBirth && ' The guardian confirms the offer with this date.'}
              </p>
            )}
          </div>
          <div>
            <label className={labelCls}>
              Admission type <Req />
            </label>
            <CodeSetSelect codeSet="ADMISSION_TYPE" value={f.admissionType} onChange={(v) => set({ admissionType: v })} placeholder="How is the child joining?" className={inputCls + bad('admissionType')} />
            <FieldError msg={err('admissionType')} />
          </div>
          <div>
            <label className={labelCls}>
              Previous school <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input value={f.priorSchool} maxLength={200} onChange={(e) => set({ priorSchool: e.target.value })} className={inputCls} />
          </div>
        </div>
      </div>

      {/* ---- Guardian ---- */}
      <div>
        <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide mb-2">Parent or guardian</p>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>
              First name <Req />
            </label>
            <input value={f.gFirst} maxLength={100} onChange={(e) => set({ gFirst: e.target.value })} className={inputCls + bad('gFirst')} />
            <FieldError msg={err('gFirst')} />
          </div>
          <div>
            <label className={labelCls}>
              Surname <Req />
            </label>
            <input value={f.gLast} maxLength={100} onChange={(e) => set({ gLast: e.target.value })} className={inputCls + bad('gLast')} />
            <FieldError msg={err('gLast')} />
          </div>
          <div>
            <label className={labelCls}>
              Relationship to the child <Req />
            </label>
            <CodeSetSelect codeSet="RELATIONSHIP" value={f.relationship} onChange={(v) => set({ relationship: v })} placeholder="Select relationship" className={inputCls + bad('relationship')} />
            <FieldError msg={err('relationship')} />
          </div>
          <div>
            <label className={labelCls}>
              Phone <Req />
            </label>
            <PhoneInput value={f.phone} onChange={(v) => set({ phone: v })} label="Guardian phone" error={err('phone')} className={`${inputCls} pr-3.5`} />
          </div>
          <div className="col-span-2">
            <label className={labelCls}>
              Email <Req />
            </label>
            <input type="email" value={f.email} maxLength={200} onChange={(e) => set({ email: e.target.value })} className={inputCls + bad('email')} />
            <FieldError msg={err('email')} />
            {emailChanged && a.status === 'OFFERED' && (
              <p className="text-xs text-amber-800 mt-1">The offer link went to the old email. After saving, use “Send a new link” so it reaches the new one.</p>
            )}
          </div>
        </div>
      </div>
      <p className="text-xs text-slate-500">Changes are kept in the history and the audit log with your name.</p>
    </Dialog>
  )
}
