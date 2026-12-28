import { useEffect, useState } from 'react'
import { useSessionOptions } from '@/hooks/use-academic-calendar'
import { SessionStartBanner } from '@/components/academic-calendar/SessionStartBanner'
import { JOINING_ROUTES, type JoiningRoute } from '@/lib/students/joining'
import { usePossibleMatches } from '@/hooks/use-students'
import { useGuardianLookup, detailsFromAccount } from '@/hooks/use-guardian-lookup'
import { GuardianEmailHint } from '@/components/students/GuardianEmailHint'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useApplication, useIntakes } from '@/hooks/use-admissions'
import toast from 'react-hot-toast'
import { UnifiedSidebar } from '@/components/layout/UnifiedSidebar'
import { useCurrentSchool } from '@/hooks/use-schools'
import { useAuth } from '@/store'
import { CodeSetCheckboxGroup, CodeSetRadioGroup, CodeSetSelect } from '@/components/code-sets/CodeSetField'
import { useReferenceData } from '@/hooks/use-locations'
import type { CodeSetOption } from '@/types'
import type { SchoolSection } from '@/types/class-arm'
import { useEnrollStudent } from '@/hooks/use-students'
import { PhoneInput } from '@/components/forms/PhoneInput'
import { phoneFieldError } from '@/lib/validations/phone'
import { STUDENT_AGE_BANDS, dobBounds, dobError } from '@/lib/validations/student-age'
import { IMAGE_ACCEPT, useUploadImage, validateImageFile } from '@/hooks/use-files'
import { ClassPlacementFields, EMPTY_PLACEMENT, type PlacementValue } from '@/components/students/ClassPlacementFields'

import { PageHeader } from '@/components/layout/PageHeader'
import { PageFooter } from '@/components/layout/PageFooter'
import { formatOrgName, formatPersonName } from '@/lib/format-name'
type AcademicTier = 'earlyYears' | 'primary' | 'jss' | 'sss'

/** Card tier -> school section / educational tier used by the backend. */
const TIER_SECTION: Record<AcademicTier, SchoolSection> = {
  earlyYears: 'EARLY_YEARS',
  primary: 'PRIMARY',
  jss: 'JUNIOR_SECONDARY',
  sss: 'SENIOR_SECONDARY',
}
const TIERS = Object.keys(TIER_SECTION) as AcademicTier[]

/** "Age: 12 Yrs, 4 Mos" from a YYYY-MM-DD date of birth. */
function ageLabel(dob: string) {
  if (!dob) return ''
  const birth = new Date(dob)
  const now = new Date()
  let months = (now.getFullYear() - birth.getFullYear()) * 12 + (now.getMonth() - birth.getMonth())
  if (now.getDate() < birth.getDate()) months -= 1
  if (Number.isNaN(months) || months < 0) return ''
  return `Age: ${Math.floor(months / 12)} Yrs, ${months % 12} Mos`
}

const selectCls =
  'w-full px-4 py-3 rounded-xl bg-gray-50 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:opacity-60'

/** Subject hints shown under SSS department options (display only; options come from SSS_DEPARTMENT). */
const SSS_TRACK_HINTS: Record<string, string> = {
  SCIENCE: 'Physics, Chem, Bio, F/Math',
  COMMERCIAL: 'Accounts, Commerce, Econ',
  ARTS: 'Lit-in-English, Govt, CRS/IRS',
  TECHNICAL: 'Tech Drawing, Basic Electronics',
}

/** "07:30 – 16:00" from a code value's start/end attributes, if present. */
const hoursOf = (o: CodeSetOption) =>
  o.attributes?.start && o.attributes?.end ? `${o.attributes.start} – ${o.attributes.end}` : ''

export default function EnrollStudentPage() {
  const navigate = useNavigate()
  const { data: school, isLoading } = useCurrentSchool()
  const { user } = useAuth()

  const [selectedTier, setSelectedTier] = useState<AcademicTier>('primary')
  // Session/term, class level and arm come from the DB for this tenant & school
  const [placement, setPlacement] = useState<PlacementValue>(EMPTY_PLACEMENT)
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [dateOfBirth, setDateOfBirth] = useState('')
  // Calendar only offers birth dates allowed for the selected tier; re-checked when the tier changes
  const dobRange = dobBounds(TIER_SECTION[selectedTier])
  const dobProblem = dobError(TIER_SECTION[selectedTier], dateOfBirth)
  const [nin, setNin] = useState('')
  const [guardianFirstName, setGuardianFirstName] = useState('')
  const [guardianLastName, setGuardianLastName] = useState('')
  const [guardianEmail, setGuardianEmail] = useState('')
  const [guardianPhone, setGuardianPhone] = useState('')
  const [emergencyPhone, setEmergencyPhone] = useState('')
  const [residentialAddress, setResidentialAddress] = useState('')
  const [medicalNotes, setMedicalNotes] = useState('')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [photoPreview, setPhotoPreview] = useState<string | null>(null)
  // Options come from the tenant's application code sets (stored value = code)
  const [gender, setGender] = useState('')
  const [bloodGroup, setBloodGroup] = useState('')
  const [genotype, setGenotype] = useState('')
  const [religion, setReligion] = useState('')
  const [nationality, setNationality] = useState('NG')
  const [admissionType, setAdmissionType] = useState('')
  const [joiningRoute, setJoiningRoute] = useState<JoiningRoute | ''>('')
  const [joiningNote, setJoiningNote] = useState('')
  const [existingAdmissionNumber, setExistingAdmissionNumber] = useState('')
  // Existing learner only: started in the class earlier this term (empty = today)
  const [classStartDate, setClassStartDate] = useState('')
  const { sessions: sessionOptions } = useSessionOptions()
  const [confirmDifferent, setConfirmDifferent] = useState(false)
  const [stateOfOrigin, setStateOfOrigin] = useState('')
  const [lga, setLga] = useState('')
  const [residency, setResidency] = useState('')
  const [transportMode, setTransportMode] = useState('')
  const [attendanceSchedule, setAttendanceSchedule] = useState('')
  const [mealPlan, setMealPlan] = useState('')
  const [napSchedule, setNapSchedule] = useState('')
  const [sssDepartment, setSssDepartment] = useState('')
  const [guardianRelationship, setGuardianRelationship] = useState('')
  const [emergencyRelationship, setEmergencyRelationship] = useState('')
  const [medicalConditions, setMedicalConditions] = useState<string[]>([])
  const [allergies, setAllergies] = useState<string[]>([])
  const [immunizations, setImmunizations] = useState<string[]>([])
  // States and LGAs come from the locations reference API, not code sets
  const { data: reference } = useReferenceData()
  const lgasForState = (reference?.localGovernments ?? []).filter((l) => l.stateId === stateOfOrigin)
  const enrollStudent = useEnrollStudent()
  const uploadPhoto = useUploadImage()
  const submitting = uploadPhoto.isPending || enrollStudent.isPending

  // ---- Confirm Enrol from an admission application: pre-fill what the applicant gave us
  const [searchParams] = useSearchParams()
  const applicationId = searchParams.get('application')
  const { data: applicationDetail } = useApplication(applicationId)
  const application = applicationDetail?.application
  // The learner joins the session (and term) their intake was for
  const { data: intakes = [] } = useIntakes()
  const admittedIntake = application ? intakes.find((i) => i.id === application.intakeId) : undefined
  const admittedFor = admittedIntake?.sessionId
    ? { sessionId: admittedIntake.sessionId, termId: admittedIntake.termId, intakeName: admittedIntake.name }
    : undefined
  /** Details from the admission application are fixed: they are what the guardian applied with and accepted. */
  const locked = !!application
  // Guardian email check (not for an admitted applicant: their details are fixed by the application)
  const guardianLookup = useGuardianLookup(guardianEmail, !locked)
  const guardianFromAccount = !locked && detailsFromAccount(guardianLookup.result)
  const [guardianFilledFor, setGuardianFilledFor] = useState('')
  useEffect(() => {
    const r = guardianLookup.result
    const key = guardianEmail.trim().toLowerCase()
    if (locked || r?.status !== 'HERE' || guardianFilledFor === key) return
    setGuardianFilledFor(key)
    if (r.firstName) setGuardianFirstName(r.firstName)
    if (r.lastName) setGuardianLastName(r.lastName)
    if (r.phone) setGuardianPhone(r.phone)
    if (r.relationship) setGuardianRelationship((x) => x || r.relationship!)
  }, [guardianLookup.result, guardianFilledFor, guardianEmail, locked])
  useEffect(() => {
    if (!application) return
    const tier = (Object.keys(TIER_SECTION) as AcademicTier[]).find((t) => TIER_SECTION[t] === application.section)
    if (tier) setSelectedTier(tier)
    setFirstName(application.firstName)
    setLastName(application.lastName)
    setDateOfBirth(application.dateOfBirth)
    setGender(application.gender)
    setAdmissionType(application.admissionType)
    setGuardianFirstName(application.guardian.firstName)
    setGuardianLastName(application.guardian.lastName)
    setGuardianRelationship(application.guardian.relationship)
    setGuardianPhone(application.guardian.phone)
    setGuardianEmail(application.guardian.email)
    setPlacement((p) => ({ ...p, classLevel: application.level, classArmId: '' }))
    // Fill in once, when the application has loaded
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [application?.id])

  // ---- Required-field checks (our own messages; the browser's pop-ups are switched off with noValidate).
  // Keys are in on-screen order so the first problem is the one we scroll to.
  const section = TIER_SECTION[selectedTier]
  const isEarly = section === 'EARLY_YEARS'
  const isNigerian = nationality === 'NG'
  const errors: Record<string, string> = {}
  if (!placement.academicSessionId || !placement.academicTermId) errors.placement = 'Select the academic session and term'
  else if (!placement.classArmId) errors.placement = 'Select a classroom arm'
  if (isEarly && !attendanceSchedule) errors.attendanceSchedule = 'Select the attendance schedule'
  if (section === 'SENIOR_SECONDARY' && !sssDepartment) errors.sssDepartment = 'Select a department track'
  if (!isEarly && !residency) errors.residency = 'Select the residency status'
  if (!isEarly && residency === 'DAY' && !transportMode) errors.transportMode = 'Select how the learner gets to school'
  if (!firstName.trim()) errors.firstName = 'Enter the first name'
  if (!lastName.trim()) errors.lastName = 'Enter the surname'
  if (!gender) errors.gender = 'Select the gender'
  if (!dateOfBirth) errors.dateOfBirth = 'Enter the date of birth'
  else if (dobProblem) errors.dateOfBirth = dobProblem
  if (nin && !/^\d{11}$/.test(nin)) errors.nin = 'NIN must be exactly 11 digits'
  if (isNigerian && !stateOfOrigin) errors.stateOfOrigin = 'Select the state of origin'
  if (isNigerian && !lga) errors.lga = 'Select the LGA'
  if (!nationality) errors.nationality = 'Select the nationality'
  if (!admissionType) errors.admissionType = 'Select the admission type'
  // A direct enrolment says how the learner is joining (new applicants go through Admissions)
  if (!application && !joiningRoute) errors.joiningRoute = 'Say how this learner is joining'
  if (!application && joiningRoute === 'SPECIAL_PLACEMENT' && !joiningNote.trim()) errors.joiningNote = 'Give the reason for a special placement'
  // Existing and returning learners keep the number the school already gave them
  const keepsNumber = !application && (joiningRoute === 'MIGRATED' || joiningRoute === 'RETURNING')
  const typedNumber = keepsNumber ? existingAdmissionNumber.trim() : ''
  if (keepsNumber && joiningRoute === 'MIGRATED' && !typedNumber) errors.existingAdmissionNumber = "Enter the learner's current admission number"
  // The term they join bounds an existing learner's start date: its first day to today
  const joinTerm = sessionOptions.find((x) => x.id === placement.academicSessionId)?.terms?.find((t) => t.id === placement.academicTermId)
  const todayIso = new Date().toLocaleDateString('en-CA')
  const sinceMax = joinTerm && joinTerm.endDate < todayIso ? joinTerm.endDate : todayIso
  const sendsSince = !application && joiningRoute === 'MIGRATED' && !!classStartDate && classStartDate < todayIso
  if (sendsSince && joinTerm && classStartDate < joinTerm.startDate) errors.classStartDate = `Not before the term began (${joinTerm.startDate})`
  if (sendsSince && classStartDate > sinceMax) errors.classStartDate = `Not after ${sinceMax}`
  // The same child already in the school?
  const { matches, checking: checkingMatches } = usePossibleMatches({ firstName, lastName, dateOfBirth, admissionNumber: typedNumber })
  const numberTakenBy = matches.find((m) => m.reason === 'Same admission number')
  const sameChild = matches.filter((m) => m.reason === 'Same name and date of birth')
  if (numberTakenBy) errors.existingAdmissionNumber = `${formatPersonName(numberTakenBy.name)} already has admission number ${numberTakenBy.admissionNumber}`
  if (sameChild.length > 0 && !confirmDifferent) errors.duplicate = 'A learner with the same name and date of birth is already in the school. Check below.'
  useEffect(() => setConfirmDifferent(false), [firstName, lastName, dateOfBirth])
  if (!guardianFromAccount && !guardianFirstName.trim()) errors.guardianFirstName = "Enter the guardian's first name"
  if (!guardianFromAccount && !guardianLastName.trim()) errors.guardianLastName = "Enter the guardian's surname"
  if (!guardianRelationship) errors.guardianRelationship = 'Select the relationship to the learner'
  if (!guardianEmail.trim()) errors.guardianEmail = "Enter the guardian's email"
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guardianEmail.trim())) errors.guardianEmail = 'Enter a valid email address'
  if (guardianLookup.result?.status === 'UNUSABLE') errors.guardianEmail = guardianLookup.result.message ?? 'This email cannot be used for a guardian'
  const guardianPhoneProblem = guardianFromAccount ? undefined : phoneFieldError(guardianPhone, { required: true, label: 'Guardian phone' })
  if (guardianPhoneProblem) errors.guardianPhone = guardianPhoneProblem
  const emergencyPhoneProblem = phoneFieldError(emergencyPhone, { label: 'Emergency phone' })
  if (emergencyPhoneProblem) errors.emergencyPhone = emergencyPhoneProblem
  if (emergencyPhone && !emergencyRelationship) errors.emergencyRelationship = 'Select the emergency contact relationship'
  if (!residentialAddress.trim()) errors.residentialAddress = 'Enter the residential address'

  // Messages appear after the first submit attempt and then update live as fields are filled.
  const [showErrors, setShowErrors] = useState(false)
  const err = (k: string) => (showErrors ? errors[k] : undefined)
  const bad = (k: string) => (err(k) ? ' ring-2 ring-red-500 bg-red-50' : '')
  const FieldError = ({ k }: { k: string }) =>
    err(k) ? (
      <p className="text-xs font-medium text-red-600 mt-1.5 flex items-center gap-1" role="alert">
        <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        {err(k)}
      </p>
    ) : null

  // Only tiers this school offers can be selected
  // initialData (selected school) may not carry tiers yet: then every tier stays open and the server enforces
  const schoolTiers = ((school as { educationalTiers?: string[] } | undefined)?.educationalTiers ?? []) as string[]
  const offeredTiers = schoolTiers.length ? TIERS.filter((t) => schoolTiers.includes(TIER_SECTION[t])) : TIERS
  const firstOffered = offeredTiers[0]
  const selectedOffered = offeredTiers.includes(selectedTier)
  // Check the tier as it is now, not as this render saw it: an applicant's tier set in the same
  // moment (Enrol from an application) must not be replaced by the first offered tier
  const offeredKey = offeredTiers.join(',')
  useEffect(() => {
    if (!selectedOffered && firstOffered) {
      setSelectedTier((current) => (offeredKey.split(',').includes(current) ? current : firstOffered))
    }
  }, [selectedOffered, firstOffered, offeredKey])

  const selectTier = (tier: AcademicTier) => {
    if (locked || !offeredTiers.includes(tier) || tier === selectedTier) return
    setSelectedTier(tier)
    // Class level and arm are tier-specific; keep the session/term
    setPlacement((p) => ({ ...p, classLevel: '', classArmId: '' }))
    setSssDepartment('')
    // A different tier is a fresh start: hide the previous tier's messages until the next submit
    setShowErrors(false)
  }

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0]
      const problem = validateImageFile(file)
      if (problem) {
        toast.error(problem)
        e.target.value = ''
        return
      }
      setSelectedFile(file)
      const reader = new FileReader()
      reader.onloadend = () => {
        setPhotoPreview(reader.result as string)
      }
      reader.readAsDataURL(file)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitting) return
    const problems = Object.keys(errors)
    if (problems.length) {
      setShowErrors(true)
      toast.error(problems.length === 1 ? errors[problems[0]] : `${problems.length} required fields need attention`)
      document.querySelector(`[data-field="${problems[0]}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }

    // Passport photo goes to object storage first; the student record keeps its key
    let photoKey: string | undefined
    if (selectedFile) {
      try {
        photoKey = (await uploadPhoto.mutateAsync({ file: selectedFile, category: 'STUDENT_PHOTO' })).key
      } catch (err: any) {
        return void toast.error(err?.message || 'Photo upload failed')
      }
    }

    const early = isEarly
    enrollStudent.mutate(
      {
        schoolSection: section,
        classArmId: placement.classArmId,
        academicSessionId: placement.academicSessionId,
        academicTermId: placement.academicTermId,
        residencyStatus: early ? undefined : residency || undefined,
        transportMode: !early && residency === 'DAY' ? transportMode || undefined : undefined,
        sssDepartment: section === 'SENIOR_SECONDARY' ? sssDepartment : undefined,
        mealPlan: early ? mealPlan || undefined : undefined,
        napSchedule: early ? napSchedule || undefined : undefined,
        attendanceSchedule: early ? attendanceSchedule || undefined : undefined,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        gender,
        dateOfBirth,
        nin: nin.trim() || undefined,
        photoKey,
        stateOfOriginId: isNigerian ? stateOfOrigin || undefined : undefined,
        lgaId: isNigerian ? lga || undefined : undefined,
        bloodGroup: bloodGroup || undefined,
        genotype: genotype || undefined,
        religion: religion || undefined,
        nationality: nationality || undefined,
        admissionType: admissionType || undefined,
        joiningRoute: application ? undefined : joiningRoute || undefined,
        joiningNote: application ? undefined : joiningNote.trim() || undefined,
        existingAdmissionNumber: typedNumber || undefined,
        classStartDate: sendsSince ? classStartDate : undefined,
        confirmNotDuplicate: confirmDifferent,
        // An existing parent account supplies the name and phone (the server fills them)
        guardian: {
          firstName: guardianFromAccount ? '' : guardianFirstName.trim(),
          lastName: guardianFromAccount ? '' : guardianLastName.trim(),
          email: guardianEmail.trim(),
          phone: guardianFromAccount ? '' : guardianPhone,
          relationship: guardianRelationship,
        },
        emergencyContactPhone: emergencyPhone || undefined,
        emergencyContactRelationship: emergencyRelationship || undefined,
        residentialAddress: residentialAddress.trim() || undefined,
        medicalConditions,
        allergies,
        immunizations: early ? immunizations : [],
        medicalNotes: medicalNotes.trim() || undefined,
        admissionApplicationId: application?.id,
      },
      {
        onSuccess: (student) => {
          toast.success(`${formatPersonName(student.fullName)} enrolled into ${student.classArmName ?? 'class'} (${student.admissionNumber})`)
          if (student.guardian?.accountCreated) {
            toast.success(`Guardian account created. A verification email was sent to ${student.guardian.email}.`, { duration: 6000 })
          } else if (student.guardian) {
            toast(`Linked to ${formatPersonName(student.guardian.fullName)}'s existing guardian account.`, { duration: 6000 })
          }
          // The server marks the application enrolled in the same transaction
          if (application) navigate(`/admissions/applications/${application.id}`)
          else navigate('/student-directory')
        },
        onError: (err: any) => toast.error(err?.message || 'Enrollment failed'),
      }
    )
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-gray-600">Loading...</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <UnifiedSidebar />

      <div className="pl-72 pt-16">
        <PageHeader />
        <div className="p-6 max-w-[1400px] mx-auto">
          {application && (
            <div className="mb-4 flex items-start gap-3 px-4 py-3 rounded-xl bg-blue-50 ring-1 ring-blue-200 text-sm text-blue-900">
              <span className="material-symbols-outlined text-[20px]">how_to_reg</span>
              <span>
                Confirming enrolment for application <span className="font-semibold">{application.ref}</span> ({formatPersonName(application.firstName)} {formatPersonName(application.lastName)}, applied for{' '}
                {application.level}). The tier, class, child's details and primary guardian come from the application and <b>cannot be changed here</b>: they are what
                the guardian applied with and accepted. Choose the class arm and complete the rest.
                {application.offer?.answeredAt && (
                  <span className="block mt-1 text-blue-800">
                    Offer accepted{' '}
                    {application.offer.answeredVia === 'GUARDIAN_LINK'
                      ? `by the guardian (${application.offer.answeredBy}) online`
                      : `for the guardian, recorded by ${application.offer.answeredBy}`}{' '}
                    on {new Date(application.offer.answeredAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}.
                  </span>
                )}
              </span>
            </div>
          )}
          {/* Breadcrumb */}
          <div className="flex items-center gap-2 text-sm text-gray-600 mb-2">
            <span className="hover:text-blue-600 cursor-pointer transition-colors">Learner Management</span>
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
            <span
              onClick={() => navigate('/admissions-enrollment')}
              className="hover:text-blue-600 cursor-pointer transition-colors"
            >
              Admissions &amp; Enrollment
            </span>
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
            <span className="text-blue-600 font-semibold">Enroll New Learner</span>
          </div>

          {/* Page Header */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Enroll New Learner</h1>
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-blue-100 text-blue-700 text-xs font-bold uppercase">
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  Registry Form V3.4
                </span>
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-green-100 text-green-700 text-xs font-bold uppercase">
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  UBEC Accredited
                </span>
              </div>
              <p className="text-gray-600 max-w-3xl">
                Register a learner into the Nigerian education system. Form fields adapt dynamically based on selected academic tier (Early Years, Primary, JSS, or SSS).
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                className="px-4 py-2.5 rounded-lg bg-white hover:bg-gray-50 text-gray-700 font-medium flex items-center gap-2 transition-all shadow-sm border border-gray-200"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                </svg>
                Import via Excel/CSV
              </button>
              <button
                onClick={() => navigate('/admissions-enrollment')}
                type="button"
                className="px-4 py-2.5 rounded-lg bg-white hover:bg-gray-50 text-gray-600 font-medium transition-all shadow-sm border border-gray-200"
              >
                Cancel &amp; Return
              </button>
            </div>
          </div>

          {/* Tier Selection Cards */}
          <div className="mb-8">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold text-gray-500 uppercase tracking-wider">Step 1: Educational Framework Tier</h2>
              <span className="text-sm font-semibold text-green-600 flex items-center gap-1">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                Curriculum Standards Active
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Early Years Tier */}
              <button
                type="button"
                disabled={!offeredTiers.includes('earlyYears')}
                title={offeredTiers.includes('earlyYears') ? undefined : 'Not offered by this school'}
                onClick={() => selectTier('earlyYears')}
                className={`p-5 rounded-xl text-left transition-all relative disabled:opacity-40 disabled:cursor-not-allowed ${
                  selectedTier === 'earlyYears'
                    ? 'bg-blue-50 ring-2 ring-blue-600 shadow-md'
                    : 'bg-white shadow-sm hover:shadow-md opacity-75 hover:opacity-100'
                }`}
              >
                {selectedTier === 'earlyYears' && (
                  <div className="absolute top-0 right-4 px-3 py-1 bg-blue-600 text-white text-xs font-bold uppercase rounded-b-lg">
                    Active Tier
                  </div>
                )}
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-gray-500 uppercase">Stage 1</span>
                  <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <h3 className={`text-lg font-bold mb-1 ${selectedTier === 'earlyYears' ? 'text-blue-700' : 'text-gray-900'}`}>
                  Early Years / Nursery
                </h3>
                <p className="text-sm text-gray-600">Crèche, KG 1–2 • Early Childhood Development</p>
              </button>

              {/* Primary Tier */}
              <button
                type="button"
                disabled={!offeredTiers.includes('primary')}
                title={offeredTiers.includes('primary') ? undefined : 'Not offered by this school'}
                onClick={() => selectTier('primary')}
                className={`p-5 rounded-xl text-left transition-all relative disabled:opacity-40 disabled:cursor-not-allowed ${
                  selectedTier === 'primary'
                    ? 'bg-blue-50 ring-2 ring-blue-600 shadow-md'
                    : 'bg-white shadow-sm hover:shadow-md opacity-75 hover:opacity-100'
                }`}
              >
                {selectedTier === 'primary' && (
                  <div className="absolute top-0 right-4 px-3 py-1 bg-blue-600 text-white text-xs font-bold uppercase rounded-b-lg">
                    Active Tier
                  </div>
                )}
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-gray-500 uppercase">Stage 2</span>
                  <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                  </svg>
                </div>
                <h3 className={`text-lg font-bold mb-1 ${selectedTier === 'primary' ? 'text-blue-700' : 'text-gray-900'}`}>
                  Primary Education
                </h3>
                <p className="text-sm text-gray-600">Basic 1–6 • Universal Primary Baseline</p>
              </button>

              {/* JSS Tier */}
              <button
                type="button"
                disabled={!offeredTiers.includes('jss')}
                title={offeredTiers.includes('jss') ? undefined : 'Not offered by this school'}
                onClick={() => selectTier('jss')}
                className={`p-5 rounded-xl text-left transition-all relative disabled:opacity-40 disabled:cursor-not-allowed ${
                  selectedTier === 'jss'
                    ? 'bg-blue-50 ring-2 ring-blue-600 shadow-md'
                    : 'bg-white shadow-sm hover:shadow-md opacity-75 hover:opacity-100'
                }`}
              >
                {selectedTier === 'jss' && (
                  <div className="absolute top-0 right-4 px-3 py-1 bg-blue-600 text-white text-xs font-bold uppercase rounded-b-lg">
                    Active Tier
                  </div>
                )}
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-gray-500 uppercase">Stage 3</span>
                  <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                  </svg>
                </div>
                <h3 className={`text-lg font-bold mb-1 ${selectedTier === 'jss' ? 'text-blue-700' : 'text-gray-900'}`}>
                  Junior Secondary (JSS)
                </h3>
                <p className="text-sm text-gray-600">JSS 1–3 • Pre-Vocational Electives &amp; BECE</p>
              </button>

              {/* SSS Tier */}
              <button
                type="button"
                disabled={!offeredTiers.includes('sss')}
                title={offeredTiers.includes('sss') ? undefined : 'Not offered by this school'}
                onClick={() => selectTier('sss')}
                className={`p-5 rounded-xl text-left transition-all relative disabled:opacity-40 disabled:cursor-not-allowed ${
                  selectedTier === 'sss'
                    ? 'bg-blue-50 ring-2 ring-blue-600 shadow-md'
                    : 'bg-white shadow-sm hover:shadow-md opacity-75 hover:opacity-100'
                }`}
              >
                {selectedTier === 'sss' && (
                  <div className="absolute top-0 right-4 px-3 py-1 bg-blue-600 text-white text-xs font-bold uppercase rounded-b-lg">
                    Active Tier
                  </div>
                )}
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-gray-500 uppercase">Stage 4</span>
                  <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
                  </svg>
                </div>
                <h3 className={`text-lg font-bold mb-1 ${selectedTier === 'sss' ? 'text-blue-700' : 'text-gray-900'}`}>
                  Senior Secondary (SSS)
                </h3>
                <p className="text-sm text-gray-600">SSS 1–3 • WAEC / NECO Terminal Track</p>
              </button>
            </div>
          </div>

          {/* Main Form */}
          <form onSubmit={handleSubmit} noValidate className="space-y-6">
            <SessionStartBanner />
            {!application && (
              <div data-field="joiningRoute" className="bg-white rounded-2xl shadow-sm p-6">
                <div className="flex items-start justify-between gap-4 flex-wrap">
                  <div>
                    <h2 className="text-lg font-bold text-gray-900">How is this learner joining?</h2>
                    <p className="text-sm text-gray-600 mt-0.5">
                      This is a direct enrolment, without Admissions. The learner is active straight away, so the reason is recorded on their file and in the
                      direct-enrolment report.
                    </p>
                  </div>
                  <Link to="/admissions/new" className="text-sm font-semibold text-blue-700 hover:underline whitespace-nowrap">
                    New applicant? Register in Admissions →
                  </Link>
                </div>
                <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3" role="radiogroup" aria-label="How is this learner joining?">
                  {JOINING_ROUTES.map((r) => {
                    const on = joiningRoute === r.value
                    return (
                      <button
                        key={r.value}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => setJoiningRoute(r.value)}
                        className={`text-left rounded-xl p-3.5 ring-1 transition ${on ? 'ring-2 ring-blue-600 bg-blue-50' : 'ring-gray-200 hover:ring-blue-300 bg-white'}`}
                      >
                        <span className={`material-symbols-outlined text-[22px] ${on ? 'text-blue-700' : 'text-gray-500'}`}>{r.icon}</span>
                        <span className="block font-semibold text-sm text-gray-900 mt-1">{r.label}</span>
                        <span className="block text-xs text-gray-600 mt-0.5">{r.hint}</span>
                      </button>
                    )
                  })}
                </div>
                <FieldError k="joiningRoute" />
                {joiningRoute && (
                  <div data-field="joiningNote" className="mt-4">
                    <label className="block text-sm font-semibold text-gray-900 mb-2">
                      Note {joiningRoute === 'SPECIAL_PLACEMENT' ? <span className="text-red-600">*</span> : <span className="font-normal text-gray-500">(optional)</span>}
                    </label>
                    <input
                      value={joiningNote}
                      onChange={(e) => setJoiningNote(e.target.value)}
                      maxLength={300}
                      placeholder={JOINING_ROUTES.find((r) => r.value === joiningRoute)?.notePlaceholder}
                      className={"w-full px-4 py-3 rounded-xl bg-gray-50 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600" + bad('joiningNote')}
                    />
                    <FieldError k="joiningNote" />
                  </div>
                )}
                {keepsNumber && (
                  <div data-field="existingAdmissionNumber" className="mt-4 max-w-md">
                    <label className="block text-sm font-semibold text-gray-900 mb-2">
                      Current admission number{' '}
                      {joiningRoute === 'MIGRATED' ? <span className="text-red-600">*</span> : <span className="font-normal text-gray-500">(if they had one)</span>}
                    </label>
                    <input
                      value={existingAdmissionNumber}
                      onChange={(e) => setExistingAdmissionNumber(e.target.value)}
                      maxLength={40}
                      placeholder="e.g. FAG/2022/0145"
                      className={"w-full px-4 py-3 rounded-xl bg-gray-50 text-gray-900 font-mono focus:outline-none focus:ring-2 focus:ring-blue-600" + bad('existingAdmissionNumber')}
                    />
                    <FieldError k="existingAdmissionNumber" />
                    <p className="text-xs text-gray-500 mt-1">
                      {joiningRoute === 'MIGRATED'
                        ? 'Kept as it is on their file and report cards. No new number is made.'
                        : 'Leave blank to give them a new number. A learner archived in the system is brought back with Restore instead (see below).'}
                    </p>
                  </div>
                )}
                {!application && joiningRoute === 'MIGRATED' && (
                  <div data-field="classStartDate" className="mt-4 max-w-md">
                    <label className="block text-sm font-semibold text-gray-900 mb-2">
                      In this class since <span className="font-normal text-gray-500">(optional)</span>
                    </label>
                    <input
                      type="date"
                      value={classStartDate}
                      min={joinTerm?.startDate}
                      max={sinceMax}
                      onChange={(e) => setClassStartDate(e.target.value)}
                      className={'w-full px-4 py-3 rounded-xl bg-gray-50 text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-600' + bad('classStartDate')}
                    />
                    <FieldError k="classStartDate" />
                    <p className="text-xs text-gray-500 mt-1">
                      If they were already in this class earlier this term{joinTerm ? ` (from ${joinTerm.startDate})` : ''}, their registers start
                      then, so the school can fill in those days. Empty: from today. Earlier terms stay in the school's old records.
                    </p>
                  </div>
                )}
              </div>
            )}
            {/* SECTION 1: Academic Placement (Tier-Specific) */}
            <div className="bg-white rounded-2xl shadow-sm p-6 space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-gray-200">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold">1</div>
                  <div>
                    <h2 className="text-xl font-bold text-gray-900">Academic Placement</h2>
                    <p className="text-sm text-gray-600">Configure cohort stream, classroom allocation &amp; sports house</p>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full bg-blue-100 text-blue-700 text-xs font-bold uppercase">
                  Section I of III
                </span>
              </div>

              {/* Early Years Tier Form */}
              {selectedTier === 'earlyYears' && (
                <div className="space-y-6">
                  <ClassPlacementFields
                    section="EARLY_YEARS"
                    levelLabel="Target Early Years Class Level"
                    armLabelText="Learning Pod / Arm Allocation"
                    armsAsCards
                    value={placement}
                    onChange={setPlacement}
                    levelLocked={locked}
                    admittedFor={admittedFor}
                  />
                  <div data-field="placement" className="-mt-4">
                    <FieldError k="placement" />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-900 mb-2">Dietary &amp; Nap Schedule Cohort</label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <CodeSetSelect codeSet="MEAL_PLAN" name="mealPlan" value={mealPlan} onChange={setMealPlan} placeholder="Meal plan" className={selectCls} />
                      <CodeSetSelect
                        codeSet="NAP_SCHEDULE"
                        name="napSchedule"
                        value={napSchedule}
                        onChange={setNapSchedule}
                        placeholder="Nap schedule"
                        className={selectCls}
                      />
                    </div>
                  </div>

                  <div data-field="attendanceSchedule">
                    <label className="block text-sm font-semibold text-gray-900 mb-2">Daycare / Attendance Schedule <span className="text-red-600">*</span></label>
                    <CodeSetRadioGroup
                      codeSet="ATTENDANCE_SCHEDULE"
                      name="attendanceSchedule"
                      value={attendanceSchedule}
                      onChange={setAttendanceSchedule}
                      className="grid grid-cols-2 gap-3"
                      renderOption={(o, selected) => (
                        <span className={`block p-3 rounded-xl font-semibold text-center ${selected ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}>
                          {o.label}
                          {hoursOf(o) && <span className="block text-xs font-normal opacity-80">{hoursOf(o)}</span>}
                        </span>
                      )}
                    />
                    <FieldError k="attendanceSchedule" />
                  </div>
                </div>
              )}

              {/* Primary Tier Form */}
              {selectedTier === 'primary' && (
                <div className="space-y-6">
                  <ClassPlacementFields
                    section="PRIMARY"
                    levelLabel="Target Primary Class Level"
                    armLabelText="Classroom Arm Allocation"
                    value={placement}
                    onChange={setPlacement}
                    levelLocked={locked}
                    admittedFor={admittedFor}
                  />
                  <div data-field="placement" className="-mt-4">
                    <FieldError k="placement" />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    <div>
                      <label className="block text-sm font-semibold text-gray-900 mb-2">Sports House Assignment</label>
                      <select className="w-full px-4 py-3 rounded-xl bg-gray-50 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600">
                        <option selected>Dan Fodio House (Green) • Balanced Allocation</option>
                        <option>Moremi House (Yellow)</option>
                        <option>Nnamdi Azikiwe House (Blue)</option>
                        <option>Obafemi Awolowo House (Red)</option>
                      </select>
                    </div>

                    <div data-field="residency">
                      <label className="block text-sm font-semibold text-gray-900 mb-2">Residency Status <span className="text-red-600">*</span></label>
                      <CodeSetSelect codeSet="RESIDENCY_STATUS" name="residency" value={residency} onChange={setResidency} placeholder="Select residency" className={selectCls + bad('residency')} />
                      <FieldError k="residency" />
                    </div>
                    {residency === 'DAY' && (
                      <div data-field="transportMode">
                        <label className="block text-sm font-semibold text-gray-900 mb-2">Transport / Commute <span className="text-red-600">*</span></label>
                        <CodeSetSelect codeSet="TRANSPORT_MODE" name="transportMode" value={transportMode} onChange={setTransportMode} placeholder="How does the pupil get to school?" className={selectCls + bad('transportMode')} />
                        <FieldError k="transportMode" />
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* JSS Tier Form */}
              {selectedTier === 'jss' && (
                <div className="space-y-6">
                  <ClassPlacementFields
                    section="JUNIOR_SECONDARY"
                    levelLabel="Target Class Level"
                    armLabelText="Arm / Section Allocation"
                    value={placement}
                    onChange={setPlacement}
                    levelLocked={locked}
                    admittedFor={admittedFor}
                  />
                  <div data-field="placement" className="-mt-4">
                    <FieldError k="placement" />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <label className="text-sm font-bold text-gray-900">Pre-Vocational Core Electives (NERDC Statutory Requirement)</label>
                      <span className="px-3 py-1 rounded-full bg-orange-100 text-orange-700 text-xs font-bold">Select Exactly 2 Subjects</span>
                    </div>
                    <p className="text-sm text-gray-600 mb-4">
                      In compliance with the Universal Basic Education curriculum, Junior Secondary learners must combine two vocational tracks alongside compulsory Basic Science &amp; Mathematics.
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <label className="p-4 rounded-xl bg-gray-50 flex items-start gap-3 cursor-pointer ring-1 ring-blue-600 hover:bg-gray-100">
                        <input type="checkbox" defaultChecked className="mt-1 w-4 h-4 rounded text-blue-600 focus:ring-0 accent-blue-600" />
                        <div className="flex-1">
                          <div className="flex items-center justify-between mb-1">
                            <span className="font-semibold text-gray-900">Agricultural Science &amp; Crop Production</span>
                            <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                          </div>
                          <p className="text-sm text-gray-600">Agronomy, poultry management &amp; laboratory farm rotation (Weekly field practicals).</p>
                        </div>
                      </label>

                      <label className="p-4 rounded-xl bg-gray-50 flex items-start gap-3 cursor-pointer ring-1 ring-blue-600 hover:bg-gray-100">
                        <input type="checkbox" defaultChecked className="mt-1 w-4 h-4 rounded text-blue-600 focus:ring-0 accent-blue-600" />
                        <div className="flex-1">
                          <div className="flex items-center justify-between mb-1">
                            <span className="font-semibold text-gray-900">Basic Technology &amp; Technical Drawing</span>
                            <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                            </svg>
                          </div>
                          <p className="text-sm text-gray-600">Geometric construction, woodwork benchwork &amp; foundational circuit theory.</p>
                        </div>
                      </label>

                      <label className="p-4 rounded-xl bg-white shadow-sm flex items-start gap-3 cursor-pointer hover:bg-gray-50">
                        <input type="checkbox" className="mt-1 w-4 h-4 rounded text-blue-600 focus:ring-0 accent-blue-600" />
                        <div className="flex-1">
                          <div className="flex items-center justify-between mb-1">
                            <span className="font-semibold text-gray-900">Home Economics &amp; Food Nutrition</span>
                            <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
                            </svg>
                          </div>
                          <p className="text-sm text-gray-600">Culinary laboratory, garment construction &amp; home management foundations.</p>
                        </div>
                      </label>

                      <label className="p-4 rounded-xl bg-white shadow-sm flex items-start gap-3 cursor-pointer hover:bg-gray-50">
                        <input type="checkbox" className="mt-1 w-4 h-4 rounded text-blue-600 focus:ring-0 accent-blue-600" />
                        <div className="flex-1">
                          <div className="flex items-center justify-between mb-1">
                            <span className="font-semibold text-gray-900">Business Studies &amp; Entrepreneurship</span>
                            <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                            </svg>
                          </div>
                          <p className="text-sm text-gray-600">Office practice, bookkeeping, commerce ethics &amp; keyboarding literacy.</p>
                        </div>
                      </label>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-sm font-semibold text-gray-900 mb-2">Sports House Assignment</label>
                      <div className="p-3 rounded-xl bg-gray-50 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="w-4 h-4 rounded-full bg-red-500"></div>
                          <span className="font-semibold text-gray-900">Queen Amina House (Red House • Balanced ratio)</span>
                        </div>
                        <button type="button" className="text-blue-600 text-xs font-bold hover:underline">Re-sort</button>
                      </div>
                    </div>

                    <div data-field="residency">
                      <label className="block text-sm font-semibold text-gray-900 mb-2">Residency &amp; Boarding Status <span className="text-red-600">*</span></label>
                      <CodeSetRadioGroup
                        codeSet="RESIDENCY_STATUS"
                        name="residency"
                        value={residency}
                        onChange={setResidency}
                        className="grid grid-cols-2 gap-2"
                        renderOption={(o, selected) => (
                          <span className={`block p-3 rounded-xl font-medium ${selected ? 'bg-blue-600 text-white' : 'bg-gray-100 hover:bg-gray-200 text-gray-900'}`}>
                            {o.label}
                          </span>
                        )}
                      />
                      <FieldError k="residency" />
                      {residency === 'DAY' && (
                        <div data-field="transportMode">
                          <CodeSetSelect codeSet="TRANSPORT_MODE" name="transportMode" value={transportMode} onChange={setTransportMode} placeholder="Transport / commute *" className={`${selectCls} mt-2${bad('transportMode')}`} />
                          <FieldError k="transportMode" />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* SSS Tier Form */}
              {selectedTier === 'sss' && (
                <div className="space-y-6">
                  <ClassPlacementFields
                    section="SENIOR_SECONDARY"
                    levelLabel="Target Class Level"
                    armLabelText="Arm / Section Allocation"
                    value={placement}
                    onChange={setPlacement}
                    levelLocked={locked}
                    admittedFor={admittedFor}
                  />
                  <div data-field="placement" className="-mt-4">
                    <FieldError k="placement" />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {/* Departmental Specialization Track - RADIO BUTTON CARDS (lg:col-span-2) */}
                    <div className="space-y-2 lg:col-span-2" data-field="sssDepartment">
                      <label className="block text-sm font-semibold text-gray-900 mb-2 flex items-center justify-between">
                        <span>Departmental Specialization Track (SSS Requirement) <span className="text-red-600">*</span></span>
                        <span className="px-2 py-1 rounded-full bg-blue-100 text-blue-700 text-xs font-bold uppercase">WAEC / NECO Aligned</span>
                      </label>
                      <CodeSetRadioGroup
                        codeSet="SSS_DEPARTMENT"
                        name="sssDepartment"
                        value={sssDepartment}
                        onChange={setSssDepartment}
                        className="grid grid-cols-1 sm:grid-cols-3 gap-3"
                        renderOption={(o, selected) => (
                          <span
                            className={`flex flex-col p-4 rounded-xl transition-all ${
                              selected ? 'bg-gray-50 ring-2 ring-blue-600' : 'bg-white shadow-sm hover:bg-gray-50'
                            }`}
                          >
                            <span className="font-bold text-gray-900">{o.label}</span>
                            {SSS_TRACK_HINTS[o.code] && <span className="text-xs text-gray-600 mt-1">{SSS_TRACK_HINTS[o.code]}</span>}
                          </span>
                        )}
                      />
                      <FieldError k="sssDepartment" />
                    </div>

                    {/* Sports House Allocation - DROPDOWN */}
                    <div className="space-y-2">
                      <label className="block text-sm font-semibold text-gray-900 mb-2">
                        Sports House Allocation
                      </label>
                      <select className="w-full px-4 py-3 rounded-xl bg-gray-50 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600">
                        <option selected>Blue House (Lord Lugard • North Campus)</option>
                        <option>Red House (Queen Amina • Courage)</option>
                        <option>Green House (Usman Dan Fodio • Honor)</option>
                        <option>Yellow House (Moremi • Victory)</option>
                      </select>
                      <p className="text-xs text-gray-500">Inter-house sports registry balance.</p>
                    </div>

                    {/* Residency & Boarding Status - RADIO BUTTONS (lg:col-span-3) */}
                    <div className="space-y-2 lg:col-span-3" data-field="residency">
                      <label className="block text-sm font-semibold text-gray-900 mb-2">
                        Residency &amp; Boarding Status <span className="text-red-600">*</span>
                      </label>
                      <CodeSetRadioGroup
                        codeSet="RESIDENCY_STATUS"
                        name="residency"
                        value={residency}
                        onChange={setResidency}
                        className="flex flex-wrap items-center gap-4"
                        renderOption={(o, selected) => (
                          <span
                            className={`block px-4 py-2 rounded-full transition-colors ${
                              selected ? 'bg-gray-50 ring-2 ring-blue-600 text-gray-900 font-semibold' : 'bg-gray-50 hover:bg-gray-100 text-gray-700'
                            }`}
                          >
                            {o.label}
                          </span>
                        )}
                      />
                      <FieldError k="residency" />
                      {residency === 'DAY' && (
                        <div data-field="transportMode">
                          <CodeSetSelect codeSet="TRANSPORT_MODE" name="transportMode" value={transportMode} onChange={setTransportMode} placeholder="Transport / commute *" className={`${selectCls} mt-2 max-w-md${bad('transportMode')}`} />
                          <FieldError k="transportMode" />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* SECTION 2: Bio-Data & Statutory Identity (Universal) */}
            <div className="bg-white rounded-2xl shadow-sm p-6 space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-gray-200">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold">2</div>
                  <div>
                    <h2 className="text-xl font-bold text-gray-900">Bio-Data &amp; Statutory Identity</h2>
                    <p className="text-sm text-gray-600">National Identification Number (NIN), legal birth details &amp; demographics</p>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full bg-blue-100 text-blue-700 text-xs font-bold uppercase">
                  Section II of III
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Photo Upload Section */}
                <div className="lg:col-span-4 flex flex-col items-center">
                  <div className="relative group mb-4">
                    <div className="w-40 h-44 rounded-2xl overflow-hidden shadow-md bg-gray-100 flex items-center justify-center">
                      {photoPreview ? (
                        <img src={photoPreview} alt="Learner" className="w-full h-full object-cover" />
                      ) : (
                        <svg className="w-16 h-16 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                        </svg>
                      )}
                    </div>
                    <label
                      htmlFor="photo-upload"
                      className="absolute bottom-2 right-2 p-2 rounded-lg bg-white text-blue-600 shadow-sm cursor-pointer hover:bg-blue-50"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                      <input
                        id="photo-upload"
                        type="file"
                        accept={IMAGE_ACCEPT}
                        onChange={handleFileSelect}
                        className="hidden"
                      />
                    </label>
                  </div>
                  <div className="text-center">
                    <div className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-green-100 text-green-700 text-xs font-bold mb-2">
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      PASSPORT PHOTO • 300 DPI
                    </div>
                    <p className="text-xs text-gray-500">JPEG, PNG or WebP • max 5 MB • White/Blue background</p>
                  </div>
                </div>

                {/* Identity Fields */}
                <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div data-field="firstName">
                    <label className="block text-sm font-semibold text-gray-900 mb-2">First &amp; Middle Name(s) <span className="text-red-600">*</span></label>
                    <input
                      type="text"
                      className={"w-full px-4 py-3 rounded-xl bg-gray-50 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600 read-only:bg-gray-100 read-only:text-gray-600 read-only:cursor-not-allowed read-only:focus:ring-0" + bad('firstName')}
                      placeholder="e.g., Chukwuemeka David"
                      value={firstName}
                      readOnly={locked}
                      onChange={(e) => setFirstName(e.target.value)}
                      maxLength={100}
                    />
                    <FieldError k="firstName" />
                  </div>

                  <div data-field="lastName">
                    <label className="block text-sm font-semibold text-gray-900 mb-2">Surname / Family Name <span className="text-red-600">*</span></label>
                    <input
                      type="text"
                      className={"w-full px-4 py-3 rounded-xl bg-gray-50 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600 read-only:bg-gray-100 read-only:text-gray-600 read-only:cursor-not-allowed read-only:focus:ring-0" + bad('lastName')}
                      placeholder="e.g., Okonkwo"
                      value={lastName}
                      readOnly={locked}
                      onChange={(e) => setLastName(e.target.value)}
                      maxLength={100}
                    />
                    <FieldError k="lastName" />
                  </div>

                  <div data-field="gender">
                    <label className="block text-sm font-semibold text-gray-900 mb-2">Gender <span className="text-red-600">*</span></label>
                    <CodeSetRadioGroup
                      codeSet="GENDER"
                      name="gender"
                      value={gender}
                      onChange={setGender}
                      disabled={locked}
                      className="grid grid-cols-2 gap-2"
                      renderOption={(o, selected) => (
                        <span
                          className={`p-3 rounded-xl font-semibold text-center flex items-center justify-center gap-2 ${
                            selected ? 'bg-blue-600 text-white' : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                          }`}
                        >
                          {o.label}
                        </span>
                      )}
                    />
                    <FieldError k="gender" />
                  </div>

                  <div data-field="dateOfBirth">
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-sm font-semibold text-gray-900">Date of Birth <span className="text-red-600">*</span></label>
                      {dateOfBirth && <span className="text-xs font-bold text-green-600">{ageLabel(dateOfBirth)}</span>}
                    </div>
                    <input
                      type="date"
                      value={dateOfBirth}
                      readOnly={locked}
                      onChange={(e) => setDateOfBirth(e.target.value)}
                      min={dobRange.min}
                      max={dobRange.max}
                      className={"w-full px-4 py-3 rounded-xl bg-gray-50 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600 read-only:bg-gray-100 read-only:text-gray-600 read-only:cursor-not-allowed read-only:focus:ring-0" + bad('dateOfBirth')}
                    />
                    {err('dateOfBirth') ? (
                      <FieldError k="dateOfBirth" />
                    ) : dobProblem ? (
                      <p className="text-xs text-red-600 mt-1">{dobProblem}</p>
                    ) : (
                      <p className="text-xs text-gray-500 mt-1">Allowed for this tier: {STUDENT_AGE_BANDS[TIER_SECTION[selectedTier]].label} old</p>
                    )}
                  </div>

                  <div className="md:col-span-2" data-field="nin">
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-sm font-semibold text-gray-900">National Identification Number (NIN) <span className="font-normal text-gray-500">(optional)</span></label>
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-green-600 bg-green-100 px-2 py-1 rounded-full">
                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        NIMC Verified
                      </span>
                    </div>
                    <input
                      type="text"
                      className={"w-full px-4 py-3 rounded-xl bg-gray-50 text-gray-900 font-mono tracking-wider focus:outline-none focus:ring-2 focus:ring-blue-600" + bad('nin')}
                      placeholder="11-digit NIN"
                      maxLength={11}
                      inputMode="numeric"
                      value={nin}
                      onChange={(e) => setNin(e.target.value.replace(/\D/g, ''))}
                    />
                    {err('nin') ? <FieldError k="nin" /> : <p className="text-xs text-gray-500 mt-1">Leave blank if the learner has no NIN yet</p>}
                  </div>

                  <div data-field="stateOfOrigin">
                    <label className="block text-sm font-semibold text-gray-900 mb-2">State of Origin {isNigerian ? <span className="text-red-600">*</span> : <span className="font-normal text-gray-500">(Nigerian learners only)</span>}</label>
                    <select
                      name="stateOfOrigin"
                      value={stateOfOrigin}
                      onChange={(e) => {
                        setStateOfOrigin(e.target.value)
                        setLga('')
                      }}
                      className={selectCls + bad('stateOfOrigin')}
                    >
                      <option value="">Select state</option>
                      {(reference?.states ?? []).map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.name}
                        </option>
                      ))}
                    </select>
                    <FieldError k="stateOfOrigin" />
                  </div>

                  <div data-field="lga">
                    <label className="block text-sm font-semibold text-gray-900 mb-2">LGA {isNigerian ? <span className="text-red-600">*</span> : <span className="font-normal text-gray-500">(Nigerian learners only)</span>}</label>
                    <select name="lga" value={lga} onChange={(e) => setLga(e.target.value)} disabled={!stateOfOrigin} className={selectCls + bad('lga')}>
                      <option value="">{stateOfOrigin ? 'Select LGA' : 'Select a state first'}</option>
                      {lgasForState.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.name}
                        </option>
                      ))}
                    </select>
                    <FieldError k="lga" />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-900 mb-2">Blood Group <span className="font-normal text-gray-500">(optional)</span></label>
                    <CodeSetRadioGroup
                      codeSet="BLOOD_GROUP"
                      name="bloodGroup"
                      value={bloodGroup}
                      onChange={setBloodGroup}
                      className="flex flex-wrap gap-2"
                      renderOption={(o, selected) => (
                        <span
                          className={`block min-w-[3.25rem] px-3 py-2 rounded-xl text-center ${
                            selected ? 'bg-blue-600 text-white font-bold' : 'bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium'
                          }`}
                        >
                          {o.label}
                        </span>
                      )}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-900 mb-2">Genotype <span className="font-normal text-gray-500">(optional)</span></label>
                    <CodeSetRadioGroup
                      codeSet="GENOTYPE"
                      name="genotype"
                      value={genotype}
                      onChange={setGenotype}
                      className="flex flex-wrap gap-2"
                      renderOption={(o, selected) => (
                        <span
                          className={`block min-w-[3.25rem] px-3 py-2 rounded-xl text-center ${
                            selected ? 'bg-blue-600 text-white font-bold' : 'bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium'
                          }`}
                        >
                          {o.label}
                        </span>
                      )}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-900 mb-2">Religion <span className="font-normal text-gray-500">(optional)</span></label>
                    <CodeSetSelect codeSet="RELIGION" name="religion" value={religion} onChange={setReligion} placeholder="Select religion" className={selectCls} />
                  </div>

                  <div data-field="nationality">
                    <label className="block text-sm font-semibold text-gray-900 mb-2">Nationality <span className="text-red-600">*</span></label>
                    <CodeSetSelect codeSet="NATIONALITY" name="nationality" value={nationality} onChange={setNationality} placeholder="Select nationality" className={selectCls + bad('nationality')} />
                    <FieldError k="nationality" />
                  </div>

                  <div data-field="admissionType">
                    <label className="block text-sm font-semibold text-gray-900 mb-2">Admission Type <span className="text-red-600">*</span></label>
                    <CodeSetSelect codeSet="ADMISSION_TYPE" name="admissionType" value={admissionType} onChange={setAdmissionType} disabled={locked} placeholder="How is the learner joining?" className={selectCls + bad('admissionType')} />
                    <FieldError k="admissionType" />
                  </div>
                </div>
              </div>
            </div>

            {/* SECTION 3: Guardian Authority & Reachability (Universal) */}
            <div className="bg-white rounded-2xl shadow-sm p-6 space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-gray-200">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold">3</div>
                  <div>
                    <h2 className="text-xl font-bold text-gray-900">Guardian Authority, Reachability &amp; Emergency Contacts</h2>
                    <p className="text-sm text-gray-600">Primary legal custody, SMS emergency dispatch &amp; authorized pickup protocols</p>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full bg-blue-100 text-blue-700 text-xs font-bold uppercase">
                  Section III of III
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <div data-field="guardianEmail">
                  <label className="block text-sm font-semibold text-gray-900 mb-2">Guardian Email (Portal Login) <span className="text-red-600">*</span></label>
                  <input
                    type="email"
                    className={"w-full px-4 py-3 rounded-xl bg-gray-50 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600 read-only:bg-gray-100 read-only:text-gray-600 read-only:cursor-not-allowed read-only:focus:ring-0" + bad('guardianEmail')}
                    placeholder="e.g., adewale.johnson@example.com"
                    value={guardianEmail}
                    readOnly={locked}
                    onChange={(e) => setGuardianEmail(e.target.value)}
                  />
                  <FieldError k="guardianEmail" />
                  {!locked && <GuardianEmailHint result={guardianLookup.result} checking={guardianLookup.checking} />}
                  <p className="text-xs text-gray-500 mt-1">
                    New guardians get a verification email to activate their portal account. A guardian already registered (e.g. for a sibling) is linked automatically.
                  </p>
                </div>

                {guardianFromAccount ? (
                  <div className="md:col-span-1 lg:col-span-2 rounded-xl bg-gray-50 px-4 py-3 text-sm text-gray-600 self-start">
                    Name and phone come from the parent's own account, which they keep up to date. You don't need to type them.
                  </div>
                ) : (
                  <>
                <div data-field="guardianFirstName">
                  <label className="block text-sm font-semibold text-gray-900 mb-2">Primary Guardian First Name <span className="text-red-600">*</span></label>
                  <input
                    type="text"
                    className={"w-full px-4 py-3 rounded-xl bg-gray-50 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600 read-only:bg-gray-100 read-only:text-gray-600 read-only:cursor-not-allowed read-only:focus:ring-0" + bad('guardianFirstName')}
                    placeholder="e.g., Adewale"
                    value={guardianFirstName}
                    readOnly={locked}
                    onChange={(e) => setGuardianFirstName(e.target.value)}
                    maxLength={100}
                  />
                  <FieldError k="guardianFirstName" />
                </div>

                <div data-field="guardianLastName">
                  <label className="block text-sm font-semibold text-gray-900 mb-2">Primary Guardian Surname <span className="text-red-600">*</span></label>
                  <input
                    type="text"
                    className={"w-full px-4 py-3 rounded-xl bg-gray-50 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600 read-only:bg-gray-100 read-only:text-gray-600 read-only:cursor-not-allowed read-only:focus:ring-0" + bad('guardianLastName')}
                    placeholder="e.g., Johnson"
                    value={guardianLastName}
                    readOnly={locked}
                    onChange={(e) => setGuardianLastName(e.target.value)}
                    maxLength={100}
                  />
                  <FieldError k="guardianLastName" />
                </div>

                <div data-field="guardianPhone">
                  <label className="block text-sm font-semibold text-gray-900 mb-2">Primary Phone (SMS) <span className="text-red-600">*</span></label>
                  <PhoneInput
                    value={guardianPhone}
                    onChange={setGuardianPhone}
                    disabled={locked}
                    label="Guardian phone"
                    error={err('guardianPhone')}
                    className={"w-full pr-4 py-3 rounded-xl bg-gray-50 text-gray-900 font-mono focus:outline-none focus:ring-2 focus:ring-blue-600" + bad('guardianPhone')}
                  />
                </div>

                  </>
                )}
                <div data-field="guardianRelationship">
                  <label className="block text-sm font-semibold text-gray-900 mb-2">Relationship to Learner <span className="text-red-600">*</span></label>
                  <CodeSetSelect
                    codeSet="RELATIONSHIP"
                    name="guardianRelationship"
                    value={guardianRelationship}
                    onChange={setGuardianRelationship}
                    disabled={locked}
                    placeholder="Relationship to learner"
                    aria-label="Primary guardian relationship"
                    className={selectCls + bad('guardianRelationship')}
                  />
                  <FieldError k="guardianRelationship" />
                </div>

                <div data-field="emergencyPhone">
                  <label className="block text-sm font-semibold text-gray-900 mb-2">Emergency Secondary Contact <span className="font-normal text-gray-500">(optional)</span></label>
                  <PhoneInput
                    value={emergencyPhone}
                    onChange={setEmergencyPhone}
                    label="Emergency phone"
                    error={err('emergencyPhone')}
                    className={"w-full pr-4 py-3 rounded-xl bg-gray-50 text-gray-900 font-mono focus:outline-none focus:ring-2 focus:ring-blue-600" + bad('emergencyPhone')}
                  />
                  <CodeSetSelect
                    codeSet="RELATIONSHIP"
                    name="emergencyRelationship"
                    value={emergencyRelationship}
                    onChange={setEmergencyRelationship}
                    placeholder={emergencyPhone ? 'Relationship to learner *' : 'Relationship to learner'}
                    aria-label="Emergency contact relationship"
                    className={`${selectCls} mt-2${bad('emergencyRelationship')}`}
                  />
                  <div data-field="emergencyRelationship">
                    <FieldError k="emergencyRelationship" />
                  </div>
                </div>

                <div data-field="residentialAddress" className="md:col-span-2 lg:col-span-3">
                  <label className="block text-sm font-semibold text-gray-900 mb-2">Permanent Residential Address <span className="text-red-600">*</span></label>
                  <input
                    type="text"
                    className={"w-full px-4 py-3 rounded-xl bg-gray-50 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600" + bad('residentialAddress')}
                    placeholder="e.g., Plot 418, Maitama Extension, Abuja FCT"
                    value={residentialAddress}
                    onChange={(e) => setResidentialAddress(e.target.value)}
                    maxLength={500}
                  />
                  <FieldError k="residentialAddress" />
                </div>
              </div>

              {/* Medical Alert */}
              <div className="p-4 rounded-xl bg-orange-50">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <svg className="w-5 h-5 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    <span className="font-bold text-gray-900">Medical Allergies &amp; Physical Education Clearances</span>
                  </div>
                  {(medicalConditions.length > 0 || allergies.length > 0 || genotype === 'SS' || genotype === 'SC') && (
                  <span className="px-3 py-1 rounded-full bg-orange-200 text-orange-900 text-xs font-bold uppercase">Clinic Alert</span>
                )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-3">
                  <div>
                    <p className="text-xs font-bold uppercase text-orange-900 mb-2">Medical conditions</p>
                    <CodeSetCheckboxGroup codeSet="MEDICAL_CONDITION" name="medicalConditions" value={medicalConditions} onChange={setMedicalConditions} />
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase text-orange-900 mb-2">Allergies</p>
                    <CodeSetCheckboxGroup codeSet="ALLERGY" name="allergies" value={allergies} onChange={setAllergies} />
                  </div>
                </div>
                <textarea
                  name="medicalNotes"
                  value={medicalNotes}
                  onChange={(e) => setMedicalNotes(e.target.value)}
                  maxLength={1000}
                  className="w-full px-4 py-2 rounded-xl bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  rows={2}
                  placeholder="Other notes: severity, medication, PE restrictions..."
                ></textarea>
              </div>

              {/* Early Years Specific: Authorized Pickups & Immunization */}
              {selectedTier === 'earlyYears' && (
                <>
                  <div className="p-4 rounded-xl bg-gray-50">
                    <div className="flex items-center gap-2 mb-3">
                      <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                      </svg>
                      <span className="font-bold text-gray-900">Authorized Pickups (Gatepass System)</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <span className="px-3 py-1 rounded-full bg-green-100 text-green-700 text-sm font-semibold flex items-center gap-1">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        Authorized: Father (Biometric Verified)
                      </span>
                      <span className="px-3 py-1 rounded-full bg-green-100 text-green-700 text-sm font-semibold flex items-center gap-1">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        Authorized: Nanny (Gate Security OTP)
                      </span>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-purple-50">
                    <div className="flex items-center gap-2 mb-3">
                      <svg className="w-5 h-5 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <span className="font-bold text-gray-900">NPHCDA Immunization Checklist</span>
                    </div>
                    <CodeSetCheckboxGroup
                      codeSet="IMMUNIZATION"
                      name="immunizations"
                      value={immunizations}
                      onChange={setImmunizations}
                      className="grid grid-cols-2 md:grid-cols-3 gap-2"
                    />
                  </div>
                </>
              )}
            </div>

            {/* Post-Enrollment Automations */}
            <div className="bg-white rounded-2xl shadow-sm p-6 space-y-4">
              <div className="flex items-center gap-2 mb-4">
                <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
                <h3 className="text-lg font-bold text-gray-900">Instant Post-Enrollment Automations</h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <label className="p-4 rounded-xl bg-gray-50 hover:bg-gray-100 cursor-pointer flex items-start gap-3">
                  <input type="checkbox" defaultChecked className="mt-1 w-4 h-4 rounded text-blue-600 accent-blue-600" />
                  <div>
                    <p className="font-semibold text-gray-900">Generate Smart Learner ID Card &amp; Admission Dossier</p>
                    <p className="text-sm text-gray-600">Generates printable PVC card file with NFC chip key, QR code, and barcode.</p>
                  </div>
                </label>

                <label className="p-4 rounded-xl bg-gray-50 hover:bg-gray-100 cursor-pointer flex items-start gap-3">
                  <input type="checkbox" defaultChecked className="mt-1 w-4 h-4 rounded text-blue-600 accent-blue-600" />
                  <div>
                    <p className="font-semibold text-gray-900">Dispatch Portal Credentials &amp; WhatsApp Onboarding SMS</p>
                    <p className="text-sm text-gray-600">Sends temporary guardian mobile app PIN and welcome packet instantly.</p>
                  </div>
                </label>
              </div>
            </div>

            {/* The same child already in the school? */}
            {(sameChild.length > 0 || (joiningRoute === 'RETURNING' && !application)) && (
              <div data-field="duplicate" className={`rounded-2xl p-5 ring-1 ${sameChild.length > 0 ? 'bg-amber-50 ring-amber-200' : 'bg-white ring-gray-200'}`}>
                <h3 className="font-bold text-gray-900 flex items-center gap-2">
                  <span className="material-symbols-outlined text-[20px] text-amber-700">{sameChild.length > 0 ? 'person_search' : 'undo'}</span>
                  {sameChild.length > 0 ? 'Is this the same child?' : 'Returning learner'}
                  {checkingMatches && <span className="text-xs font-normal text-gray-500">checking…</span>}
                </h3>
                {sameChild.length === 0 ? (
                  <p className="text-sm text-gray-600 mt-1">
                    Fill in the learner's name and date of birth: if they were archived in the system, they're shown here to restore with their old number, class
                    history and results.
                  </p>
                ) : (
                  <>
                    <p className="text-sm text-gray-700 mt-1">
                      {sameChild.length === 1 ? 'A learner' : `${sameChild.length} learners`} in this school {sameChild.length === 1 ? 'has' : 'have'} the same name and
                      date of birth. If it is the same child, don't enrol them again.
                    </p>
                    <ul className="mt-3 space-y-2">
                      {sameChild.map((m) => {
                        const archived = m.status !== 'ACTIVE'
                        return (
                          <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-xl px-4 py-3 ring-1 ring-amber-100">
                            <div>
                              <p className="font-semibold text-gray-900">{formatPersonName(m.name)}</p>
                              <p className="text-xs text-gray-600">
                                {m.admissionNumber}
                                {m.className ? ` · ${m.className}` : ''} ·{' '}
                                {archived
                                  ? `archived${m.archivedAt ? ` ${new Date(m.archivedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}`
                                  : 'active'}
                              </p>
                            </div>
                            <Link
                              to={archived ? `/students/${m.id}?restore=1` : `/students/${m.id}`}
                              className={`px-4 py-2 rounded-lg text-sm font-semibold ${archived ? 'bg-green-600 text-white hover:bg-green-700' : 'bg-gray-100 text-gray-800 hover:bg-gray-200'}`}
                            >
                              {archived ? 'Bring back with Restore' : 'Open their record'}
                            </Link>
                          </li>
                        )
                      })}
                    </ul>
                    <label className="mt-4 flex items-start gap-2 text-sm text-gray-800">
                      <input type="checkbox" checked={confirmDifferent} onChange={(e) => setConfirmDifferent(e.target.checked)} className="mt-0.5 w-4 h-4 accent-blue-600" />
                      <span>It's a different child (for example a twin or a namesake). Enrol as a new learner.</span>
                    </label>
                    <FieldError k="duplicate" />
                  </>
                )}
              </div>
            )}

            {/* Action Bar */}
            <div className="sticky bottom-4 bg-white/90 backdrop-blur-xl rounded-2xl shadow-xl p-4 flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-gray-600">
                <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
                <span className="text-sm">Draft auto-saved 2 minutes ago (Local SQLite • {formatOrgName(school?.name)})</span>
              </div>

              <div className="flex items-center gap-3 w-full md:w-auto justify-end">
                <button
                  type="button"
                  className="px-6 py-3 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold transition-all"
                >
                  Save as Draft
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-md hover:shadow-lg transition-all flex items-center gap-2 disabled:opacity-60 disabled:cursor-wait"
                >
                  <span>{uploadPhoto.isPending ? 'Uploading photo…' : enrollStudent.isPending ? 'Enrolling…' : 'Enroll & Generate Learner Profile'}</span>
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Statutory Notice */}
            <div className="text-center px-4 py-2">
              <p className="text-sm text-gray-500">
                Records are secured under the <strong>Nigeria Data Protection Act (NDPA 2023)</strong> and the{' '}
                <strong>Universal Basic Education Commission (UBEC)</strong> statutory child safeguarding guidelines.
              </p>
            </div>
          </form>
        </div>
        <PageFooter />
      </div>
    </div>
  )
}
