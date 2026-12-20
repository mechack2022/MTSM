// ============================================================================
// EDIT STUDENT PROFILE
// ============================================================================
// Edits only what may change after admission. Locked at admission (shown, not
// editable): admission number, tier, admission session/term and admission type.
// Class arm, guardians and status have their own actions on the profile page.
// Identity (names, date of birth, gender, an existing NIN) can only be corrected
// by a School Admin, with a reason that is kept in the record history.
// ============================================================================

import { useState, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { UnifiedSidebar } from '@/components/layout/UnifiedSidebar'
import { CodeSetCheckboxGroup, CodeSetLabel, CodeSetSelect } from '@/components/code-sets/CodeSetField'
import { fieldCls, labelCls } from '@/components/students/StudentModals'
import { useStudent, useUpdateStudent } from '@/hooks/use-students'
import { useReferenceData } from '@/hooks/use-locations'
import { IMAGE_ACCEPT, useUploadImage, validateImageFile } from '@/hooks/use-files'
import { useStudentPermissions } from '@/pages/student-profile'
import { PhoneInput } from '@/components/forms/PhoneInput'
import { phoneFieldError } from '@/lib/validations/phone'
import { STUDENT_AGE_BANDS, dobBounds, dobError } from '@/lib/validations/student-age'
import type { Student, UpdateStudentRequest } from '@/types/student'

import { PageHeader } from '@/components/layout/PageHeader'
import { PageFooter } from '@/components/layout/PageFooter'
import { formatPersonName } from '@/lib/format-name'
const SECTION_LABEL: Record<string, string> = {
  EARLY_YEARS: 'Early Years',
  PRIMARY: 'Primary',
  JUNIOR_SECONDARY: 'Junior Secondary',
  SENIOR_SECONDARY: 'Senior Secondary',
}

type Form = Required<Omit<UpdateStudentRequest, 'reason' | 'photoKey'>>

const toForm = (s: Student): Form => ({
  firstName: s.firstName,
  lastName: s.lastName,
  gender: s.gender ?? '',
  dateOfBirth: s.dateOfBirth,
  nin: s.nin ?? '',
  stateOfOriginId: s.stateOfOriginId ?? '',
  lgaId: s.lgaId ?? '',
  bloodGroup: s.bloodGroup ?? '',
  genotype: s.genotype ?? '',
  religion: s.religion ?? '',
  nationality: s.nationality ?? '',
  residencyStatus: s.residencyStatus ?? '',
  transportMode: s.transportMode ?? '',
  sssDepartment: s.sssDepartment ?? '',
  mealPlan: s.mealPlan ?? '',
  napSchedule: s.napSchedule ?? '',
  attendanceSchedule: s.attendanceSchedule ?? '',
  emergencyContactPhone: s.emergencyContactPhone ?? '',
  emergencyContactRelationship: s.emergencyContactRelationship ?? '',
  residentialAddress: s.residentialAddress ?? '',
  medicalConditions: s.medicalConditions ?? [],
  allergies: s.allergies ?? [],
  immunizations: s.immunizations ?? [],
  medicalNotes: s.medicalNotes ?? '',
})

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="bg-white rounded-xl shadow-sm p-6 space-y-4">
      <div>
        <h2 className="text-base font-bold text-gray-900">{title}</h2>
        {hint && <p className="text-sm text-gray-600">{hint}</p>}
      </div>
      {children}
    </section>
  )
}

function Locked({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="bg-gray-50 rounded-lg p-3">
      <span className="text-[11px] font-medium text-gray-500 flex items-center gap-1">
        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
        </svg>
        {label}
      </span>
      <span className="block text-sm font-semibold text-gray-900">{children}</span>
    </div>
  )
}

export default function EditStudentPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { data: student, isLoading } = useStudent(id)

  if (isLoading || !student) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }
  if (student.status === 'ARCHIVED') {
    return (
      <div className="min-h-screen bg-gray-50">
        <UnifiedSidebar />
        <div className="pl-72 p-10">
          <div className="bg-white rounded-xl shadow-sm p-8 text-center space-y-3">
            <p className="text-gray-900 font-semibold">{formatPersonName(student.fullName)} is archived. Restore the learner before editing.</p>
            <button onClick={() => navigate(`/students/${student.id}`)} className="px-4 py-2 rounded-lg bg-blue-600 text-white font-medium">
              Back to profile
            </button>
          </div>
        </div>
      </div>
    )
  }
  return <EditForm student={student} />
}

function EditForm({ student }: { student: Student }) {
  const navigate = useNavigate()
  const { isAdmin } = useStudentPermissions()
  const { data: reference } = useReferenceData()
  const update = useUpdateStudent(student.id)
  const upload = useUploadImage()

  const initial = toForm(student)
  const [form, setForm] = useState<Form>(initial)
  const [reason, setReason] = useState('')
  const [photoFile, setPhotoFile] = useState<File | null>(null)
  const [photoPreview, setPhotoPreview] = useState<string | null>(student.photoUrl)

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }))
  const text = (key: keyof Form) => ({
    value: form[key] as string,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => set(key, e.target.value as never),
  })

  const section = student.schoolSection
  const ey = section === 'EARLY_YEARS'
  const lgas = (reference?.localGovernments ?? []).filter((l) => l.stateId === form.stateOfOriginId)

  // Identity changes need a School Admin + reason. Adding a missing NIN doesn't.
  const identityChanged =
    form.firstName.trim() !== initial.firstName ||
    form.lastName.trim() !== initial.lastName ||
    form.gender !== initial.gender ||
    form.dateOfBirth !== initial.dateOfBirth ||
    (!!initial.nin && form.nin.trim() !== initial.nin)
  const identityLocked = !isAdmin
  const ninLocked = identityLocked && !!initial.nin
  const ninValid = !form.nin || /^\d{11}$/.test(form.nin)
  // Only a changed date is checked against the tier's age band (matches the server)
  const dobRange = dobBounds(section)
  const dobProblem = form.dateOfBirth !== initial.dateOfBirth ? dobError(section, form.dateOfBirth) : null

  const onPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const problem = validateImageFile(file)
    if (problem) return void toast.error(problem)
    setPhotoFile(file)
    setPhotoPreview(URL.createObjectURL(file))
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!ninValid) return void toast.error('NIN must be 11 digits')
    if (dobProblem) return void toast.error(dobProblem)
    const phoneProblem = phoneFieldError(form.emergencyContactPhone, { label: 'Emergency phone' })
    if (phoneProblem) return void toast.error(phoneProblem)
    if (identityChanged && !reason.trim()) return void toast.error('Give a reason for the identity correction')

    let photoKey = student.photoKey ?? undefined
    if (photoFile) {
      try {
        photoKey = (await upload.mutateAsync({ file: photoFile, category: 'STUDENT_PHOTO' })).key
      } catch (err: any) {
        return void toast.error(err?.message || 'Photo upload failed')
      }
    }

    const blank = (v: string) => (v.trim() ? v.trim() : undefined)
    update.mutate(
      {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        gender: form.gender,
        dateOfBirth: form.dateOfBirth,
        nin: blank(form.nin),
        reason: identityChanged ? reason.trim() : undefined,
        photoKey,
        stateOfOriginId: blank(form.stateOfOriginId),
        lgaId: blank(form.lgaId),
        bloodGroup: blank(form.bloodGroup),
        genotype: blank(form.genotype),
        religion: blank(form.religion),
        nationality: blank(form.nationality),
        residencyStatus: blank(form.residencyStatus),
        transportMode: form.residencyStatus === 'DAY' ? blank(form.transportMode) : undefined,
        sssDepartment: section === 'SENIOR_SECONDARY' ? blank(form.sssDepartment) : undefined,
        mealPlan: ey ? blank(form.mealPlan) : undefined,
        napSchedule: ey ? blank(form.napSchedule) : undefined,
        attendanceSchedule: ey ? blank(form.attendanceSchedule) : undefined,
        emergencyContactPhone: blank(form.emergencyContactPhone),
        emergencyContactRelationship: blank(form.emergencyContactRelationship),
        residentialAddress: blank(form.residentialAddress),
        medicalConditions: form.medicalConditions,
        allergies: form.allergies,
        immunizations: ey ? form.immunizations : [],
        medicalNotes: blank(form.medicalNotes),
      },
      {
        onSuccess: (s) => {
          toast.success(`${formatPersonName(s.fullName)}'s profile was updated`)
          navigate(`/students/${s.id}`)
        },
        onError: (err: any) => toast.error(err?.message || 'Could not save changes'),
      }
    )
  }

  const busy = upload.isPending || update.isPending

  return (
    <div className="min-h-screen bg-gray-50">
      <UnifiedSidebar />
      <div className="pl-72 pt-16">
        <PageHeader />
        <main className="px-8 py-6">
          <form onSubmit={submit} className="max-w-[1100px] mx-auto space-y-6 pb-12">
            <div className="flex items-center gap-2 text-gray-600 text-sm">
              <button type="button" onClick={() => navigate('/student-directory')} className="hover:text-blue-600">
                Learner Directory
              </button>
              <span>›</span>
              <button type="button" onClick={() => navigate(`/students/${student.id}`)} className="hover:text-blue-600">
                {formatPersonName(student.fullName)}
              </button>
              <span>›</span>
              <span className="text-blue-600 font-semibold">Edit</span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <h1 className="text-3xl font-bold text-gray-900">Edit Learner Profile</h1>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => navigate(`/students/${student.id}`)}
                  className="px-4 py-2.5 rounded-lg bg-white text-gray-700 font-medium hover:bg-gray-100 shadow-sm"
                >
                  Cancel
                </button>
                <button type="submit" disabled={busy} className="px-6 py-2.5 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700 shadow-md disabled:opacity-50">
                  {upload.isPending ? 'Uploading photo…' : update.isPending ? 'Saving…' : 'Save Changes'}
                </button>
              </div>
            </div>

            <Section title="Fixed at admission" hint="These never change here. Class arm and guardians are changed from the profile page.">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                <Locked label="Admission number">
                  <span className="font-mono">{student.admissionNumber}</span>
                </Locked>
                <Locked label="Tier">{SECTION_LABEL[section]}</Locked>
                <Locked label="Class arm">{student.classArmName ?? '—'}</Locked>
                <Locked label="Admission type">
                  <CodeSetLabel codeSet="ADMISSION_TYPE" value={student.admissionType} />
                </Locked>
              </div>
            </Section>

            <Section
              title="Identity"
              hint={
                isAdmin
                  ? 'Corrections to names, date of birth, gender or an existing NIN need a reason and are kept in the record history.'
                  : 'Only a School Admin can correct these. You can add a NIN if none was recorded.'
              }
            >
              <div className="grid grid-cols-1 md:grid-cols-[160px_1fr] gap-6">
                <div className="flex flex-col items-center gap-2">
                  <div className="relative w-36 h-40 rounded-xl overflow-hidden bg-gray-100">
                    {photoPreview ? (
                      <img src={photoPreview} alt={formatPersonName(student.fullName)} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-gray-400 text-sm">No photo</div>
                    )}
                  </div>
                  <label className="text-sm font-semibold text-blue-600 cursor-pointer hover:underline">
                    {photoPreview ? 'Change photo' : 'Upload photo'}
                    <input type="file" accept={IMAGE_ACCEPT} onChange={onPhoto} className="hidden" />
                  </label>
                  <p className="text-[11px] text-gray-500 text-center">JPEG, PNG or WebP • max 5 MB</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className={labelCls}>First name</label>
                    <input {...text('firstName')} required maxLength={100} disabled={identityLocked} className={fieldCls} />
                  </div>
                  <div>
                    <label className={labelCls}>Surname</label>
                    <input {...text('lastName')} required maxLength={100} disabled={identityLocked} className={fieldCls} />
                  </div>
                  <div>
                    <label className={labelCls}>Gender</label>
                    <CodeSetSelect
                      codeSet="GENDER"
                      value={form.gender}
                      onChange={(v) => set('gender', v)}
                      required
                      includeRetired
                      disabled={identityLocked}
                      className={fieldCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Date of birth</label>
                    <input
                      type="date"
                      {...text('dateOfBirth')}
                      required
                      min={dobRange.min}
                      max={dobRange.max}
                      disabled={identityLocked}
                      className={fieldCls}
                    />
                    {dobProblem ? (
                      <p className="text-xs text-red-600 mt-1">{dobProblem}</p>
                    ) : (
                      !identityLocked && (
                        <p className="text-xs text-gray-500 mt-1">Allowed for {SECTION_LABEL[section]}: {STUDENT_AGE_BANDS[section].label} old</p>
                      )
                    )}
                  </div>
                  <div>
                    <label className={labelCls}>NIN</label>
                    <input
                      value={form.nin}
                      onChange={(e) => set('nin', e.target.value.replace(/\D/g, '').slice(0, 11))}
                      inputMode="numeric"
                      placeholder="11 digits"
                      disabled={ninLocked}
                      className={`${fieldCls} font-mono`}
                    />
                    {!ninValid && <p className="text-xs text-red-600 mt-1">NIN must be 11 digits</p>}
                  </div>
                  {identityChanged && (
                    <div className="md:col-span-2 bg-purple-50 rounded-xl p-3">
                      <label className={labelCls}>Reason for the identity correction</label>
                      <input
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        maxLength={500}
                        required
                        placeholder="e.g. Name misspelt at admission; birth certificate sighted"
                        className={fieldCls}
                      />
                    </div>
                  )}
                </div>
              </div>
            </Section>

            <Section title="Bio-data">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>State of origin</label>
                  <select
                    value={form.stateOfOriginId}
                    onChange={(e) => setForm((f) => ({ ...f, stateOfOriginId: e.target.value, lgaId: '' }))}
                    className={fieldCls}
                  >
                    <option value="">Select state</option>
                    {(reference?.states ?? []).map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>LGA</label>
                  <select {...text('lgaId')} disabled={!form.stateOfOriginId} className={fieldCls}>
                    <option value="">{form.stateOfOriginId ? 'Select LGA' : 'Select a state first'}</option>
                    {lgas.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Nationality</label>
                  <CodeSetSelect codeSet="NATIONALITY" value={form.nationality} onChange={(v) => set('nationality', v)} includeRetired className={fieldCls} />
                </div>
                <div>
                  <label className={labelCls}>Religion</label>
                  <CodeSetSelect codeSet="RELIGION" value={form.religion} onChange={(v) => set('religion', v)} includeRetired className={fieldCls} />
                </div>
              </div>
            </Section>

            <Section title="Placement details">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>Residency</label>
                  <CodeSetSelect
                    codeSet="RESIDENCY_STATUS"
                    value={form.residencyStatus}
                    onChange={(v) => set('residencyStatus', v)}
                    includeRetired
                    className={fieldCls}
                  />
                </div>
                {form.residencyStatus === 'DAY' && (
                  <div>
                    <label className={labelCls}>Transport</label>
                    <CodeSetSelect
                      codeSet="TRANSPORT_MODE"
                      value={form.transportMode}
                      onChange={(v) => set('transportMode', v)}
                      includeRetired
                      className={fieldCls}
                    />
                  </div>
                )}
                {section === 'SENIOR_SECONDARY' && (
                  <div>
                    <label className={labelCls}>SSS department</label>
                    <CodeSetSelect
                      codeSet="SSS_DEPARTMENT"
                      value={form.sssDepartment}
                      onChange={(v) => set('sssDepartment', v)}
                      includeRetired
                      className={fieldCls}
                    />
                  </div>
                )}
                {ey && (
                  <>
                    <div>
                      <label className={labelCls}>Meal plan</label>
                      <CodeSetSelect codeSet="MEAL_PLAN" value={form.mealPlan} onChange={(v) => set('mealPlan', v)} includeRetired className={fieldCls} />
                    </div>
                    <div>
                      <label className={labelCls}>Nap schedule</label>
                      <CodeSetSelect codeSet="NAP_SCHEDULE" value={form.napSchedule} onChange={(v) => set('napSchedule', v)} includeRetired className={fieldCls} />
                    </div>
                    <div>
                      <label className={labelCls}>Attendance schedule</label>
                      <CodeSetSelect
                        codeSet="ATTENDANCE_SCHEDULE"
                        value={form.attendanceSchedule}
                        onChange={(v) => set('attendanceSchedule', v)}
                        includeRetired
                        className={fieldCls}
                      />
                    </div>
                  </>
                )}
              </div>
            </Section>

            <Section title="Medical">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>Blood group</label>
                  <CodeSetSelect codeSet="BLOOD_GROUP" value={form.bloodGroup} onChange={(v) => set('bloodGroup', v)} includeRetired className={fieldCls} />
                </div>
                <div>
                  <label className={labelCls}>Genotype</label>
                  <CodeSetSelect codeSet="GENOTYPE" value={form.genotype} onChange={(v) => set('genotype', v)} includeRetired className={fieldCls} />
                </div>
              </div>
              <div>
                <label className={labelCls}>Medical conditions</label>
                <CodeSetCheckboxGroup codeSet="MEDICAL_CONDITION" includeRetired value={form.medicalConditions} onChange={(v) => set('medicalConditions', v)} />
              </div>
              <div>
                <label className={labelCls}>Allergies</label>
                <CodeSetCheckboxGroup codeSet="ALLERGY" includeRetired value={form.allergies} onChange={(v) => set('allergies', v)} />
              </div>
              {ey && (
                <div>
                  <label className={labelCls}>Immunizations</label>
                  <CodeSetCheckboxGroup codeSet="IMMUNIZATION" includeRetired value={form.immunizations} onChange={(v) => set('immunizations', v)} />
                </div>
              )}
              <div>
                <label className={labelCls}>Medical notes</label>
                <textarea {...text('medicalNotes')} rows={3} maxLength={1000} className={fieldCls} />
              </div>
            </Section>

            <Section title="Contacts" hint="Guardians are managed from the profile page.">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className={labelCls}>Residential address</label>
                  <textarea {...text('residentialAddress')} rows={2} maxLength={500} className={fieldCls} />
                </div>
                <div>
                  <label className={labelCls}>Emergency phone</label>
                  <PhoneInput
                    value={form.emergencyContactPhone}
                    onChange={(v) => set('emergencyContactPhone', v)}
                    label="Emergency phone"
                    className={`${fieldCls} pr-4`}
                  />
                </div>
                <div>
                  <label className={labelCls}>Emergency contact relationship</label>
                  <CodeSetSelect
                    codeSet="RELATIONSHIP"
                    value={form.emergencyContactRelationship}
                    onChange={(v) => set('emergencyContactRelationship', v)}
                    includeRetired
                    className={fieldCls}
                  />
                </div>
              </div>
            </Section>
          </form>
        </main>
        <PageFooter />
      </div>
    </div>
  )
}
