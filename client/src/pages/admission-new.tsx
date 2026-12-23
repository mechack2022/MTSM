// ============================================================================
// ADMISSIONS - REGISTER APPLICANT (short intake form)
// ============================================================================
// Creates an applicant only: no student record, no class seat and no guardian
// account. Full bio-data is captured later on the Enroll Student form when the
// School Admin confirms enrolment. Validation is our own (no browser pop-ups).
// Data: POST /api/v1/admissions/applications (the server also checks the
// intake, age band, code sets and duplicates).
// ============================================================================

import { useGuardianLookup, detailsFromAccount } from '@/hooks/use-guardian-lookup'
import { GuardianEmailHint } from '@/components/students/GuardianEmailHint'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useIntakes, useRegisterApplicant } from '@/hooks/use-admissions'
import { PhoneInput } from '@/components/forms/PhoneInput'
import { phoneFieldError } from '@/lib/validations/phone'
import { STUDENT_AGE_BANDS, describeAge, dobBounds, dobError } from '@/lib/validations/student-age'
import { AdmissionsShell, Card, CardHeader, FieldError, Icon, Req, btn, inputCls, labelCls } from '@/components/admissions/ui'
import { CLASS_LEVELS, SECTION_LABEL, errorText } from '@/lib/admissions/meta'
import { CodeSetSelect } from '@/components/code-sets/CodeSetField'
import type { SchoolSection } from '@/types/class-arm'
import { formatPersonName } from '@/lib/format-name'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function AdmissionNewPage() {
  const navigate = useNavigate()
  const { data: intakes = [], isLoading } = useIntakes()
  const register = useRegisterApplicant()
  const openIntakes = intakes.filter((i) => i.status === 'OPEN')

  const [intakeId, setIntakeId] = useState('')
  const intake = intakes.find((i) => i.id === intakeId)
  const [section, setSection] = useState<SchoolSection | ''>('')
  // Pick the first open intake once intakes have loaded
  useEffect(() => {
    if (!intakeId && openIntakes[0]) {
      setIntakeId(openIntakes[0].id)
      setSection(openIntakes[0].sections[0] ?? '')
    }
  }, [intakeId, openIntakes])
  const [level, setLevel] = useState('')
  const [f, setF] = useState({
    firstName: '',
    lastName: '',
    dateOfBirth: '',
    gender: '' as '' | 'MALE' | 'FEMALE',
    admissionType: 'FRESH_INTAKE',
    priorSchool: '',
    gFirst: '',
    gLast: '',
    relationship: '',
    phone: '',
    email: '',
  })
  const [docs, setDocs] = useState({ birthCertificate: false, reportCard: false, passportPhoto: false })
  const [tried, setTried] = useState(false)
  const set = (patch: Partial<typeof f>) => setF((x) => ({ ...x, ...patch }))

  // Guardian email check: a parent already at this school fills in; one known elsewhere needs no typing
  const lookup = useGuardianLookup(f.email)
  const fromAccount = detailsFromAccount(lookup.result)
  const [filledFor, setFilledFor] = useState('')
  useEffect(() => {
    const r = lookup.result
    if (r?.status !== 'HERE' || filledFor === f.email.trim().toLowerCase()) return
    setFilledFor(f.email.trim().toLowerCase())
    setF((x) => ({
      ...x,
      gFirst: r.firstName ?? x.gFirst,
      gLast: r.lastName ?? x.gLast,
      phone: r.phone ?? x.phone,
      relationship: x.relationship || r.relationship || '',
    }))
  }, [lookup.result, filledFor, f.email])

  const errors: Record<string, string> = {}
  if (!intakeId) errors.intake = 'Select the intake'
  if (!section) errors.section = 'Select the tier'
  if (!level) errors.level = 'Select the class applied for'
  if (!f.firstName.trim()) errors.firstName = "Enter the child's first name"
  if (!f.lastName.trim()) errors.lastName = "Enter the child's surname"
  if (!f.dateOfBirth) errors.dateOfBirth = 'Enter the date of birth'
  else if (section) {
    const e = dobError(section, f.dateOfBirth)
    if (e) errors.dateOfBirth = e
  }
  if (!f.gender) errors.gender = 'Select the gender'
  if (!f.admissionType) errors.admissionType = 'Select the admission type'
  // An existing parent account supplies the name and phone (the server fills them)
  if (!fromAccount && !f.gFirst.trim()) errors.gFirst = "Enter the guardian's first name"
  if (!fromAccount && !f.gLast.trim()) errors.gLast = "Enter the guardian's surname"
  if (!f.relationship) errors.relationship = 'Select the relationship'
  const pe = fromAccount ? undefined : phoneFieldError(f.phone, { required: true, label: 'Guardian phone' })
  if (pe) errors.phone = pe
  if (lookup.result?.status === 'UNUSABLE') errors.email = lookup.result.message ?? 'This email cannot be used for a guardian'
  if (!f.email.trim()) errors.email = "Enter the guardian's email. Admission messages are sent there."
  else if (!EMAIL_RE.test(f.email.trim())) errors.email = 'Enter a valid email address'
  const err = (k: string) => (tried ? errors[k] : undefined)
  const bad = (k: string) => (err(k) ? ' ring-2 ring-red-500 bg-red-50' : '')

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    setTried(true)
    const keys = Object.keys(errors)
    if (keys.length) {
      toast.error(keys.length === 1 ? errors[keys[0]] : `${keys.length} required fields need attention`)
      document.querySelector(`[data-field="${keys[0]}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    register.mutate(
      {
        intakeId,
        section: section as SchoolSection,
        level,
        firstName: f.firstName.trim(),
        lastName: f.lastName.trim(),
        dateOfBirth: f.dateOfBirth,
        gender: f.gender,
        priorSchool: f.priorSchool.trim(),
        admissionType: f.admissionType,
        guardian: fromAccount
          ? { firstName: '', lastName: '', relationship: f.relationship, phone: '', email: f.email.trim() }
          : { firstName: f.gFirst.trim(), lastName: f.gLast.trim(), relationship: f.relationship, phone: f.phone, email: f.email.trim() },
        documents: docs,
      },
      {
        onSuccess: ({ application: a }) => {
          toast.success(`${formatPersonName(a.firstName)} registered as ${a.ref}. The guardian is emailed a confirmation.`)
          navigate(`/admissions/applications/${a.id}`)
        },
        onError: (e) => toast.error(errorText(e, 'Could not register the applicant')),
      },
    )
  }

  const bounds = section ? dobBounds(section) : undefined

  return (
    <AdmissionsShell
      title="Register applicant"
      subtitle="A short application. No learner record or guardian account is created yet; that happens only when the School Admin confirms enrolment."
      crumbs={[{ label: 'Admissions', to: '/admissions-enrollment' }, { label: 'Register applicant' }]}
    >
      {isLoading ? (
        <Card className="p-6 text-sm text-slate-500">Loading intakes…</Card>
      ) : openIntakes.length === 0 ? (
        <Card className="p-6 text-sm text-slate-700">
          No intake is open.{' '}
          <button type="button" className="text-blue-700 font-semibold" onClick={() => navigate('/admissions/intakes')}>
            Open an intake
          </button>{' '}
          before registering applicants.
        </Card>
      ) : (
        <form onSubmit={submit} noValidate className="flex flex-col gap-6">
          <Card>
            <CardHeader icon="event_note" title="What they are applying for" />
            <div className="p-5 grid md:grid-cols-3 gap-4">
              <div data-field="intake">
                <label className={labelCls}>
                  Intake <Req />
                </label>
                <select
                  value={intakeId}
                  onChange={(e) => {
                    setIntakeId(e.target.value)
                    setSection('')
                    setLevel('')
                  }}
                  className={inputCls + bad('intake')}
                >
                  {openIntakes.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name}
                    </option>
                  ))}
                </select>
                <FieldError msg={err('intake')} />
              </div>
              <div data-field="section">
                <label className={labelCls}>
                  Tier <Req />
                </label>
                <select
                  value={section}
                  onChange={(e) => {
                    setSection(e.target.value as SchoolSection)
                    setLevel('')
                  }}
                  className={inputCls + bad('section')}
                >
                  <option value="">Select tier</option>
                  {(intake?.sections ?? []).map((s) => (
                    <option key={s} value={s}>
                      {SECTION_LABEL[s]}
                    </option>
                  ))}
                </select>
                <FieldError msg={err('section')} />
              </div>
              <div data-field="level">
                <label className={labelCls}>
                  Class applied for <Req />
                </label>
                <select value={level} onChange={(e) => setLevel(e.target.value)} disabled={!section} className={inputCls + bad('level')}>
                  <option value="">{section ? 'Select class' : 'Select a tier first'}</option>
                  {(section ? CLASS_LEVELS[section] : []).map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
                <FieldError msg={err('level')} />
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader icon="child_care" title="The child" />
            <div className="p-5 grid md:grid-cols-3 gap-4">
              <div data-field="firstName">
                <label className={labelCls}>
                  First & middle name(s) <Req />
                </label>
                <input value={f.firstName} onChange={(e) => set({ firstName: e.target.value })} maxLength={100} className={inputCls + bad('firstName')} />
                <FieldError msg={err('firstName')} />
              </div>
              <div data-field="lastName">
                <label className={labelCls}>
                  Surname <Req />
                </label>
                <input value={f.lastName} onChange={(e) => set({ lastName: e.target.value })} maxLength={100} className={inputCls + bad('lastName')} />
                <FieldError msg={err('lastName')} />
              </div>
              <div data-field="gender">
                <label className={labelCls}>
                  Gender <Req />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(['MALE', 'FEMALE'] as const).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => set({ gender: g })}
                      className={`py-2.5 rounded-lg text-sm font-semibold ${f.gender === g ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}${err('gender') ? ' ring-2 ring-red-500' : ''}`}
                    >
                      {g === 'MALE' ? 'Male' : 'Female'}
                    </button>
                  ))}
                </div>
                <FieldError msg={err('gender')} />
              </div>
              <div data-field="dateOfBirth">
                <label className={labelCls}>
                  Date of birth <Req />
                </label>
                <input type="date" value={f.dateOfBirth} min={bounds?.min} max={bounds?.max} onChange={(e) => set({ dateOfBirth: e.target.value })} className={inputCls + bad('dateOfBirth')} />
                {err('dateOfBirth') ? (
                  <FieldError msg={err('dateOfBirth')} />
                ) : (
                  <p className="text-xs text-slate-500 mt-1">
                    {f.dateOfBirth ? describeAge(f.dateOfBirth) + ' old. ' : ''}
                    {section ? `${SECTION_LABEL[section]} accepts ${STUDENT_AGE_BANDS[section].label} old.` : 'Pick a tier to see the allowed ages.'}
                  </p>
                )}
              </div>
              <div data-field="admissionType">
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
                <input value={f.priorSchool} onChange={(e) => set({ priorSchool: e.target.value })} placeholder="e.g. Bright Future Primary, Ikeja" className={inputCls} />
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader icon="family_restroom" title="Parent or guardian" subtitle="Contact details only. They receive admission messages by email and get a portal account only after enrolment." />
            <div className="p-5 grid md:grid-cols-3 gap-4">
              <div data-field="email" className="md:col-span-3">
                <label className={labelCls}>
                  Email <Req />
                </label>
                <input type="email" value={f.email} onChange={(e) => set({ email: e.target.value })} placeholder="name@example.com" className={inputCls + bad('email')} />
                <FieldError msg={err('email')} />
                <GuardianEmailHint result={lookup.result} checking={lookup.checking} />
              </div>
              {fromAccount ? (
                <p className="md:col-span-2 text-sm text-slate-600 bg-slate-50 rounded-lg px-3 py-2.5 self-start">
                  Name and phone come from the parent's own account, which they keep up to date.
                </p>
              ) : (
                <>
              <div data-field="gFirst">
                <label className={labelCls}>
                  First name <Req />
                </label>
                <input value={f.gFirst} onChange={(e) => set({ gFirst: e.target.value })} className={inputCls + bad('gFirst')} />
                <FieldError msg={err('gFirst')} />
              </div>
              <div data-field="gLast">
                <label className={labelCls}>
                  Surname <Req />
                </label>
                <input value={f.gLast} onChange={(e) => set({ gLast: e.target.value })} className={inputCls + bad('gLast')} />
                <FieldError msg={err('gLast')} />
              </div>
              <div data-field="phone">
                <label className={labelCls}>
                  Phone <Req />
                </label>
                <PhoneInput value={f.phone} onChange={(v) => set({ phone: v })} label="Guardian phone" error={err('phone')} className={`${inputCls} pr-3.5`} />
              </div>
                </>
              )}
              <div data-field="relationship">
                <label className={labelCls}>
                  Relationship to the child <Req />
                </label>
                <CodeSetSelect codeSet="RELATIONSHIP" value={f.relationship} onChange={(v) => set({ relationship: v })} placeholder="Select relationship" className={inputCls + bad('relationship')} />
                <FieldError msg={err('relationship')} />
              </div>

            </div>
          </Card>

          <Card>
            <CardHeader icon="fact_check" title="Documents received" subtitle="Tick what the guardian has handed in. You can update this later during document review." />
            <div className="p-5 grid sm:grid-cols-3 gap-3">
              {(
                [
                  ['birthCertificate', 'Birth certificate'],
                  ['reportCard', 'Last report card'],
                  ['passportPhoto', 'Passport photograph'],
                ] as const
              ).map(([k, label]) => (
                <label key={k} className={`flex items-center gap-3 p-3 rounded-lg ring-1 cursor-pointer ${docs[k] ? 'ring-blue-600 bg-blue-50/50' : 'ring-slate-200 hover:bg-slate-50'}`}>
                  <input type="checkbox" checked={docs[k]} onChange={(e) => setDocs({ ...docs, [k]: e.target.checked })} className="w-4 h-4 accent-blue-600" />
                  <span className="text-sm font-medium text-slate-800">{label}</span>
                </label>
              ))}
            </div>
          </Card>

          <div className="sticky bottom-4 bg-white/95 backdrop-blur rounded-xl shadow-lg ring-1 ring-slate-200 p-4 flex items-center justify-between gap-4">
            <p className="text-xs text-slate-500 flex items-center gap-1.5">
              <Icon name="mail" className="text-[16px]" />
              The guardian gets an email confirming the application.
            </p>
            <div className="flex items-center gap-2">
              <button type="button" className={btn.secondary} onClick={() => navigate('/admissions-enrollment')}>
                Cancel
              </button>
              <button type="submit" className={btn.primary} disabled={register.isPending}>
                <Icon name="person_add" className="text-[18px]" />
                {register.isPending ? 'Registering…' : 'Register applicant'}
              </button>
            </div>
          </div>
        </form>
      )}
    </AdmissionsShell>
  )
}
