// ============================================================================
// ADD NEW STAFF PAGE - SCHOOL ADMIN
// ============================================================================
// Material Design 3 compliant staff registration form with:
// - Basic Information section
// - Role & Institutional Assignment
// - Statutory & Professional Credentials
// - System Access & Invitation settings
// ============================================================================

import { useSchoolTiers } from '@/hooks/use-schools'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PageHeader, UnifiedSidebar } from '@/components/layout'
import { useRoleOptions, useCreateStaff } from '@/hooks/use-staff'
import { type SchoolSection, type StaffRole, type CreateStaffRequest, type AccessRoleCode, type JobOption } from '@/types/staff'
import { CodeSetSelect } from '@/components/code-sets/CodeSetField'
import { PhoneInput } from '@/components/forms/PhoneInput'
import { phoneFieldError } from '@/lib/validations/phone'

import { PageFooter } from '@/components/layout/PageFooter'
const JOB_GROUPS = [
  { category: 'ADMINISTRATIVE', label: 'Administration' },
  { category: 'LEADERSHIP', label: 'Academic leadership' },
  { category: 'TEACHING', label: 'Class & subject teaching' },
  { category: 'EARLY_YEARS', label: 'Early years' },
  { category: 'PRIMARY', label: 'Primary' },
  { category: 'JUNIOR_SECONDARY', label: 'Junior secondary' },
  { category: 'SENIOR_SECONDARY', label: 'Senior secondary subjects' },
  { category: 'SUPPORT', label: 'Support staff' },
]

const ACCESS_ICON: Record<AccessRoleCode, string> = {
  SCHOOL_ADMIN: 'admin_panel_settings',
  PRINCIPAL: 'account_balance',
  HEAD_TEACHER: 'supervisor_account',
  REGISTRAR: 'how_to_reg',
  TEACHER: 'school',
  STAFF: 'badge',
}

export default function AddStaffPage() {
  const navigate = useNavigate()
  // Staff are posted to a tier this school offers
  const schoolTiers = useSchoolTiers()
  const sectionChoices = schoolTiers.pick(['EARLY_YEARS', 'PRIMARY', 'JUNIOR_SECONDARY', 'SENIOR_SECONDARY'] as SchoolSection[])
  const [chosenSection, setSelectedSection] = useState<SchoolSection | null>(null)
  const selectedSection: SchoolSection =
    chosenSection && sectionChoices.includes(chosenSection) ? chosenSection : sectionChoices[0] ?? 'EARLY_YEARS'
  const [sendCredentials, setSendCredentials] = useState(true)
  const [issueBiometricId, setIssueBiometricId] = useState(true)

  // Job titles for the section, and what the login can do
  const roleOptions = useRoleOptions(selectedSection)
  const loadingRoles = roleOptions.isLoading
  const [job, setJob] = useState<StaffRole | ''>('')
  const [access, setAccess] = useState<AccessRoleCode | null>(null)
  const jobs = roleOptions.data?.jobs ?? []
  // Tier job groups (e.g. "Early years") only for tiers the school offers
  const TIER_GROUPS = ['EARLY_YEARS', 'PRIMARY', 'JUNIOR_SECONDARY', 'SENIOR_SECONDARY']
  const groups = JOB_GROUPS.filter((g) => !TIER_GROUPS.includes(g.category) || schoolTiers.offers(g.category)).map((g) => ({ ...g, jobs: jobs.filter((j) => j.category === g.category) })).filter((g) => g.jobs.length > 0)
  const suggested = jobs.find((j) => j.code === job)?.suggestedAccess ?? null
  const chosenAccess = access ?? suggested

  // Create staff mutation
  const { mutate: createStaff, isPending: isCreating } = useCreateStaff()

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()

    // Get form data
    const formData = new FormData(e.currentTarget)

    // Validate date of birth
    const dobString = formData.get('dob') as string
    if (dobString) {
      const dob = new Date(dobString)
      const today = new Date()
      let age = today.getFullYear() - dob.getFullYear()
      const monthDiff = today.getMonth() - dob.getMonth()
      if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
        age--
      }

      if (age < 18) {
        alert('Staff member must be at least 18 years old.')
        return
      }

      if (age > 70) {
        alert('Staff member must not be older than 70 years.')
        return
      }
    }

    const phoneProblem =
      phoneFieldError(formData.get('phone-whatsapp') as string, { required: true, label: 'Phone number' }) ??
      phoneFieldError(formData.get('nok-phone') as string, { label: 'Next of kin phone' })
    if (phoneProblem) {
      alert(phoneProblem)
      return
    }

    if (!chosenAccess) {
      alert('Choose what this staff member can do in the app.')
      return
    }

    // Build the CreateStaffRequest object
    const staffData: CreateStaffRequest = {
      // Basic Information
      email: formData.get('work-email') as string,
      firstName: formData.get('first-name') as string,
      lastName: formData.get('last-name') as string,
      phone: formData.get('phone-whatsapp') as string || undefined,
      dateOfBirth: formData.get('dob') as string || undefined,
      dateOfEmployment: (formData.get('date-of-employment') as string) || undefined,
      gender: (formData.get('gender') as string) || undefined,

      // Next of Kin
      nextOfKin: (formData.get('nok-name') || formData.get('nok-phone') || formData.get('nok-relationship')) ? {
        name: formData.get('nok-name') as string || undefined,
        phone: formData.get('nok-phone') as string || undefined,
        relationship: formData.get('nok-relationship') as string || undefined,
      } : undefined,

      // Role & Assignment
      schoolSection: selectedSection,
      primaryRole: formData.get('primary-role') as StaffRole,
      accessRole: chosenAccess ?? undefined,
      department: (formData.get('department') as string) || undefined,

      // Professional Credentials
      trcnLicenseNumber: formData.get('trcn-number') as string || undefined,
      highestQualification: (formData.get('highest-qual') as string) || undefined,

      // Employment
      employmentType: (formData.get('emp-type') as string) || 'FULL_TIME',
      employmentStatus: 'ACTIVE',

      // System settings
      sendInvitationEmail: sendCredentials,
    }

    // Call the API
    createStaff(staffData, {
      onSuccess: (createdStaff) => {
        // Navigate to staff directory on success
        navigate('/staff-directory')
      }
    })
  }

  return (
    <div className="min-h-screen bg-[var(--md-sys-color-surface,#faf8ff)]">
      <UnifiedSidebar />

      {/* Main Content */}
      <div className="pl-72">
        <PageHeader />

        {/* Main Content Area */}
        <main className="relative pt-16 bg-[var(--md-sys-color-surface,#faf8ff)] min-h-[calc(100vh-4rem)] flex flex-col justify-between">
          <div className="flex flex-col w-full">
            <div className="px-4 lg:px-10 py-6 w-full max-w-5xl mx-auto space-y-6">
              {/* Breadcrumb & Top Bar Navigation */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <nav className="flex items-center gap-2 text-sm text-[var(--md-sys-color-on-surface-variant,#434655)]">
                  <span>Staff Management</span>
                  <svg className="w-4 h-4 text-[var(--md-sys-color-outline,#737686)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                  <button
                    onClick={() => navigate('/staff-directory')}
                    className="hover:text-[var(--md-sys-color-primary,#004ac6)] transition-colors"
                  >
                    Staff Directory
                  </button>
                  <svg className="w-4 h-4 text-[var(--md-sys-color-outline,#737686)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                  <span className="font-semibold text-[var(--md-sys-color-primary,#004ac6)]">Add New Staff</span>
                </nav>

                <button
                  onClick={() => navigate('/staff-directory')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--md-sys-color-on-surface-variant,#434655)] hover:text-[var(--md-sys-color-primary,#004ac6)] transition-colors py-1 px-2 rounded-lg hover:bg-[var(--md-sys-color-surface-container,#eaedff)]"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                  </svg>
                  Back to Staff Directory
                </button>
              </div>

              {/* Header Section */}
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h1 className="text-[30px] leading-[38px] font-bold text-[var(--md-sys-color-on-surface,#131b2e)] tracking-tight">
                      Add New Staff Member
                    </h1>
                    <span className="px-2 py-0.5 rounded-full bg-[var(--md-sys-color-surface-container,#eaedff)] text-[var(--md-sys-color-on-surface-variant,#434655)] text-[11px] font-bold uppercase tracking-wide">
                      Lekki Campus 2024/25
                    </span>
                  </div>
                  <p className="text-sm text-[var(--md-sys-color-on-surface-variant,#434655)]">
                    Register a new teaching or non-teaching staff member to Crown Jewel High School - Lekki
                  </p>
                </div>

                <div className="flex items-center gap-2 self-start md:self-auto px-2 py-1 rounded-full bg-[var(--md-sys-color-secondary-container,#86f2e4)]/50 text-[var(--md-sys-color-on-secondary-container,#006f66)]">
                  <svg className="w-4 h-4 text-[var(--md-sys-color-secondary,#006a61)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                  </svg>
                  <span className="text-[11px] font-bold uppercase tracking-wider">
                    All-in-One Campus (Nursery, Primary, JSS, SSS)
                  </span>
                </div>
              </div>

              {/* Main Form */}
              <form className="space-y-6" onSubmit={handleSubmit}>
                <div className="bg-[var(--md-sys-color-surface-container-lowest,#ffffff)] rounded-xl shadow-[0_1px_3px_0_rgba(15,23,42,0.04),0_6px_16px_-4px_rgba(15,23,42,0.03)] p-6 md:p-10 space-y-10">
                  {/* SECTION 1: Basic Information */}
                  <section className="space-y-4">
                    <div className="flex items-center gap-2 pb-2">
                      <div className="w-7 h-7 rounded-lg bg-[var(--md-sys-color-primary-fixed,#dbe1ff)] flex items-center justify-center text-[var(--md-sys-color-on-primary-fixed-variant,#003ea8)]">
                        <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                        </svg>
                      </div>
                      <div>
                        <h2 className="text-lg font-semibold text-[var(--md-sys-color-on-surface,#131b2e)]">
                          1. Basic Information
                        </h2>
                        <p className="text-xs text-[var(--md-sys-color-on-surface-variant,#434655)]">
                          Personal details and direct operational contact
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-[var(--md-sys-color-on-surface,#131b2e)] flex items-center gap-1" htmlFor="first-name">
                          First Name <span className="text-[var(--md-sys-color-error,#ba1a1a)]">*</span>
                        </label>
                        <input
                          className="w-full px-4 py-2.5 rounded-lg bg-[var(--md-sys-color-surface-container-low,#f2f3ff)] text-[var(--md-sys-color-on-surface,#131b2e)] text-sm placeholder:text-[var(--md-sys-color-outline,#737686)] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[var(--md-sys-color-primary,#004ac6)] transition-all"
                          id="first-name"
                          name="first-name"
                          placeholder="e.g. Babatunde"
                          required
                          type="text"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-[var(--md-sys-color-on-surface,#131b2e)] flex items-center gap-1" htmlFor="last-name">
                          Last Name <span className="text-[var(--md-sys-color-error,#ba1a1a)]">*</span>
                        </label>
                        <input
                          className="w-full px-4 py-2.5 rounded-lg bg-[var(--md-sys-color-surface-container-low,#f2f3ff)] text-[var(--md-sys-color-on-surface,#131b2e)] text-sm placeholder:text-[var(--md-sys-color-outline,#737686)] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[var(--md-sys-color-primary,#004ac6)] transition-all"
                          id="last-name"
                          name="last-name"
                          placeholder="e.g. Adeyemi"
                          required
                          type="text"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-[var(--md-sys-color-on-surface,#131b2e)] flex items-center gap-1" htmlFor="work-email">
                          Institutional Email <span className="text-[var(--md-sys-color-error,#ba1a1a)]">*</span>
                        </label>
                        <div className="relative">
                          <svg className="w-[18px] h-[18px] absolute left-3 top-1/2 -translate-y-1/2 text-[var(--md-sys-color-outline,#737686)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                          </svg>
                          <input
                            className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[var(--md-sys-color-surface-container-low,#f2f3ff)] text-[var(--md-sys-color-on-surface,#131b2e)] text-sm placeholder:text-[var(--md-sys-color-outline,#737686)] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[var(--md-sys-color-primary,#004ac6)] transition-all"
                            id="work-email"
                            name="work-email"
                            placeholder="b.adeyemi@crownjewel.sch.ng"
                            required
                            type="email"
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-[var(--md-sys-color-on-surface,#131b2e)] flex items-center gap-1" htmlFor="phone-whatsapp">
                          Phone Number / WhatsApp <span className="text-[var(--md-sys-color-error,#ba1a1a)]">*</span>
                        </label>
                        <PhoneInput id="phone-whatsapp" name="phone-whatsapp" required label="Phone number" className="w-full pr-4 py-2.5 rounded-lg bg-[var(--md-sys-color-surface-container-low,#f2f3ff)] text-[var(--md-sys-color-on-surface,#131b2e)] text-sm placeholder:text-[var(--md-sys-color-outline,#737686)] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[var(--md-sys-color-primary,#004ac6)] transition-all" />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-[var(--md-sys-color-on-surface,#131b2e)] flex items-center gap-1" htmlFor="gender">
                          Gender <span className="text-[var(--md-sys-color-error,#ba1a1a)]">*</span>
                        </label>
                        <CodeSetSelect
                          codeSet="GENDER"
                          id="gender"
                          name="gender"
                          required
                          placeholder="Select gender"
                          className="w-full px-4 py-2.5 rounded-lg bg-[var(--md-sys-color-surface-container-low,#f2f3ff)] text-[var(--md-sys-color-on-surface,#131b2e)] text-sm focus:outline-none focus:bg-white focus:ring-2 focus:ring-[var(--md-sys-color-primary,#004ac6)] transition-all"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-[var(--md-sys-color-on-surface,#131b2e)] flex items-center gap-1" htmlFor="dob">
                          Date of Birth <span className="text-[var(--md-sys-color-error,#ba1a1a)]">*</span>
                        </label>
                        <input
                          className="w-full px-4 py-2.5 rounded-lg bg-[var(--md-sys-color-surface-container-low,#f2f3ff)] text-[var(--md-sys-color-on-surface,#131b2e)] text-sm focus:outline-none focus:bg-white focus:ring-2 focus:ring-[var(--md-sys-color-primary,#004ac6)] transition-all"
                          id="dob"
                          name="dob"
                          required
                          type="date"
                          min={(() => {
                            const date = new Date()
                            date.setFullYear(date.getFullYear() - 70)
                            return date.toISOString().split('T')[0]
                          })()}
                          max={(() => {
                            const date = new Date()
                            date.setFullYear(date.getFullYear() - 18)
                            return date.toISOString().split('T')[0]
                          })()}
                        />
                        <p className="text-xs text-[var(--md-sys-color-on-surface-variant,#434655)]">
                          Staff must be between 18 and 70 years old
                        </p>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-[var(--md-sys-color-on-surface,#131b2e)] flex items-center gap-1" htmlFor="date-of-employment">
                          Start date
                        </label>
                        <input
                          className="w-full px-4 py-2.5 rounded-lg bg-[var(--md-sys-color-surface-container-low,#f2f3ff)] text-[var(--md-sys-color-on-surface,#131b2e)] text-sm focus:outline-none focus:bg-white focus:ring-2 focus:ring-[var(--md-sys-color-primary,#004ac6)] transition-all"
                          id="date-of-employment"
                          name="date-of-employment"
                          type="date"
                          max={(() => {
                            const date = new Date()
                            date.setFullYear(date.getFullYear() + 1)
                            return date.toISOString().split('T')[0]
                          })()}
                        />
                        <p className="text-xs text-[var(--md-sys-color-on-surface-variant,#434655)]">
                          The day they started at the school. Staff attendance counts from then; empty means today.
                        </p>
                      </div>
                    </div>
                  </section>

                  {/* SECTION 1.5: Next of Kin / Emergency Contact */}
                  <section className="space-y-4 pt-2">
                    <div className="flex items-center gap-2 pb-2">
                      <div className="w-7 h-7 rounded-lg bg-[var(--md-sys-color-tertiary-fixed,#ffd9e3)] flex items-center justify-center text-[var(--md-sys-color-on-tertiary-fixed-variant,#5d1227)]">
                        <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                        </svg>
                      </div>
                      <div>
                        <h2 className="text-lg font-semibold text-[var(--md-sys-color-on-surface,#131b2e)]">
                          1.5. Next of Kin / Emergency Contact
                        </h2>
                        <p className="text-xs text-[var(--md-sys-color-on-surface-variant,#434655)]">
                          Contact person in case of emergency
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-[var(--md-sys-color-on-surface,#131b2e)] flex items-center justify-between" htmlFor="nok-name">
                          <span>Full Name</span>
                          <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant,#434655)]">Optional</span>
                        </label>
                        <input
                          className="w-full px-4 py-2.5 rounded-lg bg-[var(--md-sys-color-surface-container-low,#f2f3ff)] text-[var(--md-sys-color-on-surface,#131b2e)] text-sm placeholder:text-[var(--md-sys-color-outline,#737686)] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[var(--md-sys-color-primary,#004ac6)] transition-all"
                          id="nok-name"
                          name="nok-name"
                          placeholder="e.g. Mrs. Funmilayo Adeyemi"
                          type="text"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-[var(--md-sys-color-on-surface,#131b2e)] flex items-center justify-between" htmlFor="nok-phone">
                          <span>Phone Number</span>
                          <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant,#434655)]">Optional</span>
                        </label>
                        <PhoneInput id="nok-phone" name="nok-phone" label="Next of kin phone" className="w-full pr-4 py-2.5 rounded-lg bg-[var(--md-sys-color-surface-container-low,#f2f3ff)] text-[var(--md-sys-color-on-surface,#131b2e)] text-sm placeholder:text-[var(--md-sys-color-outline,#737686)] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[var(--md-sys-color-primary,#004ac6)] transition-all" />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-[var(--md-sys-color-on-surface,#131b2e)] flex items-center justify-between" htmlFor="nok-relationship">
                          <span>Relationship</span>
                          <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant,#434655)]">Optional</span>
                        </label>
                        <CodeSetSelect
                          codeSet="RELATIONSHIP"
                          id="nok-relationship"
                          name="nok-relationship"
                          placeholder="Select relationship"
                          className="w-full px-4 py-2.5 rounded-lg bg-[var(--md-sys-color-surface-container-low,#f2f3ff)] text-[var(--md-sys-color-on-surface,#131b2e)] text-sm focus:outline-none focus:bg-white focus:ring-2 focus:ring-[var(--md-sys-color-primary,#004ac6)] transition-all"
                        />
                      </div>
                    </div>
                  </section>

                  {/* SECTION 2: Role & Institutional Assignment */}
                  <section className="space-y-4 pt-2">
                    <div className="flex items-center gap-2 pb-2">
                      <div className="w-7 h-7 rounded-lg bg-[var(--md-sys-color-primary-fixed,#dbe1ff)] flex items-center justify-center text-[var(--md-sys-color-on-primary-fixed-variant,#003ea8)]">
                        <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0m-5 8a2 2 0 100-4 2 2 0 000 4zm0 0c1.306 0 2.417.835 2.83 2M9 14a3.001 3.001 0 00-2.83 2M15 11h3m-3 4h2" />
                        </svg>
                      </div>
                      <div>
                        <h2 className="text-lg font-semibold text-[var(--md-sys-color-on-surface,#131b2e)]">
                          2. Role &amp; Institutional Assignment
                        </h2>
                        <p className="text-xs text-[var(--md-sys-color-on-surface-variant,#434655)]">
                          Designation, section, and faculty department
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* School Section Scope pills selection - NOW FIRST */}
                      <div className="md:col-span-2 space-y-2">
                        <label className="text-xs font-semibold text-[var(--md-sys-color-on-surface,#131b2e)] flex items-center justify-between">
                          <span>
                            School Section Scope <span className="text-[var(--md-sys-color-error,#ba1a1a)]">*</span>
                          </span>
                          <span className="text-xs text-[var(--md-sys-color-on-surface-variant,#434655)] font-normal">
                            Choose primary posting
                          </span>
                        </label>
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                          {[
                            { value: 'EARLY_YEARS' as SchoolSection, icon: 'child_care', label: 'Early Years / Nursery' },
                            { value: 'PRIMARY' as SchoolSection, icon: 'auto_stories', label: 'Primary (Basic 1-6)' },
                            { value: 'JUNIOR_SECONDARY' as SchoolSection, icon: 'menu_book', label: 'Junior Sec. (JSS)' },
                            { value: 'SENIOR_SECONDARY' as SchoolSection, icon: 'school', label: 'Senior Sec. (SSS)' },
                          ].filter((section) => sectionChoices.includes(section.value)).map((section) => (
                            <label
                              key={section.value}
                              className={`relative flex flex-col items-center justify-center p-2 rounded-lg cursor-pointer hover:bg-[var(--md-sys-color-surface-container,#eaedff)] transition-all shadow-sm ${
                                selectedSection === section.value
                                  ? 'bg-[var(--md-sys-color-primary-container,#dbe1ff)] text-[var(--md-sys-color-on-primary-container,#00174b)]'
                                  : 'bg-[var(--md-sys-color-surface-container-low,#f2f3ff)] text-[var(--md-sys-color-on-surface-variant,#434655)]'
                              }`}
                            >
                              <input
                                className="sr-only"
                                name="school-section"
                                type="radio"
                                value={section.value}
                                checked={selectedSection === section.value}
                                onChange={(e) => {
                                  setSelectedSection(e.target.value as SchoolSection)
                                  setJob('')
                                  setAccess(null)
                                }}
                              />
                              <span className="material-symbols-outlined text-[20px] mb-1">{section.icon}</span>
                              <span className="text-xs font-semibold text-center">{section.label}</span>
                            </label>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-[var(--md-sys-color-on-surface,#131b2e)] flex items-center gap-1" htmlFor="primary-role">
                          Primary Role / Designation <span className="text-[var(--md-sys-color-error,#ba1a1a)]">*</span>
                        </label>
                        <select
                          className="w-full px-4 py-2.5 rounded-lg bg-[var(--md-sys-color-surface-container-low,#f2f3ff)] text-[var(--md-sys-color-on-surface,#131b2e)] text-sm focus:outline-none focus:bg-white focus:ring-2 focus:ring-[var(--md-sys-color-primary,#004ac6)] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                          id="primary-role"
                          name="primary-role"
                          required
                          value={job}
                          onChange={(e) => {
                            setJob(e.target.value as StaffRole)
                            setAccess(null)
                          }}
                          disabled={loadingRoles || !!roleOptions.error}
                        >
                          <option value="" disabled>
                            {loadingRoles ? 'Loading job titles...' : roleOptions.error ? 'Job titles could not be loaded' : 'Select a job title'}
                          </option>
                          {groups.map((g) => (
                            <optgroup key={g.category} label={g.label}>
                              {g.jobs.map((j: JobOption) => (
                                <option key={j.code} value={j.code}>
                                  {j.label}
                                </option>
                              ))}
                            </optgroup>
                          ))}
                        </select>
                        {roleOptions.error && (
                          <p className="text-xs text-red-600 flex items-center gap-2">
                            The job titles could not be loaded.
                            <button type="button" className="font-semibold underline" onClick={() => roleOptions.refetch()}>
                              Try again
                            </button>
                          </p>
                        )}
                        <p className="text-xs text-[var(--md-sys-color-on-surface-variant,#434655)]">
                          Principal, Vice Principal, Head Teacher, Bursar and Registrar are appointed by the Tenant Admin.
                        </p>
                        {roleOptions.data && jobs.length === 0 && <p className="text-xs text-amber-600">No job titles for this section</p>}
                      </div>

                      {/* App access: what the login can do. Suggested from the job title, never School Admin by default. */}
                      <div className="md:col-span-2 space-y-2 order-last">
                        <label className="text-xs font-semibold text-[var(--md-sys-color-on-surface,#131b2e)] flex items-center justify-between">
                          <span>
                            App access <span className="text-[var(--md-sys-color-error,#ba1a1a)]">*</span>
                          </span>
                          <span className="text-xs text-[var(--md-sys-color-on-surface-variant,#434655)] font-normal">
                            {job ? 'Suggested from the job title. Change it if needed.' : 'Pick a job title first'}
                          </span>
                        </label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                          {(roleOptions.data?.access ?? []).map((a) => {
                            const on = chosenAccess === a.code
                            const off = !job || !a.allowed
                            return (
                              <button
                                key={a.code}
                                type="button"
                                disabled={off}
                                onClick={() => setAccess(a.code)}
                                title={!a.allowed ? 'Only the School Admin can give this access' : undefined}
                                className={`relative text-left p-3 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                                  on
                                    ? 'bg-white ring-2 ring-[var(--md-sys-color-primary,#004ac6)] shadow-md'
                                    : 'bg-[var(--md-sys-color-surface-container-low,#f2f3ff)] ring-1 ring-transparent hover:ring-slate-300'
                                }`}
                              >
                                <span className="flex items-center gap-2 text-sm font-semibold text-[var(--md-sys-color-on-surface,#131b2e)]">
                                  <span className={`material-symbols-outlined text-[18px] ${on ? 'text-[var(--md-sys-color-primary,#004ac6)]' : ''}`}>{on ? 'check_circle' : ACCESS_ICON[a.code]}</span>
                                  {a.label}
                                  {suggested === a.code && <span className="ml-auto text-[10px] font-bold uppercase text-[var(--md-sys-color-primary,#004ac6)]">Suggested</span>}
                                </span>
                                <span className="block text-xs text-[var(--md-sys-color-on-surface-variant,#434655)] mt-1">{a.description}</span>
                                {!a.allowed && <span className="block text-[11px] text-amber-700 mt-1">Only the School Admin can give this</span>}
                              </button>
                            )
                          })}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-[var(--md-sys-color-on-surface,#131b2e)] flex items-center gap-1" htmlFor="department">
                          Department <span className="text-[var(--md-sys-color-error,#ba1a1a)]">*</span>
                        </label>
                        <CodeSetSelect
                          codeSet="STAFF_DEPARTMENT"
                          id="department"
                          name="department"
                          required
                          placeholder="Assign faculty department"
                          className="w-full px-4 py-2.5 rounded-lg bg-[var(--md-sys-color-surface-container-low,#f2f3ff)] text-[var(--md-sys-color-on-surface,#131b2e)] text-sm focus:outline-none focus:bg-white focus:ring-2 focus:ring-[var(--md-sys-color-primary,#004ac6)] transition-all"
                        />
                      </div>
                    </div>
                  </section>

                  {/* SECTION 3: Statutory & Professional Credentials */}
                  <section className="space-y-4 pt-2">
                    <div className="flex items-center gap-2 pb-2">
                      <div className="w-7 h-7 rounded-lg bg-[var(--md-sys-color-primary-fixed,#dbe1ff)] flex items-center justify-center text-[var(--md-sys-color-on-primary-fixed-variant,#003ea8)]">
                        <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
                        </svg>
                      </div>
                      <div>
                        <h2 className="text-lg font-semibold text-[var(--md-sys-color-on-surface,#131b2e)]">
                          3. Statutory &amp; Professional Credentials
                        </h2>
                        <p className="text-xs text-[var(--md-sys-color-on-surface-variant,#434655)]">
                          Lagos State MoE accreditation and teaching credentials
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-[var(--md-sys-color-on-surface,#131b2e)] flex items-center justify-between" htmlFor="trcn-number">
                          <span>TRCN Registration No.</span>
                          <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant,#434655)]">Optional</span>
                        </label>
                        <input
                          className="w-full px-4 py-2.5 rounded-lg bg-[var(--md-sys-color-surface-container-low,#f2f3ff)] text-[var(--md-sys-color-on-surface,#131b2e)] text-sm placeholder:text-[var(--md-sys-color-outline,#737686)] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[var(--md-sys-color-primary,#004ac6)] transition-all"
                          id="trcn-number"
                          name="trcn-number"
                          placeholder="e.g. TRCN/LA/2022/41029"
                          type="text"
                        />
                        <p className="text-xs text-[var(--md-sys-color-on-surface-variant,#434655)]">
                          Leave blank if pending or for non-teaching staff
                        </p>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-[var(--md-sys-color-on-surface,#131b2e)] flex items-center gap-1" htmlFor="highest-qual">
                          Highest Qualification <span className="text-[var(--md-sys-color-error,#ba1a1a)]">*</span>
                        </label>
                        <CodeSetSelect
                          codeSet="QUALIFICATION"
                          id="highest-qual"
                          name="highest-qual"
                          required
                          placeholder="Select qualification"
                          className="w-full px-4 py-2.5 rounded-lg bg-[var(--md-sys-color-surface-container-low,#f2f3ff)] text-[var(--md-sys-color-on-surface,#131b2e)] text-sm focus:outline-none focus:bg-white focus:ring-2 focus:ring-[var(--md-sys-color-primary,#004ac6)] transition-all"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-[var(--md-sys-color-on-surface,#131b2e)] flex items-center gap-1" htmlFor="emp-type">
                          Employment Type <span className="text-[var(--md-sys-color-error,#ba1a1a)]">*</span>
                        </label>
                        <CodeSetSelect
                          codeSet="EMPLOYMENT_TYPE"
                          id="emp-type"
                          name="emp-type"
                          required
                          defaultValue="FULL_TIME"
                          placeholder="Select employment type"
                          className="w-full px-4 py-2.5 rounded-lg bg-[var(--md-sys-color-surface-container-low,#f2f3ff)] text-[var(--md-sys-color-on-surface,#131b2e)] text-sm focus:outline-none focus:bg-white focus:ring-2 focus:ring-[var(--md-sys-color-primary,#004ac6)] transition-all"
                        />
                      </div>
                    </div>
                  </section>

                  {/* SECTION 4: System Access & Invitation */}
                  <section className="space-y-2 pt-2 bg-[var(--md-sys-color-surface-container-low,#f2f3ff)]/60 rounded-xl p-4">
                    <div className="flex items-center gap-2 pb-2">
                      <svg className="w-5 h-5 text-[var(--md-sys-color-primary,#004ac6)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                      </svg>
                      <h2 className="text-lg font-semibold text-[var(--md-sys-color-on-surface,#131b2e)]">
                        4. System Access &amp; Invitation
                      </h2>
                    </div>

                    <div className="space-y-2 pl-1">
                      <label className="flex items-start gap-2 cursor-pointer select-none">
                        <input
                          checked={sendCredentials}
                          onChange={(e) => setSendCredentials(e.target.checked)}
                          className="mt-1 w-4 h-4 rounded text-[var(--md-sys-color-primary,#004ac6)] focus:ring-[var(--md-sys-color-primary,#004ac6)] bg-[var(--md-sys-color-surface-container,#eaedff)] border-[var(--md-sys-color-outline-variant,#c3c6d7)]"
                          type="checkbox"
                        />
                        <div className="flex flex-col">
                          <span className="text-sm font-semibold text-[var(--md-sys-color-on-surface,#131b2e)]">
                            Send WhatsApp &amp; Email onboarding credentials automatically
                          </span>
                          <span className="text-xs text-[var(--md-sys-color-on-surface-variant,#434655)]">
                            Sends temporary portal passcode and NDPA verification link via SMS / WhatsApp gateway.
                          </span>
                        </div>
                      </label>

                      <label className="flex items-start gap-2 cursor-pointer select-none">
                        <input
                          checked={issueBiometricId}
                          onChange={(e) => setIssueBiometricId(e.target.checked)}
                          className="mt-1 w-4 h-4 rounded text-[var(--md-sys-color-primary,#004ac6)] focus:ring-[var(--md-sys-color-primary,#004ac6)] bg-[var(--md-sys-color-surface-container,#eaedff)] border-[var(--md-sys-color-outline-variant,#c3c6d7)]"
                          type="checkbox"
                        />
                        <div className="flex flex-col">
                          <span className="text-sm font-semibold text-[var(--md-sys-color-on-surface,#131b2e)]">
                            Issue temporary biometric attendance ID
                          </span>
                          <span className="text-xs text-[var(--md-sys-color-on-surface-variant,#434655)]">
                            Enables immediate staff gate check-in at Lekki Campus terminal ahead of physical card printing.
                          </span>
                        </div>
                      </label>
                    </div>
                  </section>
                </div>

                {/* Action Buttons Bar */}
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4 py-2">
                  <button
                    type="button"
                    onClick={() => navigate('/staff-directory')}
                    className="w-full sm:w-auto px-6 py-2.5 rounded-lg bg-[var(--md-sys-color-surface-container,#eaedff)] text-[var(--md-sys-color-on-surface,#131b2e)] text-sm font-semibold text-center hover:bg-[var(--md-sys-color-surface-container-high,#e2e7ff)] transition-all"
                  >
                    Cancel
                  </button>

                  <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                    <button
                      className="w-full sm:w-auto px-6 py-2.5 rounded-lg bg-[var(--md-sys-color-surface-container-low,#f2f3ff)] text-[var(--md-sys-color-on-surface-variant,#434655)] hover:text-[var(--md-sys-color-on-surface,#131b2e)] hover:bg-[var(--md-sys-color-surface-container,#eaedff)] text-sm font-semibold transition-all"
                      type="button"
                    >
                      Save as Draft
                    </button>

                    <button
                      className="w-full sm:w-auto px-10 py-2.5 rounded-lg bg-[var(--md-sys-color-primary,#004ac6)] text-white text-sm font-semibold shadow-sm hover:bg-[var(--md-sys-color-primary-container,#dbe1ff)] hover:text-[var(--md-sys-color-on-primary-container,#00174b)] transition-all flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
                      type="submit"
                      disabled={isCreating || loadingRoles}
                    >
                      {isCreating ? (
                        <>
                          <svg className="animate-spin w-[18px] h-[18px]" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                          </svg>
                          Creating Staff...
                        </>
                      ) : (
                        <>
                          <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
                          </svg>
                          Save &amp; Add Staff Member
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>

          {/* Live Edge Sync Badge (Bottom Right) */}
          <div className="fixed bottom-6 right-6 z-50">
            <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-[var(--md-sys-color-primary,#004ac6)] text-white shadow-[0_8px_20px_-2px_rgba(37,99,235,0.4),0_2px_6px_-1px_rgba(0,0,0,0.1)] hover:bg-[var(--md-sys-color-primary-container,#dbe1ff)] hover:text-[var(--md-sys-color-on-primary-container,#00174b)] transition-all cursor-pointer">
              <span className="w-2.5 h-2.5 rounded-full bg-[var(--md-sys-color-secondary-fixed,#89f5e7)] animate-ping"></span>
              <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.111 16.404a5.5 5.5 0 017.778 0M12 20h.01m-7.08-7.071c3.904-3.905 10.236-3.905 14.141 0M1.394 9.393c5.857-5.857 15.355-5.857 21.213 0" />
              </svg>
              <div className="flex flex-col text-left leading-none">
                <span className="text-xs font-bold">Live Edge Sync</span>
                <span className="text-[11px] opacity-90">Offline-first active</span>
              </div>
            </div>
          </div>
        </main>
        <PageFooter />
      </div>
    </div>
  )
}
