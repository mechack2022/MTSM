import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Sidebar } from '@/components/layout/Sidebar'
import { useCurrentSchool } from '@/hooks/use-schools'
import { useAuth } from '@/store'
import { CodeSetCheckboxGroup, CodeSetRadioGroup, CodeSetSelect } from '@/components/code-sets/CodeSetField'
import { useReferenceData } from '@/hooks/use-locations'
import type { CodeSetOption } from '@/types'

type AcademicTier = 'earlyYears' | 'primary' | 'jss' | 'sss'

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
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [photoPreview, setPhotoPreview] = useState<string | null>(null)
  // Options come from the tenant's application code sets (stored value = code)
  const [gender, setGender] = useState('')
  const [bloodGroup, setBloodGroup] = useState('')
  const [genotype, setGenotype] = useState('')
  const [religion, setReligion] = useState('')
  const [nationality, setNationality] = useState('NG')
  const [admissionType, setAdmissionType] = useState('')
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

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0]
      setSelectedFile(file)
      const reader = new FileReader()
      reader.onloadend = () => {
        setPhotoPreview(reader.result as string)
      }
      reader.readAsDataURL(file)
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    alert(`Enrolling student in ${selectedTier} tier...`)
    // TODO: Implement actual enrollment logic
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
      <Sidebar />

      <div className="pl-72">
        <div className="p-6 max-w-[1400px] mx-auto">
          {/* Breadcrumb */}
          <div className="flex items-center gap-2 text-sm text-gray-600 mb-2">
            <span className="hover:text-blue-600 cursor-pointer transition-colors">Student Management</span>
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
            <span className="text-blue-600 font-semibold">Enroll New Student</span>
          </div>

          {/* Page Header */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <h1 className="text-3xl font-bold text-gray-900 tracking-tight">Enroll New Student</h1>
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
                onClick={() => setSelectedTier('earlyYears')}
                className={`p-5 rounded-xl text-left transition-all relative ${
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
                onClick={() => setSelectedTier('primary')}
                className={`p-5 rounded-xl text-left transition-all relative ${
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
                onClick={() => setSelectedTier('jss')}
                className={`p-5 rounded-xl text-left transition-all relative ${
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
                onClick={() => setSelectedTier('sss')}
                className={`p-5 rounded-xl text-left transition-all relative ${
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
          <form onSubmit={handleSubmit} className="space-y-6">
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
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-sm font-semibold text-gray-900 mb-2">Academic Session &amp; Term</label>
                      <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-gray-100 text-gray-700">
                        <div className="flex items-center gap-2">
                          <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                          </svg>
                          <span className="font-medium">2024/2025 Session • Term 2 (Current)</span>
                        </div>
                        <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                        </svg>
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-gray-900 mb-2">Target Early Years Class Level</label>
                      <select className="w-full px-4 py-3 rounded-xl bg-gray-50 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600">
                        <option>Crèche (0–2 years)</option>
                        <option selected>Playgroup (2–3 years)</option>
                        <option>Nursery 1 (3–4 years)</option>
                        <option>Nursery 2 (4–5 years)</option>
                      </select>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-gray-50">
                    <div className="flex items-center justify-between mb-3">
                      <label className="text-sm font-bold text-gray-900">Learning Pod / Arm Allocation</label>
                      <span className="text-xs font-bold text-green-600">Optimal Capacity: 14/18 Spaces</span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="p-3 rounded-xl bg-white ring-2 ring-blue-600 flex items-center justify-between">
                        <div>
                          <div className="font-semibold text-gray-900">Sunshine Pod</div>
                          <div className="text-sm text-gray-600">Room N-101 • Miss Grace Adebayo</div>
                        </div>
                        <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                      </div>
                      <div className="p-3 rounded-xl bg-white opacity-75">
                        <div className="flex items-center justify-between">
                          <div className="font-semibold text-gray-900">Rainbow Pod</div>
                          <span className="text-xs text-gray-500">16/18</span>
                        </div>
                        <div className="text-sm text-gray-600">Room N-102 • Mrs. Amaka Obi</div>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-900 mb-2">Assigned Lead Educator &amp; Care Nanny</label>
                    <div className="p-4 rounded-xl bg-gray-50 flex items-center justify-between">
                      <div>
                        <p className="font-semibold text-gray-900">Miss Grace Adebayo (Lead Educator)</p>
                        <p className="text-sm text-gray-600">+ Blessing Udoh (Care Nanny) • EYFS Certified</p>
                      </div>
                      <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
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

                  <div>
                    <label className="block text-sm font-semibold text-gray-900 mb-2">Daycare / Attendance Schedule</label>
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
                  </div>
                </div>
              )}

              {/* Primary Tier Form */}
              {selectedTier === 'primary' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {/* Academic Session & Term - DROPDOWN */}
                    <div className="space-y-2">
                      <label className="block text-sm font-semibold text-gray-900 mb-2 flex items-center justify-between">
                        <span>Academic Session &amp; Term <span className="text-red-600">*</span></span>
                        <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                        </svg>
                      </label>
                      <select className="w-full px-4 py-3 rounded-xl bg-gray-50 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600">
                        <option selected>2024/2025 Session • Term 2 (Current)</option>
                        <option>2024/2025 Session • Term 3 (Advance Entry)</option>
                        <option>2025/2026 Session • Term 1 (Fresh Fall)</option>
                      </select>
                      <p className="text-xs text-gray-500">Locked to current active institutional calendar.</p>
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-gray-900 mb-2">Target Primary Class Level *</label>
                      <select className="w-full px-4 py-3 rounded-xl bg-gray-50 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600">
                        <option>Basic 1 (Primary One)</option>
                        <option>Basic 2 (Primary Two)</option>
                        <option>Basic 3 (Primary Three)</option>
                        <option selected>Basic 4 (Primary Four)</option>
                        <option>Basic 5 (Primary Five)</option>
                        <option>Basic 6 (Primary Six / Graduating)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-gray-900 mb-2">Classroom Arm Allocation *</label>
                      <select className="w-full px-4 py-3 rounded-xl bg-gray-50 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600">
                        <option selected>Basic 4 - Emerald (Room P-102 • 28/30 Pupils)</option>
                        <option>Basic 4 - Sapphire (Room P-104 • 30/30 - FULL)</option>
                        <option>Basic 4 - Ruby (Room P-106 • 26/30 Pupils)</option>
                        <option>Basic 4 - Diamond (Room P-108 • 27/30 Pupils)</option>
                      </select>
                      <p className="text-xs text-green-600 font-semibold mt-1">2 desk spaces available in Emerald arm</p>
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-gray-900 mb-2">Assigned Homeroom Form Teacher</label>
                      <div className="px-4 py-3 rounded-xl bg-gray-50 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-bold text-xs">PO</div>
                          <div>
                            <p className="font-semibold text-gray-900 text-sm">Mrs. Patience E. Okon</p>
                            <p className="text-xs text-gray-600">Lead Form Teacher • B.Ed Primary</p>
                          </div>
                        </div>
                        <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-gray-900 mb-2">Sports House Assignment *</label>
                      <select className="w-full px-4 py-3 rounded-xl bg-gray-50 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600">
                        <option selected>Dan Fodio House (Green) • Balanced Allocation</option>
                        <option>Moremi House (Yellow)</option>
                        <option>Nnamdi Azikiwe House (Blue)</option>
                        <option>Obafemi Awolowo House (Red)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-gray-900 mb-2">Residency Status *</label>
                      <CodeSetSelect codeSet="RESIDENCY_STATUS" name="residency" value={residency} onChange={setResidency} required placeholder="Select residency" className={selectCls} />
                    </div>
                    {residency === 'DAY' && (
                      <div>
                        <label className="block text-sm font-semibold text-gray-900 mb-2">Transport / Commute *</label>
                        <CodeSetSelect codeSet="TRANSPORT_MODE" name="transportMode" value={transportMode} onChange={setTransportMode} required placeholder="How does the pupil get to school?" className={selectCls} />
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* JSS Tier Form */}
              {selectedTier === 'jss' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {/* Academic Session & Term - DROPDOWN */}
                    <div className="space-y-2">
                      <label className="block text-sm font-semibold text-gray-900 mb-2 flex items-center justify-between">
                        <span>Academic Session &amp; Term <span className="text-red-600">*</span></span>
                        <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                        </svg>
                      </label>
                      <select className="w-full px-4 py-3 rounded-xl bg-gray-50 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600">
                        <option selected>2024/2025 Session • Term 2 (Current)</option>
                        <option>2024/2025 Session • Term 3 (Advance Entry)</option>
                        <option>2025/2026 Session • Term 1 (Fresh Fall)</option>
                      </select>
                      <p className="text-xs text-gray-500">Locked to current active institutional calendar.</p>
                    </div>

                    {/* Target Class Level - DROPDOWN */}
                    <div className="space-y-2">
                      <label className="block text-sm font-semibold text-gray-900 mb-2">
                        Target Class Level <span className="text-red-600">*</span>
                      </label>
                      <select className="w-full px-4 py-3 rounded-xl bg-gray-50 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600">
                        <option selected>JSS 1 (Basic 7)</option>
                        <option>JSS 2 (Basic 8)</option>
                        <option>JSS 3 (Basic 9 - BECE Prep)</option>
                      </select>
                      <p className="text-xs text-gray-500">NERDC Basic Education tier.</p>
                    </div>

                    {/* Arm/Section Allocation - DROPDOWN */}
                    <div className="space-y-2">
                      <label className="block text-sm font-semibold text-gray-900 mb-2">
                        Arm / Section Allocation <span className="text-red-600">*</span>
                      </label>
                      <select className="w-full px-4 py-3 rounded-xl bg-gray-50 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600">
                        <option selected>JSS 1 - Sapphire (Room J-104 • 27/30 Desks)</option>
                        <option>JSS 1 - Ruby (Room J-105 • 29/30 Desks)</option>
                        <option>JSS 1 - Emerald (Room J-106 • 24/30 Desks)</option>
                        <option>JSS 1 - Diamond (Room J-107 • 28/30 Desks)</option>
                      </select>
                      <p className="text-xs text-green-600 font-semibold">Optimal: 3 desk spaces available in Sapphire.</p>
                    </div>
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

                    <div>
                      <label className="block text-sm font-semibold text-gray-900 mb-2">Residency &amp; Boarding Status</label>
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
                      {residency === 'DAY' && (
                        <CodeSetSelect codeSet="TRANSPORT_MODE" name="transportMode" value={transportMode} onChange={setTransportMode} placeholder="Transport / commute" className={`${selectCls} mt-2`} />
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* SSS Tier Form */}
              {selectedTier === 'sss' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {/* Academic Session & Term - DROPDOWN */}
                    <div className="space-y-2">
                      <label className="block text-sm font-semibold text-gray-900 mb-2 flex items-center justify-between">
                        <span>Academic Session &amp; Term <span className="text-red-600">*</span></span>
                        <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                        </svg>
                      </label>
                      <select className="w-full px-4 py-3 rounded-xl bg-gray-50 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600">
                        <option selected>2024/2025 Session • Term 2 (Current)</option>
                        <option>2024/2025 Session • Term 3 (Advance Entry)</option>
                        <option>2025/2026 Session • Term 1 (Fresh Fall)</option>
                      </select>
                      <p className="text-xs text-gray-500">Locked to current active institutional calendar.</p>
                    </div>

                    {/* Target Class Level - DROPDOWN */}
                    <div className="space-y-2">
                      <label className="block text-sm font-semibold text-gray-900 mb-2">
                        Target Class Level <span className="text-red-600">*</span>
                      </label>
                      <select className="w-full px-4 py-3 rounded-xl bg-gray-50 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600">
                        <option selected>SSS 1 (Senior Secondary Year 1)</option>
                        <option>SSS 2 (Senior Secondary Year 2)</option>
                        <option>SSS 3 (Senior Secondary Final Year)</option>
                      </select>
                      <p className="text-xs text-gray-500">Determines subject prerequisite catalogue.</p>
                    </div>

                    {/* Arm/Section Allocation - DROPDOWN */}
                    <div className="space-y-2">
                      <label className="block text-sm font-semibold text-gray-900 mb-2">
                        Arm / Section Allocation <span className="text-red-600">*</span>
                      </label>
                      <select className="w-full px-4 py-3 rounded-xl bg-gray-50 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600">
                        <option selected>Science A (Room S-204 • 28/30 Pupils)</option>
                        <option>Science B (Room S-205 • 26/30 Pupils)</option>
                        <option>Commercial Alpha (Room C-101 • 24/30 Pupils)</option>
                        <option>Arts Emerald (Room A-102 • 22/30 Pupils)</option>
                      </select>
                      <p className="text-xs text-green-600 font-semibold">Cap: 2 desk spaces available in Science A.</p>
                    </div>

                    {/* Departmental Specialization Track - RADIO BUTTON CARDS (lg:col-span-2) */}
                    <div className="space-y-2 lg:col-span-2">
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
                    </div>

                    {/* Sports House Allocation - DROPDOWN */}
                    <div className="space-y-2">
                      <label className="block text-sm font-semibold text-gray-900 mb-2">
                        Sports House Allocation <span className="text-red-600">*</span>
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
                    <div className="space-y-2 lg:col-span-3">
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
                      {residency === 'DAY' && (
                        <CodeSetSelect codeSet="TRANSPORT_MODE" name="transportMode" value={transportMode} onChange={setTransportMode} placeholder="Transport / commute" className={`${selectCls} mt-2 max-w-md`} />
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
                        <img src={photoPreview} alt="Student" className="w-full h-full object-cover" />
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
                        accept="image/*"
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
                    <p className="text-xs text-gray-500">Recommended: White/Blue background</p>
                  </div>
                </div>

                {/* Identity Fields */}
                <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-semibold text-gray-900 mb-2">First &amp; Middle Name(s) *</label>
                    <input
                      type="text"
                      className="w-full px-4 py-3 rounded-xl bg-gray-50 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600"
                      placeholder="e.g., Chukwuemeka David"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-900 mb-2">Surname / Family Name *</label>
                    <input
                      type="text"
                      className="w-full px-4 py-3 rounded-xl bg-gray-50 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600"
                      placeholder="e.g., Okonkwo"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-900 mb-2">Gender *</label>
                    <CodeSetRadioGroup
                      codeSet="GENDER"
                      name="gender"
                      value={gender}
                      onChange={setGender}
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
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-sm font-semibold text-gray-900">Date of Birth *</label>
                      <span className="text-xs font-bold text-green-600">Age: 12 Yrs, 4 Mos</span>
                    </div>
                    <input
                      type="date"
                      className="w-full px-4 py-3 rounded-xl bg-gray-50 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-sm font-semibold text-gray-900">National Identification Number (NIN) *</label>
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-green-600 bg-green-100 px-2 py-1 rounded-full">
                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        NIMC Verified
                      </span>
                    </div>
                    <input
                      type="text"
                      className="w-full px-4 py-3 rounded-xl bg-gray-50 text-gray-900 font-mono tracking-wider focus:outline-none focus:ring-2 focus:ring-blue-600"
                      placeholder="11-digit NIN"
                      maxLength={11}
                    />
                    <p className="text-xs text-gray-500 mt-1">Matches National Juvenile Identity database</p>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-900 mb-2">State of Origin *</label>
                    <select
                      name="stateOfOrigin"
                      value={stateOfOrigin}
                      onChange={(e) => {
                        setStateOfOrigin(e.target.value)
                        setLga('')
                      }}
                      className={selectCls}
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
                    <label className="block text-sm font-semibold text-gray-900 mb-2">LGA *</label>
                    <select name="lga" value={lga} onChange={(e) => setLga(e.target.value)} disabled={!stateOfOrigin} className={selectCls}>
                      <option value="">{stateOfOrigin ? 'Select LGA' : 'Select a state first'}</option>
                      {lgasForState.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-900 mb-2">Blood Group *</label>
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
                    <label className="block text-sm font-semibold text-gray-900 mb-2">Genotype *</label>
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
                    <label className="block text-sm font-semibold text-gray-900 mb-2">Religion *</label>
                    <CodeSetSelect codeSet="RELIGION" name="religion" value={religion} onChange={setReligion} required placeholder="Select religion" className={selectCls} />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-900 mb-2">Nationality *</label>
                    <CodeSetSelect codeSet="NATIONALITY" name="nationality" value={nationality} onChange={setNationality} required placeholder="Select nationality" className={selectCls} />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-900 mb-2">Admission Type *</label>
                    <CodeSetSelect codeSet="ADMISSION_TYPE" name="admissionType" value={admissionType} onChange={setAdmissionType} required placeholder="How is the learner joining?" className={selectCls} />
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
                <div>
                  <label className="block text-sm font-semibold text-gray-900 mb-2">Primary Guardian Full Name *</label>
                  <input
                    type="text"
                    className="w-full px-4 py-3 rounded-xl bg-gray-50 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600"
                    placeholder="e.g., Mr. Adewale Johnson"
                  />
                  <CodeSetSelect
                    codeSet="RELATIONSHIP"
                    name="guardianRelationship"
                    value={guardianRelationship}
                    onChange={setGuardianRelationship}
                    required
                    placeholder="Relationship to learner"
                    aria-label="Primary guardian relationship"
                    className={`${selectCls} mt-2`}
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-900 mb-2">Primary Phone (SMS &amp; Portal Login) *</label>
                  <input
                    type="tel"
                    className="w-full px-4 py-3 rounded-xl bg-gray-50 text-gray-900 font-mono focus:outline-none focus:ring-2 focus:ring-blue-600"
                    placeholder="+234 XXX XXX XXXX"
                  />
                  <p className="text-xs text-green-600 font-semibold mt-1">WhatsApp verified &amp; active</p>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-900 mb-2">Emergency Secondary Contact *</label>
                  <input
                    type="tel"
                    className="w-full px-4 py-3 rounded-xl bg-gray-50 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600"
                    placeholder="+234 XXX XXX XXXX"
                  />
                  <CodeSetSelect
                    codeSet="RELATIONSHIP"
                    name="emergencyRelationship"
                    value={emergencyRelationship}
                    onChange={setEmergencyRelationship}
                    required
                    placeholder="Relationship to learner"
                    aria-label="Emergency contact relationship"
                    className={`${selectCls} mt-2`}
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-sm font-semibold text-gray-900 mb-2">Permanent Residential Address *</label>
                  <input
                    type="text"
                    className="w-full px-4 py-3 rounded-xl bg-gray-50 text-gray-900 font-medium focus:outline-none focus:ring-2 focus:ring-blue-600"
                    placeholder="e.g., Plot 418, Maitama Extension, Abuja FCT"
                  />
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
                    <p className="font-semibold text-gray-900">Generate Smart Student ID Card &amp; Admission Dossier</p>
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

            {/* Action Bar */}
            <div className="sticky bottom-4 bg-white/90 backdrop-blur-xl rounded-2xl shadow-xl p-4 flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-gray-600">
                <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
                <span className="text-sm">Draft auto-saved 2 minutes ago (Local SQLite • {school?.name})</span>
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
                  className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-md hover:shadow-lg transition-all flex items-center gap-2"
                >
                  <span>Enroll &amp; Generate Student Profile</span>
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
      </div>
    </div>
  )
}
